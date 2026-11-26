/* Zed Atlas · app.js
 * The UI layer: map, canvas effects, timeline, panels and playback (SPEC §5, §6).
 * Plain script, no modules. Runs after d3 7.9.0, topojson-client 3.1.0,
 * window.ZDATA and window.ZSim.
 *
 * Colour rule: no colour is hard-coded here. SVG and DOM get CSS classes;
 * the canvas reads CSS custom properties (re-read on every theme change).
 * Inline styles are geometry only (left/top/width/transform).
 */
(function () {
  'use strict';

  /* ================
   * 0. Boot guards
   * ================ */
  const ZSim = window.ZSim;
  const ZDATA = window.ZDATA;
  const d3 = window.d3;
  const topojson = window.topojson;
  // Package 12 (plan §3.2, §3.5, K5): which output this page is. The offline file's first script, ZBOOT, says so and gives
  // its storage prefix; the artifact fragment has no ZBOOT, so it is "fragment" with the "zed." keys.
  // (read by destructuring: test/build.test.mjs's B12-10 looks for the ZBOOT script's own assignment anywhere in the
  // fragment, and the fragment carries this reader)
  const ZB = (() => {
    const { ZBOOT: b } = window;
    return b && b.out === 'offline' && /^zed-offline-\d+\.$/.test(String(b.prefix)) ? { out: 'offline', prefix: String(b.prefix) } : { out: 'fragment', prefix: 'zed.' };
  })();
  const OFFLINE = ZB.out === 'offline';
  if (!d3 || typeof d3.geoPath !== 'function' || typeof d3.timer !== 'function' || !topojson || !ZSim || !ZDATA) {
    // No libraries, no atlas: the controls and empty widgets are hidden (they would do nothing), and
    // one notice says what happened, with a Reload button. (Package 12: the offline file carries its libraries, so there
    // the cause is a damaged file or blocked scripts, and the notice says what #z-damaged says.)
    const msg = OFFLINE ? "This file is incomplete or damaged, or its scripts were blocked. Download it again and compare its SHA-256 with the one published with it; if it matches, ask IT to allow this file's scripts (see the instructions distributed with this file)."
      : 'The atlas could not load its map libraries. Check the connection and reload.';
    const hl = document.getElementById('headline');
    if (hl) hl.textContent = 'The atlas could not load';
    document.body.classList.add('boot-failed');
    const box = document.createElement('div');
    box.id = 'boot-fail';
    box.setAttribute('role', 'alert');
    const p = document.createElement('p');
    p.textContent = msg;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'primary';
    b.textContent = 'Reload';
    b.addEventListener('click', () => { try { window.location.reload(); } catch (e) { /* sandboxed: the text says what to do */ } });
    box.appendChild(p);
    box.appendChild(b);
    const mast = document.getElementById('masthead');
    if (mast && mast.parentNode) mast.parentNode.insertBefore(box, mast.nextSibling);
    else document.body.appendChild(box);
    return;
  }

  /* ================
   * 1. Helpers
   * ================ */
  const SVGNS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);

  function sv(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function hel(tag, attrs, text, parent) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') e.className = v;
        else e.setAttribute(k, v === true ? '' : String(v));
      }
    }
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  // DOM writes only when the value changes.
  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function setHTML(el, html) { if (el && el._html !== html) { el._html = html; el.innerHTML = html; } }
  function setAttr(el, k, v) { v = String(v); if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); }
  function setClass(el, c) { if (el && el.getAttribute('class') !== c) el.setAttribute('class', c); }
  function setHidden(el, hide) {
    if (!el) return;
    hide = !!hide;
    if (el instanceof HTMLElement) { if (el.hidden !== hide) el.hidden = hide; }
    else if (hide) { if (!el.hasAttribute('hidden')) el.setAttribute('hidden', ''); }
    else if (el.hasAttribute('hidden')) el.removeAttribute('hidden');
  }
  function setDisabled(el, dis) { if (el && el.disabled !== !!dis) el.disabled = !!dis; }
  function bodyClass(name, on) { document.body.classList.toggle(name, !!on); }
  function focusEl(el) { if (el && typeof el.focus === 'function') { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } }
  // (package 12, final review) Focus that a keyboard put there (:focus-visible), not a pointer's; where the selector is
  // unknown, any focus.
  function keyFocus(el) { try { return !!el && el.matches(':focus-visible'); } catch (e) { return !!el; } }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const clamp01 = (x) => clamp(x, 0, 1);
  const f1 = (v) => Math.round(v * 10) / 10;
  const r2 = (v) => Math.round(v * 100) / 100;
  const cap1 = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const MINUS = '−';

  const fmtCount = (x) => ZSim.fmtCount(Math.max(0, +x || 0));
  const fmtPop = (x) => ZSim.fmtPop(Math.max(0, +x || 0));
  function fmtPct(f, digits) {
    if (digits == null) digits = 1;
    if (!isFinite(f)) return '–';
    const p = f * 100;
    if (p <= 0) return '0%';
    if (p >= 100) return '100%';
    if (digits === 0) return (p > 99 ? '>99' : p < 1 ? '<1' : String(Math.round(p))) + '%';
    if (p < 0.1) return '<0.1%';
    return (p > 99.9 ? '>99.9' : p.toFixed(digits)) + '%';
  }
  // Fog of war's board: reported shares stay small for most of a run, so below 1% (and, for what is left, above 99%)
  // they keep two significant figures where the whole-percent format would read "<1%" on every row.
  function fmtPctFog(f, left) {
    if (!isFinite(f)) return '–';
    const q = (left ? 1 - f : f) * 100;
    if (!(q > 0) || q >= 1) return fmtPct(f, 0);
    if (q < 1e-5) return left ? '>99.99999%' : '<0.00001%';
    const d = 1 - Math.floor(Math.log10(q));
    return (left ? (100 - q).toFixed(d) : q.toFixed(d)).replace(/\.?0+$/, '') + '%';
  }
  // Package 14 (DM-12, FW-14): the board's share below 0.1%, as people per million, in place of long decimals ('' from 0.1%).
  function fmtPerM(f) {
    if (!(f > 0) || f >= 0.001) return '';
    const n = f * 1e6;
    return `${n < 1 ? '<1' : Math.min(999, Math.round(n))} per million`;
  }
  // (pathogen mode, R-T round 5 SHOULD: the table's share column keeps the board's two significant figures below 1%, where
  // "<0.1%" on almost every reached country compared nothing; from 1% up one decimal, as before)
  const pgTablePct = (f) => (f > 0 && f < 0.01 ? fmtPctFog(f, false) : fmtPct(f, 1));
  const fmtDelta = (x) => (x < 0 ? MINUS : '+') + fmtCount(Math.abs(x));
  // (pathogen mode, R-T round 4 SHOULD: a change that rounds to nobody reads "0", never "−0" or "+0"; zombie mode keeps
  // fmtDelta)
  const fmtDeltaPg = (x) => (Math.abs(x) < 0.5 ? '0' : fmtDelta(x));
  // Big tile numbers: always 3 significant figures, trailing zeros kept ("8.00B", "39.2M", "811K"),
  // so the value never changes width as it counts. ZSim.fmtCount stays as it is for everything else.
  const TILE_UNITS = ['', 'K', 'M', 'B', 'T'];
  function fmtTile(x) {
    x = Math.max(0, +x || 0);
    if (x < 999.5) return String(Math.round(x));
    let u = 0;
    while (x >= 999.5 && u < TILE_UNITS.length - 1) { x /= 1000; u++; }
    for (;;) {
      const s = x.toFixed(x >= 99.95 ? 0 : x >= 9.995 ? 1 : 2);
      if (+s < 1000 || u === TILE_UNITS.length - 1) return s + TILE_UNITS[u];
      x /= 1000; u++;
    }
  }
  // Log-scale helpers for the "active zombies" overlay lines (ticks at 1, 1K, 1M, 1B).
  const LOG_TICKS = [[0, '1'], [3, '1K'], [6, '1M'], [9, '1B']];
  const log10p = (v) => (v >= 1 ? Math.log10(v) : 0);

  function throttle(fn, ms) {
    let last = -1e9, timer = 0;
    function runIt() { timer = 0; last = performance.now(); fn(); }
    return function (force) {
      if (force === true) { if (timer) { clearTimeout(timer); timer = 0; } runIt(); return; }
      const now = performance.now();
      if (now - last >= ms) { if (timer) { clearTimeout(timer); timer = 0; } runIt(); }
      else if (!timer) timer = setTimeout(runIt, ms - (now - last));
    };
  }

  // Package 12 (plan §3.5, K5): a storage key in this output. In the offline file zed.<name> becomes <prefix><name>
  // (zed-offline-12.<name>), because every local HTML file of a browser profile shares one file:// store; the fragment's
  // keys are unchanged.
  const skey = (k) => (OFFLINE && /^zed\./.test(k) ? ZB.prefix + k.slice(4) : k);
  // Sandboxed storage: every access may throw. Package 12: every storage access of the page goes through here, by skey
  // (N-2); put and remove are the saved exercise's (put says whether the write took).
  const store = {
    get(k) { try { return window.localStorage.getItem(skey(k)); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(skey(k), v); } catch (e) { /* sandboxed */ } },
    put(k, v) { try { window.localStorage.setItem(skey(k), v); return true; } catch (e) { return false; } },
    remove(k) { try { window.localStorage.removeItem(skey(k)); } catch (e) { /* blocked */ } },
  };

  function mq(q) {
    try { return window.matchMedia(q); } catch (e) { return { matches: false, addEventListener() {} }; }
  }
  const MQ = {
    reduced: mq('(prefers-reduced-motion: reduce)'),
    phone: mq('(max-width: 699px)'),
    desktop: mq('(min-width: 1100px)'),
    dark: mq('(prefers-color-scheme: dark)'),
  };
  const reduced = () => !!MQ.reduced.matches;
  const isPhone = () => !!MQ.phone.matches;
  const isDesktop = () => !!MQ.desktop.matches;
  function onMQ(m, fn) {
    if (m.addEventListener) m.addEventListener('change', fn);
    else if (m.addListener) m.addListener(fn);
  }

  const randSeed = () => (Math.floor(Math.random() * 0xfffffffe) + 1) >>> 0;
  const seedStr = (s) => (s >>> 0).toString(36).toUpperCase();
  function parseSeed(str) {
    const t = String(str || '').trim();
    if (!/^[0-9a-z]{1,7}$/i.test(t)) return null;
    const v = parseInt(t, 36);
    return v >= 0 && v <= 0xffffffff ? v >>> 0 : null;
  }

  // Indices of days to plot: every day, or a stride when there are more days than pixels.
  function sampleIdx(len, maxPts) {
    const out = [];
    if (len <= maxPts) { for (let d = 0; d < len; d++) out.push(d); return out; }
    const stride = Math.ceil(len / maxPts);
    for (let d = 0; d < len; d += stride) out.push(d);
    if (out[out.length - 1] !== len - 1) out.push(len - 1);
    return out;
  }

  /* ================
   * 2. Constants
   * ================ */
  const ST = ZSim.STATUS;
  const FLAG = ZSim.FLAG;
  const STATUS_KEYS = ['clean', 'hidden', 'detected', 'lockdown', 'collapsed', 'fallen', 'cleared', 'uninhabited'];
  const STATUS_LABEL = ZSim.STATUS_LABEL;
  const VIA = ZSim.VIA || ['none', 'origin', 'air', 'land', 'link', 'sea'];
  // Realism package 3 (SPEC §5): every new read is guarded, so the page still runs on the v4 engine.
  const DENY = (ZSim.FLAG && ZSim.FLAG.DENYING) || 0;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SPEED_DPS = [0, 2, 5, 15];
  // Lon/lat boxes for the region chips. Each continent fits the 2.1:1 plate closely enough
  // to zoom at least 1.7x on its populated land (the old three-way split topped out at 1.1-1.3x).
  const REGION_BOX = {
    'n-america': [[-168, 7], [-52, 72]],
    's-america': [[-92, -56], [-34, 13]],
    europe: [[-25, 34], [45, 71]],
    africa: [[-18, -35], [52, 37]],
    asia: [[26, -11], [150, 56]],
    // East past the antimeridian to 170° W and north to 12° N: Kiribati, the Marshall Islands, Micronesia, Samoa
    // and Tonga are inside. The projection's cut lies at 169° W, so the box stays contiguous on the plate.
    oceania: [[110, -48], [190, 12]],
  };
  // Countries whose names take "the" in running text (tables, chips and lists keep the bare name).
  // Only a fallback: ZSim.nameOf (with ZDATA's `the` flag per country) is the authority when present.
  const THE_NAMES = new Set(['Bahamas', 'Central African Republic', 'Democratic Republic of the Congo', 'Dominican Republic',
    'Falkland Islands', 'French Southern and Antarctic Lands', 'Gambia', 'Netherlands', 'Philippines', 'Republic of the Congo',
    'Solomon Islands', 'United Arab Emirates', 'United Kingdom', 'United States']);
  // Dispatches of the same type on the same day (all below priority 60) fold into one line.
  const GROUP_TEXT = {
    borderClosed: (n) => `${n} countries seal their borders`,
    airClosed: (n) => `${n} countries ground all flights`,
    lockdown: (n) => `Martial law declared in ${n} countries`,
    detected: (n) => `${n} countries confirm their first cases`,
    arrival: (n) => `Infection reaches ${n} more countries`,
    reinfected: (n) => `Infection returns to ${n} countries`,
    cleared: (n) => `${n} countries declare themselves zombie-free`,
    fizzled: (n) => `Unnoticed outbreaks burn out in ${n} countries`,
    collapse: (n) => `Contact lost with ${n} governments`,
    rebuilt: (n) => `${n} countries restore order`,
    fallen: (n) => `${n} countries fall`,
    // Zombie flights fold by what happened on the tarmac: zombies got through, or crews held them all.
    zombieFlight: (n) => `Flights land with zombies aboard in ${n} countries`,
    zombieFlightHeld: (n) => `Airport crews hold zombies on flights into ${n} countries`,
    // An arrival or a detection that a same-day zombie flight was folded into (zfMerge below).
    arrivalZ: (n) => `Zombies fly into ${n} more countries`,
    detectedZ: (n) => `${n} countries confirm their first cases as zombies walk off flights`,
    // Realism package 2 (SPEC §5): fear, hiding and learning.
    fear: (n) => `Streets empty in ${n} countries`,
    hideout: (n) => `Survivors hold out in hiding in ${n} fallen countries`,
    reemerged: (n) => `Survivors come out of hiding in ${n} countries`,
    learned: (n) => `Fighters in ${n} countries have learned how to put the dead down`,
    // Realism package 3 (SPEC §5.6): cover-ups, refugee boats, leaks and imported cases.
    coverup: (n) => `Officials in ${n} countries deny reports of attacks`,
    exodus: (n) => `Refugee boats put out from ${n} countries`,
    detectedLeak: (n) => `Leaked videos force ${n} governments to admit their outbreaks`,
    detectedLeakZ: (n) => `${n} governments admit their outbreaks as zombies walk off flights`,
    detectedImp: (n) => `${n} countries confirm imported cases`,
    clearedDenied: (n) => `${n} countries end outbreaks they never admitted`,
    // Package 4 (SPEC §5.6): sub-national regions (only those with pri ≥ 25 reach the feed). Members are named
    // "{Region}, {Country}" with the bare country name, the address form of the engine's own texts.
    regionReached: (n) => `Infection reaches ${n} more regions`,
    regionFallen: (n) => `${n} regions fall`,
  };
  // Region events (package 4): their data.region is the global region index.
  const REGION_EVENTS = new Set(['regionReached', 'regionFallen', 'lastRegion']);
  const isRegionEv = (e) => !!(e && REGION_EVENTS.has(e.type));
  // Dispatches below this priority stay in the country panel's regional history only (SPEC §5.6, "Feed").
  const REGION_FEED_PRI = 25;
  // A zombie flight whose zombies were all held on the tarmac (fewer than half a zombie got past).
  const zfHeld = (e) => !!(e.data && (+e.data.zombies || 0) - (+e.data.contained || 0) < 0.5);
  // The group a dispatch folds into: its type, with held zombie flights apart from those that got through, and
  // arrivals or detections that carry a same-day zombie flight apart from plain ones.
  // A leaked announcement folds only with other leaks (a flight's apart from a video's), an imported case with other
  // imported cases, and an outbreak that ended unadmitted with others like it. Sea arrivals fold with the day's arrivals.
  const groupType = (e) => {
    if (e.type === 'zombieFlight') return zfHeld(e) ? 'zombieFlightHeld' : 'zombieFlight';
    if ((e.type === 'arrival' || e.type === 'detected') && zfHost(e)) return e.type + 'Z';
    const d = e.data;
    if (e.type === 'detected' && d) {
      if (d.leak) return d.flight ? 'detectedLeakZ' : 'detectedLeak';
      if (d.imported) return 'detectedImp';
    }
    if (e.type === 'cleared' && d && d.denied) return 'clearedDenied';
    return e.type;
  };
  // Package 11: a pathogen run words six of the groups its own way (and folds its lifted orders); R-T round 5: groundings
  // cut most flights, never all of them, and (SHOULD) in fog a return of infection says its figures follow.
  const PG_GROUP = { lockdown: 'feed.lockdown', cleared: 'feed.cleared', coverup: 'feed.coverup', detectedLeak: 'feed.detectedLeak', lifted: 'feed.lifted', airClosed: 'feed.airClosed' };
  // (package 14, FW-5: zombie-mode fog words a return of infection as disease mode does, inside an exercise too, whose own
  // news has FW-5's words from stage 3: plan 5.4, stage 2's second rulings)
  const groupText = (gt) => (gt === 'reinfected' && fogActive() ? (n) => T('feed.reinfectedFog', { n }) : pg() && PG_GROUP[gt] ? (n) => T(PG_GROUP[gt], { n }) : GROUP_TEXT[gt]);
  const groupable = (e) => !!(e.key && prio(e) < 60 && groupText(groupType(e)));
  // The dispatch feed takes region dispatches of priority 25 and up (a region of 10M+ reached, 20M+ fallen, a last free
  // region); the others appear in the country panel's regional history (SPEC §5.6).
  const inFeed = (e) => !isRegionEv(e) || prio(e) >= REGION_FEED_PRI;
  const POLICY_HELP = [
    'Lax: no government closes anything on news alone. Borders are sealed only under martial law, and airports shut when a government collapses.',
    'Measured: flights close once cases are confirmed, borders when a neighbour confirms.',
    'Aggressive: also closes when a top air partner confirms cases, with tighter airport screening.',
    'Fortress: every country closes everything after the global alert.',
  ];
  // Internal cordons: when the selected level acts, after the lever's own help text (SPEC §2.7.6).
  const CORDON_HELP = [
    'Off: no district is sealed.',
    'Hot zones: only where martial law has been declared.',
    "Nationwide: from a country's first confirmed case.",
  ];
  // FALLEN: fewer than 1 in 10 people left in the open, hiders apart (realism package 2); 1 in 100 before it.
  const KC = ZSim.CONSTANTS || {};
  const HIDERS = 'HIDE_RATE' in KC;
  const FALL_LINE = `fewer than 1 in ${Math.round(1 / (+KC.FALL_FRAC || 0.01))} people are left${HIDERS ? ' in the open' : ''}`;
  const META = ZSim.PARAM_META;
  const META_BY_KEY = {};
  META.forEach((m) => { META_BY_KEY[m.key] = m; });
  const STRAIN_META = META.filter((m) => m.group === 'strain');
  const RESPONSE_META = META.filter((m) => m.group === 'response');
  // Package 11 (pathogen mode, SPEC §5.11): an illustrative disease on the same world, offered when the engine has
  // ZSim.PATHOGEN and the page its keyed strings (window.ZTerms, src/terms.js). MODE is the mode of the run on screen
  // (a zombie run never carries `model`); every pathogen surface reads T(), every zombie surface keeps its own literal.
  const ZT = window.ZTerms && typeof window.ZTerms.t === 'function' ? window.ZTerms : null;
  const PGE = ZSim.PATHOGEN && ZT && typeof ZSim.PATHOGEN.encode === 'function' ? ZSim.PATHOGEN : null;
  const PGM = {};
  if (PGE) PGE.PARAM_META.forEach((m) => { PGM[m.key] = m; });
  const DIS_META = PGE ? PGE.PARAM_META.filter((m) => m.group === 'disease') : [];
  const PRESP_META = PGE ? PGE.PARAM_META.filter((m) => m.group === 'response') : [];
  const PGK = PGE ? PGE.CONSTANTS : {};
  let MODE = 'zombie';
  const pg = () => MODE === 'pathogen';
  const PGMODE = 'pathogen', T = (k, p) => ZT.t(PGMODE, k, p);
  const isPgParams = (p) => !!(PGE && p && (p.model === 'pathogen' || p.R0 != null));
  const isPgMeta = (m) => !!(m && PGM[m.key] === m);
  // A disease setting's label as the page shows it (R-T step 9, round 4: the engine's "Severe or hospitalised per
  // infection" is an admission share in the model; src/sim.js is frozen, so the page words it).
  const pgLabel = (m) => (isPgMeta(m) && m.key === 'ihr' ? T('label.ihr') : m.label);
  // The mode's response levers and a parameter's meta (the run on screen's mode).
  const respMeta = () => (pg() ? PRESP_META : RESPONSE_META);
  const metaOf = (k) => (pg() && PGM[k]) || META_BY_KEY[k];
  const stLabel = (st) => (pg() ? PGE.STATUS_LABEL : STATUS_LABEL)[st];

  const SVG_ICON = (inner) => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">${inner}</svg>`;
  const ICON = {
    play: SVG_ICON('<path d="M4 2.2v11.6L13.4 8z"/>'),
    pause: SVG_ICON('<path d="M3.5 2.5h3.2v11H3.5zM9.3 2.5h3.2v11H9.3z"/>'),
    step: SVG_ICON('<path d="M2.5 2.5v11L10 8z"/><path d="M11 2.5h2.5v11H11z"/>'),
    system: SVG_ICON('<path d="M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zm0 1.6v9.8a4.9 4.9 0 0 0 0-9.8z" fill-rule="evenodd"/>'),
    light: SVG_ICON('<circle cx="8" cy="8" r="3.1"/><path d="M7.3 0.8h1.4v2.2H7.3zM7.3 13h1.4v2.2H7.3zM0.8 7.3h2.2v1.4H0.8zM13 7.3h2.2v1.4H13zM2.4 3.4l1-1 1.6 1.6-1 1zM11 12l1-1 1.6 1.6-1 1zM2.4 12.6l1.6-1.6 1 1-1.6 1.6zM11 4l1.6-1.6 1 1L12 5z"/>'),
    dark: SVG_ICON('<path d="M13.6 10.4A6.2 6.2 0 0 1 5.6 2.4a6.2 6.2 0 1 0 8 8z"/>'),
  };
  const GLYPH = {
    origin: '<circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="2.1"/>',
    air: '<path d="M8.7 1.3c.4.4.5 1.2.5 2.1v3l5.3 3.1v1.6l-5.3-1.6v3l1.6 1.2v1.1L8 14.1l-2.8.7v-1.1l1.6-1.2v-3l-5.3 1.6V9.5l5.3-3.1v-3c0-.9.1-1.7.5-2.1.4-.4 1-.4 1.4 0z"/>',
    land: '<ellipse cx="5" cy="4.6" rx="2" ry="3"/><circle cx="5" cy="9.4" r="1.3"/><ellipse cx="11" cy="8.6" rx="2" ry="3"/><circle cx="11" cy="13.4" r="1.3"/>',
    link: '<path d="M6.4 9.6l3.2-3.2M5.2 7.4L3.7 8.9a2.4 2.4 0 0 0 3.4 3.4l1.5-1.5M10.8 8.6l1.5-1.5a2.4 2.4 0 0 0-3.4-3.4L7.4 5.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    // A boat on a wave: a sea route (realism package 3).
    sea: '<path d="M3 9.2h10l-1.6 2.6H4.6z"/><path d="M7.4 2.4v6.2H4.2z"/><path d="M1.5 14c1.1 0 1.1-.9 2.2-.9s1.1.9 2.2.9 1.1-.9 2.2-.9 1.1.9 2.2.9 1.1-.9 2.2-.9 1.1.9 2.2.9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
  };
  const glyph = (k) => `<svg class="glyph glyph-${k}" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">${GLYPH[k]}</svg>`;
  // Route steps (package 7), on the end card and in the panel: the glyph of a VIA name (the first step is the origin),
  // and a chip that is a button opening its country ('link'), or the open country itself ('current').
  const stepGlyph = (via, k) => (via === 'origin' || k === 0 ? 'origin' : via === 'land' || via === 'link' || via === 'sea' ? via : 'air');
  const STEP_HOW = { origin: 'Patient zero', air: 'by air', land: 'over land', sea: 'by ferry or boat', link: 'by fixed link' };
  function chainStepHTML(key, day, g, mode) {
    const how = g === 'origin' && exSeeded(world.indexOf(key)) ? esc(xt('origin.seeded', { day })) : g === 'origin' && pg() ? T('route.origin') : STEP_HOW[g];
    const chip = `${glyph(g)}<span><span class="sr-only">${how}: </span>${esc(nameOfKey(key))} · D${day}</span>`;
    return mode === 'link' ? `<li class="chain-step"><button type="button" class="chain-link" data-key="${key}">${chip}</button></li>`
      : `<li class="chain-step" aria-current="true">${chip}</li>`;
  }

  /* ================
   * 3. App state
   * ================ */
  let world = null;        // ZSim world
  let sim = null;          // live simulation
  let run = null;          // {pz, pzIdx, params0, seed, seedCount, demo}
  let N = 0;               // country count
  let pop0 = null;         // Float64Array, 0 for uninhabited
  // Int32Array per country: air routes in + out; and what a "seal borders" order acts on: land borders, fixed links
  // and sea routes (realism package 3, SPEC §5.4: `sealDeg`, the old `landDeg` plus the sea routes).
  let airDeg = null, sealDeg = null;
  let scrubDay = null;     // null = live
  let playing = false;
  let speed = 2;
  let acc = 0;             // accumulated fractional days
  let demoMode = false;
  let selIdx = -1, hoverIdx = -1, boardHoverIdx = -1;
  let metricHumans = false;
  let tableOn = false;
  let region = 'world';
  let ghosts = [];         // [{text, note, P, fromDay, humans, endDay}]; text(pct), the label around the figure at the line's end
  let evCursor = 0;        // sim.events already handled
  let fxDay = 0;           // last sim day whose flights were harvested
  let endShownFor = null;  // the sim whose end card was shown
  // Fog of war (package 6, SPEC §5.9): a viewing mode, off by default, showing only what governments report. The
  // observer (window.ZOfficial) follows every live run, so fog can be switched on at any time. on: the viewer's choice
  // (zed.fog); obs: this run's observer (null once detached); sim: its run; failed: the observer threw (fog is off and
  // unavailable for this run); everOn: fog was on during this run (the end card reveals); trueMap: "Show the true map".
  const fog = { on: false, obs: null, sim: null, failed: false, everOn: false, trueMap: false, failMsg: '' };

  const viewDay = () => (!sim ? 0 : scrubDay == null ? sim.day : scrubDay);
  const scrubbing = () => scrubDay != null;
  // Bare names, for headings, labels, tables, chips and lists ("United States").
  const nameOf = (i) => (i >= 0 && world.countries[i] ? world.countries[i].name : '');
  const nameOfKey = (k) => nameOf(world.indexOf(k));
  const keyOf = (i) => world.countries[i].key;
  // Running-text names come from ZSim.nameOf: "the United States" mid-sentence, "The United States"
  // at the start. Until an engine without it is gone, a local list stands in.
  const zName = typeof ZSim.nameOf === 'function'
    ? (i, opts) => (i >= 0 ? ZSim.nameOf(world, i, opts) : '')
    : (i, opts) => {
      const c = i >= 0 ? world.countries[i] : null;
      if (!c) return '';
      const s = (!opts || opts.article !== false) && (c.the === true || THE_NAMES.has(c.name)) ? 'the ' + c.name : c.name;
      return opts && opts.cap ? cap1(s) : s;
    };
  const nameIn = (i) => zName(i);
  const nameStart = (i) => zName(i, { cap: true });

  /* Sub-national regions (package 4, SPEC-HISTORY §12). Every read is guarded (world.nR || 0, sim.hist.rO || null,
   * sim.rstate || null), so the page still runs on the v5 engine. Region r is global (world.r* arrays); a
   * country's regions are rFirst[i] … rFirst[i+1] − 1, most populous first; "index within the country" is
   * r − rFirst[i] (the setup select and Z3 codes). Visible text says "region" for these only; continents are
   * "continents", and every element that shows region text carries data-regional (SPEC §5.3, U4-7). */
  let NR = 0;
  const isSplit = (i) => !!(NR && i >= 0 && world.split && world.split[i] === 1);
  const rFirstOf = (i) => (isSplit(i) ? world.rFirst[i] : 0);
  const rEndOf = (i) => (isSplit(i) ? world.rFirst[i + 1] : 0);
  const rCount = (i) => rEndOf(i) - rFirstOf(i);
  // Patient zero's default region in country i, as an index within the country: the region holding the country's
  // busiest airport (ZSim.defaultRegion, the approved fix of item 3, SPEC Appendix A3); 0 for a one-pool country and on an
  // engine without it (where region 0, the most populous, was the default).
  function defRegion(i) {
    if (!isSplit(i)) return 0;
    let k = 0;
    try { k = typeof ZSim.defaultRegion === 'function' ? +ZSim.defaultRegion(world, i) : 0; } catch (e) { k = 0; }
    return Number.isInteger(k) && k >= 0 && k < rCount(i) ? k : 0;
  }
  // The start region of a run in country i, as an index within it: `region` when it names one of the country's
  // regions, else the default (defRegion); 0 for a one-pool country.
  function startRegion(i, region) {
    if (!isSplit(i)) return 0;
    return Number.isInteger(region) && region >= 0 && region < rCount(i) ? region : defRegion(i);
  }
  const rName = (r) => (r >= 0 && world.rName ? String(world.rName[r]) : '');
  // In running text: "the Northeast" mid-sentence, "The Urals" at the start (ZSim.regionNameOf; the plain name on an
  // engine without it).
  const rNameIn = (r) => (typeof ZSim.regionNameOf === 'function' ? ZSim.regionNameOf(world, r) : rName(r));
  const rNameStart = (r) => (typeof ZSim.regionNameOf === 'function' ? ZSim.regionNameOf(world, r, { cap: true }) : rName(r));
  const rCountryOf = (r) => (r >= 0 && world.rCountry ? world.rCountry[r] : -1);
  // "Sichuan, China": the address form the engine's region dispatches use (bare country name).
  const rAddress = (r) => `${rName(r)}, ${nameOf(rCountryOf(r))}`;
  const REG_OVERRUN = +KC.REG_OVERRUN || 0.5;
  // The live sim keeps regions (not the hidden `regions: false` hook, not a v5 engine).
  const regOn = (s) => { s = s || sim; return !!(NR && s && s.rFirstDay && (!s.params || s.params.regions !== false)); };
  const RG_PHASE = ['Untouched', 'Infected', 'Overrun', 'Fallen'];
  // The article alone ("the " / "The " / ""), for a sentence that links the bare name.
  function articleOf(i, cap) {
    const full = zName(i, cap ? { cap: true } : null), bare = nameOf(i);
    return full.length > bare.length && full.endsWith(bare) ? full.slice(0, full.length - bare.length) : '';
  }

  // Per-country arrays for the view day (live day included), cached per render.
  let vcache = { sim: null, day: -1, simDay: -1, v: null };
  function viewData() {
    // The single switch point to the official view (fog of war, SPEC §5.9).
    if (fogActive()) { const ov = officialView(); if (ov) return ov; }
    const d = viewDay();
    if (vcache.sim === sim && vcache.day === d && vcache.simDay === sim.day) return vcache.v;
    let v = sim.hist ? sim.dayView(d) : null;
    if (!v) {
      const s = sim.state, E = new Float64Array(N), D = new Float64Array(N);
      for (let i = 0; i < N; i++) { E[i] = s.E1[i] + s.E2[i]; D[i] = s.C[i] + s.X[i]; }
      v = { S: s.S, E, Z: s.Z, D, status: s.status, flags: s.flags, R: s.R || null };
    }
    vcache = { sim, day: d, simDay: sim.day, v };
    return v;
  }
  // Survivors in hiding (realism package 2, SPEC §5): R per country on the view day, 0 on an engine without it.
  // Hiders are humans everywhere: the map's humans metric, tooltips, the panel, the leaderboard and the table.
  const hiddenOf = (i, v) => (v.R ? +v.R[i] || 0 : 0);
  const humansOf = (i, v) => v.S[i] + v.E[i] + hiddenOf(i, v);
  // Package 11: people ever infected in country i on the view (pop0 − S − R, R being the people outside the chains of
  // spread), or in fog its reported cases. R-T step 9, round 4: the per-day history keeps S and R as Float32, whose spacing
  // in a country of 233M is 16, so an untouched country read "Infections acquired here 8" (rounding, not infections): a
  // country nothing has reached has none; on the live day the figure is the live state's (Float64, exact). R-T round 2:
  // reading every residue within the Float32 rounding of an earlier day's row as none set reached countries to 0 (SARS-like
  // from China scrubbed back to day 14: "Infections acquired here 0" in China beside "Infected so far 39"), so the page
  // keeps the live state's Float64 figure per country and day for every disease run it steps (pgNote: stepLive, the
  // run's day 0, and the exercise's runs through exNote) and reads it on an earlier day. Day 0 of a run the page did not
  // begin (an exercise's, built before the page adopts it) is the people infected there: nobody has travelled yet.
  const pgRec = new WeakMap();
  function pgNote(s) {
    if (!s || !s.hist || !s.state || !isPgParams(s.params)) return;
    const T = (+s.params.maxDays || 730) + 1, d = s.day;
    if (!(d >= 0 && d < T)) return;
    let r = pgRec.get(s);
    if (!r) { r = { v: new Float64Array(T * N), has: new Uint8Array(T) }; pgRec.set(s, r); }
    const S = s.state.S, R = s.state.R, o = d * N;
    for (let i = 0; i < N; i++) r.v[o + i] = pop0[i] ? Math.max(0, pop0[i] - S[i] - (R ? +R[i] || 0 : 0)) : 0;
    r.has[d] = 1;
  }
  const pgEver = (i, v) => {
    if (v.official) return v.cases[i];
    if (v.status[i] === ST.CLEAN) return 0;
    const live = sim && !scrubbing() && sim.state && sim.state.S instanceof Float64Array ? sim.state : null;
    if (live) return Math.max(0, pop0[i] - live.S[i] - (live.R ? +live.R[i] || 0 : 0));
    const d = viewDay(), r = sim ? pgRec.get(sim) : null;
    if (r && r.has[d]) return r.v[d * N + i];
    if (d === 0) { const q = sim && sim.pathogenView ? sim.pathogenView(0) : null; return v.E[i] + v.Z[i] + v.D[i] + (q ? q.Q[i] : 0); }
    return Math.max(0, pop0[i] - v.S[i] - hiddenOf(i, v));
  };
  // (R-T round 2, SHOULD: a figure that rounds to nobody reads "0 · 0%", never "0 · <0.1%" beside it)
  const pgCountPct = (x, p) => `${fmtCount(x)} · ${fmtPct(x >= 0.5 && p > 0 ? x / p : 0, 1)}`;
  // (R-T round 4: the share pgCountPct prints, unsnapped: the table's share column, as the board and the panel read it)
  const pgEverShare = (i, v) => { const ev = pgEver(i, v); return ev >= 0.5 && pop0[i] > 0 ? ev / pop0[i] : 0; };

  // Per-region zombies (Z) and people in the open (O = S + E1 + E2) on the view day: the history rows
  // (sim.hist.rZ / rO, via regionView), or the live region state. Null without regions.
  let rvcache = { sim: null, day: -1, simDay: -1, v: null };
  function regionData() {
    // The second switch point: no region figures in fog (they would be the truth); region surfaces use the reported
    // phases instead (fogPhase).
    if (!regOn() || fogActive()) return null;
    const d = viewDay();
    if (rvcache.sim === sim && rvcache.day === d && rvcache.simDay === sim.day) return rvcache.v;
    let v = sim.hist && sim.hist.rO && typeof sim.regionView === 'function' ? sim.regionView(d) : null;
    if (!v) {
      const rs = sim.rstate || null;
      if (!rs) return null;
      const O = new Float64Array(NR), Z = new Float64Array(NR);
      for (let r = 0; r < NR; r++) { O[r] = rs.S[r] + rs.E1[r] + rs.E2[r]; Z[r] = rs.Z[r]; }
      v = { O, Z };
    }
    rvcache = { sim, day: d, simDay: sim.day, v };
    return v;
  }
  // A region's phase on day d, from the engine's stamps (first day reached, overrun, fallen): 0 untouched, 1 infected,
  // 2 overrun (fewer than REG_OVERRUN of its people in the open), 3 fallen (fewer than FALL_FRAC).
  function rPhase(r, d) {
    const f = sim.rFallDay[r], o = sim.rOverDay[r], a = sim.rFirstDay[r];
    if (f >= 0 && f <= d) return 3;
    if (o >= 0 && o <= d) return 2;
    if (a >= 0 && a <= d) return 1;
    return 0;
  }
  // The last free region of country i on the view day (the engine's lastRegion rule on that day's state): in a split
  // country with 3+ regions, exactly one region of 100,000+ people not overrun and at least one overrun; else −1.
  function lastFree(i, rv) {
    // (pathogen mode: no region is overrun, so none is the last free one)
    if (!rv || !isSplit(i) || rCount(i) < 3 || pg()) return -1;
    const st = viewData().status[i];
    if (st < ST.HIDDEN || st > ST.FALLEN) return -1;
    let free = 0, fr = -1, over = 0;
    for (let r = rFirstOf(i); r < rEndOf(i); r++) {
      const p = world.rPop0[r];
      if (rv.O[r] < REG_OVERRUN * p) over++;
      else if (p >= 1e5) { free++; fr = r; }
    }
    return free === 1 && over >= 1 ? fr : -1;
  }
  // Region r's share of its people in the open on the view day d. The history stores open people as Float32, so an
  // untouched region of 186 million reads 1 − 1e-8: an untouched region is exactly 1, and the noise above 1 − 1e-7 snaps
  // to 1, as leftFrac does for countries.
  function rOpenFrac(r, rv, d) {
    const fd = sim.rFirstDay[r];
    if (!(fd >= 0 && fd <= d)) return 1;
    const f = rv.O[r] / world.rPop0[r];
    return f > 1 - 1e-7 ? 1 : clamp01(f);
  }
  // Pathogen mode: region r's share of its people ill, recovered or dead on the view day, 1 − (O + R) / pop0 (O the people
  // not ill, incubating included; R the people outside the chains of spread, constant), 0 before the region is reached.
  function rPgFrac(r, rv, d) {
    const fd = sim.rFirstDay[r];
    if (!(fd >= 0 && fd <= d)) return 0;
    const R = sim.rstate && sim.rstate.R ? +sim.rstate.R[r] || 0 : 0, g = 1 - (rv.O[r] + R) / world.rPop0[r];
    return g < 1e-7 ? 0 : clamp01(g);
  }
  // Zombies walking between country i's regions on the view day: the country's zombies less its regions' (the walkers
  // count in the country's Z, in no region). Live without history: explain(key).walking.
  function walkersOf(i, rv) {
    if (!rv || !isSplit(i)) return 0;
    const h = sim.hist;
    let zr = 0;
    for (let r = rFirstOf(i); r < rEndOf(i); r++) zr += rv.Z[r];
    if (h && h.Z) return Math.max(0, h.Z[viewDay() * N + i] - zr);
    try { const x = sim.explain(keyOf(i)); return Math.max(0, +x.walking || 0); } catch (e) { return 0; }
  }

  /* ================
   * 3b. Fog of war: the observer, its guard and the official view (package 6, SPEC §5.9)
   * ================ */
  // The observer module (src/official.js), read at each run: without it the toggle stays hidden and nothing changes.
  const zOfficial = () => {
    const Z = window.ZOfficial;
    return Z && typeof Z === 'object' && typeof Z.observe === 'function' ? Z : null;
  };
  // Official statuses (ZOfficial.OSTATUS; these defaults are the frozen API's), their labels, their chips, and the
  // engine status each maps to so the map's classes work unchanged: NONE→CLEAN, OUTBREAK→DETECTED, LOCKDOWN→LOCKDOWN,
  // NODATA→COLLAPSED, FALLEN→FALLEN, CLEARED→CLEARED, UNINHABITED→UNINHABITED. The view never holds HIDDEN or DENYING.
  let OST = { NONE: 0, OUTBREAK: 1, LOCKDOWN: 2, NODATA: 3, FALLEN: 4, CLEARED: 5, UNINHABITED: 6 };
  let OST_LABEL = ['No reports', 'Outbreak', 'Martial law', 'No data', 'Fallen', 'Cleared', 'Uninhabited'];
  let OST_CHIP = [], OST_TO_ST = new Uint8Array(8);
  function fogCodes(Z) {
    if (Z && Z.OSTATUS && typeof Z.OSTATUS === 'object') OST = Object.assign({}, OST, Z.OSTATUS);
    if (Z && Array.isArray(Z.OSTATUS_LABEL)) OST_LABEL = Z.OSTATUS_LABEL.slice();
    OST_CHIP = []; OST_TO_ST = new Uint8Array(8);
    const pairs = [['NONE', ST.CLEAN, 'clean'], ['OUTBREAK', ST.DETECTED, 'detected'], ['LOCKDOWN', ST.LOCKDOWN, 'lockdown'], ['NODATA', ST.COLLAPSED, 'nodata'],
      ['FALLEN', ST.FALLEN, 'fallen'], ['CLEARED', ST.CLEARED, 'cleared'], ['UNINHABITED', ST.UNINHABITED, 'uninhabited']];
    for (const [k, st, chip] of pairs) { OST_TO_ST[OST[k]] = st; OST_CHIP[OST[k]] = chip; }
  }
  fogCodes(null);
  // An official status's label; in pathogen mode LOCKDOWN reads "Stay at home" (src/official.js is the zombie engine's own).
  const ostLabel = (o) => (pg() && o === OST.LOCKDOWN ? T('ost.lockdown') : OST_LABEL[o]);
  const FOG_UNAVAILABLE = 'Fog of war is unavailable for this run';
  const FOG_EMPTY = 'No government has reported a case yet.';
  const FOG_RESP = 'The effect of this change shows when the truth comes out.';
  // Fog is shown: chosen (or locked on by an exercise, package 10), an observer follows the live run, and "Show the true
  // map" was not pressed.
  const fogActive = () => !!((fog.on || ex.lock) && fog.obs && sim && fog.sim === sim && !fog.failed && !fog.trueMap);

  // Every page call into the observer goes through here (observe, sample, view, reports, reveal and the world series).
  // On any exception the observer is detached for the rest of the run, the view falls back to the truth, the fog
  // controls are disabled with a title saying why, #live says so once and one console.error is logged. Playback, the
  // frame loop and every fog-off surface go on exactly as without fog (SPEC §5.9).
  function fogCall(fn, fallback) {
    const o = fog.obs;
    if (!o) return fallback;
    try { return fn(o); } catch (e) { fogFail(e); return fallback; }
  }
  function fogFail(err) {
    if (fog.failed) return;
    const wasOn = fogActive();
    fog.failed = true;
    fog.obs = null;
    try { if (window.console) console.error('Zed Atlas: the official figures failed, so fog of war is off for this run.', err); } catch (e) { /* ignore */ }
    fog.failMsg = 'Fog of war is unavailable for this run: you see the true state.';
    // A run still starting (startRun's first days) says so once it is on screen.
    if (sim && fog.sim === sim) {
      // An exercise never falls back to the truth: the halt cover instead (package 10).
      if (ex.lock) { fog.failMsg = ''; exHalt(err); return; }
      fogSyncControls();
      if (wasOn) fogRefresh();
      announce(fog.failMsg);
      fog.failMsg = '';
    }
  }
  // A fresh observer for a new live run (before the demo's first days), sampled on the run's current day.
  function fogAttach(s) {
    Object.assign(fog, { obs: null, sim: s, failed: false, everOn: false, trueMap: false, failMsg: '' });
    const Z = zOfficial();
    if (!Z) return;
    try { fogCodes(Z); fog.obs = Z.observe(s); } catch (e) { fog.obs = null; fogFail(e); }
    fog.everOn = !!(fog.on && fog.obs);
  }
  // After every live step (stepLive): the observer samples the day just stepped.
  function fogSample(s) {
    if (fog.obs && fog.sim === s) fogCall((o) => o.sample());
  }
  const fogLast = () => fogCall((o) => o.lastDay, -1);
  // The world series (cases, deaths, active, humans, reporting, noData, knownFallen, knownFallenRule per day).
  const fogWorld = () => fogCall((o) => o.world, null);
  // No government has reported anything by day d.
  const fogNone = (d) => { const W = fogWorld(); return !!W && !(W.cases[d] > 0); };

  // The official view of a day, in viewData()'s shape: S humans, E 0, Z active, D deaths, R none, status mapped (above),
  // flags public only; plus the report's figures and dates per country (cases, asOf, pub) and the official status (ost).
  // Copied, so nothing the observer reuses can change under the page; cached per day like viewData().
  let ovc = { obs: null, day: -1, last: -2, v: null };
  let zeroN = null;
  function officialView(day) {
    const d = day == null ? viewDay() : day, o = fog.obs;
    if (!o) return null;
    const last = fogLast();
    if (ovc.obs === o && ovc.day === d && ovc.last === last && fog.obs) return ovc.v;
    const w = fogCall((ob) => ob.view(d), null);
    if (!w) return null;
    if (!zeroN || zeroN.length !== N) zeroN = new Float64Array(N);
    const v = { official: true, S: Float64Array.from(w.humans), E: zeroN, Z: Float64Array.from(w.active), D: Float64Array.from(w.deaths), R: null,
      status: new Uint8Array(N), flags: Uint8Array.from(w.flags), cases: Float64Array.from(w.cases), asOf: Int32Array.from(w.asOf),
      pub: Int32Array.from(w.pub), ost: Uint8Array.from(w.status) };
    for (let i = 0; i < N; i++) v.status[i] = OST_TO_ST[v.ost[i]];
    ovc = { obs: o, day: d, last, v };
    return v;
  }
  // A country has made its outbreak public by day d (the engine's announcement; once set it stays).
  const announcedBy = (i, d) => { const a = sim.state.announceDay; return !!a && i >= 0 && a[i] >= 0 && a[i] <= d; };
  // The first day of the current "no data" period of a country that is NODATA on day d: its government has been lost
  // (COLLAPSED) since then. Collapses are public (the "Contact lost" dispatch).
  function fogDownDay(i, d) {
    const h = sim.hist;
    if (!h || !h.status) return d;
    let t = d;
    while (t > 0 && h.status[(t - 1) * N + i] === ST.COLLAPSED) t--;
    return t;
  }
  // "As of day 120 (report of day 127)", "No data since day 90 · last report day 84" or "No reported cases".
  function fogAsOf(i, v, d) {
    const o = v.ost[i];
    if (o === OST.NONE || o === OST.UNINHABITED || v.pub[i] < 0) return 'No reported cases';
    if (o === OST.NODATA) return `No data since day ${fogDownDay(i, d)} · last report day ${v.pub[i]}`;
    return `As of day ${v.asOf[i]} (report of day ${v.pub[i]})`;
  }
  // (package 14, FW-1: a fallen country's last report, in the same words in the tooltip and the panel's top lines)
  const fogFinal = (i, v, d) => (v.ost[i] === OST.FALLEN && v.pub[i] >= 0 ? `Final report: day ${v.pub[i]} · contact lost day ${fogLost(i, d)}` : fogAsOf(i, v, d));
  // Package 14 (FW-1): the first day of the run of days, up to day d, on which the observer's public view
  // (obs.view(t)) showed country i as No data or Fallen; -1 if it did not on day d. Worked out day by day from the
  // views, never from the frames drawn or the truth; cached per observer and per run (startRun, the build helper).
  let fogLostC = null;
  function fogLost(i, d) {
    if (!fog.obs || i < 0) return -1;
    if (!fogLostC || fogLostC.o !== fog.obs) fogLostC = { o: fog.obs, t: -1, s: [] };
    const c = fogLostC, L = fogLast();
    while (c.t < L) {
      const v = fogCall((b) => b.view(c.t + 1), null);
      if (!v) break;
      const p = c.s[c.t], r = c.s[++c.t] = new Int16Array(N);
      for (let k = 0; k < N; k++) r[k] = v.status[k] === OST.NODATA || v.status[k] === OST.FALLEN ? (p && p[k] >= 0 ? p[k] : c.t) : -1;
    }
    const r = c.s[Math.min(d, c.t)];
    return r ? r[i] : -1;
  }
  // A region's reported phase: its phase on its country's latest data day (the engine's stamps), or −1 for a country
  // with no report (no dots, no rows).
  function fogPhase(r, v) {
    const i = rCountryOf(r), o = v.ost[i];
    return o === OST.NONE || o === OST.UNINHABITED || v.asOf[i] < 0 ? -1 : rPhase(r, v.asOf[i]);
  }
  // A country's reports (obs.reports: pub, asOf, cases, deaths, active, in order), cached until the observer moves on.
  let fogRep = { obs: null, last: -2, by: new Map() };
  function fogReports(i) {
    const o = fog.obs;
    if (!o || i < 0) return null;
    const last = fogLast();
    if (fogRep.obs !== o || fogRep.last !== last) fogRep = { obs: o, last, by: new Map() };
    let r = fogRep.by.get(i);
    if (r === undefined) { r = fogCall((ob) => ob.reports(keyOf(i)), null); fogRep.by.set(i, r); }
    return r;
  }
  // Country i's official figures per day 0..upto (the latest report published on or before each day).
  function fogCountrySeries(i, upto) {
    const len = Math.max(1, upto + 1), r = fogReports(i);
    const cases = new Float64Array(len), active = new Float64Array(len), deaths = new Float64Array(len);
    if (r && r.pub) {
      let k = -1;
      for (let t = 0; t < len; t++) {
        while (k + 1 < r.pub.length && r.pub[k + 1] <= t) k++;
        if (k >= 0) { cases[t] = r.cases[k]; active[t] = r.active[k]; deaths[t] = r.deaths[k]; }
      }
    }
    return { len, cases, active, deaths };
  }
  // The pure helpers of ZOfficial (lags and shares), guarded: a missing or failing helper reads as nothing.
  function fogHelper(fn) {
    const Z = zOfficial();
    if (!Z) return null;
    try { return fn(Z); } catch (e) { return null; }
  }

  /* Which dispatches are seen in fog (SPEC §5.9 "Which events are visible"): the player's own seeding, announcements
   * (without the lag or the denial they ended), public acts, and news of a country that had announced by then. Region
   * dispatches are released late, on the first publication day whose report covers them, without their source.
   * Generated milestones follow the reported zombie count. Deterministic, so scrubbing is safe. */
  const FOG_NEVER = new Set(['arrival', 'fizzled', 'coverup', 'hideout', 'milestone', 'hiding', 'crossover']);
  const FOG_IF_ANNOUNCED = new Set(['fallen', 'cleared', 'reinfected', 'reemerged', 'fear', 'learned']);
  const OFF_MILESTONES = [[1e3, '1 thousand'], [1e6, '1 million'], [1e8, '100 million'], [1e9, '1 billion']];
  // The first publication day of country i whose report covers day `day` (−1: not yet).
  function fogRelease(i, day) {
    const r = fogReports(i);
    if (!r || !r.pub) return -1;
    for (let k = 0; k < r.pub.length; k++) if (r.asOf[k] >= day) return r.pub[k];
    return -1;
  }
  let fogCopies = new WeakMap(), fogMiles = new Map();
  let fev = { sim: null, obs: null, n: -1, last: -2, list: [] };
  function fogEvents() {
    const o = fog.obs, last = fogLast(), hide = exHideOrigin();
    if (fev.sim === sim && fev.obs === o && fev.n === sim.events.length && fev.last === last && fev.hide === hide) return fev.list;
    const all = [];
    sim.events.forEach((e, k) => {
      // During an exercise the engine's `outbreak` dispatch (its seeding, a facilitator's imported cases) is never seen.
      if (FOG_NEVER.has(e.type) || (ex.lock && e.type === 'outbreak')) return;
      const i = e.key ? world.indexOf(e.key) : -1;
      if (isRegionEv(e)) {
        const p = i >= 0 ? fogRelease(i, e.day) : -1;
        // An exercise hiding the origin (D23): the regions a country's first report brings in are one batch, with no
        // dispatch of their own (the engine sends none for a country's first region, so that one would stand out).
        if (p < 0 || (hide && p === fogRelease(i, 0))) return;
        let c = fogCopies.get(e);
        if (!c || c.day !== p) {
          // "{Region}, {Country}: first cases reported": never the source, which only the truth knows.
          const text = e.type === 'regionReached' ? `${rAddress(+e.data.region)}: first cases reported` : e.text;
          c = { type: e.type, key: e.key, day: p, pri: e.pri, text, data: e.data, fogDay: e.day };
          fogCopies.set(e, c);
        }
        all.push({ ev: c, day: p, ord: 1e9 + k });
        return;
      }
      if (FOG_IF_ANNOUNCED.has(e.type) && !announcedBy(i, e.day)) return;
      all.push({ ev: e, day: e.day, ord: k });
    });
    const W = fogWorld();
    if (W && W.active) {
      let m = 0;
      for (let d = 0; d <= last && m < OFF_MILESTONES.length; d++) {
        while (m < OFF_MILESTONES.length && W.active[d] >= OFF_MILESTONES[m][0]) {
          const [thr, label] = OFF_MILESTONES[m++], id = thr + ':' + d + (pg() ? 'p' : '');
          let e = fogMiles.get(id);
          if (!e) { e = { type: 'officialMilestone', key: null, day: d, pri: 60, text: pg() ? T('fog.milestone', { label }) : `Reported zombie count passes ${label}`, data: { threshold: thr } }; fogMiles.set(id, e); }
          all.push({ ev: e, day: d, ord: 2e9 + m });
        }
      }
    }
    all.sort((a, b) => (a.day - b.day) || (a.ord - b.ord));
    fev = { sim, obs: o, n: sim.events.length, last, hide, list: all.map((x) => x.ev) };
    return fev.list;
  }
  // The dispatches every surface reads: the engine's, or in fog the visible ones.
  const viewEvents = () => (fogActive() ? fogEvents() : sim.events);
  // Fog dispatches already handled live (the feed, the headline, #live and the pulses take only new ones).
  let fogSeen = new WeakSet();
  function fogMarkSeen() {
    fogSeen = new WeakSet();
    if (fogActive()) for (const e of fogEvents()) fogSeen.add(e);
  }
  function fogFresh() {
    const out = [], d = sim.day;
    for (const e of fogEvents()) if (e.day <= d && !fogSeen.has(e)) { fogSeen.add(e); out.push(e); }
    return out;
  }
  // An announcement in fog: "{Name} confirms its first cases", or the leak, imported-case or flight text; never the
  // days of lag or of denial (the end card reveals them).
  function fogDetectedText(e) {
    const d = e.data || {}, i = world.indexOf(e.key);
    if (d.leak || d.imported) return e.text;
    if (d.flight) return `${nameStart(i)} confirms its first cases as zombies walk off a plane`;
    return `${nameStart(i)} confirms its first cases`;
  }

  /* ================
   * 4. Theme and canvas tokens
   * ================ */
  const THEMES = ['system', 'light', 'dark'];
  let theme = 'system';
  const tok = { zombie: '', surface: '', ink: '', ink2: '', muted: '', zflight: '', held: '', sea: '' };

  function readTokens() {
    const cs = getComputedStyle(document.documentElement);
    const fallback = getComputedStyle(document.body).color;
    const g = (n) => cs.getPropertyValue(n).trim() || fallback;
    tok.zombie = g('--zombie');
    tok.surface = g('--surface');
    tok.ink = g('--ink');
    tok.ink2 = g('--ink-2');
    tok.muted = g('--muted');
    tok.zflight = g('--fx-zombie-flight');   // zombies aboard: hollow-square head, flash on landing
    tok.held = g('--fx-held');               // zombies held on the tarmac: the × at the airport
    tok.sea = g('--fx-sea');                 // sea crossings: dashed curves between the route's ports
  }
  function applyTheme(t, persist) {
    theme = THEMES.indexOf(t) >= 0 ? t : 'system';
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    const btn = $('btn-theme');
    if (btn) {
      btn.setAttribute('aria-label', 'Colour theme: ' + theme);
      btn.title = themeTitle();
      btn.innerHTML = ICON[theme];
    }
    if (persist) store.set('zed.theme', theme);
    onThemeChange();
  }
  // (package 12, E1: the hint "(T)" only while single-key shortcuts are on)
  function themeTitle() { return 'Colour theme: ' + theme + (keysOn ? ' (T)' : ''); }
  function cycleTheme() { applyTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length], true); }
  function onThemeChange() {
    readTokens();
    if (fx.ctx) fxRender(performance.now());
  }

  /* ================
   * 5. Map (SVG)
   * ================ */
  const map = {
    wrap: null, svg: null, w: 0, h: 0, proj: null, path: null,
    features: null, fitFC: null, meshGeom: null, gratGeom: null,
    paths: [], cls: [], dstr: [], cxy: [],
    ocean: null, clipRect: null, grat: null, gCountries: null, mesh: null,
    ovCollapsed: null, ovFallen: null, ovBorder: null, ovBorderHalo: null, ovDeny: null, ovDenyHalo: null, ovOrders: null, ovSig: ['', '', '', '', ''],
    gAirports: null, apts: [], aptSig: '', aptK: 1, worldScale: 1,
    gPz: null, tween: null,
    // Small countries (realism package 3): one dot each, in g.points; dotOf[i] for a point country.
    gPoints: null, dots: [], dotOf: [], ptK: 1,
    // Sub-national regions (package 4): one circle.region per region in g.regions; rdots[r] = {r, i, el, base, x, y,
    // rad, on, cls}; rLL[r] the dot's lon/lat (inside its country's polygon); rxy[r] its projected point (every region,
    // shown or not: arcs, rings and the callout use it); rApt[r] its busiest airport (−1 for none).
    gRegions: null, rdots: [], rLL: [], rxy: [], rApt: [], rApts: [], aptR: null, rShowAll: false, rGen: 0,
  };
  // Phones (< 600 px) and coarse pointers: region dots are display-only (SPEC §5.4); the Regions list picks a region.
  const MQ_NARROW = mq('(max-width: 599px)');
  const MQ_COARSE = mq('(pointer: coarse)');
  const narrowView = () => !!MQ_NARROW.matches;
  const regionsDisplayOnly = () => narrowView() || !!MQ_COARSE.matches;
  // Dot radius before the plate scale: 1.2 + 0.35·√(people in millions), 1.5–4.5 px (SPEC §5.4).
  const rgBase = (r) => clamp(1.2 + 0.35 * Math.sqrt(world.rPop0[r] / 1e6), 1.5, 4.5);
  // A small country (ZDATA `point: true`): no shape on the 1:110m map, so it is drawn as a dot (SPEC §5.4).
  const isPoint = (i) => !!(world && world.point && world.point[i]);
  // Dot radius before the plate scale: 2.5 px for 1M+ people, 2 px below.
  const dotBase = (i) => (pop0[i] >= 1e6 ? 2.5 : 2);

  function hatch(defs, id, size, angle, cls, sw, bg) {
    const p = sv('pattern', { id, patternUnits: 'userSpaceOnUse', width: size, height: size, patternTransform: `rotate(${angle})` }, defs);
    if (bg) sv('rect', { width: size, height: size }, p);
    sv('line', { class: cls, x1: size / 2, y1: 0, x2: size / 2, y2: size, 'stroke-width': sw }, p);
  }

  function initMap() {
    map.wrap = $('map-wrap');
    map.svg = $('map');
    const topo = ZDATA.topo;
    const fc = topojson.feature(topo, topo.objects.countries);
    map.features = fc.features;
    map.fitFC = { type: 'FeatureCollection', features: fc.features.filter((f, i) => keyOf(i) !== '010') };
    map.meshGeom = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
    map.gratGeom = d3.geoGraticule().step([30, 30])();
    map.proj = newProjection();
    map.path = d3.geoPath(map.proj);

    const svg = map.svg;
    svg.textContent = '';
    // Patterns first: their ids are document-global and used by other svgs too.
    const defs = sv('defs', null, svg);
    hatch(defs, 'pat-uninhabited', 6, 45, 'hl-uninhabited', 1.4, true);
    hatch(defs, 'pat-collapsed', 6, 45, 'hl-collapsed', 1.5);
    hatch(defs, 'pat-fallen', 3, 45, 'hl-fallen', 1.1);
    hatch(defs, 'pat-bitten', 4, 135, 'hl-bitten', 1.2);
    hatch(defs, 'pat-orders', 6, 135, 'hl-orders', 1.3);

    // A flat rectangular chart: the ocean fills the whole plate and the graticule is clipped to it.
    const clip = sv('clipPath', { id: 'map-clip' }, defs);
    map.clipRect = sv('rect', { x: 0, y: 0, width: 1, height: 1 }, clip);
    const gs = sv('g', { class: 'sphere-layer' }, svg);
    map.ocean = sv('rect', { class: 'ocean', x: 0, y: 0, width: 1, height: 1 }, gs);
    map.grat = sv('path', { class: 'graticule', 'clip-path': 'url(#map-clip)' }, gs);

    map.gCountries = sv('g', { class: 'countries' }, svg);
    for (let i = 0; i < N; i++) {
      const c = world.countries[i];
      // Antarctica is not drawn; small countries have no shape (they are dots, below).
      if (c.key === '010' || !map.features[i] || isPoint(i)) { map.paths.push(null); map.cls.push(''); continue; }
      const cls = 'country ' + (world.inhabited[i] ? 'st-0' : 'uninhabited');
      const p = sv('path', { class: cls, 'data-key': c.key }, map.gCountries);
      p._i = i;
      map.paths.push(p);
      map.cls.push(cls);
    }
    map.mesh = sv('path', { class: 'mesh', 'pointer-events': 'none' }, svg);
    const go = sv('g', { class: 'overlays', 'pointer-events': 'none' }, svg);
    map.ovCollapsed = sv('path', { class: 'overlay-collapsed' }, go);
    map.ovFallen = sv('path', { class: 'overlay-fallen' }, go);
    // (package 14, DM-3: a stay-at-home order in force, disease mode only: hatching under the sealed-border dashes)
    map.ovOrders = sv('path', { class: 'overlay-orders' }, go);
    map.ovBorderHalo = sv('path', { class: 'overlay-border-halo' }, go);
    map.ovBorder = sv('path', { class: 'overlay-border' }, go);
    // Denying (realism package 3): the dash-dot outline again, on a paper halo above the fills and the sealed-border
    // dashes, so a country that keeps quiet reads on any fill. While it denies, it takes the place of the sealed cue.
    map.ovDenyHalo = sv('path', { class: 'overlay-deny-halo' }, go);
    map.ovDeny = sv('path', { class: 'overlay-deny' }, go);

    // Sub-national regions (package 4, SPEC §5.4): a dot each, above the country shapes and their overlays, below the
    // small countries' dots. No pointer events: mapHit hit-tests them within their drawn radius.
    // Each dot sits on a paper halo (drawn first, in its own group), so its phase reads on any country fill; the halo
    // also carries the last-free-region (blue) and selection (ink) rings.
    map.gRegions = sv('g', { class: 'regions', 'pointer-events': 'none' }, svg);
    const gHalo = sv('g', { class: 'rg-halos' }, map.gRegions), gDot = sv('g', { class: 'rg-dots' }, map.gRegions);
    map.rdots = [];
    initRegionGeo();
    for (let r = 0; r < NR; r++) {
      const i = rCountryOf(r);
      const halo = sv('circle', { class: 'rg-halo rg-0', r: 0 }, gHalo);
      const el = sv('circle', { class: 'region rg-0', 'data-r': r, 'data-key': keyOf(i), r: 0 }, gDot);
      setHidden(el, true);
      setHidden(halo, true);
      map.rdots.push({ r, i, el, halo, base: rgBase(r), x: 0, y: 0, rad: 0, on: false, cls: 'region rg-0' });
    }

    // Small countries: a dot each, drawn by population, descending, so the smaller dot lies on top. Each dot sits
    // in its own group with the rings that stand in for the polygons' outlines and overlays: the undetected or
    // denying ring, the sealed-border ring, the selection ring and the grounded-flights slash. No pointer events:
    // one handler on #map hit-tests the dots (mapHit).
    map.gPoints = sv('g', { class: 'points', 'pointer-events': 'none' }, svg);
    map.dots = [];
    map.dotOf = [];
    const ptOrder = [];
    for (let i = 0; i < N; i++) if (isPoint(i) && world.countries[i].centroid) ptOrder.push(i);
    ptOrder.sort((a, b) => (pop0[b] - pop0[a]) || (a - b));
    for (const i of ptOrder) {
      const key = keyOf(i);
      const g = sv('g', { class: 'pt', 'data-key': key }, map.gPoints);
      const D = {
        i, g, base: dotBase(i), r: 2, x: 0, y: 0, gcls: 'pt', dcls: '',
        ring: sv('circle', { class: 'pt-ring' }, g),
        seal: sv('circle', { class: 'pt-seal' }, g),
        sel: sv('circle', { class: 'pt-sel' }, g),
        dot: sv('circle', { class: 'country point ' + (world.inhabited[i] ? 'st-0' : 'uninhabited'), 'data-key': key }, g),
        slash: sv('line', { class: 'pt-slash' }, g),
      };
      D.dot._i = i;
      D.dcls = D.dot.getAttribute('class');
      map.dots.push(D);
      map.dotOf[i] = D;
    }

    // Top 60 real airports by passengers. A small country's airports get no glyph: its dot stands for them.
    map.gAirports = sv('g', { class: 'airports', 'pointer-events': 'none' }, svg);
    world.airports
      .map((a, k) => ({ a, k }))
      .filter((o) => !o.a.virtual && !isPoint(typeof o.a.country === 'number' ? o.a.country : world.indexOf(o.a.key)))
      .sort((x, y) => y.a.paxM - x.a.paxM)
      .slice(0, 60)
      .forEach((o, rank) => {
        const country = typeof o.a.country === 'number' ? o.a.country : world.indexOf(o.a.key);
        if (country < 0) return;
        const el = sv('circle', { class: 'airport', r: 2 }, map.gAirports);
        map.apts.push({ k: o.k, rank, country, lon: o.a.lon, lat: o.a.lat, el, slash: null, closed: false, x: 0, y: 0, off: false });
      });

    // Patient-zero crosshair, always on top.
    map.gPz = sv('g', { class: 'pz-marker', 'pointer-events': 'none' }, svg);
    sv('circle', { class: 'pz-ring', r: 7 }, map.gPz);
    [[0, -12, 0, -4], [0, 4, 0, 12], [-12, 0, -4, 0], [4, 0, 12, 0]].forEach(([x1, y1, x2, y2]) =>
      sv('line', { class: 'pz-cross', x1, y1, x2, y2 }, map.gPz));
    sv('text', { class: 'pz-label', x: 8, y: -8 }, map.gPz).textContent = '0';
    setHidden(map.gPz, true);

    // One delegated handler serves hover, click and tap for shapes and dots alike (mapHit).
    map.svg.addEventListener('click', onMapClick);
    map.svg.addEventListener('pointermove', onMapMove);
    map.svg.addEventListener('pointerleave', () => { map.svg.classList.remove('on-dot'); setHover(-1); });
  }

  function mapContentWidth() {
    const wrap = map.wrap;
    if (!wrap) return 0;
    const cs = getComputedStyle(wrap);
    return Math.round(wrap.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
  }

  function layoutMap(force) {
    const w = mapContentWidth();
    if (w < 60) return;
    if (!force && w === map.w) return;
    map.w = w;
    map.h = Math.round(w / 2.1);
    const svg = map.svg;
    svg.setAttribute('viewBox', `0 0 ${map.w} ${map.h}`);
    svg.setAttribute('width', map.w);
    svg.setAttribute('height', map.h);
    for (const r of [map.ocean, map.clipRect]) { r.setAttribute('width', map.w); r.setAttribute('height', map.h); }
    map.worldScale = fitTarget('world').s;
    if (map.tween) { map.tween.stop(); map.tween = null; }
    applyFit(fitTarget(region));
    fxResize();
  }

  // Equal Earth centred on 11°E: the cut falls in the Bering Strait, so no country (Fiji, Russia)
  // straddles the plate's edges and the land fills the rectangle's width.
  const newProjection = () => d3.geoEqualEarth().rotate([-11, 0]);
  function fitTarget(r) {
    const p = newProjection();
    // Keep the land comfortably inside the plate (Antarctica is never drawn or fitted).
    const px = Math.max(8, Math.round(map.w * 0.014)), py = Math.max(8, Math.round(map.h * 0.03));
    const ext = [[px, py], [map.w - px, map.h - py]];
    const box = REGION_BOX[r];
    if (!box) p.fitExtent(ext, map.fitFC);
    else {
      const [[x0, y0], [x1, y1]] = box;
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const t = k / 24, lon = x0 + (x1 - x0) * t, lat = y0 + (y1 - y0) * t;
        pts.push([lon, y0], [lon, y1], [x0, lat], [x1, lat]);
      }
      p.fitExtent(ext, { type: 'MultiPoint', coordinates: pts });
    }
    return { s: p.scale(), t: p.translate() };
  }
  function applyFit(f) {
    map.proj.scale(f.s).translate(f.t);
    redrawGeometry();
  }

  function setRegion(r, animate) {
    region = REGION_BOX[r] ? r : 'world';
    document.querySelectorAll('#region-chips button').forEach((b) => setAttr(b, 'aria-pressed', b.dataset.region === region));
    if (!map.w) return;
    const target = fitTarget(region);
    if (map.tween) { map.tween.stop(); map.tween = null; }
    if (!animate || reduced()) { applyFit(target); fxRender(performance.now()); return; }
    const s0 = map.proj.scale(), t0 = map.proj.translate().slice();
    const ease = d3.easeCubicInOut;
    map.tween = d3.timer((el) => {
      const k = Math.min(1, el / 600), e = ease(k);
      map.proj.scale(s0 * Math.pow(target.s / s0, e))
        .translate([t0[0] + (target.t[0] - t0[0]) * e, t0[1] + (target.t[1] - t0[1]) * e]);
      redrawGeometry();
      fxRender(performance.now());
      if (k >= 1) { map.tween.stop(); map.tween = null; kick(); }
    });
  }

  // Re-project every shape (resize, region change).
  function redrawGeometry() {
    const p = map.path;
    map.grat.setAttribute('d', p(map.gratGeom) || '');
    for (let i = 0; i < N; i++) {
      const el = map.paths[i];
      if (!el) continue;
      const d = p(map.features[i]) || '';
      map.dstr[i] = d;
      el.setAttribute('d', d);
    }
    map.mesh.setAttribute('d', p(map.meshGeom) || '');
    for (let i = 0; i < N; i++) {
      const c = world.countries[i].centroid;
      map.cxy[i] = c ? map.proj(c) : null;
    }
    exYou();
    // Airport glyphs scale with the plate (and a little with the zoom), so a phone map is not a carpet
    // of rings; phones draw only the 25 busiest airports.
    const zoom = map.worldScale ? map.proj.scale() / map.worldScale : 1;
    map.aptK = clamp(map.w / 1000 * Math.sqrt(zoom), 0.45, 1.15);
    placeDots(zoom);
    placeRegionDots(zoom);
    if (sim) updateRegionClasses();
    const phone = isPhone();
    for (const a of map.apts) {
      const xy = map.proj([a.lon, a.lat]);
      a.x = xy[0]; a.y = xy[1];
      a.off = phone && a.rank >= 25;
      setHidden(a.el, a.off);
      a.el.setAttribute('cx', r2(a.x));
      a.el.setAttribute('cy', r2(a.y));
      a.el.setAttribute('r', r2((a.closed ? 3.5 : 2) * map.aptK));
      if (a.slash) { setHidden(a.slash, a.off); placeSlash(a); }
    }
    map.ovSig = ['', '', '', '', ''];
    if (sim) updateOverlays();
    positionPz();
    positionCallout();
  }

  // Dots: radius 2.5 or 2 px × ptK = clamp(w/1000·√zoom, 0.8, 1.4). At the world view each centre is clamped into the
  // plate (Samoa sits just past the right edge); in a region view a dot off the plate is clipped like a shape.
  // Overlapping dots stay as they are (Hong Kong and Macao, the Lesser Antilles): the region views separate them.
  function placeDots(zoom) {
    map.ptK = clamp(map.w / 1000 * Math.sqrt(zoom), 0.8, 1.4);
    const worldView = Math.abs(zoom - 1) < 1e-6;
    for (const D of map.dots) {
      const xy = map.proj(world.countries[D.i].centroid);
      const r = D.base * map.ptK;
      let x = xy[0], y = xy[1];
      if (worldView) { x = clamp(x, r + 1, map.w - r - 1); y = clamp(y, r + 1, map.h - r - 1); }
      D.x = x; D.y = y; D.r = r;
      map.cxy[D.i] = [x, y];
      const cx = r2(x), cy = r2(y);
      for (const [el, rr] of [[D.dot, r], [D.ring, r + 2], [D.sel, r + 3], [D.seal, r + 4]]) {
        el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('r', r2(rr));
      }
      const k = r + 2.2;
      D.slash.setAttribute('x1', r2(x - k)); D.slash.setAttribute('y1', r2(y + k));
      D.slash.setAttribute('x2', r2(x + k)); D.slash.setAttribute('y2', r2(y - k));
    }
  }

  // Region dots' lon/lat and busiest airports, once per world. A centroid outside its country's 1:110m polygon (a coast
  // the coarse map cuts off) moves to the nearest point inside it, found on rings of 0.05° steps out to 6°.
  function initRegionGeo() {
    map.rLL = []; map.rApt = []; map.rApts = []; map.rxy = [];
    // aptR[k]: the region holding airport k (the ZDATA region rows), −1 outside the split countries.
    map.aptR = new Int32Array(world.airports.length).fill(-1);
    const rows = ZDATA.regions && Array.isArray(ZDATA.regions.rows) ? ZDATA.regions.rows : [];
    for (let r = 0; r < NR; r++) {
      const i = rCountryOf(r), f = map.features[i];
      let ll = [+world.rLon[r], +world.rLat[r]];
      if (f && !d3.geoContains(f, ll)) {
        let hit = null;
        for (let k = 1; k <= 120 && !hit; k++) {
          const rad = 0.05 * k, n = Math.max(12, Math.round(8 * k));
          let bd = Infinity;
          for (let a = 0; a < n; a++) {
            const t = 2 * Math.PI * a / n;
            const p = [ll[0] + rad * Math.cos(t) / Math.max(0.2, Math.cos(ll[1] * Math.PI / 180)), clamp(ll[1] + rad * Math.sin(t), -89.9, 89.9)];
            if (!d3.geoContains(f, p)) continue;
            const dd = d3.geoDistance(p, ll);
            if (dd < bd) { bd = dd; hit = p; }
          }
        }
        // One more step the same way, when that is still inside: the dot then sits clear of the coastline.
        if (hit) {
          const p2 = [ll[0] + (hit[0] - ll[0]) * 1.5, ll[1] + (hit[1] - ll[1]) * 1.5];
          ll = d3.geoContains(f, p2) ? p2 : hit;
        }
      }
      map.rLL.push(ll);
      // The busiest airport of the region (ZDATA region rows list the airports inside each region).
      let best = -1, pax = -1;
      const row = rows[r], list = [];
      if (row && row[1] === world.rId[r] && Array.isArray(row[9])) {
        for (const k of row[9]) {
          const a = world.airports[k];
          if (k >= 0 && k < map.aptR.length) map.aptR[k] = r;
          if (!a || a.virtual) continue;
          list.push(k);
          if ((+a.paxM || 0) > pax) { pax = +a.paxM || 0; best = k; }
        }
      }
      map.rApt.push(best);
      map.rApts.push(list);
      map.rxy.push([0, 0]);
    }
  }
  // Where a region sits on the plate now (shown or not).
  const regionXY = (r) => (r >= 0 && map.rxy[r] ? map.rxy[r] : null);
  // Where a flight's arc starts or ends (lon/lat). Since the approved fix of item 4 (SPEC Appendix A4) a flight record names
  // the airports actually flown, and a split country's arrivals land in the region holding the arrival airport
  // (toRegion), where the arrival's ring and the region's first cases appear. An end in a split country whose region
  // dots are drawn goes to the dot of the region holding the airport (on arrival, toRegion), since the dots cover that
  // country's airports (styles.css: .under-regions); otherwise it is the airport itself.
  function aptRegionOf(k) { return NR && map.aptR && k >= 0 && k < map.aptR.length ? map.aptR[k] : -1; }
  function arcEndRegion(f, end) {
    const r = end && f.toRegion >= 0 && regOn() ? f.toRegion : aptRegionOf(end ? f.toAirport : f.fromAirport);
    return r >= 0 && regOn() && map.rdots[r] && map.rdots[r].on && !map.rdots[r].fogHide ? r : -1;
  }
  function arcEnd(f, end) {
    const r = arcEndRegion(f, end);
    if (r >= 0) return map.rLL[r];
    const A = world.airports[end ? f.toAirport : f.fromAirport];
    return A ? [A.lon, A.lat] : null;
  }

  // When region dots show (SPEC §5.4): the selected country's always; every split country's when the map is zoomed
  // to 1.5× or more (every continent chip), at any width above phone width; none in the plain world view; on phones
  // (< 600 px) only the selected country's. Radius per dot: min(base·ptK, nn/2.5) with nn the distance to the nearest
  // other shown dot, so no two dots overlap; a dot under 1 px is not drawn. A dot off the plate is not shown.
  function placeRegionDots(zoom) {
    if (!NR) return;
    for (let r = 0; r < NR; r++) map.rxy[r] = map.proj(map.rLL[r]);
    const all = !narrowView() && zoom >= 1.5 - 1e-6;
    map.rShowAll = all;
    const shown = [];
    for (const D of map.rdots) {
      const xy = map.rxy[D.r];
      D.x = xy[0]; D.y = xy[1];
      const want = (all || D.i === selIdx) && D.x >= 0 && D.x <= map.w && D.y >= 0 && D.y <= map.h;
      D.want = want;
      if (want) shown.push(D);
    }
    for (const D of map.rdots) {
      if (!D.want) { D.rad = 0; continue; }
      let nn = Infinity;
      for (const E of shown) {
        if (E === D) continue;
        const dx = E.x - D.x, dy = E.y - D.y, d2 = dx * dx + dy * dy;
        if (d2 < nn) nn = d2;
      }
      D.rad = Math.min(D.base * map.ptK, Math.sqrt(nn) / 2.5);
    }
    const under = new Set();
    for (const D of map.rdots) {
      const on = D.want && D.rad >= 1;
      if (on !== D.on) { D.on = on; setHidden(D.el, !on); setHidden(D.halo, !on); map.rGen++; }
      if (!on) continue;
      under.add(D.i);
      const cx = r2(D.x), cy = r2(D.y);
      D.el.setAttribute('cx', cx); D.el.setAttribute('cy', cy); D.el.setAttribute('r', r2(D.rad));
      D.halo.setAttribute('cx', cx); D.halo.setAttribute('cy', cy); D.halo.setAttribute('r', r2(D.rad + 1.25));
    }
    // A split country's open airports step back under its region dots (styles.css); a closed one stays.
    for (const a of map.apts) a.el.classList.toggle('under-regions', under.has(a.country));
  }
  // The region dot under a plate point, within its drawn radius (−1 for none, and always −1 where dots are display-only).
  function regionAt(x, y) {
    if (!NR || regionsDisplayOnly()) return -1;
    let best = -1, bd = Infinity;
    for (const D of map.rdots) {
      if (!D.on || D.fogHide) continue;
      const d = Math.hypot(D.x - x, D.y - y);
      if (d <= D.rad && d < bd) { bd = d; best = D.r; }
    }
    return best;
  }
  // Region dot classes on the view day: rg-0…rg-3 by phase; hum-N in the humans map mode (the share of its people in
  // the open); is-pz (patient zero's region), is-last (its country's last free region), is-sel (the row picked in the
  // Regions list), is-hover.
  let selRegion = -1, hoverRegion = -1;
  function updateRegionClasses() {
    if (!NR) return;
    const on = regOn(), rv = on ? regionData() : null, d = viewDay();
    const pzR = on && run ? pzRegion() : -1;
    const last = new Map();
    // Fog of war: only countries with a report show dots, each in its phase on the report's data day; no humans shade,
    // no last free region (those are the truth).
    const fv = on && fogActive() ? officialView() : null;
    for (const D of map.rdots) {
      if (!D.on) continue;
      if (fv) {
        const ph = fogPhase(D.r, fv);
        D.fogHide = ph < 0;
        let c = 'region rg-' + Math.max(0, ph) + (ph < 0 ? ' rg-none' : '');
        if (D.r === pzR) c += ' is-pz';
        if (D.r === selRegion) c += ' is-sel';
        if (D.r === hoverRegion) c += ' is-hover';
        if (c !== D.cls) { D.cls = c; D.el.setAttribute('class', c); D.halo.setAttribute('class', 'rg-halo' + c.slice(6)); }
        continue;
      }
      D.fogHide = false;
      if (!last.has(D.i)) last.set(D.i, rv ? lastFree(D.i, rv) : -1);
      let c = 'region rg-' + (rv ? rPhase(D.r, d) : 0);
      if (metricHumans && rv && pg()) {
        // (pathogen mode, R-T round 2: the region's share ill, recovered or dead, the strongest shade the most, as its
        // country's share ever infected; nobody is "in the open", and its people outside the chains of spread never are)
        const g = rPgFrac(D.r, rv, d);
        c += ' ' + pgBand(g);
      } else if (metricHumans && rv) {
        const f = rOpenFrac(D.r, rv, d);
        c += ' hum-' + (f >= 0.8 ? 5 : f >= 0.6 ? 4 : f >= 0.4 ? 3 : f >= 0.2 ? 2 : 1);
      }
      if (D.r === pzR) c += ' is-pz';
      if (D.r === last.get(D.i)) c += ' is-last';
      if (D.r === selRegion) c += ' is-sel';
      if (D.r === hoverRegion) c += ' is-hover';
      if (c !== D.cls) { D.cls = c; D.el.setAttribute('class', c); D.halo.setAttribute('class', 'rg-halo' + c.slice(6)); }
    }
  }
  // Patient zero's region (global index), or −1 for a one-pool country or a run without regions.
  function pzRegion() {
    if (!run || exHideOrigin() || !regOn() || !isSplit(run.pzIdx)) return -1;
    return rFirstOf(run.pzIdx) + (run.region || 0);
  }

  function stageClass(i, v) {
    if (!world.inhabited[i]) return 'uninhabited';
    const st = v.status[i];
    if (st === ST.CLEAN) return 'st-0';
    if (st === ST.FALLEN) return 'st-5';
    if (st === ST.CLEARED) return 'cleared';
    if (st === ST.UNINHABITED) return 'uninhabited';
    const p = (v.E[i] + v.Z[i]) / pop0[i];
    if (p >= 1e-2) return 'st-4';
    if (p >= 1e-4) return 'st-3';
    if (p >= 1e-6) return 'st-2';
    return 'st-1';
  }
  // Package 12 (final review, WCAG 1.1.1 and 1.4.1): the legend's word for a country's stage on the map (cases per person,
  // reported cases under fog), for the Table, the map's equivalent; empty where the status says it (no case, fallen,
  // cleared). The words are the legend's (fillLegendStages, fillLegendStagesFog).
  function stageWord(i, v) {
    const c = stageClass(i, v);
    return c === 'st-1' ? 'Trace' : c === 'st-2' ? 'Spreading' : c === 'st-3' ? 'Epidemic' : c === 'st-4' ? (pg() ? T('legend.st4') : 'Overrun') : '';
  }
  // Share of the starting population still human (S+E, plus anyone in hiding). Per-day history stores S as
  // Float32, so big untouched countries read 1 − 1e-8: snap that noise to exactly 1.
  function leftFrac(i, v) {
    if (!pop0[i]) return 0;
    if (v.status[i] === ST.CLEAN) return 1;
    // (pathogen mode: the share never infected, or in fog not reported as a case)
    const f = (pg() ? pop0[i] - pgEver(i, v) : humansOf(i, v)) / pop0[i];
    return f > 1 - 1e-7 ? 1 : clamp01(f);
  }
  // hum-5 = 80%+ still human … hum-1 = under 20%; hum-0 = uninhabited (see styles.css header).
  // (pathogen mode, R-T round 2: the strongest shade is the most infected, as the legend names it. Package 14, DM-8: disease
  // shares stay small for most of a run, so a None class and finer low bins: hum-5 = 20%+ ever infected, 5–20%, 1–5%,
  // 0.1–1%, hum-1 = under 0.1%; the share unsnapped, as the Table's, so a country with a few cases is never None)
  const pgBand = (g) => (g > 0 ? 'hum-' + (g >= 0.2 ? 5 : g >= 0.05 ? 4 : g >= 0.01 ? 3 : g >= 0.001 ? 2 : 1) : 'hum-none');
  function humClass(i, v) {
    if (!world.inhabited[i] || !pop0[i]) return 'hum-0';
    if (pg()) return pgBand(pgEverShare(i, v));
    const f = leftFrac(i, v);
    return f >= 0.8 ? 'hum-5' : f >= 0.6 ? 'hum-4' : f >= 0.4 ? 'hum-3' : f >= 0.2 ? 'hum-2' : 'hum-1';
  }

  // Batched class updates: compute everything, then write only what changed.
  // Denying (realism package 3): the government knows but has not told anyone (FLAG.DENYING, set only while DETECTED).
  const isDenying = (i, v) => !!DENY && v.status[i] === ST.DETECTED && !!(v.flags[i] & DENY);
  // Package 14 (DM-3): a stay-at-home order in force on the view day, disease mode only. `v` is viewData()'s, the view the
  // Table reads, so in fog this is the official LOCKDOWN status alone (an announced order), never the truth.
  const underOrders = (i, v) => pg() && !!world.inhabited[i] && v.status[i] === ST.LOCKDOWN;
  // The classes a country's shape (or dot) carries on the view day.
  function countryClass(i, v) {
    const st = v.status[i];
    let c = 'country ' + (metricHumans ? humClass(i, v) : stageClass(i, v));
    if (st === ST.HIDDEN) c += ' is-hidden';
    else if (isDenying(i, v)) c += ' is-denying';
    else if (st === ST.COLLAPSED) c += v.official ? ' is-collapsed fog-nodata' : ' is-collapsed';
    if (underOrders(i, v)) c += ' is-orders';
    if (i === selIdx) c += ' selected';
    if (i === hoverIdx || i === boardHoverIdx) c += ' is-hover';
    // (package 14, ER-10: a Country cell's home is outlined during its exercise)
    if (i === ex.hi) c += ' ex-home';
    return c;
  }
  function updateMapClasses() {
    if (!sim) return;
    const v = viewData();
    const pend = [];
    for (let i = 0; i < N; i++) {
      const el = map.paths[i];
      if (!el) continue;
      const c = countryClass(i, v);
      if (c !== map.cls[i]) { map.cls[i] = c; pend.push(i); }
    }
    for (const i of pend) map.paths[i].setAttribute('class', map.cls[i]);
    // A dot carries the same classes as a shape; its group carries the overlays, drawn as rings: undetected
    // (dotted) or denying (dash-dot) at r + 2, sealed borders at r + 4, selection at r + 3, and the grounded slash.
    for (const D of map.dots) {
      const i = D.i, f = v.flags[i];
      const dc = countryClass(i, v) + ' point';
      let gc = 'pt';
      if (v.status[i] === ST.HIDDEN) gc += ' is-hidden';
      else if (isDenying(i, v)) gc += ' is-denying';
      if (world.inhabited[i] && (f & FLAG.BORDER_CLOSED) && sealDeg[i]) gc += ' is-sealed';
      if (world.inhabited[i] && (f & FLAG.AIR_CLOSED) && airDeg[i]) gc += ' is-grounded';
      if (underOrders(i, v)) gc += ' is-orders';
      if (i === selIdx) gc += ' selected';
      if (i === hoverIdx || i === boardHoverIdx) gc += ' is-hover';
      if (dc !== D.dcls) { D.dcls = dc; D.dot.setAttribute('class', dc); }
      if (gc !== D.gcls) { D.gcls = gc; D.g.setAttribute('class', gc); }
    }
    updateRegionClasses();
  }
  // The selected country changed: its region dots show (or stop showing) whatever the zoom.
  const mapZoom = () => (map.worldScale ? map.proj.scale() / map.worldScale : 1);
  function refreshRegionDots() {
    if (!NR || !map.w) return;
    placeRegionDots(mapZoom());
    updateRegionClasses();
  }

  // Bring a path (or a dot) to the top so its outline (or ring) is not hidden by neighbours.
  function raise(i) {
    const el = i >= 0 ? map.paths[i] : null;
    if (el && el.nextSibling) map.gCountries.appendChild(el);
    const D = i >= 0 ? map.dotOf[i] : null;
    if (D && D.g.nextSibling) map.gPoints.appendChild(D.g);
  }

  function updateOverlays() {
    const v = viewData();
    let a = '', b = '', c = '', dn = '', o = '';
    for (let i = 0; i < N; i++) {
      if (!map.paths[i] || !world.inhabited[i]) continue;
      const st = v.status[i];
      if (st === ST.COLLAPSED) a += i + ',';
      else if (st === ST.FALLEN) b += i + ',';
      if (underOrders(i, v)) o += i + ',';
      if (isDenying(i, v)) dn += i + ',';
      // islands with no sea route have nothing to seal
      else if ((v.flags[i] & FLAG.BORDER_CLOSED) && sealDeg[i]) c += i + ',';
    }
    ovSet(0, a, map.ovCollapsed);
    ovSet(1, b, map.ovFallen);
    ovSet(4, o, map.ovOrders);
    if (ovSet(2, c, map.ovBorder)) map.ovBorderHalo.setAttribute('d', map.ovBorder.getAttribute('d') || '');
    if (ovSet(3, dn, map.ovDeny)) map.ovDenyHalo.setAttribute('d', map.ovDeny.getAttribute('d') || '');
  }
  function ovSet(k, sig, el) {
    if (map.ovSig[k] === sig) return false;
    map.ovSig[k] = sig;
    let d = '';
    if (sig) for (const s of sig.split(',')) if (s) d += map.dstr[+s] || '';
    el.setAttribute('d', d);
    return true;
  }

  function updateAirports() {
    const v = viewData();
    let sig = '';
    for (const a of map.apts) sig += (v.flags[a.country] & FLAG.AIR_CLOSED) ? '1' : '0';
    if (sig === map.aptSig) return;
    map.aptSig = sig;
    map.apts.forEach((a, k) => {
      const closed = sig.charCodeAt(k) === 49;
      if (closed === a.closed) return;
      a.closed = closed;
      a.el.classList.toggle('closed', closed);
      a.el.setAttribute('r', r2((closed ? 3.5 : 2) * map.aptK));
      if (closed) { a.slash = sv('line', { class: 'airport-slash' }, map.gAirports); setHidden(a.slash, a.off); placeSlash(a); }
      else if (a.slash) { a.slash.remove(); a.slash = null; }
    });
  }
  function placeSlash(a) {
    const r = 3.6 * map.aptK;
    a.slash.setAttribute('x1', r2(a.x - r)); a.slash.setAttribute('y1', r2(a.y + r));
    a.slash.setAttribute('x2', r2(a.x + r)); a.slash.setAttribute('y2', r2(a.y - r));
  }

  // The crosshair marks where the outbreak began: patient zero's region in a split country, else the country.
  function positionPz() {
    if (exHideOrigin()) { setHidden(map.gPz, true); return; }
    const pr = run ? pzRegion() : -1;
    const xy = pr >= 0 ? regionXY(pr) : run ? map.cxy[run.pzIdx] : null;
    if (!xy) { setHidden(map.gPz, true); return; }
    map.gPz.setAttribute('transform', `translate(${r2(xy[0])},${r2(xy[1])})`);
    map.svg.appendChild(map.gPz);
    setHidden(map.gPz, false);
  }

  // The country under a pointer (SPEC §5.4), in plate pixels:
  //   1. a small country's dot whose drawn radius holds the pointer (the nearest centre);
  //   2. else a shown region dot whose drawn radius holds it (package 4; never on phones or coarse pointers, where
  //      region dots are display-only): its country, and the region (r);
  //   3. else the shape under the pointer (dots take no pointer events, so the event's target is the shape);
  //   4. else, on the sea, the nearest small country's dot centre within 8 CSS px;
  //   5. else nothing.
  // Dots win only inside their drawn radius, so Bahrain takes little of Qatar and Monaco little of France, and a region
  // dot never takes a click outside its radius.
  function mapHit(e) {
    const r = map.svg.getBoundingClientRect();
    const k = r.width > 0 ? map.w / r.width : 1;   // plate px per CSS px
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    let best = -1, bd = Infinity;
    for (const D of map.dots) {
      const d = Math.hypot(D.x - x, D.y - y);
      if (d <= D.r && d < bd) { bd = d; best = D.i; }
    }
    if (best >= 0) return { i: best, dot: true, r: -1 };
    const rg = regionAt(x, y);
    if (rg >= 0) return { i: rCountryOf(rg), dot: true, r: rg };
    const p = e.target && e.target.closest ? e.target.closest('path.country') : null;
    if (p && p._i != null) return { i: p._i, dot: false, r: -1 };
    const lim = 8 * k;
    for (const D of map.dots) {
      const d = Math.hypot(D.x - x, D.y - y);
      if (d <= lim && d < bd) { bd = d; best = D.i; }
    }
    return { i: best, dot: best >= 0, r: -1 };
  }
  function onMapClick(e) {
    const h = mapHit(e);
    if (h.i < 0) return;
    selectCountry(keyOf(h.i), { trigger: null, region: h.r });
  }
  function onMapMove(e) {
    if (e.pointerType === 'touch') return;
    const h = mapHit(e);
    map.svg.classList.toggle('on-dot', h.dot);
    if (h.i !== hoverIdx || h.r !== hoverRegion) setHover(h.i, h.r);
    if (h.i >= 0) tipMove(e);
  }
  function setHover(i, r) {
    r = r == null ? -1 : r;
    if (i === hoverIdx && r === hoverRegion) return;
    hoverIdx = i;
    hoverRegion = r;
    if (i !== tip.gone) tip.gone = -1;   // (package 12, E2: the pointer left the country whose tooltip was dismissed)
    if (i >= 0) { raise(i); if (selIdx >= 0 && selIdx !== i) raise(selIdx); }
    updateMapClasses();
    tipShow(i, r);
  }

  // (package 12, E5: the viewed day, not the live one (after scrubbing back it named the wrong day), and where the map's
  // non-visual equivalent is)
  const MAP_TABLE = '. The Table button lists every country.';
  function updateMapAria() {
    if (!sim) return;
    const d = viewDay();
    if (fogActive()) {
      const v = officialView(d), W = fogWorld();
      if (v && W) {
        let n = 0;
        for (let i = 0; i < N; i++) if (world.inhabited[i] && v.ost[i] !== OST.NONE && v.ost[i] !== OST.UNINHABITED) n++;
        setAttr(map.svg, 'aria-label', (pg() ? T('map.ariaFog', { day: d, n }) : `Day ${d} (official figures): ${n} ${n === 1 ? 'country' : 'countries'} reporting cases, ${W.knownFallen[d]} known fallen`) + MAP_TABLE);
        return;
      }
    }
    const H = sim.history;
    const inf = H.infected[d];
    setAttr(map.svg, 'aria-label', (pg() ? T('map.aria', { day: d, n: inf }) : `Day ${d}: ${inf} ${inf === 1 ? 'country' : 'countries'} infected, ${H.fallen[d]} fallen`) + MAP_TABLE);
  }

  /* ================
   * 6. Legend
   * ================ */
  const legend = { el: null, toggle: null, rows: [], thr: null, open: false, nodata: null };

  function initLegend() {
    const L = legend.el = $('legend');
    // The "No data" key of fog of war is in the page's markup; it moves into the first row while fog is on.
    legend.nodata = $('legend-nodata');
    L.textContent = '';
    legend.toggle = hel('button', { type: 'button', class: 'legend-toggle', 'aria-expanded': 'false', 'aria-controls': 'legend-thr legend-row-2' }, 'Key', L);
    // (package 14, ZM-6: at every width the status ramp shows and Key folds the rest: DM-13's thresholds and the marks)
    legend.rows = [hel('div', { class: 'legend-row', id: 'legend-row-1' }, null, L), hel('div', { class: 'legend-row', id: 'legend-row-2' }, null, L)];
    legend.thr = hel('div', { id: 'legend-thr' }, null);
    L.insertBefore(legend.thr, legend.rows[1]);
    legend.toggle.addEventListener('click', () => {
      legend.open = !legend.open;
      legend.toggle.setAttribute('aria-expanded', String(legend.open));
      L.classList.toggle('is-open', legend.open);
    });
    fillLegendStages();
    fillLegendMarks();
  }
  // Fog of war: the stages are reported cases per person; "No reports" is the untouched swatch, and "No data" (an
  // announced country whose government is lost: the no-data fill under the collapse hatch) replaces "Collapsed".
  // The humans colouring's five shades, the strongest first; in pathogen mode the share ever infected, with None last
  // (package 14, DM-8: the strongest shade is 20%+ infected, as humClass gives it).
  const humRows = () => (pg() ? [['hum-5', '20%+'], ['hum-4', '5–20%'], ['hum-3', '1–5%'], ['hum-2', '0.1–1%'], ['hum-1', 'Under 0.1%'], ['hum-none', 'None']] : [['hum-5', '80%+'], ['hum-4', '60–80%'], ['hum-3', '40–60%'], ['hum-2', '20–40%'], ['hum-1', 'Under 20%']]);
  // Package 14 (DM-13): one line per stage under Key, for keyboard and touch too, where the items' titles reach a mouse only.
  // Apart from the items, whose text stays the stage's word (the Table's). Empty in the share or humans colouring.
  function fillLegendThr(rows) {
    legend.thr.textContent = '';
    for (const [, l, t] of rows || []) { const x = t.replace('Reported cases: ', ''); hel('p', null, `${l}: ${x.charAt(0).toLowerCase()}${x.slice(1)}`, legend.thr); }
  }
  function fillLegendStagesFog(row) {
    hel('span', { class: 'legend-head' }, metricHumans ? (pg() ? T('legend.metric.fogHead') : 'Reported humans left') : 'Stage, from reported cases', row);
    // (in the humans colouring a country with no report shows all its people: the 80%+ shade)
    if (!metricHumans) legendItem(row, 'No reports', 'No government report yet: the country may still be infected', (s) => sv('rect', Object.assign({ class: 'st-0' }, SW_RECT), s));
    if (metricHumans) {
      humRows().forEach(([c, l]) =>
        legendItem(row, l, pg() ? T('legend.metric.fogTitle') : 'Share of the starting population still human, as reported', (s) => sv('rect', Object.assign({ class: c }, SW_RECT), s)));
      // (R-T round 4, SHOULD: the at-risk line in fog too, as the truth view's key has it)
      pgRiskNote(row);
    } else {
      const rows = [['st-1', 'Trace', 'Reported cases: under 1 in a million people'],
        ['st-2', 'Spreading', 'Reported cases: 1 in a million to 1 in 10,000'],
        ['st-3', 'Epidemic', 'Reported cases: 1 in 10,000 to 1 in 100'],
        ['st-4', pg() ? T('legend.st4') : 'Overrun', 'Reported cases: over 1 in 100']];
      rows.forEach(([c, l, t]) =>
        legendItem(row, l, t, (s) => sv('rect', Object.assign({ class: c }, SW_RECT), s)));
      fillLegendThr(rows);
    }
    // (pathogen mode: no government is ever lost or falls, so neither key shows)
    const nd = pg() ? null : legend.nodata;
    if (pg()) { if (!metricHumans) legendItem(row, 'Cleared', T('legend.cleared.title'), (s) => sv('rect', Object.assign({ class: 'cleared' }, SW_RECT), s)); return; }
    if (nd) {
      nd.textContent = '';
      nd.title = 'No data: contact with the government is lost, so its figures stopped at its last report';
      const sw = sv('svg', { class: 'swatch', viewBox: '0 0 16 10', width: 16, height: 10, 'aria-hidden': 'true' }, nd);
      sv('rect', Object.assign({ class: 'fog-nodata' }, SW_RECT), sw);
      sv('path', { class: 'overlay-collapsed', d: SW_PATH }, sw);
      hel('span', null, 'No data', nd);
      row.appendChild(nd);
      setHidden(nd, false);
    }
    legendItem(row, 'Fallen', 'Fine light hatching: the country is known to have fallen', (s) => {
      sv('rect', Object.assign({ class: metricHumans ? 'hum-1' : 'st-5' }, SW_RECT), s);
      sv('path', { class: 'overlay-fallen', d: SW_PATH }, s);
    });
    if (!metricHumans) legendItem(row, 'Cleared', 'Declared free of the infection', (s) => sv('rect', Object.assign({ class: 'cleared' }, SW_RECT), s));
  }
  function legendItem(row, label, title, build, wide, swW) {
    const it = hel('div', { class: 'legend-item' + (wide ? ' legend-item--wide' : ''), title }, null, row);
    const w = swW || 16;
    const s = sv('svg', { class: 'swatch' + (swW ? ' swatch--wide' : ''), viewBox: `0 0 ${w} 10`, width: w, height: 10, 'aria-hidden': 'true' }, it);
    build(s);
    hel('span', null, label, it);
    return it;
  }
  const SW_RECT = { x: 0.5, y: 0.5, width: 15, height: 9 };
  // Both hatches (collapsed government, fallen country) are drawn in either colouring, so both
  // are always keyed; the swatch fill underneath follows the active metric.
  const SW_PATH = 'M0.5 0.5h15v9h-15z';
  // (pathogen mode, R-T round 3, SHOULD: for a disease that only part of the population can catch, under a fifth of it, the
  // share map's line that no country reaches the strongest shade; R-T round 4: in fog too. Never under an exercise's
  // strain lock, where the room is not told the disease)
  function pgRiskNote(row) {
    const risk = pg() && sim ? +sim.params.atRisk : 1;
    if (risk < 0.2 && !exHideStrain()) hel('span', { class: 'legend-note' }, T('legend.metric.atRisk', { pct: fmtPct(risk, Math.abs(risk * 100 - Math.round(risk * 100)) < 1e-9 ? 0 : 1) }), row);
  }
  // (package 14, DM-3: the marks' own key stays beside the ramp in disease mode, so a hatched country is never unexplained)
  function fillLegendStages() {
    fillLegendRamp();
    if (pg()) legendItem(legend.rows[0], T('legend.orders'), T(fogActive() ? 'legend.orders.titleFog' : 'legend.orders.title'), (s) => { sv('rect', Object.assign({ class: 'st-0' }, SW_RECT), s); sv('path', { class: 'overlay-orders', d: SW_PATH }, s); sv('circle', { class: 'sw-orders-ring', cx: 8, cy: 5, r: 2.5 }, s); }, true);
  }
  function fillLegendRamp() {
    const row = legend.rows[0];
    // The "No data" key waits, hidden and untitled (as the page's markup has it), outside the rows unless fog is on.
    if (legend.nodata) { setHidden(legend.nodata, true); legend.nodata.removeAttribute('title'); legend.el.appendChild(legend.nodata); }
    row.textContent = '';
    fillLegendThr(null);
    if (fogActive()) { fillLegendStagesFog(row); return; }
    const hatchItems = (collapsedFill, fallenFill) => {
      legendItem(row, 'Collapsed', 'Coarse dark hatching: the government is lost and defences are failing', (s) => {
        sv('rect', Object.assign({ class: collapsedFill }, SW_RECT), s);
        sv('path', { class: 'overlay-collapsed', d: SW_PATH }, s);
      });
      legendItem(row, 'Fallen', `Fine light hatching: ${FALL_LINE}`, (s) => {
        sv('rect', Object.assign({ class: fallenFill }, SW_RECT), s);
        sv('path', { class: 'overlay-fallen', d: SW_PATH }, s);
      });
    };
    // (pathogen mode: no Collapsed or Fallen keys, which never occur)
    if (metricHumans) {
      // (pathogen mode, R-T round 3, SHOULDs: a head as fog's key has, and for a disease that only part of the population can
      // catch, under a fifth of it, the line that no country reaches the strongest shade)
      if (pg()) hel('span', { class: 'legend-head' }, T('legend.metric.head'), row);
      humRows().forEach(([c, l]) =>
        legendItem(row, l, pg() ? T('legend.metric.title') : 'Share of the starting population still human', (s) => sv('rect', Object.assign({ class: c }, SW_RECT), s)));
      if (!pg()) hatchItems('hum-3', 'hum-1');
      pgRiskNote(row);
      return;
    }
    const rows = [['st-1', 'Trace', pg() ? T('legend.st1.title') : 'Under 1 in a million people infected'],
      ['st-2', 'Spreading', '1 in a million to 1 in 10,000'],
      ['st-3', 'Epidemic', '1 in 10,000 to 1 in 100'],
      ['st-4', pg() ? T('legend.st4') : 'Overrun', 'Over 1 in 100']];
    rows.forEach(([c, l, t]) =>
      legendItem(row, l, t, (s) => sv('rect', Object.assign({ class: c }, SW_RECT), s)));
    fillLegendThr(rows);
    if (!pg()) hatchItems('st-c', 'st-5');
    legendItem(row, 'Cleared', pg() ? T('legend.cleared.title') : 'Infection gone after it arrived', (s) => sv('rect', Object.assign({ class: 'cleared' }, SW_RECT), s));
  }
  function fillLegendMarks() {
    const row = legend.rows[1];
    row.textContent = '';
    legendItem(row, 'Borders sealed', 'Dashed outline: the country has sealed its borders (land, links and sea routes)',
      (s) => sv('path', { class: 'overlay-border', d: 'M1.5 1.5h13v7h-13z' }, s));
    // (R-T round 5: in disease mode a grounding cuts most flights, and some still fly)
    legendItem(row, pg() ? T('legend.air') : 'Flights grounded', pg() ? T('legend.air.title') : 'Slashed ring: airports closed',
      (s) => { sv('circle', { class: 'airport closed', cx: 8, cy: 5, r: 3.6 }, s); sv('line', { class: 'airport-slash', x1: 4.4, y1: 8.6, x2: 11.6, y2: 1.4 }, s); });
    // Fog of war: nothing undetected, denying, bitten-only or by sea is drawn, so their keys go too.
    const fogOn = fogActive();
    if (!fogOn) legendItem(row, 'Undetected', 'Dotted outline: infected but not yet noticed',
      (s) => sv('rect', Object.assign({ class: 'is-hidden' }, SW_RECT), s));
    // Realism package 3: a government that knows but has not told anyone (dash-dot, apart from the dotted
    // undetected outline in pattern as well as hue).
    if (DENY && !fogOn) {
      legendItem(row, pg() ? T('legend.denying') : 'Denying', pg() ? T('legend.denying.title') : 'Dash-dot outline: the government knows of its outbreak but denies it. It may still have sealed its borders or grounded flights because of other countries\' news; the dash-dot then replaces the sealed-border dashes (the tooltip says which)',
        (s) => sv('rect', Object.assign({ class: 'is-denying' }, SW_RECT), s));
    }
    if (!fogOn) legendItem(row, 'Infected flight', pg() ? T('legend.flight.title') : 'Arc: bitten travellers in the air',
      (s) => { sv('path', { class: 'arc', d: 'M1 9 Q7 -2 14 5', fill: 'none' }, s); sv('circle', { class: 'arc-head', cx: 14, cy: 5, r: 1.8 }, s); });
    // (pathogen mode: nobody ill travels, so no flight lands anyone ill or is held)
    if (!pg()) legendItem(row, 'Zombies walk off', 'Hollow square: passengers turned in flight and walked off as zombies',
      (s) => { sv('path', { class: 'arc arc-z', d: 'M1 9 Q7 -2 13 4.5', fill: 'none' }, s); sv('rect', { class: 'arc-zhead', x: 11.2, y: 2.7, width: 3.6, height: 3.6 }, s); });
    if (!pg()) legendItem(row, 'Held on landing', '\u00d7: airport crews held the zombies aboard' + (fogOn ? '' : '; the arc fades when nobody infected got off'),
      (s) => { sv('path', { class: 'arc arc-held', d: 'M1 9 Q6 -1 11 4', fill: 'none' }, s); sv('path', { class: 'held-x', d: 'M10.6 2.1l4 4m0-4l-4 4' }, s); });
    if (world.seaFrom && world.seaFrom[N] > 0 && !fogOn) {
      legendItem(row, 'Sea crossing', pg() ? T('legend.sea.title') : 'Dashed curve: bitten people crossing by ferry or boat',
        (s) => { sv('path', { class: 'arc-sea', d: 'M1 8.5 Q7.5 0.5 14 7', fill: 'none' }, s); sv('path', { class: 'arc-sea-head', d: 'M11.4 4.4l2.8 2.7-3.6 1', fill: 'none' }, s); });
    }
    if (map.dots.length) {
      legendItem(row, 'Small country (too small to draw)', 'Dot: a country too small for the 1:110m map; it works like any other country',
        (s) => sv('circle', { class: 'country point st-0', cx: 8, cy: 5, r: 3.2 }, s), true);
    }
    // Package 4: the regions of the largest countries, when zoomed in or selected.
    if (NR) {
      const ph = pg() ? [0, 1] : [0, 1, 2, 3];
      const it = legendItem(row, pg() ? T('legend.regions') : 'Regions: untouched, infected, overrun, fallen',
        pg() ? T('legend.regions.title') : 'Dots in the largest countries, shown when you zoom in or select the country: a plain dot is untouched, a red ring infected, a solid red dot overrun, a dot in the text colour fallen. A blue ring marks the last free region.',
        (s) => ph.forEach((k) => sv('circle', { class: 'region rg-' + k, cx: 4 + 8 * k, cy: 5, r: 3.1 }, s)), true, 8 * ph.length);
      it.setAttribute('data-regional', '');
    }
  }

  /* ================
   * 7. Tooltip
   * ================ */
  const tip = { el: null, idx: -1, r: -1, gone: -1 };   // gone: the country whose tooltip Esc dismissed (package 12, E2)

  function tipShow(i, r) {
    tip.idx = i;
    tip.r = i >= 0 && r != null ? r : -1;
    // A region's tooltip, and a split country's (its "Regions" row), show region text (SPEC §5.3, data-regional).
    if (tip.r >= 0 || (i >= 0 && isSplit(i))) tip.el.setAttribute('data-regional', ''); else tip.el.removeAttribute('data-regional');
    if (i < 0 || !sim) { setHidden(tip.el, true); return; }
    renderTip();
    // (package 12, E2: dismissed by Esc, it stays away while the pointer is still on that country)
    setHidden(tip.el, i === tip.gone);
  }
  // A region dot's tooltip (SPEC §5.4): "{Region}, {Country} · {people} · {open}% in the open · reached day {d}" (or
  // "untouched"), plus "overrun day {d}" / "fell day {d}"; its zombies, and a last-free-region note.
  function renderRegionTip(r) {
    if (fogActive() && renderRegionTipFog(r)) return;
    const i = rCountryOf(r), d = viewDay(), rv = regionData();
    const ph = rv ? rPhase(r, d) : 0, p0 = world.rPop0[r];
    const stamp = (a) => a >= 0 && a <= d;
    const parts = [fmtPop(p0) + ' people', `${rv ? fmtPct(rOpenFrac(r, rv, d), 0) : '100%'} in the open`,
      stamp(sim.rFirstDay[r]) ? `reached day ${sim.rFirstDay[r]}` : 'untouched'];
    // (pathogen mode: nobody is "in the open"; a region's ill people instead)
    if (pg()) parts.splice(1, 1);
    if (stamp(sim.rOverDay[r])) parts.push(`overrun day ${sim.rOverDay[r]}`);
    if (stamp(sim.rFallDay[r])) parts.push(`fell day ${sim.rFallDay[r]}`);
    let html = `<div class="tt-name">${esc(rAddress(r))}</div><span class="chip chip--rg chip--rg-${ph}">${esc(RG_PHASE[ph])}</span>` +
      `<div class="tt-line">${esc(parts.join(' · '))}</div>`;
    if (rv && ph > 0) html += ttRow(pg() ? T('tip.region.ill') : 'Zombies', fmtCount(rv.Z[r]));
    if (rv && lastFree(i, rv) === r) html += `<div class="tt-note">The last free region of ${esc(nameIn(i))}</div>`;
    if (r === pzRegion()) html += pg() ? `<div class="tt-note">${esc(T('tip.origin'))}</div>` : '<div class="tt-note">Patient zero began here</div>';
    setHTML(tip.el, html);
  }
  // Fog of war: the region's phase on its country's latest data day, and the stamps up to that day; no share in the
  // open, no zombies, no last free region.
  function renderRegionTipFog(r) {
    const v = officialView();
    if (!v) return false;
    const i = rCountryOf(r), ph = fogPhase(r, v), p0 = world.rPop0[r];
    let html = `<div class="tt-name">${esc(rAddress(r))}</div>`;
    if (ph < 0) html += `<span class="chip chip--clean">${esc(OST_LABEL[OST.NONE])}</span><div class="tt-line">${esc(fmtPop(p0) + ' people')}</div>`;
    else {
      // (pathogen mode, R-T round 4 SHOULD: the first day dated back, as the Regions list's chip has it)
      const a = v.asOf[i], stamp = (x) => x >= 0 && x <= a, E = exEarly(i), at = (w, x) => (E && x <= E[0] ? `${w} ${xt(E[1], { day: E[3] })}` : pg() && w === 'reached' ? T('rg.reachedFogTip', { day: x }) : `${w} day ${x}`);
      const parts = [fmtPop(p0) + ' people', stamp(sim.rFirstDay[r]) ? at('reached', sim.rFirstDay[r]) : 'untouched'];
      if (stamp(sim.rOverDay[r])) parts.push(at('overrun', sim.rOverDay[r]));
      if (stamp(sim.rFallDay[r])) parts.push(at('fell', sim.rFallDay[r]));
      parts.push(`as of day ${a}`);
      html += `<span class="chip chip--rg chip--rg-${ph}">${esc(RG_PHASE[ph])}</span><div class="tt-line">${esc(parts.join(' · '))}</div>`;
    }
    if (r === pzRegion()) html += pg() ? `<div class="tt-note">${esc(T('tip.origin'))}</div>` : '<div class="tt-note">Patient zero began here</div>';
    setHTML(tip.el, html);
    return true;
  }
  function tipMove(e) {
    const r = map.wrap.getBoundingClientRect();
    const tw = tip.el.offsetWidth || 220, th = tip.el.offsetHeight || 150;
    let x = e.clientX - r.left + 16, y = e.clientY - r.top + 16;
    if (x + tw > r.width - 4) x = e.clientX - r.left - tw - 16;
    if (y + th > r.height - 4) y = e.clientY - r.top - th - 12;
    tip.el.style.left = Math.round(Math.max(4, x)) + 'px';
    tip.el.style.top = Math.round(Math.max(4, y)) + 'px';
  }
  const ttRow = (k, v) => `<div class="tt-row"><span class="tt-k">${esc(k)}</span><span class="tt-v">${esc(v)}</span></div>`;
  // The status chip of a country on the view day: "Denying" replaces "Outbreak" while the government knows but has not
  // announced (realism package 3, SPEC §5.6). Returns [class suffix, label].
  function chipOf(i, v) {
    if (v.official) { const o = v.ost[i]; return [OST_CHIP[o] || 'clean', ostLabel(o) || '']; }
    const st = v.status[i];
    // (R-T step 9, round 4: in disease mode "Not announced", never "Denying")
    return isDenying(i, v) ? ['denying', pg() ? T('cp.chip.notAnnounced') : 'Denying'] : [STATUS_KEYS[st], stLabel(st)];
  }
  // The day a country's current denial began (its detection day): the first day of the run of DENYING history rows
  // that ends on day d, or -1 when it is not denying on day d.
  function denialStart(i, d) {
    const h = sim.hist;
    if (!DENY) return -1;
    if (!h || !h.flags) return sim.state.detectDay[i];
    let t = d;
    if (!(h.flags[t * N + i] & DENY)) return -1;
    while (t > 0 && (h.flags[(t - 1) * N + i] & DENY)) t--;
    return t;
  }
  // What a denying country has closed anyway (realism package 3): its own outbreak triggers nothing, but its neighbours',
  // its air partners' announcements and the global alert still do. "sealed its borders", "grounded its flights", both, or ''.
  function closedByOthers(i, v) {
    const f = v.flags[i];
    const b = !!(sealDeg[i] && (f & FLAG.BORDER_CLOSED)), a = !!(airDeg[i] && (f & FLAG.AIR_CLOSED));
    return b && a ? 'sealed its borders and grounded its flights' : b ? 'sealed its borders' : a ? 'grounded its flights' : '';
  }
  function renderTip() {
    const i = tip.idx;
    if (i < 0 || !sim || tip.el.hidden && tip.idx < 0) return;
    if (tip.r >= 0 && regOn()) { renderRegionTip(tip.r); return; }
    const c = world.countries[i], v = viewData();
    const [ck, cl] = chipOf(i, v);
    let html = `<div class="tt-name">${esc(c.name)}</div><span class="chip chip--${ck}">${esc(cl)}</span>`;
    if (v.official) { renderTipFog(i, v, html); return; }
    if (ck === 'denying') {
      const since = denialStart(i, viewDay());
      if (since >= 0) html += `<div class="tt-note">${pg() ? esc(T('tip.denying', { day: since })) : `Officials have known since day ${since}`}</div>`;
      const shut = closedByOthers(i, v);
      if (shut) html += `<div class="tt-note">${esc(cap1(shut))} all the same, after other countries' news</div>`;
    }
    if (!world.inhabited[i]) {
      html += ttRow('Population', 'None');
      setHTML(tip.el, html);
      return;
    }
    const H = humansOf(i, v), R = hiddenOf(i, v);
    if (pg()) {
      // Package 11: people ever infected (with their share of the country) and infected now, ill or not.
      const ev = pgEver(i, v);
      // (one decimal, as the panel's row: a share under 1% reads "<0.1%" or "0.4%", never "<1%" beside the panel's figure)
      html += ttRow(T('tip.people'), pgCountPct(ev, pop0[i])) + ttRow(T('tip.active'), fmtCount(v.E[i] + v.Z[i]));
      // (R-T round 3: infected now above the infections acquired here is imported cases, and the tooltip says so)
      if (Math.round(v.E[i] + v.Z[i]) > Math.round(ev)) html += `<div class="tt-note tt-imp">${esc(T('tip.imported'))}</div>`;
    } else {
      html += ttRow('Humans left', `${fmtCount(H)} · ${fmtPct(leftFrac(i, v), 0)}`);
      if (R >= 0.5) html += ttRow('In hiding', fmtCount(R));
      html += ttRow('Zombies', fmtCount(v.Z[i]));
    }
    html += ttRow('First case', firstCaseText(i, viewDay()));
    // A split country: how many of its regions the infection has reached, overrun and taken (package 4).
    if (regOn() && isSplit(i)) {
      const d = viewDay(), n = [0, 0, 0, 0];
      for (let r = rFirstOf(i); r < rEndOf(i); r++) n[rPhase(r, d)]++;
      const hit = n[1] + n[2] + n[3];
      html += ttRow('Regions', `${hit} of ${rCount(i)} reached` + (n[2] + n[3] ? ` · ${n[2] + n[3]} overrun` : ''));
    }
    const f = v.flags[i];
    // A country with no land borders, links or sea routes has nothing to seal (and none to fly, none to ground).
    html += ttRow('Borders', !sealDeg[i] ? 'None' : f & FLAG.BORDER_CLOSED ? 'Sealed' : 'Open');
    html += ttRow('Flights', !airDeg[i] ? 'None' : f & FLAG.AIR_CLOSED ? (pg() ? T('tip.air.closed') : 'Grounded') : 'Flying');
    html += sparkSVG(i);
    setHTML(tip.el, html);
  }

  // Fog of war: the official figures, the report's date, the first report; the Regions row in reported phases; the
  // Borders and Flights rows as ever (public acts); the sparkline in reported figures.
  function renderTipFog(i, v, html) {
    const d = viewDay(), o = v.ost[i];
    if (!world.inhabited[i]) { setHTML(tip.el, html + ttRow('Population', 'None')); return; }
    // (package 14, FW-6: equal reported cases and dead say the dead are among the cases; FW-1: a fallen country's last
    // report is its final one, with the day contact was lost)
    const cs = fmtCount(v.cases[i]), rc = ttRow('Reported cases', cs);
    if (o !== OST.NONE) html += (v.D[i] >= 1 && cs === fmtCount(v.D[i]) ? rc.replace('</span>', '</span><span class="tt-q">(deaths included)</span>') : rc) + ttRow(pg() ? T('tip.dead.fog') : 'Reported dead', fmtCount(v.D[i])) + ttRow(pg() ? T('tip.active.fog') : 'Reported zombies', fmtCount(v.Z[i]));
    html += `<div class="tt-asof">${esc(fogFinal(i, v, d))}</div>`;
    const a = sim.state.announceDay ? sim.state.announceDay[i] : -1;
    html += ttRow('First reported', o !== OST.NONE && a >= 0 && a <= d ? `Day ${a}` : 'None yet');
    if (regOn() && isSplit(i) && o !== OST.NONE) {
      const n = [0, 0, 0, 0];
      for (let r = rFirstOf(i); r < rEndOf(i); r++) n[Math.max(0, fogPhase(r, v))]++;
      const hit = n[1] + n[2] + n[3];
      html += ttRow('Regions', `${hit} of ${rCount(i)} reached` + (n[2] + n[3] ? ` · ${n[2] + n[3]} overrun` : ''));
    }
    const f = v.flags[i];
    html += ttRow('Borders', !sealDeg[i] ? 'None' : f & FLAG.BORDER_CLOSED ? 'Sealed' : 'Open');
    html += ttRow('Flights', !airDeg[i] ? 'None' : f & FLAG.AIR_CLOSED ? (pg() ? T('tip.air.closed') : 'Grounded') : 'Flying');
    html += sparkSVGFog(i);
    setHTML(tip.el, html);
  }
  // A step line through daily values: official figures change only on publication days.
  function stepPath(arr, len, X, Y, maxPts) {
    const idx = sampleIdx(len, Math.max(8, maxPts));
    let d = '';
    for (const k of idx) {
      const x = f1(X(k)), y = f1(Y(arr[k]));
      d += d ? 'H' + x + 'V' + y : 'M' + x + ',' + y;
    }
    return d;
  }
  // The tooltip's sparkline in fog: reported cases (dashed) and reported zombies (solid) as steps, on a log scale of
  // the country's people.
  function sparkSVGFog(i) {
    const d = viewDay(), W = 200, Hh = 44, A = fogCountrySeries(i, d), xm = Math.max(d, 10);
    const lmax = Math.max(3, Math.log10(pop0[i] || 1000));
    const X = (t) => t / xm * W, Y = (v) => Hh - 2 - (Hh - 4) * Math.min(1, log10p(v) / lmax);
    return `<svg class="tt-spark" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" aria-hidden="true">` +
      `<path class="line-off-cases" d="${stepPath(A.cases, A.len, X, Y, W)}"/><path class="line-off-zombies" d="${stepPath(A.active, A.len, X, Y, W)}"/></svg>`;
  }
  function sparkSVG(i) {
    const d = viewDay(), W = 200, Hh = 44;
    const A = countryArrays(i, d);
    const xm = Math.max(d, 10);
    const P = stackPaths(A, (t) => t / xm * W, (f) => Hh * (1 - f), 0, W);
    return `<svg class="tt-spark" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" aria-hidden="true">` +
      `<path class="area-humans" d="${P.hum}"/>${P.hid ? `<path class="area-hidden" d="${P.hid}"/>` : ''}` +
      `<path class="area-bitten" d="${P.bit}"/><path class="area-bitten-hatch" d="${P.bit}"/>` +
      `<path class="area-zombies" d="${P.zom}"/>${P.rec ? `<path class="area-recovered" d="${P.rec}"/>` : ''}<path class="area-dead" d="${P.dead}"/></svg>`;
  }

  // Lineage helpers (live state; lineage is set once, on first arrival).
  function lineage(i) {
    const s = sim.state, n = arrivedAs.get(sim);
    return { first: s.firstDay[i], src: s.source[i], via: s.via[i], fa: s.viaFromAirport[i], ta: s.viaToAirport[i], zf: n ? n[i] : 0 };
  }
  // What the flight that first infected a country carried on landing. The engine keeps the route but not what
  // the passengers had become, so the app reads it off each day's seeding records as the live run steps:
  // 1 = only zombies got off (they turned in flight), 2 = zombies and bitten passengers, 0 = bitten only or not by air.
  const arrivedAs = new WeakMap();
  function noteArrivals(s) {
    let a = arrivedAs.get(s);
    if (!a) { a = new Uint8Array(N); arrivedAs.set(s, a); }
    const st = s.state;
    for (const f of s.flights) {
      if (!f.seeded) break;   // seeding records lead the day's list
      if (f.mode !== 'air' || st.firstDay[f.to] !== f.day || st.source[f.to] !== f.from) continue;   // not a first arrival
      const z = (+f.zombies || 0) - (+f.contained || 0), b = (+f.count || 0) - (+f.zombies || 0);
      if (z >= 0.5) a[f.to] = b >= 0.5 ? 2 : 1;
    }
  }
  // Sea crossings (realism package 3). The engine's day records keep only the biggest movements of the day, which
  // leaves out almost every crossing but the seeding ones, so the app reads each day's crossings off sim.seaFlowE
  // (cumulative bitten movers per sea edge) as the live run steps: one record per directed route that carried at least
  // half a person that day, flagged `seeded` when the engine's own record says the crossing infected the country.
  const seaLog = new WeakMap();
  function noteSea(s) {
    const w = world, flow = s.seaFlowE;
    if (!w.seaFrom || !flow || !flow.length) return;
    let L = seaLog.get(s);
    if (!L || L.day !== s.day - 1) {
      // A run this log has not followed day by day starts from its current totals (no crossings recorded today).
      const fresh = !L && s.day <= 1;
      L = { prev: fresh ? new Float64Array(flow.length) : Float64Array.from(flow), day: s.day - 1, days: [] };
      seaLog.set(s, L);
      if (!fresh) { L.day = s.day; return; }
    }
    const recs = [];
    for (let i = 0; i < N; i++) {
      for (let e = w.seaFrom[i]; e < w.seaFrom[i + 1]; e++) {
        const d = flow[e] - L.prev[e];
        if (d >= 0.5) recs.push({ day: s.day, mode: 'sea', from: i, to: w.seaTo[e], route: w.seaRoute[e], count: d, seeded: false });
      }
    }
    L.prev.set(flow);
    L.day = s.day;
    for (const f of s.flights || []) {
      if (f.mode !== 'sea' || !f.seeded) continue;
      const r = recs.find((x) => x.from === f.from && x.to === f.to);
      if (r) r.seeded = true;
      else recs.push({ day: s.day, mode: 'sea', from: f.from, to: f.to, route: f.route, count: +f.count || 1, seeded: true });
    }
    L.days.push({ day: s.day, recs });
    while (L.days.length > 5) L.days.shift();
  }
  // The live run's sea crossings after day `day` (the last five days are kept).
  function seaSince(day) {
    const L = sim ? seaLog.get(sim) : null, out = [];
    if (L) for (const d of L.days) if (d.day > day && d.day <= sim.day) for (const r of d.recs) out.push(r);
    return out;
  }
  // The day's movements to draw: the engine's air and land records, and the sea crossings from the log above (fog: the notices').
  const fxFlights = (day) => (fogActive() ? fogFlights(day) : sim.flightsSince(day).filter((f) => f.mode !== 'sea').concat(seaSince(day)));
  // Every day the live run takes goes through here, so no first arrival is missed (sim.flights holds one day).
  function stepLive(s) {
    const ok = s.step(1);
    noteArrivals(s);
    noteSea(s);
    pgNote(s);      // (disease mode: the day's infections acquired per country, for a scrubbed day; nothing in zombie mode)
    fogSample(s);   // fog of war: the observer follows every live day (guarded; never stops the run)
    return ok;
  }
  // 1: everyone infectious who got off had turned; 2: zombies and still-bitten passengers both got off.
  const ARRIVED_AS = ['', 'arrived as zombies', 'arrived as zombies and bitten'];
  function aptCode(k) {
    const a = world.airports[k];
    return a ? (a.iata || a.city || '') : '';
  }
  // Sea routes (realism package 3): the route of a country's first arrival by sea, from its `arrival` event (the
  // engine's lineage keeps the source and the mode, not the route). Indexed once per run, as events come in.
  // Package 4: the region of a split country its first arrival (or patient zero) landed in, from the event's data.region.
  const seaArr = { sim: null, scanned: 0, by: new Map(), rg: new Map() };
  function scanArrivals() {
    if (seaArr.sim !== sim || seaArr.scanned > sim.events.length) { seaArr.sim = sim; seaArr.scanned = 0; seaArr.by = new Map(); seaArr.rg = new Map(); }
    const evs = sim.events;
    for (let k = seaArr.scanned; k < evs.length; k++) {
      const e = evs[k];
      if (e.type === 'arrival' && e.key && e.data && e.data.via === 'sea' && e.data.route != null && !seaArr.by.has(e.key)) seaArr.by.set(e.key, +e.data.route);
      if ((e.type === 'arrival' || e.type === 'outbreak') && e.key && e.data && e.data.region >= 0 && !seaArr.rg.has(e.key)) seaArr.rg.set(e.key, +e.data.region);
    }
    seaArr.scanned = evs.length;
  }
  function seaRouteOf(i) {
    if (!sim) return null;
    scanArrivals();
    const r = seaArr.by.get(keyOf(i));
    return r != null && ZDATA.sea && ZDATA.sea[r] ? ZDATA.sea[r] : null;
  }
  // The region (global index) where country i's first cases appeared, or −1.
  function firstRegionOf(i) {
    if (!sim || !regOn() || !isSplit(i)) return -1;
    scanArrivals();
    const r = seaArr.rg.get(keyOf(i));
    return r != null ? r : -1;
  }
  // "by boat from Libya (Central Mediterranean)" / "by ferry from Italy (Strait of Sicily: Pozzallo – Valletta)".
  function seaHow(i, L) {
    const R = seaRouteOf(i);
    return R ? `by ${R.kind === 'boat' ? 'boat' : 'ferry'}` : 'by sea';
  }
  function firstCaseText(i, d) {
    const L = lineage(i);
    if (L.first < 0 || L.first > d) return 'None yet';
    const day = `Day ${L.first}`;
    switch (L.via) {
      case 1: return exSeeded(i) ? xt('origin.seeded', { day: L.first }) : pg() ? T('first.origin', { day }) : `${day}, patient zero`;
      case 2: return (L.fa >= 0 && L.ta >= 0 ? `${day}, flight ${aptCode(L.fa)}→${aptCode(L.ta)}` : `${day}, by air from ${nameIn(L.src)}`) +
        (L.zf ? ' · ' + ARRIVED_AS[L.zf] : '');
      case 3: return `${day}, across the border from ${nameIn(L.src)}`;
      case 4: return `${day}, by fixed link from ${nameIn(L.src)}`;
      case 5: { const R = seaRouteOf(i); return `${day} · ${seaHow(i, L)} from ${nameIn(L.src)}${R ? ` (${R.name})` : ''}`; }
      default: return day;
    }
  }

  /* ================
   * 8. Stacked-share charts (timeline, country chart, sparkline)
   * ================ */
  // Per-country absolute series 0..upto from the per-day history.
  // The humans series includes anyone in hiding (hist.S is S alone); r is the hidden part of it, or null.
  // Package 11: in pathogen mode R (the people outside the chains of spread) joins the bottom band, never hidden, and q
  // holds the recovered (the engine's per-country history, pathogenView), the fifth band.
  function countryArrays(i, upto) {
    const h = sim.hist, len = Math.max(1, upto + 1), P = pg();
    const s = new Float64Array(len), e = new Float64Array(len), z = new Float64Array(len), dd = new Float64Array(len);
    const r = h && h.R && !P ? new Float64Array(len) : null, q = P ? new Float64Array(len) : null;
    if (h) {
      for (let d = 0; d < len; d++) {
        const k = d * N + i;
        s[d] = h.S[k]; e[d] = h.E[k]; z[d] = h.Z[k]; dd[d] = h.D[k];
        if (r) { r[d] = h.R[k]; s[d] += r[d]; } else if (q) { const pv = sim.pathogenView(d); s[d] += h.R[k]; q[d] = pv ? pv.Q[i] : 0; }
      }
    }
    return { len, s, e, z, dd, r, q };
  }
  // The world's recovered, in hospital and ever infected per day to today (pathogen mode), cached per run and day.
  let pgsc = { sim: null, day: -1, v: null };
  const pgSeries = () => { if (pgsc.sim !== sim || pgsc.day !== sim.day) pgsc = { sim, day: sim.day, v: sim.pathogenSeries() }; return pgsc.v; };
  // Four band paths (bottom→top: humans, bitten, zombies, dead) as shares of `total` (or of each day's sum).
  // With A.r, `hid` is the hidden overlay: the top slice of the humans band (never stacked on top of it),
  // from humans − hidden up to humans; null when nobody hides on any plotted day.
  // Package 11: with A.q (pathogen mode) a fifth band, `rec` (the recovered), lies between the ill and the dead.
  function stackPaths(A, X, Y, total, maxPts) {
    const idx = sampleIdx(A.len, Math.max(8, maxPts || 2000));
    const n = idx.length;
    const xs = new Float64Array(n), c1 = new Float64Array(n), c2 = new Float64Array(n), c3 = new Float64Array(n);
    const ch = A.r ? new Float64Array(n) : null, cq = A.q ? new Float64Array(n) : null;
    let anyHid = false;
    for (let k = 0; k < n; k++) {
      const d = idx[k], s = A.s[d], e = A.e[d], z = A.z[d];
      const t = total || (cq ? s + e + z + A.q[d] + A.dd[d] : s + e + z + A.dd[d]) || 1;
      xs[k] = X(d);
      c1[k] = Y(clamp01(s / t));
      c2[k] = Y(clamp01((s + e) / t));
      c3[k] = Y(clamp01((s + e + z) / t));
      if (ch) { const r = Math.min(s, A.r[d]); ch[k] = Y(clamp01((s - r) / t)); if (r > 0) anyHid = true; }
      if (cq) cq[k] = Y(clamp01((s + e + z + A.q[d]) / t));
    }
    const y0 = Y(0), y1 = Y(1);
    return { hum: bandStr(xs, null, c1, y0, y1), bit: bandStr(xs, c1, c2, y0, y1), zom: bandStr(xs, c2, c3, y0, y1), dead: bandStr(xs, cq || c3, null, y0, y1),
      hid: anyHid ? bandStr(xs, ch, c1, y0, y1) : null, rec: cq ? bandStr(xs, c3, cq, y0, y1) : null };
  }
  function bandStr(xs, lo, hi, y0, y1) {
    const n = xs.length;
    if (!n) return '';
    let s = 'M' + f1(xs[0]) + ',' + f1(hi ? hi[0] : y1);
    for (let k = 1; k < n; k++) s += 'L' + f1(xs[k]) + ',' + f1(hi ? hi[k] : y1);
    for (let k = n - 1; k >= 0; k--) s += 'L' + f1(xs[k]) + ',' + f1(lo ? lo[k] : y0);
    return s + 'Z';
  }

  /* ================
   * 9. Canvas overlay (#fx): arcs, chevrons, pulses
   * ================ */
  const fx = {
    canvas: null, ctx: null, dpr: 1, w: 0, h: 0, path: null,
    arcs: [], chev: [], pulses: [], rings: [], sea: [],
    staticList: null, staticSea: null, staticKey: '',
  };

  function initFx() {
    fx.canvas = $('fx');
    fx.ctx = fx.canvas.getContext('2d');
  }
  function fxResize() {
    if (!fx.canvas || !map.w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    fx.dpr = dpr; fx.w = map.w; fx.h = map.h;
    fx.canvas.width = Math.max(1, Math.round(map.w * dpr));
    fx.canvas.height = Math.max(1, Math.round(map.h * dpr));
    fx.path = d3.geoPath(map.proj, fx.ctx);
    fxRender(performance.now());
  }
  const arcCap = () => (isPhone() ? 12 : 40);
  const seaCap = () => (isPhone() ? 6 : 16);
  // A sea crossing's ports, from the record's `from` country to its `to` country (null: the countries' centres).
  function seaPorts(f) {
    const R = ZDATA.sea && f.route >= 0 ? ZDATA.sea[f.route] : null;
    if (!R || !R.portA || !R.portB) return { pa: null, pb: null, km: 0 };
    const fwd = R.a === keyOf(f.from);
    const pa = fwd ? R.portA : R.portB, pb = fwd ? R.portB : R.portA;
    return { pa, pb, km: d3.geoDistance(pa, pb) * 6371 };
  }
  // The arc of a sea crossing on the plate: a quadratic curve from port to port, bowed 15% of its length to the left
  // of the direction of travel (so the two directions of a route never share a curve). Anything that hit-tests a sea
  // arc must use this curve.
  function seaCurve(a) {
    const A = a.pa ? map.proj(a.pa) : map.cxy[a.from], B = a.pb ? map.proj(a.pb) : map.cxy[a.to];
    if (!A || !B) return null;
    const dx = B[0] - A[0], dy = B[1] - A[1];
    // A quadratic's sagitta is half its control point's offset: 0.3 × the chord bows the curve by 15% of it.
    return { A, B, C: [(A[0] + B[0]) / 2 + 0.3 * dy, (A[1] + B[1]) / 2 - 0.3 * dx] };
  }
  const qAt = (c, t) => {
    const u = 1 - t;
    return [u * u * c.A[0] + 2 * u * t * c.C[0] + t * t * c.B[0], u * u * c.A[1] + 2 * u * t * c.C[1] + t * t * c.B[1]];
  };
  // The dashed curve from the start to t (de Casteljau), and a 3 px chevron along the curve at t.
  function seaStroke(ctx, c, t, alpha, width) {
    const t1 = Math.min(1, t);
    const q1 = [c.A[0] + (c.C[0] - c.A[0]) * t1, c.A[1] + (c.C[1] - c.A[1]) * t1], q2 = qAt(c, t1);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = tok.sea;
    ctx.lineWidth = width;
    ctx.setLineDash([3.5, 2.5]);
    ctx.beginPath();
    ctx.moveTo(c.A[0], c.A[1]);
    ctx.quadraticCurveTo(q1[0], q1[1], q2[0], q2[1]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function seaHead(ctx, c, t, alpha) {
    const p = qAt(c, t), u = 1 - t;
    const tx = 2 * u * (c.C[0] - c.A[0]) + 2 * t * (c.B[0] - c.C[0]), ty = 2 * u * (c.C[1] - c.A[1]) + 2 * t * (c.B[1] - c.C[1]);
    const ang = Math.atan2(ty, tx), k = 3 * markScale();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(p[0] - k * Math.cos(ang - 0.7), p[1] - k * Math.sin(ang - 0.7));
    ctx.lineTo(p[0], p[1]);
    ctx.lineTo(p[0] - k * Math.cos(ang + 0.7), p[1] - k * Math.sin(ang + 0.7));
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = tok.surface;
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tok.sea;
    ctx.stroke();
  }

  // What a flight carried on landing (realism package 1: bitten passengers can turn in flight).
  // 0: bitten travellers only; 1: zombies aboard who got past the airport crews; 2: zombies aboard, all held.
  function flightKind(f) {
    const z = +f.zombies || 0;
    if (!(z >= 0.5)) return 0;
    return z - (+f.contained || 0) >= 0.5 ? 1 : 2;
  }
  // A held flight (kind 2) on which nobody infectious got off: no bitten passenger landed and it seeded nothing.
  // Only such a flight fades; one that also landed bitten passengers (or infected the country) is drawn in full; a fog arc never.
  const quietHeld = (f) => !f.notice && flightKind(f) === 2 && !f.seeded && (+f.count || 0) - (+f.zombies || 0) < 0.5;
  // Where along the path a zombie flight's head turns: the mean turning time of a passenger who boards in the
  // second bitten stage and turns before landing (rate 2/incubDays a day; flight 3 h + 1 h per 800 km),
  // as a share of the flight. A Sprinter turns soon after take-off, a Shambler on a long-haul flight mid-way.
  function turnPoint(km) {
    const inc = Math.max(0.01, +(sim && sim.params && sim.params.incubDays) || 1);
    const K = ZSim.CONSTANTS || {};
    const hours = (K.FLIGHT_BASE_H || 3) + Math.max(0, +km || 0) / (K.FLIGHT_KMH || 800);
    const x = (2 / inc) * hours / 24;
    return clamp(x > 1e-6 ? 1 / x - 1 / Math.expm1(x) : 0.5, 0.08, 0.85);
  }
  const FLASH_MS = 650, HELD_MS = 1100;   // landing marks: zombies' flash, the held flight's ×

  // New flights → moving arcs (air) and chevrons (land/link seeding).
  // Fog of war (fxFlights, drawStaticArcs): no flight record; one arc per zombieFlight notice after day `since`, from the notice
  // alone (its airports; held or not as its text says: zombies 1, contained 1 or 0), never seeded or faded, so at any speed.
  let zfn = { sim: null, n: 0, recs: [] };
  function fogFlights(since) {
    if (zfn.sim !== sim || zfn.n > sim.events.length) zfn = { sim, n: 0, recs: [] };
    for (let k = zfn.n; k < sim.events.length; k++) {
      const e = sim.events[k], d = e.data || {}, A = world.airports[d.fromAirport], B = world.airports[d.toAirport];
      if (e.type === 'zombieFlight' && e.key && A && B) zfn.recs.push({ notice: true, day: e.day, mode: 'air', to: world.indexOf(e.key), fromAirport: d.fromAirport,
        toAirport: d.toAirport, toRegion: -1, km: d3.geoDistance([A.lon, A.lat], [B.lon, B.lat]) * 6371, seeded: false, count: 0, zombies: 1, contained: zfHeld(e) ? 1 : 0 });
    }
    zfn.n = sim.events.length;
    return zfn.recs.filter((f) => f.day > since && f.day <= sim.day);
  }
  function fxAddFlights(list, initial) {
    if (!list || !list.length || reduced() || scrubbing()) return;
    const now = performance.now(), dayMs = 1000 / SPEED_DPS[speed], cap = arcCap();
    const air = [], sea = [];
    for (const f of list) {
      if (f.mode === 'air') {
        if (f.fromAirport >= 0 && f.toAirport >= 0 && (initial || speed < 3 || f.seeded || f.notice)) air.push(f);
      } else if (f.mode === 'sea') {
        // At speed 3 only the crossings that infect a country are drawn, as with flights.
        if (initial || speed < 3 || f.seeded) sea.push(f);
      } else if (f.seeded) {
        // Package 4: a land crossing from or into a split country starts or ends at the border region the engine chose.
        fx.chev.push({ from: f.from, to: f.to, fr: f.fromRegion >= 0 ? f.fromRegion : -1, tr: f.toRegion >= 0 ? f.toRegion : -1,
          start: initial ? now - Math.random() * 700 : now + Math.random() * dayMs * 0.6 });
      }
    }
    // Sea crossings: seeding ones first, then the busiest; duration min(1600, 500 + 0.4·km) ms ÷ speed.
    sea.sort((a, b) => (b.seeded - a.seeded) || (b.count - a.count));
    for (const f of sea.slice(0, seaCap())) {
      const P = seaPorts(f);
      const dur = Math.min(1600, 500 + 0.4 * P.km) / speed;
      const start = initial ? now - dur * (0.1 + 0.8 * Math.random()) : now + Math.random() * dayMs * 0.85;
      fx.sea.push({ from: f.from, to: f.to, pa: P.pa, pb: P.pb, start, dur, seeded: !!f.seeded });
    }
    while (fx.sea.length > seaCap()) {
      const k = fx.sea.findIndex((x) => !x.seeded);
      fx.sea.splice(k < 0 ? 0 : k, 1);
    }
    // Seeding flights first, then flights with zombies aboard, then the busiest (a fog arc: by kind alone, in notice order).
    const rank = (f) => (f.seeded ? 4 : 0) + (flightKind(f) === 1 ? 2 : flightKind(f) === 2 ? 1 : 0);
    air.sort((a, b) => (rank(b) - rank(a)) || (b.count - a.count));
    for (const f of air.slice(0, cap)) {
      const a = arcEnd(f, false), b = arcEnd(f, true);
      if (!a || !b) continue;
      const km = +f.km > 0 ? +f.km : d3.geoDistance(a, b) * 6371;
      const dur = Math.min(1800, 600 + 0.08 * km) / speed;
      const start = initial ? now - dur * (0.1 + 0.8 * Math.random()) : now + Math.random() * dayMs * 0.85;
      const kind = flightKind(f);
      fx.arcs.push({ ip: d3.geoInterpolate(a, b), start, dur, seeded: !!f.seeded, kind, quiet: quietHeld(f), turn: kind ? turnPoint(km) : 2,
        to: f.to, toAirport: f.toAirport, toRegion: f.toRegion >= 0 ? f.toRegion : -1, end: b, endR: arcEndRegion(f, true) });
    }
    while (fx.arcs.length > cap) {
      const k = fx.arcs.findIndex((x) => !x.seeded);
      fx.arcs.splice(k < 0 ? 0 : k, 1);
    }
    if (fx.chev.length > 30) fx.chev.splice(0, fx.chev.length - 30);
    kick();
  }
  // Arrival → expanding pulse (motion) and a thin static ring for 7 sim days.
  // r: the region it landed in (package 4), or −1 for the country's centre.
  function fxArrival(i, day, animate, r) {
    if (i < 0) return;
    r = r >= 0 && regOn() ? r : -1;
    fx.rings.push({ i, r, day });
    if (fx.rings.length > 120) fx.rings.splice(0, fx.rings.length - 120);
    if (animate && !reduced() && !scrubbing()) {
      fx.pulses.push({ i, r, start: performance.now() });
      if (fx.pulses.length > 30) fx.pulses.splice(0, fx.pulses.length - 30);
      kick();
    }
  }
  function fxClearMotion() { fx.arcs.length = 0; fx.chev.length = 0; fx.pulses.length = 0; fx.sea.length = 0; }

  // Draws one frame; returns true while something is still moving.
  function fxRender(now) {
    const ctx = fx.ctx;
    if (!ctx) return false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fx.canvas.width, fx.canvas.height);
    if (!sim || scrubbing() || tableOn || !fx.w || !fx.path) return false;
    ctx.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawRings();
    if (reduced()) { drawStaticArcs(); ctx.globalAlpha = 1; return false; }
    let live = drawSea(now);
    live = drawArcs(now) || live;
    live = drawChevrons(now) || live;
    live = drawPulses(now) || live;
    ctx.globalAlpha = 1;
    return live;
  }
  function drawRings() {
    const ctx = fx.ctx, day = sim.day;
    fx.rings = fx.rings.filter((r) => day - r.day < 7 && r.day <= day);
    if (!fx.rings.length) return;
    ctx.strokeStyle = tok.zombie;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.55;
    for (const r of fx.rings) {
      const p = r.r >= 0 ? regionXY(r.r) : map.cxy[r.i];
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r.r >= 0 ? 5 : 6, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Head marks. A hollow square is a zombie aboard: it pops in at the turning point. The × is a held flight.
  // A small map (phone) gets smaller marks.
  const markScale = () => (fx.w < 600 ? 0.75 : 1);
  function zHead(ctx, x, y, r, alpha) {
    r *= markScale();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = tok.surface;
    ctx.strokeRect(x - r, y - r, 2 * r, 2 * r);
    ctx.fillStyle = tok.surface;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = tok.zflight;
    ctx.strokeRect(x - r, y - r, 2 * r, 2 * r);
  }
  function heldMark(ctx, x, y, r, alpha) {
    r *= markScale();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
    ctx.lineWidth = 4;
    ctx.strokeStyle = tok.surface;
    ctx.stroke();
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = tok.held;
    ctx.stroke();
  }
  function drawArcs(now) {
    const ctx = fx.ctx, arcs = fx.arcs;
    let any = false;
    for (let k = arcs.length - 1; k >= 0; k--) {
      const a = arcs[k];
      const t = (now - a.start) / a.dur;
      // Landing marks run in real time after touchdown: the flash of a zombie flight, the × of a held one.
      const land = (now - a.start - a.dur) / (a.kind === 2 ? HELD_MS : FLASH_MS);
      if (t > 1.35 && (!a.kind || land >= 1)) { arcs.splice(k, 1); continue; }
      any = true;
      if (t <= 0) continue;
      // A held flight that carried nobody else infectious fades as it flies: nothing gets off the plane.
      const fade = a.quiet ? 1 - 0.6 * Math.min(1, t) : 1;
      const col = a.kind ? tok.zflight : tok.zombie;
      // Trail: last 35% of the path, 12 segments fading from 0.85 to 0.
      const head = Math.min(1, t), tail = Math.max(0, t - 0.35), span = head - tail;
      ctx.strokeStyle = col;
      ctx.lineWidth = a.kind === 1 ? 1.5 : 1.25;
      if (span > 0 && t <= 1.35) {
        for (let s = 0; s < 12; s++) {
          const u0 = tail + span * s / 12, u1 = tail + span * (s + 1) / 12;
          const alpha = 0.85 * (1 - (t - (u0 + u1) / 2) / 0.35) * fade;
          if (alpha <= 0.02) continue;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          fx.path({ type: 'LineString', coordinates: [a.ip(u0), a.ip(u1)] });
          ctx.stroke();
        }
      }
      if (t <= 1) {
        const p = map.proj(a.ip(t));
        if (a.kind && t >= a.turn) {
          zHead(ctx, p[0], p[1], 3 + 2 * Math.max(0, 1 - (t - a.turn) / 0.08), fade);
        } else {
          ctx.globalAlpha = fade;
          ctx.beginPath();
          ctx.arc(p[0], p[1], 2.5, 0, 2 * Math.PI);
          ctx.fillStyle = tok.zombie;
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = tok.surface;
          ctx.stroke();
        }
      } else if (a.kind && land < 1) {
        const p = map.proj(a.ip(1));
        if (a.kind === 1) {
          // Zombies walk off: a square ring bursts from the gate.
          const r = (3 + 9 * land) * markScale();
          ctx.globalAlpha = 0.9 * (1 - land);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = tok.zflight;
          ctx.strokeRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
          if (land < 0.5) zHead(ctx, p[0], p[1], 3, 1 - 2 * land);
        } else {
          // Held on the tarmac: an × that holds, then fades.
          heldMark(ctx, p[0], p[1], 3.5, 0.95 * Math.min(1, 2.5 * (1 - land)) * Math.min(1, land * 8));
        }
      }
    }
    return any;
  }
  // Sea crossings: a dashed curve that grows from port to port behind a chevron, then fades.
  function drawSea(now) {
    const ctx = fx.ctx, list = fx.sea;
    let any = false;
    for (let k = list.length - 1; k >= 0; k--) {
      const a = list[k], t = (now - a.start) / a.dur;
      if (t > 1.6) { list.splice(k, 1); continue; }
      any = true;
      if (t <= 0) continue;
      const c = seaCurve(a);
      if (!c) continue;
      const fade = t <= 1 ? 0.95 : 0.95 * (1 - (t - 1) / 0.6);
      seaStroke(ctx, c, t, fade, a.seeded ? 1.6 : 1.3);
      if (t <= 1) seaHead(ctx, c, t, 1);
    }
    return any;
  }
  function drawChevrons(now) {
    const ctx = fx.ctx, list = fx.chev;
    let any = false;
    for (let k = list.length - 1; k >= 0; k--) {
      const c = list[k], age = now - c.start;
      if (age > 1500) { list.splice(k, 1); continue; }
      any = true;
      if (age < 0) continue;
      const A = c.fr >= 0 ? regionXY(c.fr) : map.cxy[c.from], B = c.tr >= 0 ? regionXY(c.tr) : map.cxy[c.to];
      if (!A || !B) continue;
      const ex = A[0] + (B[0] - A[0]) * 0.4, ey = A[1] + (B[1] - A[1]) * 0.4;
      const ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
      ctx.globalAlpha = 0.9 * (1 - age / 1500);
      ctx.strokeStyle = tok.zombie;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(A[0], A[1]);
      ctx.lineTo(ex, ey);
      ctx.moveTo(ex - 5 * Math.cos(ang - 0.6), ey - 5 * Math.sin(ang - 0.6));
      ctx.lineTo(ex, ey);
      ctx.lineTo(ex - 5 * Math.cos(ang + 0.6), ey - 5 * Math.sin(ang + 0.6));
      ctx.stroke();
    }
    return any;
  }
  function drawPulses(now) {
    const ctx = fx.ctx, list = fx.pulses;
    let any = false;
    for (let k = list.length - 1; k >= 0; k--) {
      const p = list[k], ph = (now - p.start) / 1600;
      if (ph >= 3) { list.splice(k, 1); continue; }
      any = true;
      if (ph < 0) continue;
      const xy = p.r >= 0 ? regionXY(p.r) : map.cxy[p.i];
      if (!xy) continue;
      const fr = ph % 1;
      ctx.globalAlpha = 0.9 * (1 - fr);
      ctx.strokeStyle = tok.zombie;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(xy[0], xy[1], 4 + 18 * fr, 0, 2 * Math.PI);
      ctx.stroke();
    }
    return any;
  }
  // Reduced motion: still arcs from the last 3 sim days, alpha by age. A flight whose zombies walked off ends in
  // a hollow square at its airport; a held one ends in an × (fainter when nobody infectious got off; never in fog).
  function drawStaticArcs() {
    // map.rGen: which region dots are drawn (an arc into a split country ends at its region's dot while that is drawn)
    const fogOn = fogActive();
    const key = sim.day + ':' + speed + ':' + (isPhone() ? 1 : 0) + ':' + map.rGen + (fogOn ? ':fog' : '');
    if (fx.staticKey !== key || !fx.staticList) {
      fx.staticKey = key;
      // Sea crossings of the last 3 sim days: still dashed curves ending in their chevron (none in fog).
      fx.staticSea = fogOn ? [] : seaSince(sim.day - 3).filter((f) => speed < 3 || f.seeded)
        .sort((a, b) => (b.day - a.day) || (b.seeded - a.seeded) || (b.count - a.count)).slice(0, seaCap())
        .map((f) => Object.assign({ day: f.day, from: f.from, to: f.to, seeded: !!f.seeded }, seaPorts(f)));
      // In fog the notices' own arcs (fogFlights), as for moving arcs.
      const list = fogOn ? fogFlights(sim.day - 3) : sim.flightsSince(sim.day - 3).filter((f) => f.mode === 'air' && f.fromAirport >= 0 && f.toAirport >= 0);
      list.sort((a, b) => (b.day - a.day) || (b.seeded - a.seeded) || (flightKind(b) === 1) - (flightKind(a) === 1) || (b.count - a.count));
      fx.staticList = list.slice(0, arcCap()).map((f) => {
        const a = arcEnd(f, false), b = arcEnd(f, true);
        if (!a || !b) return null;
        const ip = d3.geoInterpolate(a, b);
        const coords = [];
        for (let k = 0; k <= 24; k++) coords.push(ip(k / 24));
        return { day: f.day, kind: flightKind(f), quiet: quietHeld(f), end: b, line: { type: 'LineString', coordinates: coords } };
      }).filter(Boolean);
    }
    const ctx = fx.ctx;
    for (const a of fx.staticSea || []) {
      const c = seaCurve(a);
      if (!c) continue;
      const alpha = Math.max(0.3, 0.9 * (1 - (sim.day - a.day) / 3));
      seaStroke(ctx, c, 1, alpha, a.seeded ? 1.6 : 1.3);
      seaHead(ctx, c, 1, alpha);
    }
    for (const a of fx.staticList) {
      const age = sim.day - a.day;
      const alpha = Math.max(0.15, 0.85 * (1 - age / 3)) * (a.quiet ? 0.5 : 1);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = a.kind ? tok.zflight : tok.zombie;
      ctx.lineWidth = a.kind === 1 ? 1.5 : 1.25;
      ctx.beginPath();
      fx.path(a.line);
      ctx.stroke();
    }
    // End marks on top of every line.
    for (const a of fx.staticList) {
      if (!a.kind) continue;
      const p = map.proj(a.end), age = sim.day - a.day;
      const alpha = Math.max(0.35, 1 - age / 3);
      if (a.kind === 1) zHead(ctx, p[0], p[1], 3, alpha);
      else heldMark(ctx, p[0], p[1], 3.5, alpha);
    }
  }

  /* ================
   * 10. Stat tiles and fallen strip
   * ================ */
  const strip = { svg: null, cells: [], count: -1 };
  // The world-falls rule counts the countries drawn as shapes (realism package 3, SPEC §2.10): world.ruleCount (175),
  // not the small countries drawn as dots. An engine without the rule counts every inhabited country.
  const ruleCount = () => (world.ruleCount > 0 ? world.ruleCount : world.inhabitedCount);
  // Inhabited small countries (27 with the shipped data; 0 on an engine without them).
  let pointCount = 0;
  // The world falls when this many mapped countries have fallen (or fewer than 10% of people are left).
  const worldFallCount = () => Math.ceil(((ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_COUNTRIES) || 0.5) * ruleCount());
  const worldFallHumans = () => (ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_HUMANS) || 0.1;
  // The rule's fallen count on day d (history.fallenRule), or every fallen country on an engine without it.
  const fallenRuleOn = (H, d) => (H.fallenRule ? H.fallenRule[d] : H.fallen[d]);

  function initStrip() {
    const svg = strip.svg = $('fallen-strip');
    const n = ruleCount();
    svg.textContent = '';
    svg.setAttribute('viewBox', `0 0 ${n} 8`);
    svg.setAttribute('preserveAspectRatio', 'none');
    for (let k = 0; k < n; k++) strip.cells.push(sv('rect', { class: 'cell', x: k, y: 0, width: 0.72, height: 8 }, svg));
    // Threshold tick: the world falls when the strip fills up to here.
    const t = worldFallCount();
    sv('rect', { class: 'strip-mark', x: r2(t - 0.39), y: -3, width: 0.5, height: 14 }, svg);
  }
  function renderStrip(fallen) {
    if (fallen === strip.count) return;
    strip.count = fallen;
    strip.cells.forEach((c, k) => setClass(c, k < fallen ? 'cell fallen' : 'cell'));
  }

  function strainName(params) {
    // (package 11: a disease's preset label, from its nine disease settings)
    if (isPgParams(params)) { const p = PGE.presetOf(params); return PGE.PRESETS[p] ? PGE.PRESETS[p].label : 'Custom'; }
    const id = ZSim.strainOf(params);
    return ZSim.PRESETS[id] ? ZSim.PRESETS[id].label : 'Custom';
  }

  // Fog of war: the reported world. Humans left = W0 − Σ reported cases; zombies = Σ reported active cases; countries
  // fallen = the known falls among the countries drawn as shapes. Deltas are weekly (reports are). Survivors in hiding
  // stay out. Until the first report the sub-lines say so.
  function renderTilesFog() {
    const d = viewDay(), W = fogWorld(), v = officialView(), W0 = world.W0;
    if (!W || !v) return false;
    const back = Math.max(0, d - 7), none = !(W.cases[d] > 0);
    setText($('tv-day'), String(d));
    setText($('ts-day'), exTileSub() || `Began in ${nameIn(run.pzIdx)} · ${strainName(run.params0)}`);
    if (pg()) return renderTilesFogPg(d, W, v, back, none);
    const hum = W.humans[d];
    setText($('tv-humans'), fmtTile(hum));
    setHTML($('ts-humans'), none ? esc(FOG_EMPTY) : `${esc(fmtPct(hum / W0))} of start · <span class="delta">${esc(fmtDelta(hum - W.humans[back]))} this week</span>`);
    const z = W.active[d];
    setText($('tv-zombies'), fmtTile(z));
    let peak = 0, peakDay = 0;
    for (let t = 0; t <= d; t++) if (W.active[t] > peak) { peak = W.active[t]; peakDay = t; }
    setText($('ts-zombies'), none ? FOG_EMPTY : `${fmtDelta(z - W.active[back])} this week` + (peak > 0 ? ` · reported peak ${fmtCount(peak)} on day ${peakDay}` : ''));
    let announced = 0;
    for (let i = 0; i < N; i++) if (world.inhabited[i] && v.ost[i] !== OST.NONE && v.ost[i] !== OST.UNINHABITED) announced++;
    const known = Math.round(W.knownFallenRule[d]), rc = ruleCount(), wf = worldFallCount();
    setText($('tv-fallen'), `${known} / ${rc}`);
    setText($('ts-fallen'), none ? FOG_EMPTY : `${announced} of ${world.inhabitedCount} ${announced === 1 ? 'has' : 'have'} reported cases · world falls at ${wf} of ${rc}`);
    setAttr($('tile-fallen'), 'title', `${known} of the ${rc} countries drawn as shapes are known to have fallen; the world falls at ${wf}. ` +
      'Countries that fell without telling anyone are not counted until the end.' +
      (pointCount ? ` The ${pointCount} small countries drawn as dots don't count towards it.` : ''));
    renderStrip(known);
    return true;
  }
  // Package 11, pathogen mode in fog: reported cases (their share of the world and the week's new ones), reported active
  // cases, reported deaths; the countries that have reported cases.
  function renderTilesFogPg(d, W, v, back, none) {
    // (R-T round 4, SHOULD: the reported figures rounded to whole people first, as the exercise desk rounds them, so the
    // tile and the desk never print the same day's figure differently: "1.65K" against "1.66K", "+360" against "+361")
    const R = Math.round, c = R(W.cases[d]), a = R(W.active[d]), de = R(W.deaths[d]);
    let announced = 0;
    for (let i = 0; i < N; i++) if (world.inhabited[i] && v.ost[i] !== OST.NONE && v.ost[i] !== OST.UNINHABITED) announced++;
    setText($('tv-humans'), fmtTile(c));
    // (package 14, DM-7: the countries that have reported under Cases, as the truth view has them, before the week's change)
    setHTML($('ts-humans'), none ? esc(FOG_EMPTY) : `${esc(T('tile.people.share', { pct: fmtPct(c / world.W0) }))} · ${esc(T(announced === 1 ? 'tile.third.subFogOne' : 'tile.third.subFog', { hit: announced, total: world.inhabitedCount }))} · <span class="delta">${esc(fmtDeltaPg(c - R(W.cases[back])))} this week</span>`);
    setText($('tv-zombies'), fmtTile(a));
    let peak = 0, peakDay = 0;
    for (let t = 0; t <= d; t++) if (W.active[t] > peak) { peak = W.active[t]; peakDay = t; }
    // (R-T round 2, SHOULD: no "reported peak 0" while the reported peak rounds to nobody)
    setText($('ts-zombies'), none ? FOG_EMPTY : `${fmtDeltaPg(a - R(W.active[back]))} this week` + (peak >= 0.5 ? ` · reported peak ${fmtCount(peak)} on day ${peakDay}` : ''));
    setText($('tv-fallen'), fmtTile(de));
    setText($('ts-fallen'), none ? FOG_EMPTY : `${fmtDeltaPg(de - R(W.deaths[back]))} this week`);
    setAttr($('tile-fallen'), 'title', T('tile.titleFog'));
    return true;
  }
  // Package 11, pathogen mode: people ever infected (the share of the world, today's new infections), infected now (ill or
  // not, with its peak), deaths; the countries reached. The fallen strip is hidden.
  function renderTilesPg(d) {
    const H = sim.history, ev = pgSeries().everInfected, x = ev[d], dx = d > 0 ? x - ev[d - 1] : 0;
    setText($('tv-humans'), fmtTile(x));
    // (package 14, DM-7: the countries reached under Infected so far, not under Deaths; the tile's peak named as infected now)
    setHTML($('ts-humans'), `${esc(T('tile.people.share', { pct: fmtPct(x / world.W0) }))} · ${esc(T('tile.third.sub', { hit: H.reached[d], total: world.inhabitedCount }))} · <span class="delta">${esc(fmtDeltaPg(dx))} today</span>`);
    const now = (t) => H.bitten[t] + H.zombies[t], z = now(d);
    let peak = 0, peakDay = 0;
    for (let t = 0; t <= d; t++) if (now(t) > peak) { peak = now(t); peakDay = t; }
    setText($('tv-zombies'), fmtTile(z));
    setText($('ts-zombies'), peak > 0 ? `${fmtDeltaPg(d > 0 ? z - now(d - 1) : 0)} today · peak infected now ${fmtCount(peak)} on day ${peakDay}` : 'None yet');
    setText($('tv-fallen'), fmtTile(H.dead[d]));
    setText($('ts-fallen'), `${fmtDeltaPg(d > 0 ? H.dead[d] - H.dead[d - 1] : 0)} today`);
    setAttr($('tile-fallen'), 'title', T('tile.title', { deaths: fmtCount(H.dead[d]), hit: H.reached[d], total: world.inhabitedCount, hosp: fmtCount(pgSeries().hospital[d]) }));
  }
  // Package 14 (DM-3): the count of countries under a stay-at-home order, at the end of the third tile's sub-line while any is
  // in force; the view's own status, so in fog the announced orders only.
  function tileOrders() {
    if (!pg()) return;
    const v = viewData();
    let n = 0;
    for (let i = 0; i < N; i++) if (underOrders(i, v)) n++;
    if (n) { const el = $('ts-fallen'); el.textContent += ' · ' + T(n === 1 ? 'tile.orders.one' : 'tile.orders.other', { n }); }
  }
  // (plan 5.4, stage 7: in a disease run each of the three figure tiles keeps room, from day 0, for the longest form its
  // sub-line can take at the present width, so the tiles' row has one height through the run and nothing under it moves.
  // The room is measured, not written in a style rule: a throwaway element with the sub-line's class, its width and the
  // page's own weights holds the form for one task, and its height becomes the sub-line's inline min-height. No text stays on
  // the page. The key: 0 outside a disease run, 1 in one, 2 in one under fog; a call without `force` returns at once while
  // the key is unchanged, so a render measures nothing. The forms are renderTilesPg's, renderTilesFogPg's and tileOrders'
  // own, with figures at least as wide as any the formatters print.)
  // (plan 5.4, stage 7, fix round 1: and no wider. The share's widest form is '>99.9%', a change's '+88.8M' (a minus is as wide
  // as a plus) and a peak's '88.8M': three digits of one width (the figures are tabular) and M, the widest unit. A wider form
  // took a line more than any run needs at some phone widths. The room is rounded up, so the tallest text is never a fraction
  // of a pixel over it and the observer is not woken again.)
  // (plan 5.4, stage 7, fix round 3: under fog the share is the published one, which src/official.js's report rule (_publish) keeps
  // far from '>99.9%'. No report counts more than the true rise, and each counts at most min(0.95, case base x surveillance^0.5)
  // x e^0.2 of it, so a country whose case base stays under 0.41 at the highest surveillance (x4) never counts a rise in full; with
  // the dead bounded the same way, at most 73.6% of the world's people are ever published. Key 2's widest share is then '<0.1%',
  // a form wider than any 'dd.d%' in the tiles' tabular figures. Key 1 keeps '>99.9%', fmtPct's widest form: a run without fog
  // has no report bound.)
  // (plan 5.4, stage 7, fix round 4: that bound assumes a stealth of at least 0, so that the stealth factor 1 - 0.5 x stealth is
  // at most 1, and the reporting ramp at most 1. It holds with room to spare: a published share of 99.9% would need a stealth
  // factor of about 5.9 at surveillance x4. The throwaway is built as the page builds each sub-line, with the sub-line's own
  // weight and the first tile's change in its .delta span; a form set wholly at the span's weight took a line more than any run
  // needs at some widths.)
  let tileKey = -1;
  function tileRoom(force) {
    const k = !pg() ? 0 : fogActive() ? 2 : 1;
    if (k === tileKey && !force) return;
    tileKey = k;
    const n = k && world.inhabitedCount, dl = '+88.8M ' + (k === 2 ? 'this week' : 'today');
    const forms = k && [`${T('tile.people.share', { pct: k === 2 ? '<0.1%' : '>99.9%' })} · ${T(k === 2 ? 'tile.third.subFog' : 'tile.third.sub', { hit: n, total: n })} · `,
      `${dl} · ${k === 2 ? 'reported peak' : 'peak infected now'} 88.8M on day 730`, `${dl} · ${T('tile.orders.other', { n })}`];
    ['ts-humans', 'ts-zombies', 'ts-fallen'].forEach((id, i) => {
      const el = $(id);
      if (!k) { setPad(el, 'min-height', ''); return; }   // (a zombie run after a disease run keeps no style attribute)
      const cw = el.clientWidth;
      if (!cw) return;   // (the tiles are not laid out: the observer measures once they are)
      const m = hel('span', { class: el.className }, forms[i]);
      if (!i) hel('span', { class: 'delta' }, dl, m);   // (plan 5.4, stage 7, fix round 4: the change in its .delta span, as the page sets it)
      // (plan 5.4, stage 7, fix round 4: at the sub-line's own layout width, not its clientWidth, which rounds to a whole pixel; a
      // throwaway half a pixel wider than the sub-line can keep a word on a line that the sub-line breaks, and measure a line short)
      Object.assign(m.style, { position: 'absolute', visibility: 'hidden', width: Math.floor(el.getBoundingClientRect().width * 64) / 64 + 'px' });
      el.parentNode.appendChild(m);
      const h = Math.ceil(m.getBoundingClientRect().height * 100) / 100;
      m.remove();
      setPad(el, 'min-height', h + 'px');
    });
  }
  function renderTiles() {
    if (fogActive() && renderTilesFog()) { tileOrders(); return; }
    const d = viewDay(), H = sim.history, W0 = world.W0;
    setText($('tv-day'), String(d));
    setText($('ts-day'), exTileSub() || `Began in ${nameIn(run.pzIdx)} · ${strainName(run.params0)}`);
    if (pg()) { renderTilesPg(d); tileOrders(); return; }

    const hum = H.humans[d];
    setText($('tv-humans'), fmtTile(hum));
    const dh = d > 0 ? hum - H.humans[d - 1] : 0;
    // Hiders are already in the count; the sub-line says how many once they are 1 in 1,000 of the world
    // (on a phone, where the line wraps, only once they are 1% of the humans left).
    const hid = H.hidden ? H.hidden[d] : 0;
    const showHid = hid >= 0.001 * W0 && (!isPhone() || hid >= 0.01 * hum);
    setHTML($('ts-humans'), `${esc(fmtPct(hum / W0))} of start · <span class="delta">${esc(fmtDelta(dh))} today</span>` +
      (showHid ? ` <span class="nw">· <span class="hid">${esc(fmtCount(hid))} in hiding</span></span>` : ''));

    const z = H.zombies[d];
    setText($('tv-zombies'), fmtTile(z));
    let peak = 0, peakDay = 0;
    for (let t = 0; t <= d; t++) if (H.zombies[t] > peak) { peak = H.zombies[t]; peakDay = t; }
    const dz = d > 0 ? z - H.zombies[d - 1] : 0;
    setText($('ts-zombies'), peak > 0 ? `${fmtDelta(dz)} today · peak ${fmtCount(peak)} on day ${peakDay}` : 'None yet');

    // "Countries fallen" counts the countries drawn as shapes, the world-falls rule's set (SPEC §5.6).
    const fallen = fallenRuleOn(H, d), small = Math.max(0, H.fallen[d] - fallen), rc = ruleCount(), wf = worldFallCount();
    setText($('tv-fallen'), `${fallen} / ${rc}`);
    setText($('ts-fallen'), `${H.reached[d]} of ${world.inhabitedCount} reached · world falls at ${wf} of ${rc}` +
      (small > 0 ? ` · ${small} small fallen` : ''));
    setAttr($('tile-fallen'), 'title', `${fallen} of the ${rc} countries drawn as shapes have fallen; the world falls at ${wf}.` +
      (pointCount ? ` The ${pointCount} small countries drawn as dots don't count towards it.` : ''));
    renderStrip(fallen);
  }

  function renderDayLabel() {
    const d = viewDay();
    setText($('day-label'), `Day ${d} · ${MONTHS[sim.monthOf(d)] || ''}`);
  }

  /* ================
   * 11. Timeline and scrubber
   * ================ */
  const tl = {
    svg: null, w: 0, h: 0, m: { l: 36, r: 70, t: 22, b: 18 }, xMax: 365, tween: null, logMax: 10,
    gAxis: null, pHum: null, pBit: null, pBitH: null, pZom: null, pDead: null, labels: [],
    pLogBHalo: null, pLogB: null, pLogZHalo: null, pLogZ: null, logLabels: [],
    gGhost: null, gInt: null, scrub: null, today: null, handle: null,
    bar: null, tip: null, markers: [], focusIdx: 0, storySig: '', tipDay: null, tipKind: null,
    ints: [], intHover: false,
    storyKey: '', axisKey: '', hScale: null, hOff: 0, pxScale: 1, logTicks: [],
    endItems: [], ghostItems: [],   // right-end labels, laid out together by placeEndLabels()
    ye: 0, ys: 0, noteEl: null, gNote: null, full: false,   // (package 14, ZM-5) the log band's foot, the stack band's top, the axis note, its layer; RI-G4R0-4: tlBands
    ghostCaps: [], capBelow: '',    // (package 14, RS-9) what #tl-ghost-cap holds: the ghosts' captions, the reveal's
  };
  const tx = (d) => tl.m.l + (tl.w - tl.m.l - tl.m.r) * d / tl.xMax;
  // Package 14 (ZM-5): two bands in one chart, so the log lines are never drawn over the humans area: the stacked shares
  // below on the left axis, the log lines above on the right axis.
  const ty = (f) => tl.ys + (tl.h - tl.ys - tl.m.b) * (1 - f);
  // Secondary (right) axis: log10 of a head count, 1 at the foot of the log band and the world's population at its top.
  const tyLog = (v) => tl.m.t + (tl.ye - tl.m.t) * (1 - Math.min(1, log10p(v) / tl.logMax));
  // A log-axis label's place: near its value, inside the log band.
  const logSpan = (y) => ({ y, lo: Math.max(y - 40, tl.m.t), hi: Math.min(y + 40, tl.ye), log: true });

  // One polyline per series on a log axis (values below 1 sit on the baseline).
  function logPath(arr, len, X, Y, maxPts) {
    const idx = sampleIdx(len, Math.max(8, maxPts));
    let d = '';
    for (const k of idx) d += (d ? 'L' : 'M') + f1(X(k)) + ',' + f1(Y(arr[k]));
    return d;
  }

  function initTimeline() {
    const svg = tl.svg = $('timeline-svg');
    svg.textContent = '';
    tl.logMax = Math.max(3, Math.log10(world.W0 || 1e9));
    // Survivors in hiding: paper dots on the humans blue. The timeline is never hidden, so the pattern lives
    // here; the country chart and the tooltip's sparkline use it too (pattern ids are document-global).
    const defs = sv('defs', null, svg);
    const hp = sv('pattern', { id: 'hidden-pattern', patternUnits: 'userSpaceOnUse', width: 3, height: 3 }, defs);
    sv('rect', { class: 'hp-bg', width: 3, height: 3 }, hp);
    sv('circle', { class: 'hp-dot', cx: 1.5, cy: 1.5, r: 0.85 }, hp);
    tl.gAxis = sv('g', { class: 'axis' }, svg);
    tl.pHum = sv('path', { class: 'area-humans' }, svg);
    tl.pHid = sv('path', { class: 'area-hidden' }, svg);
    tl.pBit = sv('path', { class: 'area-bitten' }, svg);
    tl.pBitH = sv('path', { class: 'area-bitten-hatch' }, svg);
    tl.pZom = sv('path', { class: 'area-zombies' }, svg);
    tl.pDead = sv('path', { class: 'area-dead' }, svg);
    // Log-scale overlay: the 100% stack is flat for weeks, the head count is not.
    tl.pLogBHalo = sv('path', { class: 'line-log-halo line-log-halo--thin' }, svg);
    tl.pLogB = sv('path', { class: 'line-bitten-log' }, svg);
    tl.pLogZHalo = sv('path', { class: 'line-log-halo' }, svg);
    tl.pLogZ = sv('path', { class: 'line-zombies-log' }, svg);
    tl.labels = ['Humans', 'Bitten', 'Zombies', 'Dead'].map((t) => {
      const e = sv('text', { class: 'band-label', dy: '0.35em' }, svg);
      e.textContent = t;
      return e;
    });
    tl.logLabels = [['log-label log-label--zombies', 'Zombies'], ['log-label log-label--bitten', 'Bitten']].map(([c, t]) => {
      const e = sv('text', { class: c, dy: '0.35em' }, svg);
      e.textContent = t;
      return e;
    });
    tl.hidLabel = sv('text', { class: 'band-label band-label--hidden', dy: '0.35em' }, svg);
    tl.hidLabel.textContent = 'In hiding';
    setHidden(tl.hidLabel, true);
    // Fog of war (package 6): the official lines, empty unless fog is on. The reported humans share (a solid step
    // line), and on the log axis reported zombies (solid) and reported cases (dashed); their labels; the empty state.
    tl.pOffCHalo = sv('path', { class: 'line-log-halo line-log-halo--thin' }, svg);
    tl.pOffC = sv('path', { class: 'line-off-cases' }, svg);
    tl.pOffZHalo = sv('path', { class: 'line-log-halo' }, svg);
    tl.pOffZ = sv('path', { class: 'line-off-zombies' }, svg);
    tl.pOffHHalo = sv('path', { class: 'line-log-halo' }, svg);
    tl.pOffH = sv('path', { class: 'line-off-humans' }, svg);
    tl.offLabels = [['band-label band-label--official', 'Humans (reported)'], ['log-label log-label--zombies', 'Zombies (reported)'],
      ['log-label log-label--official', 'Cases (reported)']].map(([c, t]) => {
      const e = sv('text', { class: c, dy: '0.35em' }, svg);
      e.textContent = t;
      setHidden(e, true);
      return e;
    });
    tl.fogEmpty = sv('text', { class: 'fog-empty-tl', 'text-anchor': 'middle', dy: '0.35em' }, svg);
    tl.fogEmpty.textContent = FOG_EMPTY;
    setHidden(tl.fogEmpty, true);
    // (package 14, FW-4: the caption over the true series revealed at the end)
    tl.cap = sv('text', { class: 'tl-cap', dy: '0.35em' }, svg);
    setHidden(tl.cap, true);
    tl.offOn = false;
    tl.gGhost = sv('g', { class: 'ghosts' }, svg);
    tl.gInt = sv('g', { class: 'interventions' }, svg);
    tl.scrub = sv('line', { class: 'scrub-rule' }, svg);
    tl.today = sv('line', { class: 'today-rule' }, svg);
    setHidden(tl.scrub, true);
    tl.gNote = sv('g', { class: 'axis' }, svg);   // (package 14, rcU2-4: over the rules, tlNote)

    const sc = $('scrubber');
    sc.textContent = '';
    tl.handle = hel('span', { class: 'scrub-handle', 'aria-hidden': 'true' }, null, sc);

    // Pointer scrubbing (the scrubber covers the plot; markers sit above it).
    let ptr = null;
    const dayAt = (cx) => {
      const r = tl.svg.getBoundingClientRect();
      const x = (cx - r.left) * (tl.w / (r.width || tl.w));
      return Math.round((x - tl.m.l) / (tl.w - tl.m.l - tl.m.r) * tl.xMax);
    };
    sc.addEventListener('pointerdown', (e) => {
      if (!sim || e.button > 0) return;
      ptr = e.pointerId;
      try { sc.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      focusEl(sc);
      setViewDay(dayAt(e.clientX));
      e.preventDefault();
    });
    // Intervention diamonds sit on the plot's baseline, under the scrubber: hovering one shows its
    // orders in the story tip (the scrubber, not the diamond, receives the pointer).
    const intAt = (cx, cy) => {
      if (!tl.ints.length) return -1;
      const r = tl.svg.getBoundingClientRect(), k = (r.width || tl.w) / tl.w;
      if (Math.abs((cy - r.top) / k - (tl.h - tl.m.b)) > 9) return -1;
      const x = (cx - r.left) / k;
      let best = -1, bd = 7;
      for (const e of tl.ints) { const dx = Math.abs(tx(e.day) - x); if (dx <= bd) { bd = dx; best = e.day; } }
      return best;
    };
    sc.addEventListener('pointermove', (e) => {
      if (ptr === e.pointerId) { setViewDay(dayAt(e.clientX)); return; }
      if (e.pointerType !== 'mouse') return;
      const d = intAt(e.clientX, e.clientY);
      tl.intHover = d >= 0;
      // (package 12, E2b: off its diamond, an order's tip waits a moment, so the pointer can reach it)
      if (d >= 0) { tipStay(); showIntTip(d); } else if (tl.tipKind === 'int') tipLeave(); else syncIntTip();
    });
    sc.addEventListener('pointerleave', () => { tl.intHover = false; tipLeave(); });
    sc.addEventListener('focus', () => syncIntTip());
    sc.addEventListener('blur', () => syncIntTip());
    const end = (e) => { if (ptr === e.pointerId) ptr = null; };
    sc.addEventListener('pointerup', end);
    sc.addEventListener('pointercancel', end);
    sc.addEventListener('keydown', (e) => {
      if (!sim) return;
      const d = viewDay();
      let nd = null;
      switch (e.key) {
        case 'ArrowLeft': case 'ArrowDown': nd = d - (e.shiftKey ? 10 : 1); break;
        case 'ArrowRight': case 'ArrowUp': nd = d + (e.shiftKey ? 10 : 1); break;
        case 'PageDown': nd = d - 10; break;
        case 'PageUp': nd = d + 10; break;
        case 'Home': nd = 0; break;
        case 'End': nd = sim.day; break;
        default: return;
      }
      e.preventDefault();
      e.stopPropagation();
      setViewDay(nd);
    });
    initStoryBar();
  }

  // Story markers are real buttons over the (aria-hidden) chart: one tab stop, arrow keys move
  // between them, hover or focus shows the event text, click or Enter jumps to that day.
  function initStoryBar() {
    const bar = tl.bar = $('story-bar');
    tl.tip = $('story-tip');
    const markerOf = (t) => (t && t.closest ? t.closest('.story-marker') : null);
    bar.addEventListener('click', (e) => {
      const b = markerOf(e.target);
      if (!b || !sim) return;
      setRoving(tl.markers.indexOf(b));
      setViewDay(+b.getAttribute('data-day'));
    });
    bar.addEventListener('pointerover', (e) => { const b = markerOf(e.target); if (b) { tl.onMarker = true; tipStay(); showStoryTip(b); } });
    // (package 12, E2b, K17; WCAG 1.4.13: the tip can be hovered. It stays while the pointer is on its marker or on the tip,
    // and closes a moment after the pointer has left both, so the pointer can cross the gap between them.)
    bar.addEventListener('pointerout', (e) => {
      const b = markerOf(e.target);
      if (b && !b.contains(e.relatedTarget)) { tl.onMarker = !!markerOf(e.relatedTarget); if (document.activeElement !== b) tipLeave(); }
    });
    tl.tip.addEventListener('pointerenter', () => { tl.tipIn = true; tipStay(); });
    tl.tip.addEventListener('pointerleave', () => { tl.tipIn = false; tipLeave(); });
    bar.addEventListener('focusin', (e) => { const b = markerOf(e.target); if (b) { setRoving(tl.markers.indexOf(b)); showStoryTip(b); } });
    bar.addEventListener('focusout', () => hideStoryTip());
    bar.addEventListener('keydown', (e) => {
      const b = markerOf(e.target);
      if (!b) return;
      const k = tl.markers.indexOf(b), last = tl.markers.length - 1;
      let j = null;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = Math.max(0, k - 1);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = Math.min(last, k + 1);
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = last;
      if (j == null) return;
      e.preventDefault();
      e.stopPropagation();
      setRoving(j);
      focusEl(tl.markers[j]);
    });
  }
  function setRoving(j) {
    if (j < 0 || !tl.markers.length) return;
    tl.focusIdx = j;
    tl.markers.forEach((m, k) => { m.tabIndex = k === j ? 0 : -1; });
  }
  function showStoryTip(b) {
    const tip = tl.tip, e = b._ev;
    if (!tip || !e) return;
    tl.tipDay = e.day;
    tl.tipKind = 'story';
    setHTML(tip, `<span class="story-tip-day">Day ${e.day}</span> ${esc(evText(e))}`);
    setHidden(tip, false);
    tip.style.top = '';
    const bw = tl.svg.parentNode.clientWidth, tw = tip.offsetWidth;
    const x = parseFloat(b.style.left) || 0;
    tip.style.left = Math.round(clamp(x - tw / 2, 0, Math.max(0, bw - tw))) + 'px';
  }
  function hideStoryTip() { tipStay(); tl.tipIn = false; tl.tipDay = null; tl.tipKind = null; setHidden(tl.tip, true); }
  // (package 12, E2b) The tip's leave timer: held while the pointer is on a marker, a diamond or the tip.
  function tipStay() { if (tl.tipT) { clearTimeout(tl.tipT); tl.tipT = 0; } }
  function tipLeave() {
    tipStay();
    tl.tipT = setTimeout(() => {
      tl.tipT = 0;
      if (tl.tipIn || !tl.tip || tl.tip.hidden) return;
      if (tl.tipKind === 'story') { if (!tl.onMarker && !tl.bar.contains(document.activeElement)) hideStoryTip(); }
      else syncIntTip();
    }, 300);
  }
  // Every order given on day d, as one line ("Travel policy Fortress; Brazil: flights grounded by order").
  const intText = (d) => tl.ints.filter((e) => e.day === d).map((e) => e.text).join('; ');
  // The story tip, above the baseline diamond of day d.
  function showIntTip(d) {
    const tip = tl.tip, text = intText(d);
    if (!tip || !text) return;
    if (tl.tipKind === 'story' && tl.bar.contains(document.activeElement)) return;   // a focused marker keeps its tip
    tl.tipDay = d;
    tl.tipKind = 'int';
    setHTML(tip, `<span class="story-tip-day">Day ${d} · order</span> ${esc(text)}`);
    setHidden(tip, false);
    const bw = tl.svg.parentNode.clientWidth, tw = tip.offsetWidth, k = tl.pxScale || 1;
    tip.style.left = Math.round(clamp(tx(d) * k - tw / 2, 0, Math.max(0, bw - tw))) + 'px';
    tip.style.top = Math.round(Math.max(0, (tl.h - tl.m.b - 9) * k - tip.offsetHeight)) + 'px';
  }
  // Keyboard: while the scrubber has focus on a day with orders, their text shows (and is part of
  // the slider's value text); otherwise an order tip goes away unless the mouse is on its diamond.
  function syncIntTip() {
    if (!sim || !tl.tip) return;
    const d = viewDay();
    if (document.activeElement === $('scrubber') && tl.ints.some((e) => e.day === d)) { showIntTip(d); return; }
    if (tl.tipKind === 'int' && !tl.intHover && !tl.tipIn) hideStoryTip();
  }

  function layoutTimeline(force) {
    const box = tl.svg.parentNode;
    const w = Math.round(box.clientWidth || 0);
    const h = Math.round(tl.svg.getBoundingClientRect().height) || (isPhone() ? 156 : 224);
    if (w < 60) return;
    if (!force && w === tl.w && h === tl.h) return;
    tl.w = w; tl.h = h;
    tl.m.t = isPhone() ? 20 : 22;
    tl.m.r = w < 480 ? 62 : 70;
    tlBands();
    tl.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    tl.svg.setAttribute('width', w);
    tl.svg.setAttribute('height', h);
    tl.pxScale = (tl.svg.getBoundingClientRect().width || w) / w;
    tl.axisKey = ''; tl.storyKey = ''; tl.storySig = '';
    tl.labels.concat(tl.logLabels, [tl.hidLabel, tl.cap], tl.offLabels, tl.pgLabels || []).forEach((el) => { el._len = 0; });
    tl.hScale = null;
    // A finished run's fitted domain leaves room for the labels at this width.
    if (sim && sim.outcome && !tl.tween) tl.xMax = domainWant();
    drawTimelineAll();
  }

  // (package 14, RI-G4R0-4: a disease run under fog draws nothing in the stack band until the end, so the log band takes the plot
  // and the left axis goes, a baseline apart. The same state as drawAreas's branch that clears the truth's areas; ghosts wait for
  // the end too)
  const tlFull = () => !!sim && pg() && fogActive() && !sim.outcome && !!fogWorld();
  function tlBands() {
    const plot = tl.h - tl.m.t - tl.m.b - 14;
    tl.full = tlFull();
    // (package 14, ZM-5: the log band takes two fifths of the plot, over a gap that holds the axis note)
    tl.ye = tl.m.t + (tl.full ? plot : Math.round(plot * 0.4));
    tl.ys = tl.ye + 14;
  }

  function drawTimelineAll() {
    if (!tl.w) return;
    drawAxis();
    if (!sim) return;
    drawAreas();
    drawGhosts();
    drawStory(true);
    drawRules();
  }

  function drawAxis() {
    const key = tl.w + ':' + tl.h + ':' + f1(tl.xMax) + ':' + tl.full;
    if (key === tl.axisKey) return;
    tl.axisKey = key;
    const g = tl.gAxis;
    g.textContent = '';
    const x0 = tl.m.l, x1 = tl.w - tl.m.r, yb = tl.h - tl.m.b;
    [0, 0.5, 1].forEach((f) => {
      const y = f1(ty(f));
      sv('line', { x1: x0, x2: x1, y1: y, y2: y }, g);
      if (!tl.full) sv('text', { x: x0 - 6, y, dy: '0.32em', 'text-anchor': 'end' }, g).textContent = Math.round(f * 100) + '%';
    });
    // Ticks every 30 days (every 10 on a short, fitted chart); labels as often as they fit.
    const pxDay = (x1 - x0) / tl.xMax;
    const tick = pxDay * 10 >= 40 ? 10 : 30;
    const every = [10, 30, 60, 90, 180].find((s) => s % tick === 0 && pxDay * s >= (s === 10 ? 44 : 32)) || 180;
    for (let d = tick; d <= tl.xMax + 0.01; d += tick) {
      const x = f1(tx(d));
      sv('line', { x1: x, x2: x, y1: yb, y2: yb + 4 }, g);
      if (d % every === 0) sv('text', { x, y: tl.h - 3, 'text-anchor': 'middle' }, g).textContent = 'D' + d;
    }
    // Right axis for the log lines: 1, 1K, 1M, 1B people.
    tl.logTicks = [];
    for (const [lg, lab] of LOG_TICKS) {
      if (lg > tl.logMax + 0.01) continue;
      const y = tyLog(Math.pow(10, lg));
      sv('line', { x1: x0, x2: x1, y1: f1(y), y2: f1(y) }, g);
      // (package 14, rcU2-4: past the day marker's dot at the plot's right edge, which covered the top tick at day 730)
      sv('line', { class: 'log-tickmark', x1: x1, x2: x1 + 7, y1: f1(y), y2: f1(y) }, g);
      const el = sv('text', { class: 'log-tick', x: x1 + 10, y: f1(y), dy: '0.32em' }, g);
      el.textContent = lab;
      tl.logTicks.push({ el, x: x1 + 10, y, len: 0 });
    }
    // (package 14, DM-15: one note for the right axis, in the gap between the bands, in place of every label's "(log)"; rcU2-4: on a
    // background of its own, over the day's rule, which crossed it wherever a run ended under it)
    tl.gNote.textContent = '';
    const nb = sv('rect', { class: 'tl-axis-bg', y: tl.ye + 1, height: 12 }, tl.gNote);
    tl.noteEl = sv('text', { class: 'tl-axis-note', x: x1, y: f1(tl.ye + 7), dy: '0.32em', 'text-anchor': 'end' }, tl.gNote);
    tl.noteEl.textContent = W('tl.axis');
    const nl = textLen(tl.noteEl, 150);
    nb.setAttribute('x', f1(x1 - nl - 3));
    nb.setAttribute('width', f1(nl + 4));
  }

  // history.humans includes the hiders, so the humans band does too; r is its hidden part.
  // Package 11: in pathogen mode history.humans holds the living (the recovered too) and history.hidden the people outside
  // the chains of spread; the bottom band is everyone never infected, and q the recovered (the fifth band).
  function worldArrays(upto) {
    const H = sim.history, len = upto + 1, Q = pg() ? pgSeries().recovered : null;
    const A = { len, s: new Float64Array(len), e: new Float64Array(len), z: new Float64Array(len), dd: new Float64Array(len), r: H.hidden && !Q ? H.hidden : null, q: Q ? new Float64Array(len) : null };
    for (let d = 0; d < len; d++) {
      A.s[d] = Q ? Math.max(0, H.humans[d] - H.bitten[d] - Q[d]) : Math.max(0, H.humans[d] - H.bitten[d]);
      A.e[d] = H.bitten[d]; A.z[d] = H.zombies[d]; A.dd[d] = H.dead[d];
      if (Q) A.q[d] = Q[d];
    }
    return A;
  }

  // Direct labels at the chart's right end: the band labels, the two log-line labels and the ghost
  // labels share one collision pass. Each label takes, in priority order, the free spot nearest to
  // the point it names, never on another label, a right-axis tick label, the scrub handle or an
  // order diamond, and always inside the plot. A label with no free spot is hidden, never overlapped.
  const LABEL_GAP = 3;
  function textLen(el, fallback) {
    if (!el._len) {
      // (package 14, DM-15: a hidden label measures 0 and would be placed by its estimate, so it is shown for the measure, within
      // this task: nothing paints)
      const off = el.hasAttribute('hidden');
      if (off) el.removeAttribute('hidden');
      try { el._len = el.getComputedTextLength(); } catch (e) { el._len = 0; }
      if (off) el.setAttribute('hidden', '');
    }
    return el._len || fallback;
  }
  // The free centre y nearest to want in [lo, hi], given open intervals of forbidden centres.
  function nearestFree(want, lo, hi, forb) {
    if (lo > hi) return null;
    const cand = [clamp(want, lo, hi)];
    for (const f of forb) cand.push(f[0], f[1]);
    let best = null;
    for (const c of cand) {
      if (c < lo - 1e-6 || c > hi + 1e-6) continue;
      if (forb.some((f) => c > f[0] + 1e-6 && c < f[1] - 1e-6)) continue;
      if (best == null || Math.abs(c - want) < Math.abs(best - want)) best = c;
    }
    return best;
  }
  // The centres a label of half-height hh may not take in the column x0 to x1, for each log line drawn there.
  function logCover(x0, x1, hh) {
    const pd = (tl.w - tl.m.l - tl.m.r) / tl.xMax, d0 = Math.max(0, Math.floor((x0 - tl.m.l) / pd)), d1 = Math.min(sim.day, Math.ceil((x1 - tl.m.l) / pd)), step = Math.max(1, Math.round((d1 - d0) / 24));
    return (tl.logLines || []).map((s) => { let a = Infinity, b = -Infinity; for (let d = d0; d <= d1; d += step) { const y = tyLog(s[d]); if (y < a) a = y; if (y > b) b = y; } return [a - hh - 1, b + hh + 1]; }).filter((f) => f[0] < f[1]);
  }
  function placeEndLabels() {
    if (!sim || !tl.w) return;
    const top = tl.m.t + 1, bot = tl.h - tl.m.b - 1, yb = tl.h - tl.m.b;
    const boxes = [];
    // Fixed marks: the right axis's tick labels (always shown), the scrub handle, the order diamonds.
    for (const t of tl.logTicks || []) {
      setHidden(t.el, false);
      const len = textLen(t.el, 16);
      boxes.push({ x0: t.x - 6, x1: t.x + len + 1, y0: t.y - 4.5, y1: t.y + 4.5 });
    }
    const xh = tx(viewDay());
    boxes.push({ x0: xh - 10, x1: xh + 10, y0: tl.m.t - 4, y1: tl.m.t + 15 });
    for (const e of tl.ints) { const x = tx(e.day); boxes.push({ x0: x - 6, x1: x + 6, y0: yb - 6, y1: yb + 6 }); }
    if (tl.noteEl) boxes.push({ x0: tl.w - tl.m.r - textLen(tl.noteEl, 150) - 2, x1: tl.w - tl.m.r + 1, y0: tl.ye + 1, y1: tl.ys - 1 });
    // (package 14, RI-G4R2-1: the reveal's caption, where it stays in the chart)
    if (!tl.cap.hasAttribute('hidden')) boxes.push({ x0: tl.m.l + 4, x1: tl.m.l + 8 + textLen(tl.cap, 290), y0: tl.ys + 3, y1: tl.ys + 17 });

    const items = (tl.endItems || []).concat(tl.ghostItems || []);
    items.sort((a, b) => a.prio - b.prio);
    // (package 14, DM-15: every label stays inside the plot)
    const xMin = tl.m.l + 2, xMax = tl.w - tl.m.r, xAxis = tl.w - tl.m.r, pgOn = pg();
    let newest = null;   // (the latest ghost's label, placed before the older one's)
    for (const it of items) {
      const len = textLen(it.el, it.est || 40), hh = it.hh;
      let best = null;
      const place = (cands, lo, hi, lines) => { for (const c of cands) {
        const x = clamp(c.x, xMin, Math.max(xMin, xMax - len));
        // (pathogen mode, R-T step 9, round 4: a candidate right of the data's end that the clamp pulls back left would sit
        // across the day's rule ("Incubating (log)" read "ncubating (log)" at the end of a 730-day run); it is not taken)
        if (pgOn && x < c.x - 0.5) continue;
        // A label in the right axis's column reads as one of its ticks: only when nothing else fits.
        const pen = (c.pen || 0) + (x + len > xAxis + 2 ? 50 : 0);
        const forb = [];
        for (const b of boxes) if (b.x0 < x + len && b.x1 > x) forb.push([b.y0 - hh - LABEL_GAP, b.y1 + hh + LABEL_GAP]);
        if (lines) forb.push(...logCover(x, x + len, hh));
        const want = c.y != null ? c.y : it.y;
        const y = nearestFree(want, Math.max(lo, top + hh), Math.min(hi, bot - hh), forb);
        if (y == null) continue;
        const cost = Math.abs(y - want) * (it.wy || 1) + pen;
        if (!best || cost < best.cost) best = { x, y, cost };
      } };
      place(it.cands, it.lo, it.hi);
      // (package 14, rcU2-3: at a run's end a log line's labels share one column and the longest found no room near its line, so it
      // takes the log band's free space, left of whatever stands in that band and off the lines if it can: the plan lets a label go
      // on a narrow screen only)
      if (!best && it.log) {
        const cols = it.cands.concat(boxes.filter((b) => b.y0 < tl.ye && b.y1 > tl.m.t).map((b) => ({ x: b.x0 - 2 * LABEL_GAP - len }))).filter((c) => c.x >= xMin);
        place(cols, tl.m.t, tl.ye, true);
        if (!best) place(cols, tl.m.t, tl.ye);
      }
      // (package 14, rcU1-3: an older ghost's label goes when it meets the latest's, as on a narrow chart, rather than stand across the bands)
      if (best && it.older && newest && newest.x0 < best.x + len && newest.x1 > best.x && Math.abs(newest.y - best.y) < 24) best = null;
      if (!best) { setHidden(it.el, true); if (it.el._bg) setHidden(it.el._bg, true); continue; }
      if (it.older === false) newest = { x0: best.x, x1: best.x + len, y: best.y };
      setHidden(it.el, false);
      setAttr(it.el, 'x', f1(best.x));
      setAttr(it.el, 'y', f1(best.y));
      if (it.el._bg) {
        const bg = it.el._bg;
        setHidden(bg, false);
        setAttr(bg, 'x', f1(best.x - 3)); setAttr(bg, 'y', f1(best.y - hh - 1));
        setAttr(bg, 'width', f1(len + 6)); setAttr(bg, 'height', f1(2 * hh + 2));
      }
      boxes.push({ x0: best.x, x1: best.x + len, y0: best.y - hh, y1: best.y + hh });
    }
  }
  // Candidate columns for a label that names the data's end at xd: just right of it, past the scrub
  // handle, or (last resort) just left of it, over the chart.
  // (package 14, DM-15: a right-hand column that would leave the plot is no candidate, in either mode, so no label is pulled
  // back across the day's rule)
  const endCands = (xd, len) => { const c = [{ x: xd + 5 }, { x: xd + 13, pen: 6 }].filter((q) => q.x + len <= tl.w - tl.m.r); c.push({ x: xd - 6 - len, pen: c.length ? 40 : 0 }); return c; };

  // Fog of war: the official lines and their labels (items for placeEndLabels); true when they were drawn.
  function drawOfficial(items) {
    const W = fogWorld();
    if (!W) return false;
    const last = sim.day, W0 = world.W0, maxPts = Math.max(60, tl.w), xd = tx(last);
    // (pathogen mode: no reported humans share; the reported cases and active cases on the log axis)
    const hp = pg() ? '' : stepPath(W.humans, last + 1, tx, (v) => ty(clamp01(v / W0)), maxPts);
    const zp = stepPath(W.active, last + 1, tx, tyLog, maxPts), cp = stepPath(W.cases, last + 1, tx, tyLog, maxPts);
    tl.pOffH.setAttribute('d', hp); tl.pOffHHalo.setAttribute('d', hp);
    tl.pOffZ.setAttribute('d', zp); tl.pOffZHalo.setAttribute('d', zp);
    tl.pOffC.setAttribute('d', cp); tl.pOffCHalo.setAttribute('d', cp);
    tl.offOn = true;
    tl.logLines = [W.active, W.cases];
    const yh = ty(clamp01(W.humans[last] / W0));
    if (pg()) setHidden(tl.offLabels[0], true);
    else items.push({ el: tl.offLabels[0], prio: -3, y: yh, lo: Math.max(yh - 40, tl.ys), hi: Math.min(yh + 40, tl.h - tl.m.b), hh: 4.5, wy: 2, est: 90, cands: endCands(xd, textLen(tl.offLabels[0], 90)) });
    [[W.active[last], 1], [W.cases[last], 2]].forEach(([v, k]) => {
      const el = tl.offLabels[k];
      if (!(v >= 1)) { setHidden(el, true); return; }
      items.push(Object.assign(logSpan(tyLog(v)), { el, prio: k - 3, hh: 6.5, wy: 2, est: 96, cands: endCands(xd, textLen(el, 96)) }));
    });
    const none = !(W.cases[last] > 0);
    setHidden(tl.fogEmpty, !none);
    if (none) { setAttr(tl.fogEmpty, 'x', f1((tl.m.l + tl.w - tl.m.r) / 2)); setAttr(tl.fogEmpty, 'y', f1(tl.full ? (tl.m.t + tl.ye) / 2 : ty(0.62))); }
    return true;
  }
  function clearOfficial() {
    if (!tl.offOn) return;
    tl.offOn = false;
    for (const p of [tl.pOffH, tl.pOffHHalo, tl.pOffZ, tl.pOffZHalo, tl.pOffC, tl.pOffCHalo]) p.setAttribute('d', '');
    tl.offLabels.forEach((el) => setHidden(el, true));
    setHidden(tl.fogEmpty, true);
    tl.svg.classList.remove('fog-reveal');
  }
  // Package 12 (E14, K18; WCAG 1.1.1): a visually hidden weekly table behind each aria-hidden chart (the timeline and the
  // country chart): days 0, 7, 14 … with the chart's own figures under its own labels (the truth view's band labels, or in
  // fog the official lines' labels and figures). Built when the run, the country, the mode or the view changes; while the
  // run plays, each new week's row is appended in place (never a rebuild, so a screen reader keeps its place); a paused or
  // finished run adds its last day.
  const wkRuns = new WeakMap();
  let wkN = 0;
  const wkRun = (s) => { let n = wkRuns.get(s); if (!n) { n = ++wkN; wkRuns.set(s, n); } return n; };
  const wkTl = { key: '', last: -1, body: null }, wkCp = { key: '', last: -1, body: null };
  function wkTable(box, st, key, caption, labels, row, upto) {
    if (!box) return;
    if (st.key !== key) {
      st.key = key; st.last = -1; st.body = null;
      box.textContent = '';
      if (!labels) return;
      const t = hel('table', null, null, box);
      hel('caption', null, caption, t);
      const hr = hel('tr', null, null, hel('thead', null, null, t));
      hel('th', { scope: 'col' }, 'Day', hr);
      for (const l of labels) hel('th', { scope: 'col' }, l, hr);
      st.body = hel('tbody', null, null, t);
    }
    if (!st.body) return;
    const add = (d) => { const tr = hel('tr', null, null, st.body); hel('th', { scope: 'row' }, String(d), tr); for (const v of row(d)) hel('td', null, fmtPop(v), tr); st.last = d; };
    for (let d = st.last < 0 ? 0 : (Math.floor(st.last / 7) + 1) * 7; d <= upto; d += 7) add(d);
    if (!playing && upto > st.last) add(upto);
  }
  // The truth view's labels: the bands bottom to top (pathogen mode's recovered before the dead, as on the chart).
  const wkBandLabels = () => { const l = tl.labels.map((el) => el.textContent); if (pg() && tl.recLabel) l.splice(3, 0, tl.recLabel.textContent); return l; };
  function wkTimeline() {
    if (!sim || ex.halted || !tl.labels) return;
    const W = fogActive() ? fogWorld() : null, H = sim.history, P = pg();
    let labels, row;
    if (W) {
      const ks = P ? [1, 2] : [0, 1, 2], arr = [W.humans, W.active, W.cases];
      labels = ks.map((k) => tl.offLabels[k].textContent);
      row = (d) => ks.map((k) => arr[k][d]);
    } else {
      const Q = P ? pgSeries().recovered : null;
      labels = wkBandLabels();
      row = (d) => { const q = Q ? Q[d] : 0, s = Math.max(0, H.humans[d] - H.bitten[d] - q); return Q ? [s, H.bitten[d], H.zombies[d], q, H.dead[d]] : [s, H.bitten[d], H.zombies[d], H.dead[d]]; };
    }
    wkTable($('tl-table'), wkTl, `${wkRun(sim)}|${W ? 'fog' : 'truth'}|${labels.join('|')}`, W ? 'The timeline, week by week: official figures' : 'The timeline, week by week', labels, row, sim.day);
  }
  function wkCountry(i) {
    if (!sim || ex.halted) return;
    const box = $('cp-chart-table');
    if (i < 0 || !world.inhabited[i] || (!fogActive() && !sim.hist)) { wkTable(box, wkCp, 'none', '', null, null, 0); return; }
    const P = pg(), D = sim.day, p0 = pop0[i] || 1, name = world.countries[i].name;
    let labels, row, fogOn = false;
    if (fogActive()) {
      fogOn = true;
      // (the reported cases alone: a country's past reported active count can be the report its government ordered martial
      // law on, which package 9 keeps out of the page's text in fog, and the chart's humans line is derived, not reported)
      const F = fogCountrySeries(i, D);
      labels = [tl.offLabels[2].textContent];
      row = (d) => [F.cases[d] || 0];
    } else {
      const h = sim.hist;
      labels = wkBandLabels();
      row = (d) => {
        const k = d * N + i;
        let s = h.S[k], q = 0;
        if (h.R) s += h.R[k];
        if (P) { const pv = sim.pathogenView(d); q = pv ? pv.Q[i] : 0; }
        return P ? [s, h.E[k], h.Z[k], q, h.D[k]] : [s, h.E[k], h.Z[k], h.D[k]];
      };
    }
    wkTable(box, wkCp, `${wkRun(sim)}|${i}|${fogOn ? 'fog' : 'truth'}|${labels.join('|')}`, fogOn ? `${name}, week by week: official figures` : `${name}, week by week`, labels, row, D);
  }
  function drawAreas() {
    if (tlFull() !== tl.full) { tlBands(); drawAxis(); }
    // (package 14, FW-4: at the end in fog the true series are labelled as the truth, under a caption)
    const rvl = fogActive() && !!sim.outcome && !!fogWorld();
    [0, 3].forEach((k) => { const el = tl.labels[k], t = rvl ? W('tl.true' + k) : pg() ? T('tl.band.' + k) : k ? 'Dead' : 'Humans'; if (el.textContent !== t) { el.textContent = t; el._len = 0; } });
    if (tl.recLabel) { const t = T(rvl ? 'tl.trueRec' : 'tl.band.recovered'); if (tl.recLabel.textContent !== t) { tl.recLabel.textContent = t; tl.recLabel._len = 0; } }
    // (acceptance's fix round 1, FW-4, C3A-1, the user's answer of 22 November 2026: the In hiding band, a true series of zombie mode, takes
    // its own true form with the others; the page's own literal, as its plain label is)
    { const t = rvl && !pg() ? 'In hiding (true)' : 'In hiding'; if (tl.hidLabel.textContent !== t) { tl.hidLabel.textContent = t; tl.hidLabel._len = 0; } }
    // (package 14, RS-9, RI-G4R2-1: on a narrow chart it would run past the plot and over the end labels, so it goes below, with the
    // ghosts' captions)
    const below = rvl && tl.w < 600 ? W('tl.trueCap') : '';
    if (below !== tl.capBelow) { tl.capBelow = below; ghostCap(tl.ghostCaps); }
    setHidden(tl.cap, !rvl || !!below);
    if (rvl) { setText(tl.cap, W('tl.trueCap')); setAttr(tl.cap, 'x', tl.m.l + 6); setAttr(tl.cap, 'y', tl.ys + 10); }
    wkTimeline();
    const last = sim.day, H = sim.history;
    // Fog of war: no truth areas until the end; then they fade in under the official lines (SPEC §5.9).
    const offItems = [], fogOn = fogActive() && drawOfficial(offItems);
    if (!fogOn) clearOfficial();
    else if (!sim.outcome) {
      for (const p of [tl.pHum, tl.pHid, tl.pBit, tl.pBitH, tl.pZom, tl.pDead, tl.pLogZ, tl.pLogZHalo, tl.pLogB, tl.pLogBHalo].concat(tl.pgPaths || [])) p.setAttribute('d', '');
      tl.labels.concat(tl.logLabels, [tl.hidLabel], tl.pgLabels || []).forEach((el) => setHidden(el, true));
      tl.svg.classList.remove('fog-reveal');
      tl.endItems = offItems;
      return;
    } else tl.svg.classList.add('fog-reveal');
    const A = worldArrays(last);
    const maxPts = Math.max(60, tl.w);
    const P = stackPaths(A, tx, ty, world.W0, maxPts);
    tl.pHum.setAttribute('d', P.hum);
    tl.pHid.setAttribute('d', P.hid || '');
    tl.pBit.setAttribute('d', P.bit);
    tl.pBitH.setAttribute('d', P.bit);
    tl.pZom.setAttribute('d', P.zom);
    tl.pDead.setAttribute('d', P.dead);
    if (tl.pRec) tl.pRec.setAttribute('d', P.rec || '');
    // (at the end in fog the true log lines stay off: the official ones are on that axis)
    const zd = fogOn ? '' : logPath(H.zombies, last + 1, tx, tyLog, maxPts), bd = fogOn ? '' : logPath(H.bitten, last + 1, tx, tyLog, maxPts);
    if (!fogOn) tl.logLines = [H.zombies, H.bitten].concat(tl.pRec ? [pgSeries().hospital] : []);
    tl.pLogZ.setAttribute('d', zd); tl.pLogZHalo.setAttribute('d', zd);
    tl.pLogB.setAttribute('d', bd); tl.pLogBHalo.setAttribute('d', bd);
    // Right-end labels for the bands (each stays inside its own band) and the two log lines (near
    // their last point); placeEndLabels() lays them out with the ghost labels.
    const W0 = world.W0, s = A.s[last] / W0, e = A.e[last] / W0, z = A.z[last] / W0, q = A.q ? A.q[last] / W0 : 0;
    const bands = [[0, s], [s, s + e], [s + e, s + e + z], [s + e + z + q, 1]];
    const xd = tx(last), items = offItems;
    // Package 11 (pathogen mode): the recovered band's label, and the world in hospital on the log axis (the truth only).
    if (tl.pRec) {
      bands.push([s + e + z, s + e + z + q]);
      const hs = pgSeries().hospital, hd = fogOn ? '' : logPath(hs, last + 1, tx, tyLog, maxPts);
      tl.pHosp.setAttribute('d', hd); tl.pHospHalo.setAttribute('d', hd);
      if (hs[last] < 1 || fogOn) setHidden(tl.hospLabel, true);
      else items.push(Object.assign(logSpan(tyLog(hs[last])), { el: tl.hospLabel, prio: 2, hh: 6.5, wy: 2, est: 80, cands: endCands(xd, textLen(tl.hospLabel, 80)) }));
    }
    [[H.zombies[last], 0], [H.bitten[last], 1]].forEach(([v, k]) => {
      const el = tl.logLabels[k];
      if (v < 1 || fogOn) { setHidden(el, true); return; }
      items.push(Object.assign(logSpan(tyLog(v)), { el, prio: k, hh: 6.5, wy: 2, est: 62, cands: endCands(xd, textLen(el, 62)) }));
    });
    bands.forEach(([lo, hi], k) => {
      const el = k < 4 ? tl.labels[k] : tl.recLabel, yLo = ty(lo), yHi = ty(hi), thick = yLo - yHi;
      // (package 14, FW-4: at the end of a fog run "Dead (true)" keeps its band, however thin, ahead of the reported line's label,
      // which alone on that band would read as its name)
      const dead = rvl && k === 3 && thick >= 1, thin = thick < 9;
      if (thin && !dead) { setHidden(el, true); return; }
      // Thinner bands first: thicker ones have more room to give way.
      items.push({ el, prio: dead ? -4 : 10 + thick / 1000, y: (yLo + yHi) / 2, lo: yHi + (thin ? -4 : 2), hi: yLo + (thin ? 4 : -2), hh: 4.5, est: 40, cands: endCands(xd, textLen(el, 40)) });
    });
    // "In hiding" names the dotted top slice of the humans band once 1% of the world hides. The slice is
    // usually thinner than the label, so the label may sit just above or below it (before the band labels).
    const hid = A.r ? Math.min(A.s[last], A.r[last]) / W0 : 0;
    if (hid >= 0.01) {
      const yTop = ty(s), yBot = ty(s - hid), mid = (yTop + yBot) / 2;
      items.push({ el: tl.hidLabel, prio: 5, y: mid, lo: Math.min(yTop + 2, mid) - 14, hi: Math.max(yBot - 2, mid) + 14, hh: 4.5, wy: 1.5, est: 46, cands: endCands(xd, textLen(tl.hidLabel, 46)) });
    } else setHidden(tl.hidLabel, true);
    tl.endItems = items;
  }

  // (package 14, RS-9: on a narrow chart the captions go below it, in #tl-ghost-cap, one line for each ghost)
  function ghostCap(lines) {
    tl.ghostCaps = lines;
    const cap = $('tl-ghost-cap'), all = (tl.capBelow ? [tl.capBelow] : []).concat(lines);
    setText(cap, all.join('\n'));
    setHidden(cap, !all.length);
  }
  function drawGhosts() {
    const g = tl.gGhost, caps = [], narrow = tl.w < 600;
    g.textContent = '';
    tl.ghostItems = [];
    // Fog of war: a projection to day 730 would show the truth, so ghost lines wait for the end.
    if (!sim || !ghosts.length || (fogActive() && !sim.outcome)) { ghostCap(caps); return; }
    const W0 = world.W0;
    ghosts.forEach((gh, k) => {
      const end = Math.min(gh.endDay, Math.floor(tl.xMax));
      if (end <= gh.fromDay) return;
      let d = 'M' + f1(tx(gh.fromDay)) + ',' + f1(ty(gh.humans[gh.fromDay] / W0));
      const idx = sampleIdx(end - gh.fromDay + 1, Math.max(60, tl.w));
      for (const j of idx) { const t = gh.fromDay + j; d += 'L' + f1(tx(t)) + ',' + f1(ty(gh.humans[t] / W0)); }
      sv('path', { class: 'ghost-line', d, fill: 'none' }, g);
      // The label goes beside the line's end: to its right when it fits, else just under (or over)
      // the line, ending at it. placeEndLabels() keeps it clear of every other label.
      // Over the chart's bands the label sits on a paper chip (the halo alone reads poorly on colour).
      const bg = sv('rect', { class: 'ghost-label-bg', rx: 2, width: 0, height: 0 }, g);
      const el = sv('text', { class: 'ghost-label', dy: '0.35em' }, g);
      // (package 14, ZM-5: the figure is the line's own at its visible end, which the axis may stop short of the ghost's last day)
      // (SK1-4, C1-3: and it names that day when the sentence beside it has another; gh.day, the sentence's day once it has one)
      const label = gh.text(fmtPct((gh.P ? W0 - gh.humans[end] : gh.humans[end]) / W0, 0)) + (end !== (gh.day == null ? gh.endDay : gh.day) ? W('ghost.byDay', { day: end }) : '') + gh.note;
      el.textContent = label;
      el._bg = bg;
      if (narrow) { setHidden(el, true); setHidden(bg, true); caps.push(label); return; }
      const est = label.length * 5.6, len = textLen(el, est);
      const xe = tx(end), ye = ty(gh.humans[end] / W0);
      const cands = [];
      if (xe + 6 + len <= tl.w - tl.m.r) cands.push({ x: xe + 6, y: ye });
      cands.push({ x: xe - 8 - len, y: ye + 10, pen: 8 }, { x: xe - 8 - len, y: ye - 10, pen: 12 });
      // Newer ghosts first (the older one is about to be dropped).
      tl.ghostItems.push({ el, older: k < ghosts.length - 1, prio: 20 + (ghosts.length - k) / 10, y: ye, lo: Math.max(ye - 60, tl.ys + 7), hi: ye + 60, hh: 7, est, cands });
    });
    ghostCap(caps);
  }

  // Story markers sit at their true day. Where two would be closer than 18 px, the higher-priority
  // event keeps its marker (ties: the earlier day); at most 12. Hidden ones stay in the dispatches.
  const STORY_GAP = 18;
  function pickStories() {
    const cand = [];
    viewEvents().forEach((e, k) => { const p = prio(e); if (p >= 60) cand.push({ e, k, p }); });
    cand.sort((a, b) => (b.p - a.p) || (a.e.day - b.e.day) || (a.k - b.k));
    const kept = [];
    for (const o of cand) {
      if (kept.length >= 12) break;
      const x = tx(o.e.day);
      if (kept.some((q) => Math.abs(q.x - x) < STORY_GAP)) continue;
      o.x = x;
      kept.push(o);
    }
    return kept.sort((a, b) => (a.e.day - b.e.day) || (a.k - b.k));
  }
  function drawStory(force) {
    if (!sim) return;
    const key = (fogActive() ? 'f' + fogEvents().length : sim.events.length) + ':' + tl.w + ':' + f1(tl.xMax);
    if (!force && key === tl.storyKey) return;
    tl.storyKey = key;
    const stories = pickStories();
    const sig = stories.map((o) => o.k + '@' + f1(o.x)).join(',') + '|' + f1(tl.pxScale);
    if (sig !== tl.storySig) {
      tl.storySig = sig;
      const bar = tl.bar;
      const act = document.activeElement;
      const focusDay = act && bar.contains(act) ? +act.getAttribute('data-day') : null;
      bar.textContent = '';
      tl.markers = stories.map((o, k) => {
        const b = hel('button', { type: 'button', class: 'story-marker', 'data-day': o.e.day, 'aria-label': `${k + 1}. Day ${o.e.day}: ${evText(o.e)}`, tabindex: '-1' }, null, bar);
        hel('span', { class: 'sm-dot', 'aria-hidden': 'true' }, String(k + 1), b);
        b.style.left = f1(o.x * tl.pxScale) + 'px';
        b._ev = o.e;
        return b;
      });
      let fi = focusDay == null ? -1 : tl.markers.findIndex((b) => +b.getAttribute('data-day') === focusDay);
      if (fi < 0) fi = Math.min(tl.focusIdx, tl.markers.length - 1);
      setRoving(Math.max(0, fi));
      if (focusDay != null && tl.markers[tl.focusIdx]) focusEl(tl.markers[tl.focusIdx]);
      else if (tl.tipKind === 'story') hideStoryTip();
      markActiveStory();
    }
    const gi = tl.gInt;
    gi.textContent = '';
    tl.ints = [];
    for (const e of sim.events) {
      if (e.type !== 'intervention') continue;
      tl.ints.push(e);
      sv('path', { class: 'intervention-marker', d: 'M0,-4.5L4.5,0L0,4.5L-4.5,0Z', transform: `translate(${f1(tx(e.day))},${tl.h - tl.m.b})` }, gi);
    }
    syncIntTip();
  }
  function markActiveStory() {
    const d = scrubbing() ? viewDay() : -1;
    for (const b of tl.markers) b.classList.toggle('is-active', +b.getAttribute('data-day') === d);
  }

  function drawRules() {
    if (!sim || !tl.w) return;
    const y0 = tl.m.t, y1 = tl.h - tl.m.b;
    const xt = f1(tx(sim.day));
    tl.today.setAttribute('x1', xt); tl.today.setAttribute('x2', xt);
    tl.today.setAttribute('y1', y0); tl.today.setAttribute('y2', y1);
    const xs = f1(tx(viewDay()));
    tl.scrub.setAttribute('x1', xs); tl.scrub.setAttribute('x2', xs);
    tl.scrub.setAttribute('y1', y0); tl.scrub.setAttribute('y2', y1);
    setHidden(tl.scrub, !scrubbing());
    // Handle in px relative to the scrubber box (offset/scale cached on layout).
    if (tl.hScale == null) measureScrubber();
    const left = f1(tx(viewDay()) * tl.hScale + tl.hOff) + 'px';
    if (tl.handle.style.left !== left) tl.handle.style.left = left;
    markActiveStory();
    placeEndLabels();
  }
  function measureScrubber() {
    const r = tl.svg.getBoundingClientRect(), sr = $('scrubber').getBoundingClientRect();
    tl.hScale = r.width && tl.w ? r.width / tl.w : 1;
    tl.hOff = r.left - sr.left;
  }

  function updateScrubberAria() {
    const sc = $('scrubber'), d = viewDay(), H = sim.history;
    setAttr(sc, 'aria-valuemax', sim.day);
    setAttr(sc, 'aria-valuenow', d);
    const orders = tl.ints.length ? intText(d) : '';
    const W = fogActive() ? fogWorld() : null;
    setAttr(sc, 'aria-valuetext', (pg() ? (W ? T('tl.valuetext.fog', { day: d, a: fmtPop(W.cases[d]), b: fmtPop(W.active[d]) })
      : T('tl.valuetext', { day: d, a: fmtPop(pgSeries().everInfected[d]), b: fmtPop(H.bitten[d] + H.zombies[d]) }))
      : W ? `Day ${d}: ${fmtPop(W.humans[d])} humans reported, ${fmtPop(W.active[d])} zombies reported`
        : `Day ${d}: ${fmtPop(H.humans[d])} humans, ${fmtPop(H.zombies[d])} zombies`) + (orders ? `. Orders: ${orders}` : ''));
    if (tl.tipKind === 'int' || (orders && document.activeElement === sc)) syncIntTip();
  }

  // Domain 0–365, rescaled to 730 once the run passes day 330. Once the run has ended, the domain
  // closes in on it (and on any ghost line that ran longer), leaving room after the last day for the
  // direct labels, so a run that ended on day 77 does not sit in the first fifth of the chart.
  function domainWant() {
    if (!sim) return 365;
    const full = sim.day > 330 ? 730 : 365;
    if (!sim.outcome) return full;
    let end = sim.outcome.day;
    for (const g of ghosts) end = Math.max(end, g.endDay);
    // Room for the widest band or log-line label between the last day and the right-hand axis.
    const plotW = Math.max(1, tl.w - tl.m.l - tl.m.r);
    let lab = 0;
    for (const el of tl.labels.concat(tl.logLabels, tl.pgLabels || [])) lab = Math.max(lab, el._len || 62);
    const frac = Math.min(0.45, (lab + 24) / plotW);   // + the gap and the scrub handle beside the last day
    const need = Math.max(end + 5, end / (1 - frac));
    // Round to 10 days on a short chart and to the 30-day grid on a long one.
    const step = need <= 180 ? 10 : 30;
    return Math.min(full, Math.max(60, Math.ceil(need / step) * step));
  }
  function checkDomain(animate) {
    if (!sim) return;
    const want = domainWant();
    if (tl.tween) {
      if (tl.tween.want === want) return;
      tl.tween.stop(); tl.tween = null;
    }
    if (Math.abs(want - tl.xMax) < 1e-6) return;
    if (!animate || reduced()) { tl.xMax = want; drawTimelineAll(); return; }
    const from = tl.xMax;
    const t = d3.timer((el) => {
      const k = Math.min(1, el / 400);
      tl.xMax = from + (want - from) * d3.easeCubicInOut(k);
      if (k >= 1) { t.stop(); if (tl.tween === t) tl.tween = null; tl.xMax = want; }
      drawTimelineAll();
    });
    t.want = want;
    tl.tween = t;
  }

  /* ================
   * 12. Headline, callout, live region
   * ================ */
  const headline = { ev: null, at: 0, seen: new Set() };

  // One landing, one line. On the day zombies walk off a plane into a country the engine reports up to three
  // things: the arrival (first cases), the zombieFlight notice and the detection it caused (data.flight). The
  // feed, headline, callout, story markers and announcements read them as one: the air arrival hosts the notice
  // (and the detection), or, with no arrival that day, the detection hosts the notice. A flight whose zombies were
  // all held stays its own line: that is different news. Display only; sim.events is untouched.
  // In fog of war arrivals are never seen, so the detection hosts the notice (a second index, kept apart).
  const zfMerge = { sim: null, scanned: 0, day: -1, by: null, host: new WeakMap(), absorbed: new WeakSet() };
  const zfMergeFog = { sim: null, scanned: 0, day: -1, by: null, host: new WeakMap(), absorbed: new WeakSet(), fog: true };
  function zfIndex() {
    const fogOn = fogActive();
    if (!sim) return fogOn ? zfMergeFog : zfMerge;
    const m = fogOn ? zfMergeFog : zfMerge, evs = sim.events;
    if (m.sim !== sim || m.scanned > evs.length) {
      m.sim = sim; m.scanned = 0; m.day = -1; m.by = null; m.host = new WeakMap(); m.absorbed = new WeakSet();
    }
    for (let k = m.scanned; k < evs.length; k++) {
      const e = evs[k];
      if (e.day !== m.day) { m.day = e.day; m.by = new Map(); }
      if (!e.key) continue;
      let slot;
      if (e.type === 'arrival' && e.data && e.data.via === 'air') { if (m.fog) continue; slot = 'arr'; }
      else if (e.type === 'zombieFlight' && !zfHeld(e)) slot = 'zf';
      // (a leak by flight, into a country that was denying, carries its own text and no zombie-flight notice)
      else if (e.type === 'detected' && e.data && e.data.flight && !e.data.leak) slot = 'det';
      else continue;
      let g = m.by.get(e.key);
      if (!g) m.by.set(e.key, (g = {}));
      g[slot] = e;
      if (!g.zf) continue;
      const host = g.arr || g.det;
      if (!host) continue;
      if (g.arr && g.det) { m.host.delete(g.det); m.absorbed.add(g.det); }
      m.absorbed.add(g.zf);
      m.host.set(host, { zf: g.zf, det: g.arr ? g.det || null : null });
    }
    m.scanned = evs.length;
    return m;
  }
  // {zf, det} folded into e, or null.
  function zfHost(e) { return zfIndex().host.get(e) || null; }
  const zfAbsorbed = (e) => zfIndex().absorbed.has(e);
  function flightFrom(e) {
    const d = e.data || {}, a = d.fromAirport >= 0 ? world.airports[d.fromAirport] : null;
    if (a) return `${a.city || a.name}${a.iata ? ` (${a.iata})` : ''}`;
    const i = d.from ? world.indexOf(d.from) : -1;
    return i >= 0 ? nameIn(i) : 'abroad';
  }

  // An exercise's imported cases, on the true map after the reveal: never "Patient zero" (D23), in a line or a callout.
  const exSeedEv = (e) => e.type === 'outbreak' && sim && e !== sim.events.find((x) => x.type === 'outbreak') && exImport(e.key, e.day);
  // The outcome event reads the same as the end card's title everywhere it appears.
  function evText(e) {
    if (e.type === 'outcome' && sim && sim.outcome) return endTitle(sim.outcome);
    if (exSeedEv(e)) return xt('origin.seeded', { day: e.day }) + e.text.slice(e.text.indexOf(':'));
    // (package 11, R-T round 3: in disease mode a land arrival is an infection crossing unseen, never a country that
    // "reports cases across the border"; src/sim.js is frozen and its text is zombie mode's)
    if (pg() && e.type === 'arrival' && e.key && e.data && e.data.via === 'land' && world.indexOf(e.data.from) >= 0) {
      return T('ev.landArrival', { country: nameIn(world.indexOf(e.key)), from: nameIn(world.indexOf(e.data.from)) });
    }
    // (R-T round 5: in disease mode a grounding cuts most flights, never all of them: the engine keeps 1–30% of a grounded
    // country's flights, while its dispatch, zombie mode's, says "grounds all flights"; src/sim.js is frozen)
    if (pg() && e.type === 'airClosed' && e.key) return T('ev.airClosed', { country: nameStart(world.indexOf(e.key)) });
    // (R-T round 5, SHOULD: in fog a return of infection is news on its true day, before the country's reports show it)
    // (package 14, FW-5: zombie mode too, inside an exercise as well from stage 3; plan 5.4, stage 2's second rulings)
    if (e.type === 'reinfected' && e.key && fogActive()) return T('ev.reinfectedFog', { country: nameStart(world.indexOf(e.key)) });
    const h = e.key ? zfHost(e) : null;
    if (h) {
      const i = world.indexOf(e.key), from = flightFrom(h.zf);
      return e.type === 'arrival' && !h.det
        ? `Infection lands in ${nameIn(i)} as zombies walk off a flight from ${from}`
        : `${nameStart(i)} confirms its first cases as zombies walk off a flight from ${from}`;
    }
    // (R-T step 9, round 4: in disease mode the leak's announcement, never an admission; src/sim.js is frozen)
    if (pg() && e.key && e.data && e.type === 'detected' && e.data.leak && !e.data.flight) return T('ev.leak', { country: nameIn(world.indexOf(e.key)) });
    if (e.type === 'detected' && e.key && fogActive()) return fogDetectedText(e);
    // Package 11 (R-T step 9, round 3): in disease mode the engine's "{X} confirms its first cases after N days of denial"
    // and its cover-up dispatch read as the late announcement they are, never as an accusation of a named state.
    if (pg() && e.key && e.data && e.type === 'detected' && e.data.denied >= 1 && !e.data.leak && !e.data.imported && !e.data.flight) {
      return T('ev.detectedLate', { country: nameStart(world.indexOf(e.key)), n: e.data.denied });
    }
    if (pg() && e.key && e.type === 'coverup') return T('ev.coverup', { country: nameIn(world.indexOf(e.key)) });
    // Zombies walking off a plane gave the outbreak away the day it landed ("0 days after arrival" says it badly).
    if (e.type === 'detected' && e.key && e.data && e.data.flight && !e.data.leak && !e.data.lagDays) {
      return `${nameStart(world.indexOf(e.key))} confirms its first cases as zombies walk off a plane`;
    }
    return e.text;
  }
  // Display priority. The run's first zombie flight is news on its own (the engine scores one 70 only when
  // it raised the global alert): it leads like one, and later ones fold into same-day groups.
  const firstZF = { sim: null, scanned: 0, ev: null };
  function firstZombieFlight() {
    if (!sim) return null;
    if (firstZF.sim !== sim) { firstZF.sim = sim; firstZF.scanned = 0; firstZF.ev = null; }
    if (!firstZF.ev) {
      const evs = sim.events;
      for (let k = firstZF.scanned; k < evs.length; k++) if (evs[k].type === 'zombieFlight') { firstZF.ev = evs[k]; break; }
      firstZF.scanned = evs.length;
    }
    return firstZF.ev;
  }
  function prio(e) {
    if (e.type === 'zombieFlight') {
      if (zfAbsorbed(e)) return -1;   // folded into its host's line
      return e === firstZombieFlight() ? Math.max(e.pri, 70) : e.pri;
    }
    if (e.key && zfAbsorbed(e)) return -1;
    const h = e.key ? zfHost(e) : null;
    if (!h) return e.pri;
    const zp = h.zf === firstZombieFlight() ? Math.max(h.zf.pri, 70) : h.zf.pri;
    return Math.max(e.pri, zp, h.det ? h.det.pri : -1);
  }
  // Package 11 (R-T): a government had made its outbreak public by day d (an announcement, public in both views; in fog
  // also any published report), so pathogen mode's headline with no news may say "No new official reports" rather than
  // "No outbreak reported yet". Before that no headline claims a detection.
  function pgReported(d) {
    const a = sim && sim.state.announceDay;
    if (a) for (let i = 0; i < N; i++) if (a[i] >= 0 && a[i] <= d) return true;
    return fogActive() && !fogNone(d);
  }
  function setHeadline(e) {
    headline.ev = e;
    headline.at = performance.now();
    const hl = $('headline');
    setText(hl, e ? evText(e) : ex.lock ? xt('headline.none') : pg() ? T(pgReported(viewDay()) ? 'headline.quiet' : 'headline.none') : 'Patient zero confirmed');
    // A region dispatch in the headline is region text (SPEC §5.3, data-regional).
    if (isRegionEv(e)) hl.setAttribute('data-regional', ''); else hl.removeAttribute('data-regional');
    positionCallout();
  }
  // Load and scrub: the highest-priority event of the 10 days up to the view day (latest wins ties).
  function headlineForView() {
    const d = viewDay(), evs = viewEvents();
    let best = null;
    for (let k = evs.length - 1; k >= 0; k--) {
      const e = evs[k];
      if (e.day > d) continue;
      if (e.day <= d - 10) break;
      if (prio(e) < 0 || !inFeed(e)) continue;   // folded into another line, or a small region's news
      if (!best || prio(e) > prio(best)) best = e;
    }
    setHeadline(best);
  }
  // Live: replace on pri ≥ current, or after 3 s for anything with pri ≥ 30. A country that keeps
  // flipping between "zombie-free" and "infection returns" makes the headline once per kind, not every time.
  const REPEATS = { cleared: 'c', fizzled: 'c', reinfected: 'r' };
  function isRepeat(e) {
    const r = REPEATS[e.type];
    if (!r || !e.key) return false;
    const id = r + e.key;
    if (headline.seen.has(id)) return true;
    headline.seen.add(id);
    return false;
  }
  function considerHeadline(evs) {
    for (const e of evs) {
      if (isRepeat(e)) continue;
      const cur = headline.ev, now = performance.now();
      const p = prio(e);
      if (p < 0 || !inFeed(e)) continue;   // folded into another line, or a small region's news
      if (!cur || p >= prio(cur) || (now - headline.at >= 3000 && p >= 30)) setHeadline(e);
    }
  }

  // (i) => text; nameStart/nameIn add "the" where the name needs it.
  const CALLOUT = {
    outbreak: (i, e) => (exSeedEv(e) ? xt('origin.seeded', { day: e.day }) + ': ' + nameIn(i) : pg() ? T('co.outbreak', { country: nameIn(i) }) : 'Patient zero: ' + nameIn(i)),
    arrival: (i, e) => (zfHost(e) ? `Zombies fly into ${nameIn(i)}` : `${nameStart(i)}: first cases`),
    detected: (i, e) => {
      const d = e.data || {};
      if (zfHost(e)) return `Zombies fly into ${nameIn(i)}`;
      if (d.leak) return d.flight ? `${nameStart(i)}: zombies walk off a flight` : pg() ? T('co.leak', { country: nameStart(i) }) : `${nameStart(i)}: video leaks`;
      if (d.imported) return `${nameStart(i)}: imported case`;
      // (fog of war never says a denial ended: the end card reveals it)
      // (package 11, R-T step 9, round 3: in disease mode the late announcement, never an admission)
      return d.denied && !fogActive() ? (pg() ? T('co.detectedLate', { country: nameStart(i) }) : `${nameStart(i)} admits its outbreak`) : `${nameStart(i)} confirms cases`;
    },
    airClosed: (i) => `${nameStart(i)} grounds flights`, borderClosed: (i) => `${nameStart(i)} seals borders`, lockdown: (i) => (pg() ? T('co.lockdown', { country: nameIn(i) }) : `Martial law in ${nameIn(i)}`),
    collapse: (i) => `${nameStart(i)}: government lost`, rebuilt: (i) => `${nameStart(i)} restores order`, fallen: (i) => `${nameStart(i)} falls`,
    cleared: (i) => (pg() ? T('co.cleared', { country: nameStart(i) }) : `${nameStart(i)} is zombie-free`), fizzled: (i) => `${nameStart(i)}: outbreak burns out`, reinfected: (i) => `${nameStart(i)}: infection returns`,
    intervention: (i) => `${nameStart(i)}: order issued`,
    zombieFlight: (i, e) => (zfHeld(e) ? `${nameStart(i)}: zombies held at the airport` : `Zombies fly into ${nameIn(i)}`),
    fear: (i) => `${nameStart(i)}: streets empty`, hideout: (i) => `${nameStart(i)}: survivors in hiding`,
    reemerged: (i) => `${nameStart(i)}: survivors come out`, learned: (i) => `${nameStart(i)}: fighters learn`,
    coverup: (i) => (pg() ? T('co.coverup', { country: nameStart(i) }) : `${nameStart(i)} denies attacks`), exodus: (i) => `Refugee boats leave ${nameIn(i)}`,
    // Package 11 (pathogen mode): a stay-at-home order lifted.
    lifted: (i) => T('co.lifted', { country: nameStart(i) }),
    // Package 4: region dispatches point at the region's dot.
    regionReached: (i, e) => `${rNameStart(e.data.region)}: first cases` + (e.fogDay != null ? ' reported' : ''),
    regionFallen: (i, e) => `${rNameStart(e.data.region)} falls`,
    lastRegion: (i, e) => `${rNameStart(e.data.region)} holds out`,
  };
  // Where an event happened on the plate: its region (package 4: region dispatches, and an arrival or patient zero in a
  // split country), else its country.
  function eventXY(e, i) {
    const rg = e && e.data && e.data.region >= 0 && regOn() ? +e.data.region : -1;
    return rg >= 0 ? regionXY(rg) : i >= 0 ? map.cxy[i] : null;
  }
  function positionCallout() {
    const el = $('callout');
    if (!el) return;
    const e = headline.ev;
    const i = e && e.key ? world.indexOf(e.key) : -1;
    const xy = i >= 0 ? eventXY(e, i) : null;
    // A headline country off the plate (a continent view) gets no callout: it would float over the masthead or the page edge.
    const off = !xy || xy[0] < 0 || xy[0] > map.w || xy[1] < 0 || xy[1] > map.h;
    if (!sim || off || !isDesktop() || scrubbing() || tableOn) { setHidden(el, true); return; }
    const fn = CALLOUT[e.type];
    setText(el, fn ? fn(i, e) : nameOf(i));
    if (isRegionEv(e)) el.setAttribute('data-regional', ''); else el.removeAttribute('data-regional');
    const sr = map.svg.getBoundingClientRect(), wr = map.wrap.getBoundingClientRect();
    const sc = (sr.width || map.w) / map.w;
    const x = sr.left - wr.left + xy[0] * sc, y = sr.top - wr.top + xy[1] * sc;
    el.style.left = f1(x) + 'px';
    el.style.top = f1(y) + 'px';
    setHidden(el, false);
    // Keep the label on the plate: swing it left of the point near the right edge, below it near the top.
    const w = el.offsetWidth, h = el.offsetHeight;
    el.classList.toggle('flip-x', x + 12 + w > sr.right - wr.left - 4 && x - 12 - w >= sr.left - wr.left + 4);
    el.classList.toggle('flip-y', y - 16 - h < sr.top - wr.top + 4);
  }

  const live = { last: -1e9, pending: null, timer: 0, dayDue: false };
  // Halted, an exercise says nothing more here: #live stays outside the inert page, and the truth must not reach it.
  // (package 14, FW-10: `now`, a change the user made, is said at once, replacing anything waiting)
  // (RA-G4R2-1: a change is said even in the words #live already holds, which no mutation would carry: emptied now, filled a frame on)
  function announce(text, now) {
    if (ex.halted) return;
    live.pending = text;
    if (now) {
      live.last = -1e9;
      if (text && $('live').textContent === text) { setText($('live'), ''); requestAnimationFrame(flushLive); return; }
    }
    flushLive();
  }
  // A new run drops anything queued from the old one and says what just started; with nothing to say (an exercise resumed
  // or reopened) the old run's last line is cleared, so it never speaks for the new one.
  function resetLive(text) {
    if (live.timer) { clearTimeout(live.timer); live.timer = 0; }
    live.pending = null;
    live.last = -1e9;
    if (text) announce(text);
    else setText($('live'), '');
  }
  function flushLive() {
    if (!live.pending) return;
    const now = performance.now();
    if (now - live.last >= 5000) {
      setText($('live'), live.pending);
      live.last = now;
      live.pending = null;
    } else if (!live.timer) {
      live.timer = setTimeout(() => { live.timer = 0; flushLive(); }, 5000 - (now - live.last));
    }
  }

  /* ================
   * 13. Dispatch feed
   * ================ */
  const feed = { el: null, more: null, expanded: false, open: new Set() };
  const FEED_MAX = 50;

  function initFeed() {
    feed.el = $('feed');
    $('disp-title').setAttribute('tabindex', '-1');   // focus fallback when a rebuild empties the feed
    feed.more = hel('button', { type: 'button', class: 'feed-more', 'aria-expanded': 'false', 'aria-controls': 'feed' }, 'More dispatches');
    feed.el.parentNode.insertBefore(feed.more, feed.el.nextSibling);
    feed.more.addEventListener('click', () => {
      feed.expanded = !feed.expanded;
      feed.more.setAttribute('aria-expanded', String(feed.expanded));
      feed.more.textContent = feed.expanded ? 'Fewer dispatches' : 'More dispatches';
      $('dispatches').classList.toggle('is-expanded', feed.expanded);
    });
    feed.el.addEventListener('click', (e) => {
      const t = e.target.closest ? e.target : null;
      if (!t) return;
      const more = t.closest('button.names-more');
      if (more) { expandGroup(more); return; }
      const b = t.closest('button[data-key]');
      // A region dispatch opens its country's panel with the region's row picked (package 4).
      if (b) selectCountry(b.getAttribute('data-key'), { trigger: b, region: b.hasAttribute('data-r') ? +b.getAttribute('data-r') : -1 });
    });
  }

  // Zombie-flight dispatches carry the map's marks beside their day stamp: a hollow square (zombies
  // walked off the plane) or an × (airport crews held them all).
  const zfClass = (gt) => (gt === 'zombieFlight' || gt === 'arrivalZ' || gt === 'detectedZ' ? ' is-zflight' : gt === 'zombieFlightHeld' ? ' is-zheld' : '');

  // Feed items, newest first: single events, or one line per (day, type) for low-priority
  // events that share both ("7 countries seal their borders: …").
  function feedItems(fromDay, toDay, max) {
    const evs = viewEvents(), items = [], groups = new Map();
    for (let k = evs.length - 1; k >= 0; k--) {
      const e = evs[k];
      if (e.day > toDay) continue;
      if (e.day < fromDay) break;
      if (items.length >= max && e.day < items[items.length - 1].day) break;
      if (zfAbsorbed(e)) continue;   // its host line tells it
      if (!inFeed(e)) continue;      // a small region's news stays in its country's panel
      if (groupable(e)) {
        const gt = groupType(e), gk = e.day + ':' + gt;
        const g = groups.get(gk);
        if (g) { g.evs.push(e); continue; }
        if (items.length >= max) continue;
        const it = { id: 'g' + gk, gk, day: e.day, type: gt, evs: [e] };
        groups.set(gk, it);
        items.push(it);
      } else if (items.length < max) items.push({ id: 'e' + k, day: e.day, evs: [e] });
    }
    for (const it of items) it.evs.reverse();   // members in the order they happened
    return items;
  }
  function feedItem(it) {
    const e = it.evs[0], reg = isRegionEv(e);
    if (it.evs.length === 1) {
      const li = hel('li', { class: 'dispatch' + (prio(e) >= 60 ? ' pri-high' : '') + zfClass(groupType(e)) + (reg ? ' is-region' : ''), 'data-id': it.id, 'data-regional': reg });
      li._day = it.day;
      hel('time', { class: 'stamp' }, `Day ${e.day}`, li);
      if (e.key) hel('button', { type: 'button', class: 'dispatch-text link', 'data-key': e.key, 'data-r': reg ? e.data.region : null }, evText(e), li);
      else hel('span', { class: 'dispatch-text' }, evText(e), li);
      return li;
    }
    const li = hel('li', { class: 'dispatch is-group' + zfClass(it.type) + (reg ? ' is-region' : ''), 'data-id': it.id, 'data-gk': it.gk, 'data-regional': reg });
    li._day = it.day;
    hel('time', { class: 'stamp' }, `Day ${it.day}`, li);
    fillGroup(hel('p', { class: 'dispatch-text' }, null, li), it);
    return li;
  }
  function fillGroup(p, it) {
    const n = it.evs.length, open = feed.open.has(it.gk), shown = open ? n : Math.min(3, n);
    p.textContent = (it.type === 'regionReached' && it.evs[0].fogDay != null ? `First cases reported in ${n} more regions` : groupText(it.type)(n)) + ': ';
    // Region names hold commas and "and" ("Rio de Janeiro and Espírito Santo, Brazil"): their list is set off by semicolons.
    const regional = isRegionEv(it.evs[0]);
    for (let k = 0; k < shown; k++) {
      // (package 14, ZM-14: an item and the comma or semicolon after it share a no-wrap span, so neither starts a line)
      const i = world.indexOf(it.evs[k].key), sep = k + 1 < shown ? (regional ? ';' : k + 2 === n ? ' and ' : ',') : '';
      const after = (host) => { if (sep === ' and ') p.appendChild(document.createTextNode(sep)); else if (sep) { host.appendChild(document.createTextNode(sep)); p.appendChild(document.createTextNode(' ')); } };
      // Region dispatches name "{Region}, {Country}" (the address form, bare country name), and pick the region's row.
      if (isRegionEv(it.evs[k])) {
        const rg = +it.evs[k].data.region, box = hel('span', { class: 'nw' }, null, p);
        hel('button', { type: 'button', class: 'link', 'data-key': it.evs[k].key, 'data-r': rg, title: evText(it.evs[k]) }, rAddress(rg), box);
        after(box);
        continue;
      }
      // "…: the Republic of the Congo, the Gambia, Bhutan and 1 more" (the link is the bare name). The article and its
      // name share a span that keeps the article on the name's first line, so "the" never stands alone on a line.
      const art = articleOf(i), host = hel('span', { class: 'nw' }, null, p);
      if (art) hel('span', { class: 'art' }, art, host);
      hel('button', { type: 'button', class: 'link', 'data-key': it.evs[k].key, title: evText(it.evs[k]) }, nameOf(i), host);
      after(host);
    }
    if (shown < n) {
      p.appendChild(document.createTextNode(' '));
      hel('button', { type: 'button', class: 'link names-more', 'aria-expanded': 'false', 'data-gk': it.gk }, `and ${n - shown} more`, p);
    }
    p._it = it;
  }
  function expandGroup(btn) {
    const p = btn.closest('.dispatch-text');
    if (!p || !p._it) return;
    const it = p._it, first = Math.min(3, it.evs.length);
    feed.open.add(it.gk);
    fillGroup(p, it);
    const names = p.querySelectorAll('button[data-key]');
    focusEl(names[first] || names[0]);
  }
  function setFeedMore() { setHidden(feed.more, feed.el.children.length <= 5); }
  // Full rebuild (scrub, new run). Focus inside the feed follows its item (same line, same country),
  // or the newest line if that item is no longer in view of the chosen day.
  function rebuildFeed() {
    const act = document.activeElement, inFeed = !!(act && feed.el.contains(act));
    let restore = null;
    if (inFeed) {
      const li = act.closest('li[data-id]');
      restore = { id: li ? li.getAttribute('data-id') : null, key: act.getAttribute('data-key'), idx: li ? Array.prototype.indexOf.call(feed.el.children, li) : 0 };
    }
    const frag = document.createDocumentFragment();
    for (const it of feedItems(0, viewDay(), FEED_MAX)) frag.appendChild(feedItem(it));
    feed.el.textContent = '';
    feed.el.appendChild(frag);
    setFeedMore();
    if (restore) {
      const li = restore.id ? feed.el.querySelector(`li[data-id="${restore.id}"]`) : null;
      let b = li && restore.key ? li.querySelector(`button[data-key="${restore.key}"]`) : null;
      if (!b && li) b = li.querySelector('button');
      if (!b) {
        const near = feed.el.children[Math.min(restore.idx, feed.el.children.length - 1)] || null;
        b = (near && near.querySelector('button')) || feed.el.querySelector('button');
      }
      if (b) focusEl(b);
      else focusEl($('disp-title'));
    }
  }
  // Live update: re-render only the days that just got events (a group may have grown), keep
  // older items (and focus inside them) untouched, and put focus back if it was in a re-rendered line.
  function feedUpdate(evs) {
    if (!evs.length) return;
    let d0 = Infinity;
    for (const e of evs) d0 = Math.min(d0, e.day);
    const act = document.activeElement, inFeed = act && feed.el.contains(act);
    let restore = null;
    while (feed.el.firstChild && feed.el.firstChild._day >= d0) {
      const li = feed.el.firstChild;
      if (inFeed && li.contains(act)) restore = { id: li.getAttribute('data-id'), key: act.getAttribute('data-key') };
      li.remove();
    }
    const frag = document.createDocumentFragment();
    const items = feedItems(d0, viewDay(), FEED_MAX);
    for (const it of items) frag.appendChild(feedItem(it));
    feed.el.insertBefore(frag, feed.el.firstChild);
    while (feed.el.children.length > FEED_MAX) feed.el.lastChild.remove();
    setFeedMore();
    if (restore) {
      let li = feed.el.querySelector(`li[data-id="${restore.id}"]`);
      let b = li && restore.key ? li.querySelector(`button[data-key="${restore.key}"]`) : null;
      if (!b && restore.key) b = feed.el.querySelector(`button[data-key="${restore.key}"]`);
      focusEl(b || (li && li.querySelector('button')));
    }
  }

  /* ================
   * 14. Leaderboard
   * ================ */
  const board = { tab: 'hit', list: null, foot: null, items: new Map(), sort: null };
  const BOARD_MIN_POP = 1e6;

  function initBoard() {
    board.list = $('board-list');
    board.foot = $('board-foot');
    const tabs = [$('board-tab-hit'), $('board-tab-hold')];
    const select = (k, focus) => {
      board.tab = k === 0 ? 'hit' : 'hold';
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === k)); t.tabIndex = j === k ? 0 : -1; });
      $('board-panel').setAttribute('aria-labelledby', tabs[k].id);   // (package 12, E6: the tabpanel wraps the list)
      if (focus) focusEl(tabs[k]);
      renderBoard(true);
    };
    tabs.forEach((t, k) => {
      t.tabIndex = k === 0 ? 0 : -1;
      t.addEventListener('click', () => select(k));
      t.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
          e.preventDefault();
          e.stopPropagation();
          select(e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - k, true);
        }
      });
    });
    $('board-panel').setAttribute('aria-labelledby', 'board-tab-hit');
    board.list.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button[data-key]') : null;
      if (b) selectCountry(b.getAttribute('data-key'), { trigger: b });
    });
    const hover = (e) => {
      const b = e.target.closest ? e.target.closest('button[data-key]') : null;
      const i = b ? world.indexOf(b.getAttribute('data-key')) : -1;
      if (i !== boardHoverIdx) { boardHoverIdx = i; if (i >= 0) raise(i); updateMapClasses(); }
    };
    board.list.addEventListener('pointerover', hover);
    board.list.addEventListener('focusin', hover);
    const out = () => { if (boardHoverIdx >= 0) { boardHoverIdx = -1; updateMapClasses(); } };
    board.list.addEventListener('pointerleave', out);
    board.list.addEventListener('focusout', out);
  }
  function makeBoardRow(i) {
    const li = hel('li');
    const b = hel('button', { type: 'button', class: 'board-row', 'data-key': keyOf(i) }, null, li);
    li._rank = hel('span', { class: 'rank' }, '', b);
    li._name = hel('span', { class: 'name' }, nameOf(i), b);
    const s = sv('svg', { class: 'minibar', viewBox: '0 0 64 8', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, b);
    sv('rect', { class: 'mb-track', x: 0, y: 0, width: 64, height: 8 }, s);
    li._fill = sv('rect', { class: 'mb-fill', x: 0, y: 0, width: 0, height: 8 }, s);
    li._val = hel('span', { class: 'val' }, '', b);
    li._btn = b;
    return li;
  }
  function renderBoard() {
    if (!sim) return;
    const v = viewData(), rows = [];
    let untouched = 0, reached = 0, struck = 0;
    // Fog of war: hardest hit by reported cases per head (every country that has reported); holding out among the
    // countries still reporting, by reported humans share; a row whose figures stopped says "(no data)".
    const fogOn = !!v.official;
    for (let i = 0; i < N; i++) {
      if (!world.inhabited[i]) continue;
      if (v.status[i] === ST.CLEAN) { untouched++; continue; }
      reached++;
      // (package 14, ZM-15: the footer's count of countries with anyone lost, of every size, as the footer's other counts)
      if (pg() ? pgEver(i, v) >= 0.5 : leftFrac(i, v) < 1) struck++;
      // Both tabs rank countries of 1M+ people only, the end card's rule (SPEC §5.6): tiny dense states would
      // otherwise fill the board. The counts in the footer take in every country.
      if (pop0[i] < BOARD_MIN_POP) continue;
      const left = leftFrac(i, v);
      if (fogOn) {
        const o = v.ost[i], rep = o === OST.OUTBREAK || o === OST.LOCKDOWN || o === OST.CLEARED;
        if (board.tab === 'hold' && !rep) continue;
        rows.push({ i, left, lost: v.cases[i] / pop0[i], z: v.Z[i], nd: o === OST.NODATA, fr: o === OST.NODATA || o === OST.FALLEN });
        continue;
      }
      // (disease mode, R-T round 2, SHOULD: Hardest hit ranks and prints the unsnapped share, which leftFrac rounds to
      // none below 1e-7: "China 0% infected" beside "Infected so far 39"; a figure that rounds to nobody stays none)
      // (R-T round 3, SHOULD: the Hardest hit tab leaves out a country with no infection acquired there, which an imported
      // case alone had put among the "hardest hit" at "0% infected")
      if (pg()) { const ev = pgEver(i, v); if (board.tab === 'hit' && !(ev >= 0.5)) continue; rows.push({ i, left, lost: ev >= 0.5 ? ev / pop0[i] : 0, z: v.Z[i] }); continue; }
      rows.push({ i, left, lost: 1 - left, z: v.Z[i] });
    }
    const hit = board.tab === 'hit';
    // (package 14, ZM-15: Hardest hit leaves out the countries with nothing lost; the footer counts them)
    const list = hit ? rows.filter((r) => r.lost > 0) : rows;
    if (hit) list.sort((a, b) => (b.lost - a.lost) || (b.z - a.z) || (a.i - b.i));
    else list.sort((a, b) => (b.left - a.left) || (a.z - b.z) || (a.i - b.i));
    // (package 14, ZM-15: while playing the rows keep their order for a simulated week, then change it with a fade, never by
    // sliding over one another; a pause, a paused jump, a tab or a new run sorts at once)
    const sortKey = board.tab + (fogOn ? '+fog' : ''), held = playing && board.sort && board.sort.key === sortKey && sim.day - board.sort.day < 7 ? board.sort.order.map((i) => list.find((r) => r.i === i)) : null;
    const stay = !!held && held.every(Boolean) && held.length === Math.min(8, list.length);
    const top = stay ? held : list.slice(0, 8);
    if (!stay) board.sort = { key: sortKey, day: sim.day, order: top.map((r) => r.i) };
    // (package 14, DM-12, C2-2: the mini-bars scale by rank, plan 2.6.3, not by value, by which all rows but the top one stood at the
    // floor early in a run. Equal values read alike, and a row at nothing has no bar)
    // (C2R-2: ranked by the figure as shown, so rows that read alike have equal bars; the rows stand in value order, so the shown
    // figures' first appearances are in rank order)
    const shownOf = (r) => { const v = hit ? r.lost : r.left; return (hit ? fmtPerM(v) : '') || (fogOn || (hit && pg()) ? fmtPctFog(v, !hit) : fmtPct(v, 0)); };
    const ranks = [...new Set(top.map(shownOf))];
    let long = fogOn && (hit || pg());

    const animate = !reduced() && !scrubbing() && board.list.offsetParent !== null && !!board.list.animate;
    const keep = new Set(top.map((r) => r.i));
    // (package 14, plan 2.6.3: a row that leaves or moves takes the keyboard's focus with it, so it is noted here and put back below)
    const focusAt = document.activeElement, focusRow = focusAt && board.list.contains(focusAt) ? { i: world.indexOf(focusAt.getAttribute('data-key')), rank: Array.prototype.indexOf.call(board.list.children, focusAt.closest('li')) } : null;
    for (const [k, li] of board.items) if (!keep.has(k)) { li.remove(); board.items.delete(k); }
    top.forEach((r, rank) => {
      let li = board.items.get(r.i);
      if (!li) { li = makeBoardRow(r.i); board.items.set(r.i, li); }
      const val = hit ? r.lost : r.left;
      // (R-T step 9, round 4: in disease mode the Hardest hit tab keeps two significant figures below 1%, as in fog, where
      // "<1% infected" on every row ranked nothing)
      const txt = fogOn || (hit && pg()) ? fmtPctFog(val, !hit) : fmtPct(val, 0);
      // (package 14, DM-12 and FW-14: below 0.1% per million, on one line)
      const pm = hit ? fmtPerM(val) : '', show = pm || txt, of = pm ? '' : 'of ';
      if (pm) long = true;
      setText(li._rank, String(rank + 1));
      li._val.classList.toggle('frz', !!r.fr);   // (package 14, C3-2: a frozen last report, dimmed and marked as the Table's cell: the stylesheet)
      if (fogOn && pg()) {
        // (R-T: the reported figures say who was not reported as a case, never who is uninfected)
        setText(li._val, hit ? `${show} reported cases` : T('board.hold.fog', { txt }));
        setAttr(li._btn, 'aria-label', hit ? `${rank + 1}. ${nameOf(r.i)}: ${show} ${of}people reported as cases` : T('board.aria.holdFog', { rank: rank + 1, name: nameOf(r.i), txt }));
      } else if (fogOn) {
        setHTML(li._name, esc(nameOf(r.i)) + (r.nd ? ' <span class="nd">(no data)</span>' : ''));
        setText(li._val, `${show} ${hit ? 'reported cases' : 'left'}`);
        setAttr(li._btn, 'aria-label', `${rank + 1}. ${nameOf(r.i)}: ` + (hit ? `${show} ${of}people reported as cases` : `${txt} of humans left, as reported`) + (r.nd ? ' (no data)' : '') + (r.fr ? ', last report' : ''));
      } else if (pg()) {
        setText(li._val, T(hit ? 'board.hit' : 'board.hold', { txt: show }));
        setAttr(li._btn, 'aria-label', T(hit ? (pm ? 'board.aria.hitPm' : 'board.aria.hit') : 'board.aria.hold', { rank: rank + 1, name: nameOf(r.i), txt: show }));
      } else {
        setText(li._val, `${show} ${hit ? 'lost' : 'left'}`);
        setAttr(li._btn, 'aria-label', `${rank + 1}. ${nameOf(r.i)}: ${show} ${of}humans ${hit ? 'lost' : 'left'}`);
      }
      setAttr(li._fill, 'width', f1(val > 0 ? 64 * (1 - ranks.indexOf(show) / ranks.length) : 0));
      if (board.list.children[rank] !== li) {
        board.list.insertBefore(li, board.list.children[rank] || null);
        if (animate) li.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
      }
    });
    board.list.classList.toggle('has-long', long);
    if (focusRow && !board.list.contains(document.activeElement)) {
      const li = board.items.get(focusRow.i) || board.list.children[Math.min(focusRow.rank, top.length - 1)];
      focusEl(li ? li._btn : $(hit ? 'board-tab-hit' : 'board-tab-hold'));
    }
    setText(board.foot, (fogOn ? `${reached} ${reached === 1 ? 'country has' : 'countries have'} reported cases` : hit
      ? (struck ? `${struck} ${struck === 1 ? 'country' : 'countries'} hit so far` : 'No countries hit yet')
      : `${untouched} ${untouched === 1 ? 'country' : 'countries'} untouched`) + ' · ranking countries of 1M+ people');
  }

  /* ================
   * 15. Table view
   * ================ */
  const table = { sort: 'humans', dir: 1, built: false, rows: new Map(), hold: 0 };   // hold: time of a press on a row
  const TABLE_COLS = [
    { id: 'name', label: 'Country' }, { id: 'status', label: 'Status' }, { id: 'humans', label: 'Humans left %' },
    { id: 'zombies', label: 'Zombies' }, { id: 'first', label: 'First case' },
  ];
  // Fog of war: the official columns (on a phone: Country, Status, Humans %).
  const TABLE_COLS_FOG = [
    { id: 'name', label: 'Country' }, { id: 'status', label: 'Status' }, { id: 'humans', label: 'Humans left % (reported)' },
    { id: 'zombies', label: 'Reported zombies' }, { id: 'last', label: 'Last report' },
  ];
  // Severity order for sorting by status.
  const STATUS_RANK = [0, 2, 3, 4, 5, 6, 1, -1];

  function initTable() {
    const thead = $('country-table').tHead;
    thead.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button[data-col]') : null;
      if (!b) return;
      const col = b.getAttribute('data-col');
      if (table.sort === col) table.dir = -table.dir;
      else { table.sort = col; table.dir = col === 'name' || col === 'humans' || col === 'first' || col === 'last' ? 1 : -1; }
      buildTableHead();
      measuresHead();
      renderTable(true);
      const nb = thead.querySelector(`button[data-col="${col}"]`);
      focusEl(nb);
    });
    const tb = $('country-table').tBodies[0];
    tb.addEventListener('click', (e) => {
      const tr = e.target.closest ? e.target.closest('tr[data-key]') : null;
      if (tr) selectCountry(tr.getAttribute('data-key'), { trigger: e.target.closest('button') || null });
    });
    // While a pointer is pressed on a row the order holds (values still update), so a re-sort
    // between press and release never moves another row under it and loses the click.
    tb.addEventListener('pointerdown', () => { table.hold = performance.now(); });
    const release = () => { if (table.hold) { table.hold = 0; setTimeout(() => { if (tableOn) tableT(); }, 0); } };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    // (package 12, E5: the order held while focus was inside the table catches up once focus leaves it)
    $('country-table').addEventListener('focusout', (e) => {
      if (!e.relatedTarget || !$('country-table').contains(e.relatedTarget)) setTimeout(() => { if (tableOn) renderTable(); }, 0);
    });
    // (G3 review round 2: the phone's row headers are fitted again when the region's width or the table's size changes: the
    // Table shown, a column's widest value or head changed, the mode or the view switched)
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => fitTableHead()); ro.observe($('table-wrap')); ro.observe($('country-table')); }
    buildTableHead();
    measuresHead();
  }
  // Package 12 (E5): the Measures column's head, after the sortable heads (it does not sort).
  function measuresHead() {
    const tr = $('country-table').tHead.rows[0];
    if (tr && !tr.querySelector('th.measures')) hel('th', { scope: 'col', class: 'measures' }, 'Measures', tr);
  }
  // Package 11: pathogen mode's third and fourth columns are the share ever infected (or reported as cases) and the
  // people infected now (or reported active cases).
  function tableCols() {
    const f = fogActive(), cols = f ? TABLE_COLS_FOG : TABLE_COLS;
    if (!pg()) return cols;
    // (R-T round 4: in the truth view the share column counts the infections acquired in the country, while the next one
    // counts imported cases too; its head says so in its title)
    return cols.map((c, k) => (k === 2 || k === 3 ? { id: c.id, label: T((k === 2 ? 'tbl.people' : 'tbl.active') + (f ? '.fog' : '')), title: k === 2 && !f ? T('tbl.people.title') : '' } : c));
  }
  function buildTableHead() {
    const thead = $('country-table').tHead;
    thead.innerHTML = '<tr>' + tableCols().map((c) => {
      const sort = table.sort === c.id ? ` aria-sort="${table.dir > 0 ? 'ascending' : 'descending'}"` : '';
      return `<th scope="col"${sort}><button type="button" data-col="${c.id}"${c.title ? ` title="${esc(c.title)}"` : ''}>${esc(c.label)}</button></th>`;
    }).join('') + '</tr>';
  }
  // Package 12 (E5): the Measures cell: the public orders in force on the view day (in any view), and with fog off the
  // truth-only flags (denying, undetected). In pathogen mode the words are package 11's.
  function measuresText(i, v) {
    const out = [], f = v.flags[i], st = v.status[i];
    if (sealDeg[i] && (f & FLAG.BORDER_CLOSED)) out.push('Borders sealed');
    if (airDeg[i] && (f & FLAG.AIR_CLOSED)) out.push(pg() ? T('cp.chip.air') : 'Flights grounded');
    if (st === ST.LOCKDOWN) out.push(pg() ? T('cp.chip.lockdown') : 'Martial law');
    if (!v.official) {
      if (isDenying(i, v)) out.push(pg() ? T('cp.chip.notAnnounced') : 'Denying');
      else if (st === ST.HIDDEN) out.push('Undetected');
    }
    return out.length ? out.join(', ') : '\u2014';
  }
  function renderTable(force) {
    if (!tableOn || !sim) return;
    const v = viewData(), d = viewDay(), s = sim.state, rows = [];
    for (let i = 0; i < N; i++) {
      if (!world.inhabited[i]) continue;
      // (fog of war: the last report's publication day stands in the first-case column)
      const fd = v.official ? v.pub[i] : s.firstDay[i];
      // (pathogen mode: the share of infections acquired there (in fog, of reported cases), and the infected now, ill or not,
      // in truth. R-T round 4: the share is pgEver's, unsnapped, as the board's and the panel's: leftFrac's snap read "0%"
      // beside the panel's "Infections acquired here 29 · <0.1%")
      // (package 14, FW-1: fz, a country down or fallen in the official view: its figures are its last report)
      rows.push({ i, name: nameOf(i), st: v.status[i], left: pg() ? pgEverShare(i, v) : leftFrac(i, v), z: pg() && !v.official ? v.E[i] + v.Z[i] : v.Z[i], first: fd >= 0 && fd <= d ? fd : Infinity,
        fz: !!v.ost && (v.ost[i] === OST.NODATA || v.ost[i] === OST.FALLEN) });
    }
    const dir = table.dir;
    const cmp = {
      name: (a, b) => a.name.localeCompare(b.name),
      status: (a, b) => STATUS_RANK[a.st] - STATUS_RANK[b.st],
      humans: (a, b) => a.left - b.left,
      zombies: (a, b) => a.z - b.z,
      first: (a, b) => (a.first === b.first ? 0 : a.first < b.first ? -1 : 1),
      last: (a, b) => (a.first === b.first ? 0 : a.first < b.first ? -1 : 1),
    }[table.sort];
    rows.sort((a, b) => dir * cmp(a, b) || a.name.localeCompare(b.name));
    // Keyed rows, updated in place: the row buttons survive every tick, so keyboard focus and a
    // click in progress are never thrown away while the run plays (rows move only when the order changes).
    const tb = $('country-table').tBodies[0];
    const act = document.activeElement, hadFocus = !!(act && act !== document.body && tb.contains(act));
    // A press lasts well under 2 s; an older hold is a release the window never saw. (Package 12, E5: the order also holds
    // while keyboard focus is on a row, so a screen reader keeps its place; values still update, and the rows re-sort when
    // focus leaves the rows or a column head is pressed. Final review, MUST: only a keyboard's focus on a row holds it, never
    // a column head's, nor the focus a mouse click or a tap leaves on a row's button, so after a click the sorted column is
    // never shown out of order under its aria-sort while the run plays.)
    const inside = force !== true && !!(act && act !== document.body && tb.contains(act) && keyFocus(act));
    const hold = (table.hold > 0 && performance.now() - table.hold < 2000) || inside;
    rows.forEach((r, k) => {
      let tr = table.rows.get(r.i);
      if (!tr) { tr = makeTableRow(r.i); table.rows.set(r.i, tr); }
      const c = tr._c, sel = r.i === selIdx;
      setClass(tr, sel ? 'selected' : '');
      // (package 12, E5: the selected row is the current one; aria-selected on a plain row is not announced outside grids)
      if (sel) setAttr(tr, 'aria-current', 'true'); else if (tr.hasAttribute('aria-current')) tr.removeAttribute('aria-current');
      const [ck, cl] = chipOf(r.i, v);
      setClass(c.chip, 'chip chip--' + ck);
      setText(c.chip, cl);
      // (its leading space keeps the cell's name "Outbreak Spreading"; a row without the cell, as Measures, is skipped)
      if (c.stage) { const sw = stageWord(r.i, v); setText(c.stage, sw ? ' ' + sw : ''); }
      setText(c.left, pg() ? pgTablePct(r.left) : fmtPct(r.left, 1));
      setClass(c.left, r.fz ? 'frz' : '');   // (dimmed and marked as the last report: the stylesheet)
      setText(c.z, fmtCount(r.z));
      setText(c.first, r.first === Infinity ? '—' : 'Day ' + r.first);
      if (c.meas) setText(c.meas, measuresText(r.i, v));
      if (hold && tr.parentNode === tb) return;
      const at = tb.children[k];
      if (at !== tr) tb.insertBefore(tr, at || null);
    });
    // Moving a row that holds focus blurs it: put focus back without scrolling.
    if (hadFocus && document.activeElement !== act && act.isConnected) focusEl(act);
  }
  // (package 12, E5, G3 review round 2: on a phone every column stays inside #table-wrap, so the row headers no longer take
  // what the view leaves, as package 11's did; they are as wide as the view leaves beside the next two columns, measured
  // (--th-fit), up to the stylesheet's width, so the first view holds the first three columns whole at every phone width
  // where the names allow it; at the narrowest widths a long name breaks inside a word, as package 11's did. Where even the
  // narrowest row header leaves the third column's head cut, as under zombie mode's fog heads, it stays at its narrowest, so
  // the third column's figures stay in the first view, as package 11's did (G3 review round 3: the stylesheet's width came
  // back there and took them out). Measured again only when the view's width or the next two columns' change. Wider than a
  // phone, nothing is set.)
  let thFit = '';
  function fitTableHead() {
    const t = $('country-table'), w = $('table-wrap'), hs = t.tHead.rows[0] ? t.tHead.rows[0].cells : [];
    if (!isPhone()) { thFit = ''; setPad(t, '--th-fit', ''); return; }
    if (!tableOn || !w.clientWidth || hs.length < 3) return;
    // (from the first column's start, so the region's own place and scroll do not count)
    const end = () => hs[2].offsetLeft + hs[2].offsetWidth - hs[0].offsetLeft, next = end() - (hs[1].offsetLeft - hs[0].offsetLeft);
    const room = w.clientWidth - next, key = w.clientWidth + '|' + next;
    if (key === thFit) return;
    thFit = key;
    setPad(t, '--th-fit', room >= 40 ? room + 'px' : '');
  }
  function makeTableRow(i) {
    const tr = hel('tr', { 'data-key': keyOf(i) });
    // (package 12, E5: the country cell is the row's header)
    const btn = hel('button', { type: 'button', class: 'link' }, nameOf(i), hel('th', { scope: 'row' }, null, tr));
    const stc = hel('td', null, null, tr), chip = hel('span', { class: 'chip' }, '', stc);
    // (final review, WCAG 1.1.1 and 1.4.1: the map's stage beside the status, in the legend's words)
    const stage = hel('span', { class: 'tbl-stage' }, '', stc);
    tr._c = { btn, chip, stage, left: hel('td', null, '', tr), z: hel('td', null, '', tr), first: hel('td', null, '', tr), meas: hel('td', { class: 'measures' }, '', tr) };
    return tr;
  }
  function setTable(on) {
    tableOn = !!on;
    setAttr($('btn-table'), 'aria-pressed', tableOn);
    setHidden($('table-wrap'), !tableOn);
    setHidden(map.wrap, tableOn);
    if (tableOn) { setHover(-1); renderTable(); }
    else { layoutMap(true); kick(); }
    positionCallout();
    fxRender(performance.now());
  }

  /* ================
   * 16. Country panel
   * ================ */
  const cpc = { svg: null, w: 320, h: 120, m: { l: 30, r: 24, t: 6, b: 16 }, gAxis: null, pHum: null, pBit: null, pBitH: null, pZom: null, pDead: null,
    pLogBHalo: null, pLogB: null, pLogZHalo: null, pLogZ: null, rule: null, axisKey: '' };
  const sheetReturn = new Map();

  function initPanel() {
    const svg = cpc.svg = $('cp-chart');
    svg.textContent = '';
    cpc.gAxis = sv('g', { class: 'axis' }, svg);
    cpc.pHum = sv('path', { class: 'area-humans' }, svg);
    cpc.pHid = sv('path', { class: 'area-hidden' }, svg);
    cpc.pBit = sv('path', { class: 'area-bitten' }, svg);
    cpc.pBitH = sv('path', { class: 'area-bitten-hatch' }, svg);
    cpc.pZom = sv('path', { class: 'area-zombies' }, svg);
    cpc.pDead = sv('path', { class: 'area-dead' }, svg);
    cpc.pLogBHalo = sv('path', { class: 'line-log-halo line-log-halo--thin' }, svg);
    cpc.pLogB = sv('path', { class: 'line-bitten-log' }, svg);
    cpc.pLogZHalo = sv('path', { class: 'line-log-halo' }, svg);
    cpc.pLogZ = sv('path', { class: 'line-zombies-log' }, svg);
    // Fog of war: the reported humans share (a step line) and reported zombies and cases on the log axis.
    cpc.pOffC = sv('path', { class: 'line-off-cases' }, svg);
    cpc.pOffZ = sv('path', { class: 'line-off-zombies' }, svg);
    cpc.pOffH = sv('path', { class: 'line-off-humans' }, svg);
    cpc.rule = sv('line', { class: 'scrub-rule' }, svg);
    cpc.today = sv('line', { class: 'today-rule' }, svg);

    // Package 11: the people in hospital (pathogen mode, the truth view only), a row of its own, hidden otherwise.
    if (PGE) { const r = hel('div', { id: 'cp-hosp-row', hidden: true }, null, document.querySelector('#country .cp-stats')); hel('dt', null, T('cp.hospital'), r); hel('dd', { id: 'cp-hosp' }, null, r); }
    // (R-T round 3: under the figures of a reached country, in the truth view, that only "Infections acquired here" leaves
    // imported cases out; pathogen mode only, hidden and empty otherwise)
    if (PGE) document.querySelector('#country .cp-stats').after(hel('p', { id: 'cp-imp', class: 'cp-note cp-imp', hidden: true }));
    // (package 14, SK1-1: an order's result sentence, repeated in a phone's sheet, which covers World response)
    $('cp-note').after(hel('p', { id: 'cp-result', class: 'resp-result', hidden: true }));
    $('cp-close').addEventListener('click', () => closePanel());
    $('cp-name').setAttribute('tabindex', '-1');
    $('cp-why-text').after(hel('p', { id: 'cp-basis', class: 'cp-note', style: 'margin:0 0 10px', hidden: true }));
    initRegionsPanel();
    $('cp-origin').addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button[data-key]') : null;
      if (!b) return;
      selectCountry(b.getAttribute('data-key'));
      // The line was re-rendered for the new country: focus its own source link (so Enter keeps
      // walking up the chain), or its name at patient zero.
      focusEl($('cp-origin').querySelector('button[data-key]') || $('cp-name'));
    });
    // A route step opens its country; focus goes to the new route's last button (its source), or the name.
    $('cp-route').addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button[data-key]') : null;
      if (!b) return;
      selectCountry(b.getAttribute('data-key'));
      const bs = $('cp-route').querySelectorAll('button[data-key]');
      focusEl(bs[bs.length - 1] || $('cp-name'));
    });
    // During an exercise the orders are proposals staged on the desk (package 10).
    $('cp-air').addEventListener('click', () => (ex.lock ? exPropose('air') : toggleOverride('air')));
    $('cp-border').addEventListener('click', () => (ex.lock ? exPropose('border') : toggleOverride('border')));
    $('cp-start').addEventListener('click', () => {
      if (selIdx < 0 || !world.inhabited[selIdx] || ex.lock) return;
      const key = keyOf(selIdx);
      // (package 14, ZM-3: in your own run it opens New outbreak there, the run paused; nothing is replaced until Start. A
      // cancel puts the form's place back (plan 2.5, G1-RI-24), and a phone's sheet returns with the trigger it had, RA-G1R1-1)
      if (!demoMode) { const ph = isPhone(); suSheet = [setup.pz, setup.region, ph && key, sheetReturn.get($('country'))]; setup.pz = key; setup.region = defRegion(selIdx); if (ph) closePanel(false); openSetup(ph ? $('btn-setup') : $('cp-start')); return; }
      setup.pz = key;
      setup.region = defRegion(selIdx);
      keepFocus(() => {
        flushSettle(true);   // (G1-RI-R3-6: a pending keyboard step on a panel lever is dropped, as Start drops it)
        if (isPhone()) closePanel(false);
        // During the demo, "here" means the outbreak the visitor just watched: the demo's strain.
        // The new run then becomes the setup form's starting point (adoptRunSetup).
        startRun({ pz: key, params: Object.assign(setupParams('zombie'), quickStrain()), seed: setup.seed });
        // (acceptance's fix round 1, U5R-1, the user's answer of 22 November 2026: with the open country's orders, rdyScroll)
        if (ready()) rdyFocus({ orders: true });   // (G1-RI-R4-1: Ready as Start opens it)
      });
    });
    $('country').addEventListener('keydown', trapSheetTab);
    $('endcard').addEventListener('keydown', trapSheetTab);
    $('cp-strain').addEventListener('click', () => {
      if (selIdx < 0 || ex.lock) return;
      setup.pz = keyOf(selIdx);
      setup.region = defRegion(selIdx);
      const q = quickStrain();
      STRAIN_META.forEach((m) => { if (q[m.key] != null) setup.strain[m.key] = q[m.key]; });
      const phone = isPhone();
      if (phone) closePanel(false);
      openSetup(phone ? $('btn-setup') : $('cp-strain'));
    });
  }
  // The strain the panel's quick start uses: the demo's while the demo runs, else the setup form's.
  function quickStrain() {
    const out = {};
    if (demoMode && run) STRAIN_META.forEach((m) => { out[m.key] = run.params0[m.key]; });
    return out;
  }
  function renderStart(i) {
    const btn = $('cp-start'), lead = $('cp-lead'), P = !demoMode && setup.mode === 'pathogen';
    const id = ZSim.strainOf(Object.assign({}, setup.strain, quickStrain()));
    const label = P ? (PGE.presetOf(setup.dis) === 'custom' ? 'custom-disease' : strainName(setup.dis)) : ZSim.PRESETS[id] ? ZSim.PRESETS[id].label : 'custom-strain';
    // (pathogen mode, R-T round 4 SHOULD: the disease's name mid-sentence, lower case unless it starts with an acronym, and
    // its article: "Start an mpox-like (2022) outbreak here", never "Start a Mpox-like (2022)"; zombie mode's words as before)
    const name = P && /^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label;
    setText(btn, `Start ${P && /^(?:[aeiou]|m[^aeiouy])/i.test(name) ? 'an' : 'a'} ${name} outbreak here`);
    // (package 11: a disease the engine refuses cannot start: the setup's own line says why)
    setDisabled(btn, !world.inhabited[i] || (P && !PGE.check(setup.dis).ok));
    // In the demo the start button leads the panel (it is the point of clicking a country);
    // in a run of your own it sits with the other orders at the bottom.
    if (demoMode && btn.parentNode !== lead) lead.insertBefore(btn, lead.firstChild);
    else if (!demoMode && btn.parentNode === lead) $('country').querySelector('.actions').appendChild(btn);
    setHidden(lead, !demoMode || ex.lock);
    setHidden(btn, ex.lock);
  }

  // A control that can take focus right now (connected, enabled, rendered).
  const focusable = (t) => !!(t && t.isConnected && !t.disabled && !t.closest('[hidden]') && t.getClientRects().length > 0);
  // Focus is nowhere useful: on the body element, or on an element that was just removed or hidden.
  function focusLost() {
    const a = document.activeElement;
    return !a || a === document.body || !focusable(a);
  }
  // The foot of what the window shows: the phone's docked transport, else the window's.
  const viewFoot = () => (document.body.classList.contains('transport-docked') ? $('transport').getBoundingClientRect().top : innerHeight);
  // Runs a start/replay action; if it hid or moved the control that had focus, focus lands on Play.
  function keepFocus(fn) {
    const a = document.activeElement, had = !!(a && a !== document.body);
    const r = fn();
    // (package 14, RA-G2R2-3: Play as it takes focus comes into view)
    if (had && focusLost()) { focusEl($('btn-play')); $('btn-play').scrollIntoView({ block: 'nearest' }); }
    return r;
  }

  // Sheet focus management. Every viewport remembers what opened the panel or end card; on phone
  // (bottom sheets) focus also moves in. On close, focus goes back to that trigger, or to Play when
  // the trigger is gone; on desktop only when the closed panel held focus (never yanked otherwise).
  function sheetOpened(el, trigger, first) {
    const a = document.activeElement;
    sheetReturn.set(el, trigger || (a && a !== document.body && !el.contains(a) ? a : null));
    if (!isPhone()) return;
    const close = el.querySelector('#cp-close, #ec-close');
    setTimeout(() => { if (!el.hidden) focusEl(first || close); }, 0);
  }
  function sheetClosed(el, restore, hadFocus) {
    const t = sheetReturn.get(el);
    sheetReturn.delete(el);
    if (restore === false || !(hadFocus || isPhone())) return;
    focusEl(focusable(t) ? t : $('btn-play'));
    // (package 14, RA-G1R1-1: a return target outside the view is brought into it; RA-G1R5-2: or under the phone's dock;
    // RA-G5R1-1: or cut at the view's top, where the feed a closing panel moves up leaves a dispatch)
    const f = document.activeElement, b = f.getBoundingClientRect();
    if (b.top < 0 || b.bottom > viewFoot()) f.scrollIntoView({ block: 'nearest' });
  }
  // Phone sheets cover the rail: Tab and Shift+Tab wrap inside the open sheet instead of walking
  // to controls hidden under it. The sheets stay non-modal (the map above is still tappable).
  function trapSheetTab(e) {
    if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey || !isPhone()) return;
    const el = e.currentTarget;
    const f = Array.from(el.querySelectorAll('button, [href], input, select, textarea, [tabindex]'))
      .filter((x) => x.tabIndex >= 0 && focusable(x));
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey ? (a === first || !el.contains(a)) : a === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }

  let endDisplaced = false;   // phone: the country sheet replaced the open end card
  let sheetOwn = 0;   // (ZM-4, RR2-1: a phone sheet's scroll as the page's own route left it; further down, by more than 4 px, is the user's)
  // opts.region: a region of this country to pick in its Regions list (a region dot or a region dispatch), else none.
  function selectCountry(key, opts) {
    const i = world.indexOf(key);
    if (i < 0) return;
    opts = opts || {};
    const rg = opts.region >= 0 && rCountryOf(opts.region) === i ? opts.region : -1;
    if (i !== selIdx || rg >= 0 || opts.region === -1) selRegion = rg;
    if (i !== selIdx) respAdj = false;   // (package 14, item 3: another country folds World response to its bar, whatever opened it)
    const other = i !== selIdx;
    selIdx = i;
    raise(i);
    refreshRegionDots();
    updateMapClasses();
    const panel = $('country');
    const wasHidden = panel.hidden;
    if (isPhone() && !$('endcard').hidden) { closeEndcard(false); endDisplaced = true; }
    panel.hidden = false;
    // (ZM-4: a sheet that opens, or opens another country, starts at its top, so no scroll from before measures the route's own;
    // a scroll made in the same open sheet stays, and a region link of that country then goes to its row; RI-G5R2-5: closePanel resets
    // a sheet before it hides it, so only another country resets it here)
    if (other) panel.scrollTop = 0;
    if (wasHidden || other) sheetOwn = 0;
    if (endClosed) showFinalPill();
    renderPanel(true);
    const li = rg >= 0 ? revealRegionRow(rg) : null;
    if (tableOn) renderTable();
    if (wasHidden) sheetOpened(panel, opts.trigger);
    // (package 14: the map's tooltip goes once the panel opens, ZM-4; RS-3: a phone's sheet leaves the map's top in view from
    // every route, an end card's chain apart; from 700 px every route scrolls only as far as from the folded World response bar
    // to the country's orders, or from the panel's head when the two do not fit together or the bar is not shown (Adjust open,
    // or an exercise, whose World response is hidden: G1-RI-13); the end card's chain moves the page itself. On a tablet focus
    // goes to its name)
    if (tip.el && !tip.el.hidden) { tip.gone = tip.idx; setHidden(tip.el, true); }
    const H = innerHeight, m = $('map-wrap').getBoundingClientRect();
    const act = panel.querySelector('.actions').getBoundingClientRect(), low = li ? li.getBoundingClientRect().bottom : 0;
    if (isPhone()) {
      if (wasHidden && (!opts.fromCard || (m.bottom > 0 && m.top < H)) && (m.top < 0 || m.top > H - panel.offsetHeight - 120)) scrollBy(0, m.top - 4);
      // (the sheet itself, as far as leaves the orders under its head; with them already scrolled away by the user, to the row. RR2-1:
      // orders at the head of a sheet that stands where the page's own route left it were not scrolled away; 4 px of slack for rounding)
      const s = panel.getBoundingClientRect(), lim = act.top - s.top - panel.querySelector('.panel-head').offsetHeight - 8, by = reduced() ? 'auto' : 'smooth';
      if (li && lim < -4 && panel.scrollTop > sheetOwn + 4) li.scrollIntoView({ block: 'nearest', behavior: by });
      else if (li && low > s.bottom - 8) {
        const dy = Math.min(low - s.bottom + 8, lim);
        sheetOwn = Math.max(0, Math.min(panel.scrollTop + dy, panel.scrollHeight - panel.clientHeight));
        panel.scrollBy({ top: dy, behavior: by });
      }
    } else if (!opts.fromCard) {
      const rs = $('response'), p = panel.getBoundingClientRect().top, b = Math.max(act.bottom, low);
      const a = rs.classList.contains('is-folded') && rs.getClientRects().length ? rs.getBoundingClientRect().top : p, t = b - a + 16 <= H ? a : p;
      const dy = t < 0 ? t - 8 : Math.max(0, Math.min(b - H + 8, t - 8));
      // (RA-G5R0-1, U3R-2: a pressed button outside the panel that this scroll takes out of the view gives focus to the country's
      // name, at every width from 700 px, as a tablet's lost focus does; Esc and × take it back to that button. RA-G5R1-2: so does a
      // button the panel's own opening has pushed out of the view with no scroll. RI-G5R1-1: the button pressed, or the route's
      // trigger when focus was lost, is the panel's way back even when the panel was open already)
      const f = document.activeElement, fb = f && f.tagName === 'BUTTON' && !panel.contains(f) ? f.getBoundingClientRect() : null;
      const d = Math.max(-scrollY, Math.min(dy, document.documentElement.scrollHeight - innerHeight - scrollY)), away = !!fb && (fb.top - d < 0 || fb.bottom - d > H);
      if (dy) scrollBy({ top: dy, behavior: reduced() ? 'auto' : 'smooth' });
      if ((!isDesktop() && focusLost()) || away) { if (fb || !wasHidden) sheetReturn.set(panel, fb ? f : opts.trigger || null); focusEl($('cp-name')); }
    }
  }
  function closePanel(restore) {
    const p = $('country');
    if (p.hidden) return;
    const hadFocus = p.contains(document.activeElement);
    // Phone: closing the sheet that displaced the end card brings the end card back.
    const back = endDisplaced && restore !== false && !!(sim && sim.outcome) && endShownFor === sim;
    endDisplaced = false;
    const trigger = sheetReturn.get(p);
    p.scrollTop = 0;   // (ZM-4: the sheet's scroll does not outlive it; a hidden box keeps it, and cannot be reset)
    p.hidden = true;
    padSheet();
    respAdj = false;
    respFold();
    // A closed panel keeps no route in the DOM (package 7).
    setHTML($('cp-route'), '');
    setHidden($('cp-route-box'), true);
    selIdx = -1;
    selRegion = -1;
    refreshRegionDots();
    updateMapClasses();
    if (tableOn) renderTable();
    // (package 14, RA-G2R1-4: back from a country a reveal's button opened, focus goes to that button; U7-10 pins a route step's to ×)
    if (back) { sheetReturn.delete(p); showEndcard(trigger, $('ec-reveal-list').contains(trigger) ? trigger : null); }
    else { sheetClosed(p, restore, hadFocus); if (endClosed) showFinalPill(); }
  }

  function renderPanel(full) {
    const panel = $('country');
    if (!sim || panel.hidden || selIdx < 0) return;
    const i = selIdx, c = world.countries[i], v = viewData(), d = viewDay(), inh = !!world.inhabited[i];
    setText($('cp-name'), c.name);
    const chip = $('cp-status'), [ck, cl] = chipOf(i, v);
    setClass(chip, 'chip chip--' + ck);
    setText(chip, cl);
    const R = inh ? hiddenOf(i, v) : 0;
    // Fog of war: the official view's figures, the report's date, and no bitten figure (the view has none).
    const fogOn = !!v.official;
    if (fogOn) setText($('cp-asof'), inh && v.ost[i] !== OST.NONE && v.pub[i] >= 0 ? fogFinal(i, v, d) : '');
    if (inh) {
      if (pg()) setText($('cp-humans'), pgCountPct(pgEver(i, v), pop0[i]));
      else setText($('cp-humans'), `${fmtCount(humansOf(i, v))} · ${fmtPct(leftFrac(i, v), 0)}`);
      setText($('cp-zombies'), fmtCount(v.Z[i]));
      setText($('cp-bitten'), fogOn ? '' : fmtCount(v.E[i]));
      setText($('cp-dead'), fmtCount(v.D[i]));
    } else {
      ['cp-humans', 'cp-zombies', 'cp-bitten', 'cp-dead'].forEach((id) => setText($(id), '—'));
    }
    // In hiding (part of "Humans left"), with its share of the country's people, while anyone hides.
    const hidRow = $('cp-hidden-row');
    if (pg()) {
      // Package 11: the recovered and the people in hospital, in the truth view only (fog never publishes them).
      const pv = inh && !fogOn ? sim.pathogenView(d) : null;
      setHidden(hidRow, !pv);
      setHidden($('cp-hosp-row'), !pv);
      if (pv) { setText($('cp-hidden'), pgCountPct(pv.Q[i], pop0[i])); setText($('cp-hosp'), fmtCount(pv.H[i])); }
      const imp = !!pv && v.status[i] !== ST.CLEAN;
      setText($('cp-imp'), imp ? T('cp.imported') : '');
      setHidden($('cp-imp'), !imp);
    } else {
      // (the hospital row is pathogen mode's alone: a zombie run after a disease run never shows it)
      setHidden($('cp-hosp-row'), true);
      if ($('cp-imp')) { setText($('cp-imp'), ''); setHidden($('cp-imp'), true); }
      if (hidRow) {
        setHidden(hidRow, !(R > 0));
        if (R > 0) setText($('cp-hidden'), `${fmtCount(R)} · ${fmtPct(R / pop0[i], 1)}`);
      }
    }
    setHTML($('cp-origin'), fogOn ? fogOriginHTML(i, d) : originHTML(i, d));
    renderRoute(i, d, fogOn);
    drawCountryChart(i);
    if (fogOn) renderCpTimelineFog(i, d, v); else renderCpTimeline(i, d);
    let x = null;
    // (no rates, behaviour or attribute bars in fog: they explain the true state)
    if (inh && !fogOn) { try { x = sim.explain(keyOf(i)); } catch (e) { x = null; } }
    renderWhy(i, x);
    renderBasis(i, d, fogOn);
    renderRegions(i, x);
    setHidden($('cp-bars'), fogOn);
    if (full || !$('cp-bars')._for || $('cp-bars')._for !== i) renderBullets(i);
    renderBehaviour(i, x);
    renderLevers(i);
    renderStart(i);
    cpKind();
    respFold();
  }

  /* Regions list (package 4, SPEC §5.6, #panel-regions): a split country's regions by population, each with its
   * phase, an open-humans bar, its zombies and its day-reached / overrun / fell chips; the last free region marked;
   * a row picks the region's dot. A last row counts the zombies walking between regions, so the rows' zombies sum
   * to the country's. On phones the 8 largest show, with "Show all (N)". The regional dispatches of the country
   * (every priority) follow in a collapsed list: the feed takes only the big ones. Rows are built once per country
   * and updated in place, so a focused row keeps focus while the run plays. */
  const RG_PHONE_ROWS = 8;
  const cpr = { i: -1, sim: null, rows: [], walk: null, all: false, newsKey: '' };
  function initRegionsPanel() {
    const list = $('cp-regions-list');
    if (!list) return;
    list.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button.rg-row') : null;
      if (b) pickRegion(+b.getAttribute('data-r'));
    });
    // Desktop: pointing at a row outlines its dot.
    list.addEventListener('pointerover', (e) => {
      const b = e.target.closest ? e.target.closest('button.rg-row') : null;
      const r = b ? +b.getAttribute('data-r') : -1;
      if (r !== hoverRegion) { hoverRegion = r; updateRegionClasses(); }
    });
    list.addEventListener('pointerleave', () => { if (hoverRegion >= 0) { hoverRegion = -1; updateRegionClasses(); } });
    $('cp-regions-more').addEventListener('click', () => {
      cpr.all = !cpr.all;
      if (selIdx >= 0) renderRegions(selIdx, null);
    });
  }
  function pickRegion(r) {
    selRegion = selRegion === r ? -1 : r;
    updateRegionClasses();
    if (selIdx >= 0) renderRegions(selIdx, null);
  }
  // A region picked from the map or the feed: its row is shown (phones: the list opens up); selectCountry scrolls it into view
  // as far as the country's name and orders allow (package 14, C1-1).
  function revealRegionRow(r) {
    const row = cpr.rows.find((x) => x.r === r);
    if (!row) return null;
    if (row.li.hidden) { cpr.all = true; renderRegions(selIdx, null); }
    return row.li;
  }
  function buildRegionRows(i) {
    const list = $('cp-regions-list');
    list.textContent = '';
    cpr.rows = [];
    cpr.i = i;
    cpr.sim = sim;
    cpr.all = false;
    cpr.newsKey = '';
    for (let r = rFirstOf(i); r < rEndOf(i); r++) {
      const li = hel('li', { class: 'rg-item', 'data-r': r }, null, list);
      const b = hel('button', { type: 'button', class: 'rg-row', 'data-r': r, 'aria-pressed': 'false' }, null, li);
      const dot = hel('span', { class: 'rg-dot rg-0', 'aria-hidden': 'true' }, null, b);
      const name = hel('span', { class: 'rg-name' }, rName(r), b);
      const open = hel('span', { class: 'rg-open', 'aria-hidden': 'true' }, null, b);
      const fill = hel('span', { class: 'rg-fill' }, null, hel('span', { class: 'rg-track' }, null, open));
      const pct = hel('span', { class: 'rg-pct' }, '', open);
      const meta = hel('span', { class: 'rg-meta', 'aria-hidden': 'true' }, null, b);
      cpr.rows.push({ r, li, b, dot, name, fill, pct, meta, open, sig: '' });
    }
    const wl = hel('li', { class: 'rg-walk' }, null, list);
    hel('span', { class: 'rg-name' }, 'Walking between regions', wl);
    cpr.walk = hel('span', { class: 'rg-z' }, '', wl);
  }
  function renderRegions(i, x) {
    const box = $('panel-regions');
    if (!box) return;
    const on = regOn() && isSplit(i) && !!world.inhabited[i];
    setHidden(box, !on);
    if (!on) { cpr.i = -1; return; }
    if (fogActive()) { renderRegionsFog(i); return; }
    const rv = regionData();
    if (!rv) { setHidden(box, true); return; }
    if (cpr.i !== i || cpr.sim !== sim || !cpr.rows.length) buildRegionRows(i);
    const d = viewDay(), last = lastFree(i, rv), n = [0, 0, 0, 0];
    const phone = isPhone(), cap = phone && !cpr.all ? RG_PHONE_ROWS : Infinity;
    cpr.rows.forEach((row, k) => {
      const r = row.r, p0 = world.rPop0[r], ph = rPhase(r, d), f = rOpenFrac(r, rv, d), z = rv.Z[r];
      n[ph]++;
      const chips = [];
      const add = (label, day, cls) => { if (day >= 0 && day <= d) chips.push(`<span class="chip ${cls}">${label} <span class="chip-day">D${day}</span></span>`); };
      add('Reached', sim.rFirstDay[r], 'chip--rg-1');
      add('Overrun', sim.rOverDay[r], 'chip--rg-2');
      add('Fell', sim.rFallDay[r], 'chip--rg-3');
      const isLast = r === last, isPz = r === pzRegion();
      const sig = [ph, f.toFixed(3), Math.round(z), chips.join(''), isLast, isPz, r === selRegion, k < cap].join('|');
      if (sig === row.sig) return;
      row.sig = sig;
      setClass(row.dot, 'rg-dot rg-' + ph);
      row.fill.style.width = (f * 100).toFixed(1) + '%';
      setText(row.pct, fmtPct(f, 0));
      // (package 11, pathogen mode: no share in the open; a region's ill people)
      if (pg()) setHidden(row.open, true);
      const zTxt = ph > 0 ? (pg() ? T('rg.meta', { n: fmtCount(z) }) : `${fmtCount(z)} ${Math.round(z) === 1 ? 'zombie' : 'zombies'}`) : '';
      setHTML(row.meta, `<span class="rg-pop">${esc(fmtPop(p0))}</span>` + (zTxt ? ` · <span class="rg-z">${esc(zTxt)}</span>` : '') +
        (isPz ? ` · <span class="rg-tag rg-tag--pz">${pg() ? esc(T('route.origin')) : 'Patient zero'}</span>` : '') + (isLast ? ' · <span class="rg-tag rg-tag--last">Last free</span>' : '') +
        (chips.length ? `<span class="rg-chips">${chips.join('')}</span>` : ''));
      row.li.setAttribute('data-z', String(z));
      row.li.classList.toggle('is-last', isLast);
      row.li.classList.toggle('is-sel', r === selRegion);
      setAttr(row.b, 'aria-pressed', r === selRegion);
      const stamps = [['reached', sim.rFirstDay[r]], ['overrun', sim.rOverDay[r]], ['fell', sim.rFallDay[r]]].filter(([, dd]) => dd >= 0 && dd <= d)
        .map(([w, dd]) => `${w} day ${dd}`);
      // (package 12, E22, WCAG 2.5.3 and 1.3.1: pathogen mode's name keeps the row's visible population after the region's name)
      setAttr(row.b, 'aria-label', (pg() ? T('rg.aria', { name: `${rName(r)}, ${fmtPop(p0)} people`, phase: RG_PHASE[ph].toLowerCase(), n: fmtCount(z) })
        : `${rName(r)}: ${RG_PHASE[ph].toLowerCase()}, ${fmtPct(f, 0)} of ${fmtPop(p0)} people in the open` + (ph > 0 ? `, ${zTxt}` : '')) +
        (stamps.length ? `; ${stamps.join(', ')}` : '') + (isLast ? '; the last free region' : '') + (isPz ? (pg() ? '; ' + T('tip.origin').toLowerCase() : '; patient zero began here') : ''));
      // A focused row is never hidden under it.
      setHidden(row.li, k >= cap && row.b !== document.activeElement && r !== selRegion);
    });
    const wz = walkersOf(i, rv);
    setText(cpr.walk, `${fmtCount(wz)} ${Math.round(wz) === 1 ? 'zombie' : 'zombies'}`);
    cpr.walk.parentNode.setAttribute('data-z', String(wz));
    // (pathogen mode: nobody ill moves between regions)
    if (pg()) setHidden(cpr.walk.parentNode, true);
    const more = $('cp-regions-more'), total = cpr.rows.length;
    setHidden(more, !phone || total <= RG_PHONE_ROWS);
    setText(more, cpr.all ? 'Show the largest 8' : `Show all (${total})`);
    setAttr(more, 'aria-expanded', !!cpr.all);
    const hit = n[1] + n[2] + n[3];
    if (pg()) setText($('cp-regions-sum'), T('rg.sum', { total, hit }));
    else setText($('cp-regions-sum'), `${total} regions: ${hit} reached, ${n[2] + n[3]} overrun, ${n[3]} fallen` +
      (last >= 0 ? `. ${rNameStart(last)} is the last free region.` : '.'));
    renderRegionNews(i, d);
  }
  // Fog of war: the reported phases on the country's latest data day, with the stamps up to it; no share in the open,
  // no zombie counts, no last free region, no walkers; "No reports" before the country's first report.
  function renderRegionsFog(i) {
    const v = officialView();
    if (!v) return;
    if (cpr.i !== i || cpr.sim !== sim || !cpr.rows.length) buildRegionRows(i);
    const none = v.ost[i] === OST.NONE || v.asOf[i] < 0, a = v.asOf[i], n = [0, 0, 0, 0];
    const phone = isPhone(), cap = phone && !cpr.all ? RG_PHONE_ROWS : Infinity, E = exEarly(i);
    setHidden(cpr.walk.parentNode, true);
    cpr.rows.forEach((row, k) => {
      const r = row.r, ph = none ? 0 : rPhase(r, a), isPz = r === pzRegion();
      n[ph]++;
      setHidden(row.open, true);
      const chips = [], stamps = [];
      // (pathogen mode, R-T round 4 SHOULD: a region's first day is the true one, dated back once a report covers the region,
      // never a day officials knew of it; an exercise's "by day" stamps keep their word, and zombie mode its own)
      // (package 12, E22: each chip's words and day also go into the row's name, as the truth's stamps do)
      const reached = pg() ? T('rg.reachedFog') : 'Reached';
      const add = (label, day, cls) => {
        if (none || day < 0 || day > a) return;
        const early = !!E && day <= E[0], lab = early && label === reached ? 'Reached' : label;
        chips.push(`<span class="chip ${cls}">${lab} <span class="chip-day">${early ? esc(xt(E[2], { day: E[3] })) : 'D' + day}</span></span>`);
        stamps.push(`${lab.toLowerCase()} ${early ? xt(E[1], { day: E[3] }) : 'day ' + day}`);
      };
      add(reached, sim.rFirstDay[r], 'chip--rg-1');
      add('Overrun', sim.rOverDay[r], 'chip--rg-2');
      add('Fell', sim.rFallDay[r], 'chip--rg-3');
      const sig = ['fog', none, a, ph, chips.join(''), isPz, r === selRegion, k < cap].join('|');
      if (sig === row.sig) return;
      row.sig = sig;
      setClass(row.dot, 'rg-dot rg-' + ph);
      setHTML(row.meta, `<span class="rg-pop">${esc(fmtPop(world.rPop0[r]))}</span>` + (isPz ? ` · <span class="rg-tag rg-tag--pz">${pg() ? esc(T('route.origin')) : 'Patient zero'}</span>` : '') +
        (chips.length ? `<span class="rg-chips">${chips.join('')}</span>` : ''));
      row.li.setAttribute('data-z', '');
      row.li.classList.remove('is-last');
      row.li.classList.toggle('is-sel', r === selRegion);
      setAttr(row.b, 'aria-pressed', r === selRegion);
      const pzT = isPz ? (pg() ? '; ' + T('tip.origin').toLowerCase() : '; patient zero began here') : '';
      // (package 12, E22: the name keeps the row's visible population, in both modes)
      const who = `${rName(r)}, ${fmtPop(world.rPop0[r])} people`;
      setAttr(row.b, 'aria-label', none ? `${who}: no reports` + pzT : `${who}: ${RG_PHASE[ph].toLowerCase()} as of day ${a}` + (stamps.length ? `; ${stamps.join(', ')}` : '') + pzT);
      setHidden(row.li, k >= cap && row.b !== document.activeElement && r !== selRegion);
    });
    const more = $('cp-regions-more'), total = cpr.rows.length;
    setHidden(more, !phone || total <= RG_PHONE_ROWS);
    setText(more, cpr.all ? 'Show the largest 8' : `Show all (${total})`);
    setAttr(more, 'aria-expanded', !!cpr.all);
    setText($('cp-regions-sum'), none ? 'No reports' : pg() ? T('rg.sumFog', { total, hit: n[1] + n[2] + n[3], day: a })
      : `${total} regions: ${n[1] + n[2] + n[3]} reached, ${n[2] + n[3]} overrun, ${n[3]} fallen, as of day ${a}`);
    renderRegionNews(i, viewDay());
  }
  // The country's region dispatches up to the view day, newest first (the panel's regional history); in fog the ones a
  // report has released, on their release day.
  function renderRegionNews(i, d) {
    const det = $('cp-regions-news');
    if (!det) return;
    const key = keyOf(i), evs = viewEvents(), items = [];
    for (let k = evs.length - 1; k >= 0 && items.length < 60; k--) {
      const e = evs[k];
      if (e.day > d || e.key !== key || !isRegionEv(e)) continue;
      items.push(e);
    }
    const sig = i + ':' + d + ':' + items.length + ':' + evs.length + (fogActive() ? ':fog' : '');
    if (sig === cpr.newsKey) return;
    cpr.newsKey = sig;
    setHidden(det, !items.length);
    setText(det.querySelector('summary'), `Regional dispatches (${items.length})`);
    setHTML(det.querySelector('ol'), items.map((e) => `<li><time class="stamp">Day ${e.day}</time> ${esc(e.text)}</li>`).join(''));
  }

  function originHTML(i, d) {
    if (!world.inhabited[i]) return 'Uninhabited. There is nobody here to infect.';
    const L = lineage(i);
    if (L.first < 0) return 'Not reached';
    if (L.first > d) return `Not reached by day ${d}`;
    // A split country names the region its first cases appeared in (package 4).
    const fr = firstRegionOf(i), inR = fr >= 0 ? ` · first cases in ${esc(rNameIn(fr))}` : '';
    if (L.via === 1 && exSeeded(i)) return esc(xt('origin.seeded', { day: L.first }));
    if (L.via === 1 && pg()) return esc(T('cp.origin', { where: fr >= 0 ? ' in ' + rNameIn(fr) : '', day: L.first }));
    if (L.via === 1) return `Patient zero${fr >= 0 ? ` in ${esc(rNameIn(fr))}` : ''} · Day ${L.first}`;
    const src = L.src >= 0
      ? `${esc(articleOf(L.src))}<button type="button" class="link" data-key="${keyOf(L.src)}">${esc(nameOf(L.src))}</button>`
      : 'an unknown source';
    let how = '';
    if (L.via === 2) {
      how = L.fa >= 0 && L.ta >= 0 ? `flight ${esc(aptCode(L.fa))}→${esc(aptCode(L.ta))}` : 'flight';
      if (L.zf) how += ` · <span class="zf-note">${esc(ARRIVED_AS[L.zf])}</span>`;
    }
    else if (L.via === 3) how = 'land border';
    else if (L.via === 4) how = 'by fixed link';
    else if (L.via === 5) {
      // Realism package 3: "Infected by boat from Libya (Central Mediterranean) · Day 52".
      const R = seaRouteOf(i);
      return `Infected ${seaHow(i, L)} from ${src}${R ? ` (${esc(R.name)})` : ''}${inR} · Day ${L.first}`;
    }
    return `Infected via ${src}${how ? ' · ' + how : ''}${inR} · Day ${L.first}`;
  }

  // Fog of war: "First reported on day N", with the public cause; nothing before the announcement.
  function fogOriginHTML(i, d) {
    if (!world.inhabited[i]) return 'Uninhabited. There is nobody here to infect.';
    if (run && i === run.pzIdx && !announcedBy(i, d) && !exHideOrigin()) return pg() ? esc(T('cp.origin.fog')) : 'Patient zero began here. No reported cases yet.';
    if (!announcedBy(i, d)) return ex.lock ? esc(xt('origin.none')) : 'No reported cases';
    const ann = annInfo(i), dd = ann && ann.ev && ann.ev.data ? ann.ev.data : {};
    let why = '';
    if (dd.imported) {
      const a = dd.fromAirport >= 0 ? world.airports[dd.fromAirport] : null, src = dd.from ? world.indexOf(dd.from) : -1;
      why = `an imported case from ${esc(a ? (a.city || a.name) : src >= 0 ? nameIn(src) : 'abroad')}`;
    } else if (dd.leak) why = dd.flight ? 'zombies walked off a flight' : pg() ? T('cp.origin.leak') : 'video leaked';
    else if (dd.flight) why = 'zombies walked off a flight';
    else if (dd.forced) why = pg() && dd.forced === 'lockdown' ? T('cp.origin.forced') : { lockdown: 'forced by martial law', collapse: 'forced by the collapse', fallen: 'forced by the fall' }[dd.forced] || '';
    return `First reported on day ${ann.day}${why ? ` · ${why}` : ''}`;
  }
  // The route from patient zero (package 7): the walk up `source`, guarded as the engine's chain is. Shown with fog off,
  // for a country other than patient zero reached by day d, every step reached by then; else emptied, and focus left
  // inside goes to the panel's name.
  function routeOf(i) {
    const src = sim.state.source, r = [];
    for (let k = i, g = 0; k >= 0 && g++ < world.n; k = src[k]) r.push(k);
    return r.reverse();
  }
  function renderRoute(i, d, fogOn) {
    const box = $('cp-route-box'), s = sim.state, F = s.firstDay, by = (k) => F[k] >= 0 && F[k] <= d;
    const r = !fogOn && world.inhabited[i] && by(i) ? routeOf(i) : [], show = r.length > 1 && r.every(by);
    const had = box.contains(document.activeElement);
    setHTML($('cp-route'), show ? r.map((k, n) => chainStepHTML(keyOf(k), F[k], stepGlyph(VIA[s.via[k]], n), n < r.length - 1 ? 'link' : 'current')).join('') : '');
    // an exercise's import is never patient zero (D23): a route from one says so
    if (ex.orig) setText($('cp-route-title'), show && exSeeded(r[0]) ? xt('route.seeded') : pg() ? T('cp.route') : ex.orig.route);
    setHidden(box, !show);
    if (had && !show) focusEl($('cp-name'));
  }
  // Fog of war: public steps only (no Arrived or Detected, nothing before the announcement but closures).
  function renderCpTimelineFog(i, d, v) {
    if (!world.inhabited[i]) { setHTML($('cp-timeline'), ''); return; }
    const s = sim.state, items = [], ann = annInfo(i), pub = announcedBy(i, d);
    const add = (label, day, cls) => { if (day >= 0 && day <= d) items.push({ label, day, cls }); };
    if (pub && ann) {
      add(pg() ? T('cp.chip.admitted') : 'Admitted', ann.day, 'chip chip--detected');
      if (ann.ev && ann.ev.data && ann.ev.data.imported) add('Imported case', ann.day, 'chip chip--detected');
    }
    if (airDeg[i]) add(pg() ? T('cp.chip.air') : 'Flights grounded', s.airDay[i], 'chip');
    if (sealDeg[i]) add('Borders sealed', s.borderDay[i], 'chip');
    if (pub) {
      if (pg()) pgOrderChips(i, d, add); else add('Martial law', s.lockDay[i], 'chip chip--lockdown');
      add('Contact lost', s.collapseDay[i], 'chip chip--nodata');
      let back = -1, cl = -1;
      const key = keyOf(i);
      for (const e of sim.events) {
        if (e.day > d) break;
        if (e.key !== key) continue;
        if (e.type === 'rebuilt') back = e.day;
        else if (e.type === 'cleared' && announcedBy(i, e.day)) cl = e.day;
      }
      add('Restored', back, 'chip');
      if (v.ost[i] === OST.FALLEN) add('Fallen', s.fallDay[i], 'chip chip--fallen');
      if (v.ost[i] === OST.CLEARED) add('Cleared', cl, 'chip chip--cleared');
    }
    items.sort((a, b) => a.day - b.day);
    setHTML($('cp-timeline'), items.map((it) => `<li class="${it.cls}">${esc(it.label)} <span class="chip-day">Day ${it.day}</span></li>`).join(''));
  }
  function drawCountryChart(i) {
    wkCountry(i);   // (package 12, E14: its weekly table)
    const w = Math.max(160, Math.round(cpc.svg.clientWidth || 320)), h = 120, m = cpc.m;
    cpc.w = w;
    cpc.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const D = sim.day, xMax = Math.max(30, D);
    const X = (t) => m.l + (w - m.l - m.r) * t / xMax, Y = (f) => m.t + (h - m.t - m.b) * (1 - f);
    // Log axis for this country's own head counts (1 … its population).
    const lmax = Math.max(3, Math.log10(pop0[i] || 1000));
    const YL = (v) => Y(Math.min(1, log10p(v) / lmax));
    const axisKey = w + ':' + xMax + ':' + (world.inhabited[i] ? f1(lmax) : 'u');
    if (axisKey !== cpc.axisKey) {
      cpc.axisKey = axisKey;
      const g = cpc.gAxis;
      g.textContent = '';
      [0, 1].forEach((f) => sv('text', { x: m.l - 5, y: f1(Y(f)), dy: '0.32em', 'text-anchor': 'end' }, g).textContent = f ? '100%' : '0');
      const ticks = [0, Math.round(xMax / 2), xMax];
      ticks.forEach((t, k) => sv('text', { x: f1(X(t)), y: h - 3, 'text-anchor': k === 0 ? 'start' : k === 2 ? 'end' : 'middle' }, g).textContent = 'D' + t);
      if (world.inhabited[i]) {
        const xr = w - m.r;
        for (const [lg, lab] of LOG_TICKS) {
          if (lg > lmax + 0.01) continue;
          const y = f1(YL(Math.pow(10, lg)));
          sv('line', { class: 'log-tickmark', x1: xr, x2: xr + 3, y1: y, y2: y }, g);
          sv('text', { class: 'log-tick', x: xr + 5, y, dy: '0.32em' }, g).textContent = lab;
        }
      }
    }
    const paths = [cpc.pHum, cpc.pHid, cpc.pBit, cpc.pBitH, cpc.pZom, cpc.pDead, cpc.pLogZ, cpc.pLogZHalo, cpc.pLogB, cpc.pLogBHalo].concat(cpc.pRec ? [cpc.pRec] : []);
    const offPaths = [cpc.pOffH, cpc.pOffZ, cpc.pOffC];
    if (!world.inhabited[i]) {
      paths.concat(offPaths).forEach((p) => p.setAttribute('d', ''));
      setHidden(cpc.rule, true);
      setHidden(cpc.today, true);
      return;
    }
    if (fogActive()) {
      paths.forEach((p) => p.setAttribute('d', ''));
      const F = fogCountrySeries(i, D), p0 = pop0[i] || 1;
      const hum = F.cases.map((c) => Math.max(0, p0 - c));
      // (pathogen mode: no reported humans share, as on the timeline)
      cpc.pOffH.setAttribute('d', pg() ? '' : stepPath(hum, F.len, X, (v) => Y(clamp01(v / p0)), w));
      cpc.pOffZ.setAttribute('d', stepPath(F.active, F.len, X, YL, w));
      cpc.pOffC.setAttribute('d', stepPath(F.cases, F.len, X, YL, w));
      // (fog off, below: cleared when any of the three has a path; pathogen mode never draws pOffH, so it alone cannot say)
    } else if (offPaths.some((p) => p.getAttribute('d'))) offPaths.forEach((p) => p.setAttribute('d', ''));
    const A = fogActive() ? null : countryArrays(i, D);
    const P = A ? stackPaths(A, X, Y, 0, w) : null;
    if (P) {
      cpc.pHum.setAttribute('d', P.hum);
      cpc.pHid.setAttribute('d', P.hid || '');
      cpc.pBit.setAttribute('d', P.bit);
      cpc.pBitH.setAttribute('d', P.bit);
      cpc.pZom.setAttribute('d', P.zom);
      cpc.pDead.setAttribute('d', P.dead);
      if (cpc.pRec) cpc.pRec.setAttribute('d', P.rec || '');
      const zd = logPath(A.z, A.len, X, YL, w), bd = logPath(A.e, A.len, X, YL, w);
      cpc.pLogZ.setAttribute('d', zd); cpc.pLogZHalo.setAttribute('d', zd);
      cpc.pLogB.setAttribute('d', bd); cpc.pLogBHalo.setAttribute('d', bd);
    }
    const xs = f1(X(viewDay()));
    cpc.rule.setAttribute('x1', xs); cpc.rule.setAttribute('x2', xs);
    cpc.rule.setAttribute('y1', m.t); cpc.rule.setAttribute('y2', h - m.b);
    setHidden(cpc.rule, !scrubbing());
    const xt = f1(X(D));
    cpc.today.setAttribute('x1', xt); cpc.today.setAttribute('x2', xt);
    cpc.today.setAttribute('y1', m.t); cpc.today.setAttribute('y2', h - m.b);
    setHidden(cpc.today, D === 0);
  }

  // Package 11 (pathogen mode): every stay-at-home order of country i by day d, and every lift (both are public).
  function pgOrderChips(i, d, add) {
    const key = keyOf(i);
    for (const e of sim.events) {
      if (e.day > d) break;
      if (e.key !== key) continue;
      if (e.type === 'lockdown') add(T('cp.chip.lockdown'), e.day, 'chip chip--lockdown');
      else if (e.type === 'lifted') add(T('cp.chip.lifted'), e.day, 'chip');
    }
  }
  // Package 9 (D8a): the report martial law was ordered on, the `basis` of the latest `lockdown` event by day d: the
  // government's own count, private. Its figures with fog off; in fog, words only.
  function renderBasis(i, d, fogOn) {
    const key = keyOf(i);
    let e = null, t = '';
    for (const x of sim.events) {
      if (x.day > d) break;
      if (x.key === key && x.type === 'lockdown' && x.data && x.data.basis) e = x;
    }
    if (e && fogOn) t = pg() ? T('cp.basis.fog') : 'Martial law was ordered on the government\'s own count.';
    else if (e) {
      const b = e.data.basis, n = b.active < 0.5 ? 'under 1' : fmtCount(b.active), s = /^(1|under 1)$/.test(n) ? '' : 's';
      t = pg() ? T('cp.basis', { day: e.day, n, s, asOf: b.asOf, pub: b.pub })
        : `Martial law declared on day ${e.day}, ordered on its own count of ${n} active case${s} as of day ${b.asOf} (report of day ${b.pub}).`;
    }
    setText($('cp-basis'), t);
    setHidden($('cp-basis'), !t);
  }
  // Burn-outs and returns up to day d: first and latest clear (or unnoticed fizzle), first return after it.
  function clearHistory(i, d) {
    const key = keyOf(i), evs = sim.events, out = { first: -1, last: -1, back: -1 };
    for (const e of evs) {
      if (e.day > d) break;
      if (e.key !== key) continue;
      if (e.type === 'cleared' || e.type === 'fizzled') { if (out.first < 0) out.first = e.day; out.last = e.day; }
      else if (e.type === 'reinfected' && out.first >= 0 && out.back < 0) out.back = e.day;
    }
    return out;
  }
  function renderCpTimeline(i, d) {
    if (!world.inhabited[i]) { setHTML($('cp-timeline'), ''); return; }
    const s = sim.state, items = [];
    const add = (label, day, cls) => { if (day >= 0 && day <= d) items.push({ label, day, cls }); };
    add('Arrived', s.firstDay[i], 'chip chip--hidden');
    // Realism package 3: "Detected", then "Admitted" when the announcement came later (the days between were denial),
    // and "Imported case" when a traveller caught after entry gave it away.
    const ann = annInfo(i);
    const late = ann && ann.day > s.detectDay[i] && s.detectDay[i] >= 0;
    add('Detected', s.detectDay[i], late && ann.day <= d ? 'chip chip--denying' : 'chip chip--detected');
    if (late) add(pg() ? T('cp.chip.admitted') : 'Admitted', ann.day, 'chip chip--detected');
    if (ann && ann.ev && ann.ev.data && ann.ev.data.imported) add('Imported case', ann.day, 'chip chip--detected');
    if (airDeg[i]) add(pg() ? T('cp.chip.air') : 'Flights grounded', s.airDay[i], 'chip');
    if (sealDeg[i]) add('Borders sealed', s.borderDay[i], 'chip');
    if (pg()) pgOrderChips(i, d, add); else add('Martial law', s.lockDay[i], 'chip chip--lockdown');
    add('Collapsed', s.collapseDay[i], 'chip chip--collapsed');
    add('Fallen', s.fallDay[i], 'chip chip--fallen');
    // "Cleared" only while the country is cleared on the viewed day; an earlier episode that
    // burned out and came back reads as such, in a neutral chip.
    const ch = clearHistory(i, d), clearedNow = viewData().status[i] === ST.CLEARED;
    if (ch.first >= 0 && (!clearedNow || ch.back >= 0)) {
      add(pg() ? T('cp.chip.over') : 'Burned out', ch.first, 'chip');
      add('Returned', ch.back, 'chip');
    }
    if (clearedNow) add('Cleared', ch.last, 'chip chip--cleared');
    items.sort((a, b) => a.day - b.day);
    setHTML($('cp-timeline'), items.map((it) => `<li class="${it.cls}">${esc(it.label)} <span class="chip-day">Day ${it.day}</span></li>`).join(''));
  }

  // The announcement of a country's current outbreak (realism package 3): its day (state.announceDay) and its
  // `detected` event, or null before it (or on an engine without announcements).
  function annInfo(i) {
    const st = sim.state;
    if (!st.announceDay) return null;
    const day = st.announceDay[i];
    if (day < 0) return null;
    const key = keyOf(i);
    let ev = null;
    for (let k = sim.events.length - 1; k >= 0; k--) {
      const e = sim.events[k];
      if (e.day < day) break;
      if (e.day === day && e.type === 'detected' && e.key === key) { ev = e; break; }
    }
    return { day, ev };
  }

  // Factors as effects on the bite rate ("martial law cuts bites by 32%"), subject-verb agreed.
  const FACTOR = {
    dense: ['Dense cities', true], sparse: ['Sparse settlement', false], winter: ['Winter cold', false], cool: ['Cool weather', false],
    martial: ['Martial law', false], curfew: ['Curfews and caution', true], caution: ['Public caution', false], chaos: ['Collapse chaos', false],
    fear: ['Fear', false], cordon: ['Cordons', true],
  };
  function factorText(id, val) {
    const [label, plural] = FACTOR[id];
    const pc = Math.round(Math.abs(val - 1) * 100);
    return val < 1 ? `${label} ${plural ? 'cut' : 'cuts'} bites by ${pc}%` : `${label} ${plural ? 'add' : 'adds'} ${pc}%`;
  }
  // x: sim.explain() at the live day (null for an uninhabited country, or if it threw).
  function renderWhy(i, x) {
    const el = $('cp-why-text'), title = $('cp-why-title');
    if (!world.inhabited[i]) { setText(title, 'Why nothing happens'); setText(el, 'Nobody lives here, so nothing can hold or fall.'); return; }
    // Fog of war: what officials say, and how late and how often they say it.
    const fv = fogActive() ? officialView() : null;
    if (fv) {
      setText(title, 'What officials report');
      const lag = fogHelper((Z) => Z.lagOf(world, i)), K = fogHelper((Z) => Z.CONSTANTS) || {};
      // (package 14, FW-1: a country down or fallen says when its reports stopped, one yet to report says so; FW-13)
      const o = fv.ost[i], none = o === OST.NONE || fv.pub[i] < 0, c = fmtCount(fv.cases[i]);
      const every = none ? 'Has not reported yet.' : o === OST.NODATA || o === OST.FALLEN ? `No reports since day ${fv.pub[i]}.`
        : `Reports come about every ${K.CADENCE || 7} days` + (lag && lag.cases >= 0 ? `, ${lag.cases} days behind.` : '.');
      setText(el, none ? `No reported cases. ${every}`
        : pg() ? T('why.fog', { cases: c, dead: fmtCount(fv.D[i]), day: fv.asOf[i], every })
          : `Officials report ${c} ${c === '1' ? 'case and' : 'cases and'} ${fmtCount(fv.D[i])} dead as of day ${fv.asOf[i]}. ${every}`);
      return;
    }
    if (!x) { setText(el, ''); return; }
    if (x.mode === 'pathogen') { renderWhyPg(i, x); return; }
    const s = sim.state, st = s.status[i];
    const rt = isFinite(x.Rt) ? x.Rt : 0;
    const knife = rt >= 0.95 && rt <= 1.05;
    const rtS = rt >= 10 ? rt.toFixed(0) : knife ? rt.toFixed(2) : rt.toFixed(1);
    const b = x.beta || {};
    const factors = [];
    if (b.contact > 0) factors.push([b.contact >= 1 ? 'dense' : 'sparse', b.contact]);
    if (b.cold > 0) factors.push([x.T < 5 ? 'winter' : 'cool', b.cold]);
    // No government, no curfews: in a collapsed or fallen country only people's own caution is left.
    const orders = st === ST.LOCKDOWN ? 'martial' : st === ST.COLLAPSED || st === ST.FALLEN ? 'caution' : 'curfew';
    if (b.source != null) {
      // Realism package 2: fear and government orders do not stack; the larger cut applies (beta.behaviour),
      // credited to whichever set it. Cordons are a separate cut. The collapse "panic" is gone.
      if (b.source === 'fear' && b.behaviour > 0) factors.push(['fear', b.behaviour]);
      else if (b.source === 'orders' && b.behaviour > 0) factors.push([orders, b.behaviour]);
      if (b.cordon > 0 && b.cordon < 0.995) factors.push(['cordon', b.cordon]);
    } else {
      if (b.response > 0) factors.push([orders, b.response]);
      if (b.panic > 0) factors.push(['chaos', b.panic]);
    }
    const top = factors.filter((f) => Math.round(Math.abs(f[1] - 1) * 100) >= 1)
      .sort((p, q) => Math.abs(Math.log(q[1])) - Math.abs(Math.log(p[1]))).slice(0, 2);
    const fx = top.length ? ' ' + top.map(([id, v], k) => { const t = factorText(id, v); return k ? t.charAt(0).toLowerCase() + t.slice(1) : t; }).join('; ') + '.' : '';
    const iso = x.isolation > 0.005 ? ` Health authorities isolate ${fmtPct(Math.min(1, x.isolation), 0)} of the bitten each day.` : '';
    let head, txt;
    if (st === ST.CLEAN) {
      head = 'If it arrives';
      txt = `No cases yet. If it arrived today, each zombie would make ${rtS} more (Rt).` + fx;
    } else if (st === ST.FALLEN) {
      head = 'Why it fell';
      const fd = s.fallDay[i], cd = s.collapseDay[i];
      txt = fd >= 0 ? `Fell on day ${fd}` + (cd >= 0 && cd <= fd ? `, ${fd - cd} ${fd - cd === 1 ? 'day' : 'days'} after the government collapsed.` : '.') : `${cap1(FALL_LINE)}.`;
      txt += fx;
      // A head count, not a rate: read it on the view day, so it matches the panel's "In hiding" row while scrubbing.
      const R = x.hiding ? hiddenOf(i, viewData()) : 0;
      if (R >= 1) txt += ` ${cap1(fmtPop(R))} ${R < 1.5 ? 'person hides' : 'people hide'}.`;
    } else if (st === ST.CLEARED) {
      head = 'Why it held';
      txt = `The infection is gone. If it came back today, each zombie would make ${rtS} more (Rt).` + fx + iso;
    } else {
      const left = x.humansLeftFrac != null ? x.humansLeftFrac : 1;
      head = rt < 0.95 ? 'Why it is holding' : knife ? 'Why it hangs in the balance' : 'Why it is spreading';
      txt = `Each zombie here makes ${rtS} more (Rt).` + fx + ' ' +
        (rt < 0.95 ? (left < 0.2 ? 'The zombies are running out of people to reach.' : 'The defenders are gaining.')
          : knife ? 'Balanced on a knife edge.' : 'Still spreading.') + iso;
    }
    // Realism package 3: the government's silence, on the view day.
    const v = viewData(), d = viewDay();
    if (isDenying(i, v)) {
      const since = denialStart(i, d);
      if (since >= 0) txt += ` The government has known since day ${since} but denies it.`;
      const shut = closedByOthers(i, v);
      if (shut) txt += ` It has ${shut} all the same, after other countries' news.`;
    } else {
      const ann = annInfo(i);
      const leak = ann && ann.day <= d && ann.ev && ann.ev.data && ann.ev.data.leak;
      if (leak) txt += ann.ev.data.flight ? ` It admitted the outbreak on day ${ann.day}, after zombies walked off a flight.` : ` It admitted the outbreak on day ${ann.day}, after video leaked.`;
    }
    if (scrubbing()) txt += ` (Rates as of day ${sim.day}.)`;
    setText(title, head);
    setText(el, txt);
  }

  // Package 11: why a pathogen run grows or shrinks here, from explainP (the rates the latest step used): Rt, the larger
  // of the cut from guidance and orders and the cut from fear, the cordons, and the shares isolation and tracing stop.
  function renderWhyPg(i, x) {
    const st = sim.state.status[i], rt = isFinite(x.Rt) ? x.Rt : 0, knife = rt >= 0.95 && rt <= 1.05;
    const rtS = rt >= 10 ? rt.toFixed(0) : knife ? rt.toFixed(2) : rt.toFixed(1), b = x.beta || {}, f = [], cut = +b.cut || 0;
    if (cut >= 0.005) f.push(T(b.fear > b.pi ? 'why.fear' : st === ST.LOCKDOWN && b.orders > 0 ? 'why.orders' : 'why.guidance', { pc: Math.round(cut * 100) }));
    if (b.cordon < 0.995) f.push(T('why.cordon', { pc: Math.round((1 - b.cordon) * 100) }));
    const fx = f.length ? ' ' + f.map((t, k) => (k ? t.charAt(0).toLowerCase() + t.slice(1) : t)).join('; ') + '.' : '';
    const iso = x.isolation > 0.005 || x.tracing > 0.005 ? T('why.isolation', { a: Math.round(x.isolation * 100), b: Math.round(x.tracing * 100) }) : '';
    // (R-T round 2: the words follow the view day's status and people, the rates the live day's; a reached country, not
    // yet declared clear, where nobody is infected on the view day reads as one the infection may return to, never "Why it
    // is growing … Still spreading", which the trainer read as hidden local spread)
    const v = viewData(), d = viewDay(), vs = v.status[i], none = Math.round(v.E[i] + v.Z[i]) === 0;
    // (R-T round 3: on a day scrubbed back to, the rates are the live day's: each sentence names that day, the heading of a
    // country with people infected says "Rates on day N", and no verdict is drawn from them; no trailing note is needed)
    const sc = scrubbing(), on = { day: sim.day, vday: d, rt: rtS, n: PGK.PG_CLEAR_DAYS };
    let head, txt;
    if (vs === ST.CLEAN) { head = T('why.head.clean'); txt = T(sc ? 'why.rt.cleanOn' : 'why.rt.clean', on) + fx; }
    else if (vs === ST.CLEARED) { head = T('why.head.cleared'); txt = T(sc ? 'why.rt.clearedOn' : 'why.rt.cleared', on) + fx + iso; }
    else if (none) { head = T('why.head.none'); txt = T(sc ? 'why.rt.noneOn' : 'why.rt.none', on) + fx + iso; }
    else if (sc) { head = T('why.head.rates', on); txt = T('why.rt.on', on) + fx + iso; }
    else {
      head = T(rt < 0.95 ? 'why.head.down' : knife ? 'why.head.knife' : 'why.head.up');
      txt = T('why.rt', { rt: rtS }) + fx + ' ' + T(rt < 0.95 ? (x.susceptibleShare < 0.5 ? (+sim.params.atRisk < 1 ? 'why.downDepletedRisk' : 'why.downDepleted') : 'why.down') : knife ? 'why.knife' : 'why.up') + iso;
    }
    if (isDenying(i, v)) {
      const since = denialStart(i, d), shut = closedByOthers(i, v);
      if (since >= 0) txt += T('why.denying', { day: since });
      if (shut) txt += ` It has ${shut} all the same, after other countries' news.`;
    } else {
      const ann = annInfo(i);
      if (ann && ann.day <= d && ann.ev && ann.ev.data && ann.ev.data.leak) txt += T('why.leak', { day: ann.day });
    }
    setText($('cp-why-title'), head);
    setText($('cp-why-text'), txt);
  }

  let gunsMax = 100;
  function renderBullets(i) {
    const box = $('cp-bars');
    box._for = i;
    if (!world.inhabited[i]) { setHTML(box, ''); return; }
    const c = world.countries[i], med = world.medians || {};
    // (pathogen mode: only the two attributes its rules read, the health system and state capacity)
    const defs = [
      ['Health system', 'healthIndex', 1, (v) => v.toFixed(2)],
      ['Military', 'milIndex', 1, (v) => v.toFixed(2)],
      ['State capacity', 'govIndex', 1, (v) => v.toFixed(2)],
      ['Guns per 100', 'gunsPer100', gunsMax, (v) => v.toFixed(v < 10 ? 1 : 0)],
    ].filter((x) => !pg() || x[1] === 'healthIndex' || x[1] === 'govIndex');
    setHTML(box, defs.map(([label, k, max, fmt]) => {
      const val = +c[k] || 0, m = +med[k] || 0;
      const w = (clamp01(val / max) * 100).toFixed(1), ml = (clamp01(m / max) * 100).toFixed(1);
      return `<div class="bullet"><span class="bullet-label">${esc(label)}</span>` +
        `<span class="bullet-track"><span class="bullet-fill" style="width:${w}%"></span>` +
        `<span class="bullet-median" style="left:${ml}%" title="World median ${esc(fmt(m))}"></span></span>` +
        `<span class="bullet-value">${esc(fmt(val))}</span></div>`;
    }).join(''));
  }

  // Behaviour meters (realism package 2, SPEC §5): fear, fighters' experience and cordons, read from explain()
  // at the live day. Hidden while scrubbing (like the why-text's rates) and while there is nothing to show.
  const LEARN_LO = +KC.LEARN_START || 0.97, LEARN_HI = +KC.LEARN_MAX || 1.35;
  function meterRow(cls, label, tip, frac, value, sub, subTip) {
    return `<div class="bullet meter ${cls}" title="${esc(tip)}"><span class="bullet-label">${esc(label)}</span>` +
      `<span class="bullet-track"><span class="bullet-fill" style="width:${(clamp01(frac) * 100).toFixed(1)}%"></span></span>` +
      `<span class="bullet-value">${esc(value)}</span>` + (sub ? `<span class="meter-sub" title="${esc(subTip)}">${esc(sub)}</span>` : '') + '</div>';
  }
  function renderBehaviour(i, x) {
    const box = $('cp-behaviour');
    if (!box) return;
    const fear = x && x.fear ? x.fear : null;
    const F = fear ? +fear.F || 0 : 0, fat = fear ? +fear.fatigue : 1;
    const learn = x && x.alpha ? +x.alpha.learning : NaN, cord = x ? +x.cordon || 0 : 0;
    let html = '';
    if (fear && F >= 0.005) {
      html += meterRow('meter-fear', 'Fear', pg() ? T('fear.title') : 'How frightened people are of the dead (0 to 1), from the attacks of the last few weeks. Fear keeps people apart.',
        F, F.toFixed(2), fat < 0.95 ? `fatigue ×${fat.toFixed(1)}` : '', 'After months of fear, people grow tired of keeping apart.');
    }
    if (learn >= 1) {
      html += meterRow('meter-learn', "Fighters' experience", 'How much better fighters here have become at putting the dead down, from their own fight.',
        (learn - LEARN_LO) / (LEARN_HI - LEARN_LO), `×${learn.toFixed(2)}`);
    }
    if (cord > 0) html += '<p class="meter-chips"><span class="chip chip--cordon">Cordons in force</span></p>';
    setHTML(box, html);
    setHidden(box, scrubbing() || !html);
  }

  function renderLevers(i) {
    if (ex.lock) { exLevers(i); return; }
    const inh = !!world.inhabited[i];
    const ov = (sim.overrides && sim.overrides.get(keyOf(i))) || {};
    const dis = !inh || demoMode || !!sim.outcome || scrubbing();
    const air = $('cp-air'), bor = $('cp-border');
    // An order with nothing to act on (no air routes; no land borders, links or sea routes) is not offered.
    const noAir = inh && !airDeg[i], noLand = inh && !sealDeg[i];
    setAttr(air, 'aria-pressed', ov.air === 'closed');
    setAttr(bor, 'aria-pressed', ov.border === 'closed');
    setDisabled(air, dis || noAir);
    setDisabled(bor, dis || noLand);
    const why = !inh ? 'Nobody lives here' : demoMode ? 'Start your own outbreak to give orders' : sim.outcome ? 'The run has ended' : scrubbing() ? 'Return to live to give orders' : '';
    air.title = why || (noAir ? 'No air routes: there are no flights to ground' : pg() ? T('cp.air.order') : 'Order this country to ground all flights');
    bor.title = why || (noLand ? 'No land borders, links or sea routes to seal' : 'Order this country to seal its borders');
    // The reasons are visible text too (a title never shows on touch).
    const notes = [];
    if (inh) {
      if (why) notes.push(why + '.');
      if (noAir) notes.push(`${nameStart(i)} has no air routes, so there are no flights to ground.`);
      if (noLand) notes.push('No land borders, links or sea routes to seal.');
      // The button shows the order; say so when the country already did it without one.
      if (!why) {
        const f = sim.state.flags[i];
        const a = !noAir && !!(f & FLAG.AIR_CLOSED) && ov.air !== 'closed', b = !noLand && !!(f & FLAG.BORDER_CLOSED) && ov.border !== 'closed';
        if (a && b) notes.push('It has already grounded its flights and sealed its borders on its own.');
        else if (a) notes.push('It has already grounded its flights on its own.');
        else if (b) notes.push('It has already sealed its borders on its own.');
      }
    }
    // (package 14, rcU2-6: where a day-0 order is given, what keeps it)
    const n0 = inh && readyShown() ? orders0Net().filter((o) => o.key === keyOf(i)).length : 0;
    if (n0) notes.push(W(n0 > 1 ? 'resp.orders0' : 'resp.order0'));   // (C2R-1: two orders, in the plural)
    const note = $('cp-note');
    setText(note, notes.join(' '));
    setHidden(note, !notes.length);
  }

  // An order's name. Possessive: plural names take a bare apostrophe ("the United States' flight ban").
  function orderOf(key, kind) {
    const base = nameIn(world.indexOf(key));
    const nm = /s$/.test(base) && /^the /.test(base) ? base + "'" : base + "'s";
    const what = kind === 'air' ? (pg() ? T('ghost.air') : 'flight ban') : 'sealed borders'; // (disease mode: most flights, never all)
    return `${nm} ${what}`;
  }
  function toggleOverride(kind) {
    if (selIdx < 0 || !sim || sim.outcome || demoMode || !world.inhabited[selIdx] || ex.lock) return;
    const key = keyOf(selIdx);
    const ov = (sim.overrides && sim.overrides.get(key)) || {};
    const next = ov[kind] === 'closed' ? 'auto' : 'closed';
    const label = next === 'closed' ? orderOf(key, kind) : `lifting ${orderOf(key, kind)}`;
    const r0 = ready();
    intervene(label, { key, kind, v: next });
    if (r0) { run.orders0.push({ key, kind, v: next }); syncResponseState(); }
    renderPanel(false);
  }

  /* ================
   * 17. Sliders (shared) and world response
   * ================ */
  function stepIndex(meta, value) {
    let best = 0, bd = Infinity;
    meta.steps.forEach((s, k) => { const d = Math.abs(s - value); if (d < bd) { bd = d; best = k; } });
    return best;
  }
  // Package 11: a disease share, to the precision its small values need ("0.66%", "0.00316%").
  function pgShare(v) {
    const p = +v * 100;
    return !(p > 0) ? '0%' : (p >= 10 ? String(Math.round(p)) : p >= 1 ? String(+p.toFixed(1)) : String(+p.toPrecision(3))) + '%';
  }
  function fmtParam(meta, v, long) {
    if (isPgMeta(meta) && meta.unit === 'share') return pgShare(v);
    if (isPgMeta(meta) && meta.key === 'R0') return String(+(+v).toFixed(2));
    const idx = stepIndex(meta, v);
    // Cordons (SPEC §5): the value text names the lever ("Internal cordons: Nationwide").
    if (meta.labels) return long && meta.key === 'cordons' ? `${meta.label}: ${meta.labels[idx]}` : meta.labels[idx];
    const dec = meta.decimals == null ? 2 : meta.decimals;
    const num = String(+(+v).toFixed(dec));
    switch (meta.unit) {
      case 'bites per zombie per day': return long ? `${num} bites per zombie per day` : `${num} /day`;
      case 'days': {
        // Under a day, hours read better ("1.2 h", not "0.05 days").
        if (+v < 1) { const h = +(v * 24).toFixed(1); return long ? `${h} ${h === 1 ? 'hour' : 'hours'}` : `${h} h`; }
        return `${num} ${+v === 1 ? 'day' : 'days'}`;
      }
      case '×': {
        if (!long) return `×${num}`;
        if (+v === 1) return 'normal (×1)';
        if (+v === 2) return 'twice normal';
        return `${num}× normal`;
      }
      case 'share': return long ? `${Math.round(v * 100)} percent of attacks` : `${Math.round(v * 100)}%`;
      case 'per day': {
        if (meta.key === 'reanim') {
          if (!long) return +v === 0 ? 'None' : `${Math.round(v * 100)}% /day`;
          return +v === 0 ? 'none' : `${Math.round(v * 100)}% of the dead rise each day`;
        }
        return long ? `${num} per day` : `${num} /day`;
      }
      case '0–1': return long ? `${num} on a scale of 0 to 1` : num;
      default: return meta.unit ? `${num} ${meta.unit}` : num;
    }
  }
  // Travel policy: the help line explains the level that is selected.
  // A change mid-run keeps closures already in force; ones not yet in force are re-checked (engine ENG-1).
  function sliderHelp(meta, v) {
    if (isPgMeta(meta)) return pgSliderHelp(meta, v);
    if (meta.key === 'cordons') return `${meta.help} ${CORDON_HELP[stepIndex(meta, v)] || ''}`.trim();
    // Fog of war: wider surveillance also counts more cases (shares scale with surveillance^SURV_POW).
    if (meta.key === 'surveillance' && fogActive()) return `${meta.help} Higher surveillance also raises the reported figures.`;
    return meta.key === 'travelPolicy' ? (POLICY_HELP[stepIndex(meta, v)] || meta.help) + ' Closures already in force stay; pending ones are re-checked under the new policy.' : meta.help;
  }
  // Package 11: a pathogen lever's help says what its level does (travel policy and cordons in pathogen words; orders by
  // their threshold, from the engine's own constants).
  function pgSliderHelp(meta, v) {
    const k = stepIndex(meta, v);
    if (meta.key === 'cordons') return `${meta.help} ${k === 1 ? T('resp.cordon.1') : CORDON_HELP[k] || ''}`.trim();
    // (R-T step 9, round 3: the travel rules are the same for every disease, whatever its route of spread)
    // (R-T round 5: and a grounding cuts most flights, not all of them)
    if (meta.key === 'travelPolicy') return (k === 0 ? T('resp.policy.0') : POLICY_HELP[k] || meta.help) + ' Closures already in force stay; pending ones are re-checked under the new policy. ' + T('resp.travel.same') + ' ' + T('resp.travel.air');
    // (the engine's help says "severely ill"; the model's share is of people admitted to hospital)
    if (meta.key === 'ihr') return T('help.ihr');
    if (meta.key === 'orders') return T('orders.help.' + k, { inv: k ? Math.round(1 / (PGK.ORDER_LEVELS[k] * KC.LOCK_Z)).toLocaleString('en-US') : '' }) + (k ? ' ' + T('orders.lift', { days: PGK.LIFT_DAYS }) : '');
    if (meta.key === 'surveillance' && fogActive()) return `${meta.help} Higher surveillance also raises the reported figures.`;
    return meta.help;
  }
  // px: an id prefix ('s' for the setup's disease block, whose orders lever is not the World response's; 'r' for New
  // outbreak's start levers). Package 14: bare rows have no help paragraph; a keyboard step's settled change waits in
  // settles, which flushSettle runs at once (Play, Space, ".", Replay, New seed, the drawer opened) or drops (Start).
  const settles = new Set();
  const flushSettle = (drop) => settles.forEach((f) => f(drop));
  function sliderRow(meta, value, onInput, onChange, px, bare) {
    px = px || '';
    const idx = stepIndex(meta, value);
    const row = hel('div', { class: 'slider-row', 'data-param': meta.key });
    hel('label', { for: px + 'p-' + meta.key }, pgLabel(meta), row);
    const out = hel('output', { id: px + 'o-' + meta.key, for: px + 'p-' + meta.key }, fmtParam(meta, meta.steps[idx]), row);
    const inp = hel('input', {
      type: 'range', id: px + 'p-' + meta.key, min: 0, max: meta.steps.length - 1, step: 1, value: idx,
      'aria-valuetext': fmtParam(meta, meta.steps[idx], true), 'aria-describedby': meta.help && !bare ? px + 'h-' + meta.key : null,
    }, null, row);
    if (meta.help && !bare) hel('p', { class: 'help', id: px + 'h-' + meta.key }, sliderHelp(meta, meta.steps[idx]), row);
    // (package 14, rcU6-1) On touch the thumb jumps to the finger before the gesture has shown what it is, and a swipe that starts on
    // a track is a scroll. So a touch's value waits here: a tap, or a sideways drag past 8 px, lets it through; a gesture that turns
    // vertical first (past 8 px, or pointercancel when the page takes it) puts back the value from before the touch, so its change
    // finds nothing changed: a swipe draws no ghost, says no result and leaves the demo and Ready alone.
    let tch = null;
    const tchLet = () => { tch.on = true; if (inp.value !== tch.v) inp.dispatchEvent(new Event('input', { bubbles: true })); };
    const tchBack = () => { tch.off = true; inp.value = tch.v; };
    const tchEnd = () => setTimeout(() => { tch = null; });   // (after the touch's own change, which the end of the touch fires)
    inp.addEventListener('pointerdown', (e) => { tch = e.pointerType === 'touch' ? { id: e.pointerId, v: inp.value, x: e.clientX, y: e.clientY, on: false, off: false, su: px === 'r' || px === 's' ? [setup.src[setup.mode], setup.msg, setup.ordersSet] : null } : null; });
    inp.addEventListener('pointermove', (e) => {
      if (!tch || tch.on || tch.off || e.pointerId !== tch.id) return;
      const dx = Math.abs(e.clientX - tch.x), dy = Math.abs(e.clientY - tch.y);
      if (dx > 8 && dx >= dy) tchLet(); else if (dy > 8) tchBack();
    });
    inp.addEventListener('pointerup', () => { if (tch && !tch.on && !tch.off) tchLet(); });
    // (acceptance's fix round 1, rcU6-1's last part: a first move that leaned sideways past 8 px let the value through, and the page then
    // took the gesture for a scroll; that touch's value is put back too, and said back to the lever's own line, before the change; on New
    // outbreak's start levers the form's source line goes back with it, su)
    // (acceptance's fix round 2, RIS-A1-1: the value is said back only when it had moved; and on the drawer's disease levers too ('s', the
    // Stay-at-home row's own handler among them) the form's source line, its message and whether Stay-at-home was set by hand go back to what
    // they were at the touch's start, so that a later disease choice still pre-selects Stay-at-home)
    inp.addEventListener('pointercancel', () => {
      if (!tch || tch.off) return;
      const on = tch.on, moved = inp.value !== tch.v, su = tch.su;
      tchBack();
      if (!on) return;
      if (moved) inp.dispatchEvent(new Event('input', { bubbles: true }));
      if (su && [setup.src[setup.mode], setup.msg, setup.ordersSet].some((x, i) => x !== su[i])) { [setup.src[setup.mode], setup.msg, setup.ordersSet] = su; updateCode(); }
    });
    inp.addEventListener('touchend', tchEnd, { passive: true });
    inp.addEventListener('touchcancel', tchEnd, { passive: true });
    inp.addEventListener('input', (e) => {
      if (tch && !tch.on) { if (tch.off) inp.value = tch.v; e.stopImmediatePropagation(); return; }
      const v = meta.steps[+inp.value];
      out.textContent = fmtParam(meta, v);
      inp.setAttribute('aria-valuetext', fmtParam(meta, v, true));
      if (meta.help) setText($(px + 'h-' + meta.key), sliderHelp(meta, v));
      if (onInput) onInput(meta, v);
    });
    if (onChange) {
      // Each arrow-key step fires "change": settle keyboard steps for a moment, so stepping
      // Measured → Fortress is one intervention (one ghost line), not two.
      let kbd = false, timer = 0;
      const go = (drop) => { clearTimeout(timer); settles.delete(go); if (!drop) onChange(meta, meta.steps[+inp.value]); };
      go.meta = meta; go.px = px;   // (acceptance's fix round 1, C1A-1: rebuild0 keeps a settling lever's place)
      inp.addEventListener('keydown', () => { kbd = true; });
      inp.addEventListener('pointerdown', () => { kbd = false; });
      inp.addEventListener('change', () => {
        clearTimeout(timer);
        if (kbd) { timer = setTimeout(go, 700); settles.add(go); } else go();
      });
    }
    return row;
  }
  function setSlider(key, value, px) {
    px = px || '';
    const inp = $(px + 'p-' + key), meta = px === 'r' ? fMeta(key) : px ? PGM[key] : metaOf(key);
    if (!inp || !meta) return;
    const idx = stepIndex(meta, value);
    if (+inp.value !== idx) inp.value = String(idx);
    setText($(px + 'o-' + key), fmtParam(meta, meta.steps[idx]));
    setAttr(inp, 'aria-valuetext', fmtParam(meta, meta.steps[idx], true));
    if (meta.help) setText($(px + 'h-' + key), sliderHelp(meta, meta.steps[idx]));
  }

  // The World response's levers are the mode's (package 11: pathogen mode adds Stay-at-home orders and calls the military
  // lever public-health capacity); rebuilt when the run on screen changes mode.
  function initResponse() {
    const box = $('response-sliders'), D = pg() ? PGE.DEFAULT_PARAMS : ZSim.DEFAULT_PARAMS, j = $('resp-jump');
    if (j) $('response').append(j);
    box.textContent = '';
    respMeta().forEach((m) => box.appendChild(sliderRow(m, D[m.key], null, onResponseChange)));
    if ($('p-orders')) respOrders();
  }
  // Package 14 (DM-5): on the run's panel Stay-at-home shows its four levels as tick labels with their thresholds, and what
  // each means in a fold under the help of the level chosen. The drawer's own ticks and meanings: suLayout.
  function respOrders() {
    const tk = hel('div', { class: 'resp-ticks', 'aria-hidden': 'true' });
    PGM.orders.labels.forEach((x, k) => { const s = hel('span', null, null, tk); hel('b', null, x, s); if (k) hel('span', null, T('orders.tick', { inv: Math.round(1 / (PGK.ORDER_LEVELS[k] * KC.LOCK_Z)).toLocaleString('en-US') }), s); });
    $('p-orders').after(tk);
    const why = hel('details', { id: 'resp-means', class: 'su-fold' }, null, $('p-orders').parentNode);
    hel('summary', null, T('orders.means'), why);
    const ul = hel('ul', { class: 'help su-means' }, null, why);
    PGM.orders.steps.forEach((v) => hel('li', null, pgSliderHelp(PGM.orders, v), ul));
  }
  function syncResponseSliders() {
    if (!sim) return;
    respMeta().forEach((m) => setSlider(m.key, sim.params[m.key]));
  }
  // A finished run is read-only: the response sliders are disabled and say so.
  const RESP_NOTE = 'Changes apply immediately. The old future stays as a dashed ghost line on the timeline.';
  function syncResponseState() {
    const over = !!(sim && sim.outcome);
    respMeta().forEach((m) => setDisabled($('p-' + m.key), over));
    setText($('resp-note'), over ? 'This run has ended. Replay it or start a new outbreak to try other responses.' : readyShown() ? note0() : fogActive() ? W('resp.noteFog') : pg() ? T('resp.note') : RESP_NOTE);   // (package 14, rcU3-8: under fog no ghost line is drawn until the end)
  }
  function onResponseChange(meta, v) {
    if (!sim || sim.outcome || ex.lock) return;
    const old = sim.params[meta.key];
    if (old === v) return;
    // (the demo replayed to day 0 under reduced motion: a change there ends the demo and is a starting level)
    if (demoMode && !sim.day) leaveDemo();
    if (ready()) { rebuild0(meta, v); return; }
    if (run) run.setDay = sim.day;
    intervene(changePhrase(meta, v), { key: meta.key, kind: 'p', v }, keptPhrase(meta, old));
  }
  // What a response change is called in "Without …" (the ghost label) and in the result sentence.
  function changePhrase(meta, v) {
    if (meta.key === 'travelPolicy') return `${fmtParam(meta, v)} travel policy`;
    if (meta.key === 'orders') return `stay-at-home orders set to ${fmtParam(meta, v)}`;
    if (meta.key === 'cordons') return ['lifting the cordons', 'hot-zone cordons', 'nationwide cordons'][stepIndex(meta, v)] || 'cordons';
    return `${meta.label.toLowerCase()} ${fmtParam(meta, v)}`;
  }
  // The ghost keeps the old setting. "Without hot-zone cordons" would read as "no cordons" when the step was down from
  // Nationwide, so a cordons change made while cordons were already on names the setting the ghost kept instead:
  // "With nationwide cordons kept: 86% left". (Package 14, SK1-5: stay-at-home orders always name the level kept, since a line
  // "without" them read as a run with no orders.) Null for every other change (the "Without …" label).
  function keptPhrase(meta, old) {
    if (meta.key === 'orders') return T('ghost.keptOrders', { level: fmtParam(meta, old) });
    if (meta.key !== 'cordons') return null;
    const k = stepIndex(meta, old);
    return k > 0 ? `with ${k === 1 ? 'hot-zone' : 'nationwide'} cordons kept` : null;
  }

  // Background batch work (ghost lines, odds) runs in short slices so it never blocks a frame or
  // an input: about 8 ms per task, 4 ms while playback is running.
  const yieldTask = (() => {
    try {
      const ch = new MessageChannel(), q = [];
      ch.port1.onmessage = () => { const f = q.shift(); if (f) f(); };
      return (f) => { q.push(f); ch.port2.postMessage(0); };
    } catch (e) { return (f) => setTimeout(f, 0); }
  })();
  const sliceBudget = () => (playing ? 4 : 8);
  const simDone = (s) => !!s.outcome || s.day >= (s.params.maxDays || 730);
  // Steps each sim to its end, slice by slice; stops quietly once alive() is false. Package 14 (plan 2.2.1): a batch m
  // adds up its own compute time (m.ms), stops once past its cap (m.over) and waits while the tab is hidden (m.wait).
  function runSliced(sims, alive, onDone, m) {
    const tick = () => {
      if (!alive()) return;
      if (m && m.ms > m.cap) return m.over();
      if (m && document.hidden) { m.hid = 1; m.wait = tick; return pfShow(m); }
      const t0 = performance.now(), budget = sliceBudget();
      try {
        for (const s of sims) {
          while (!simDone(s)) {
            if (!s.step(1)) break;
            if (performance.now() - t0 >= budget) { yieldTask(tick); return; }
          }
        }
      } finally { if (m) m.ms += performance.now() - t0; }
      onDone();
    };
    yieldTask(tick);
  }
  // A copy of the live run without its per-country history: ghosts and projections only read the
  // world totals, and copying (then writing) the per-country rows is most of a clone's cost.
  function lightClone(s) {
    const h = s.hist;
    s.hist = null;
    try { return s.clone(); } finally { s.hist = h; }
  }

  // Apply a mid-run change; the pre-change clone runs on as a ghost line. The changed future is
  // projected too (the live run will follow it exactly unless something else changes), so the
  // ghost and the World response panel can say what the change did. The projection waits 250 ms
  // (a newer change replaces it) and then runs in slices.
  // Package 11: a pathogen run's ghost follows the people never infected (the top of the susceptible band), and its words
  // the share ever infected.
  let ghostTok = 0;
  // The World response panel's result sentence (the projection of the latest change); in fog it waits for the end.
  let respText = '';
  function renderRespResult() {
    const res = $('resp-result'), c = $('resp-check'), x = $('resp-cancel'), a = document.activeElement, m = fogActive() && sim && !sim.outcome, b = !m && pf && pf.owner === sim ? pf : null;
    const ord = $('response').classList.contains('is-folded') ? $('country').querySelector('.actions') : null, b0 = ord ? ord.getBoundingClientRect().bottom : 0;
    setText(res, m && respText ? FOG_RESP : respText);
    setHidden(res, !respText);
    setText($('cp-result'), res.textContent);
    setHidden($('cp-result'), !respText);
    // (package 14: "Check against luck" while a change waits unchecked, its snapshot kept; Cancel during a pressed check)
    setHidden(c, !b || !/cap|off|cancel/.test(b.state));
    setHidden(x, !b || b.state !== 'run' || !b.pressed);
    // (focus on Check or Cancel, read before either hid (Chrome drops it as `hidden` is set), stays with the first of
    // Cancel, Check and the sentence that shows: to Cancel when a pressed check starts, to Check when it is cancelled or
    // capped, else to the sentence: RI-G2R1-2, WCAG 2.4.3)
    [x, c].includes(a) && focusEl([x, c, res].find(focusable));
    // (SK1-1, item 3: the sentence stands above the open country: orders it pushes out of the view come back into it)
    if (ord) { const f = viewFoot(), b1 = ord.getBoundingClientRect().bottom; if (b0 <= f && b1 > f) scrollBy(0, b1 - f + 8); }
    respPoint();
  }
  // Package 14 (SK1-9): the sentence stays under the levers, so that a lever never jumps under the finger. While it is below
  // the view, a pointer on the changed lever's first line goes to it, in no height of its own; it goes once the sentence is in
  // view, by any route.
  function respPoint() {
    const j = $('resp-jump'), res = $('resp-result'), i = pf && pf.owner === sim && pf.ch.kind === 'p' ? $('p-' + pf.ch.key) : null;
    const low = !!i && !res.hidden && i.getClientRects().length > 0 && res.getBoundingClientRect().bottom > viewFoot();
    if (low && j.parentNode !== i.parentNode) i.parentNode.append(j);
    // (RA-G5R0-4: a pointer that goes while it holds focus hands focus to the sentence it pointed to)
    if (!low && !j.hidden && document.activeElement === j) focusEl(focusable(res) ? res : $('btn-play'));
    setHidden(j, !low);
  }
  // Package 14 (plan 2.2.1, D3 (a), D8 (a)): what a mid-run change did. A change is a record {key, kind, v} (kind 'p': a
  // World response level; 'air' or 'border': an order), applied to a given sim, never through the live closure; run.log
  // keeps each with its day, and "Was it luck?" replays them (replayOf). After the ghost pair (one future, the live luck),
  // five pairs run from a snapshot taken before the change, each on fresh luck with the change on one side, compared on
  // one common day and worded by the 5-of-5 rule. No batch starts while the switch is off (ZedDebug.batches; the smoke's
  // set-up) or the slow-engine probe says the engine is slow: the sentence is then the one future's, with "Check against
  // luck". An automatic batch stops after 8 s of its own compute time, or at once when its first pair projects past that;
  // a pressed one after 90 s; a hidden tab pauses it; a newer change, Start, Replay, New seed or a day-0 rebuild drops it.
  // The batch's and "Was it luck?"'s words: ZTerms in disease mode; in zombie mode the page's own literals (ZW, equal to
  // ZTerms' zombie values: test/terms.test.mjs and test/p14.test.mjs).
  const ZW = {
    'ghost.label': 'This future without {what}: {pct} left',
    'ghost.kept': 'This future {kept}: {pct} left',
    'ghost.note': ' (one future; see the result for five)',
    'ghost.sentence': '{what}, in this one future: {pct} of humans left by day {day}, against {was} {kept} ({diff}).{out} One future can differ by luck alone.',
    'pf.wait': '{what}: checking against luck ({k} of 5 futures)…',
    'pf.clear': '{what}: in 5 of 5 futures from day {from}, {dir} by day {day}: {range} (median {med}).{out}',
    'pf.up': 'more humans were left',
    'pf.down': 'fewer humans were left',
    'pf.unclear': '{what}: not clear from 5 futures. Run with and without it on the same luck from day {from}, it changed humans left by day {day} by {range} ({counts}).{out} Its effect was not the same in every future: it may be small, or depend on luck.',
    'pf.later': ' The world still fell{all}, {n} {when}.',
    'pf.none': '{what}: no difference seen in 5 futures. Run with and without it on the same luck from day {from}, humans left by day {day} stayed within a point in all 5.{out}',
    'ghost.byDay': ' by day {day}',
    'odds.blurb': 'Replay from day 0 {nw} times with different luck, making your changes and orders on the same days.',
    'odds.phone': ' {n} futures on this device, to keep it fast.',
    'odds.text': 'In {total} futures: {list}. Median humans left {m}.',
    'odds.unitOf': 'of {total} futures {verb}',
    'odds.def': 'Fell: fewer than {x} of humans are left, or half the countries on the map have fallen. Long night: neither by day 730. Contained: the last infection is gone and almost everyone survived; if not, the dead are gone.',
    'odds.v0': 'fell', 'odds.v1': 'reached the long night', 'odds.v2': 'ended with the dead gone', 'odds.v3': 'were contained',
    'odds.one0': 'fell', 'odds.one1': 'reached the long night', 'odds.one2': 'ended with the dead gone', 'odds.one3': 'was contained',
    'odds.s0': 'Fell', 'odds.s1': 'Long night', 'odds.s2': 'The dead are gone', 'odds.s3': 'Contained',
    // (plan 5.4, stage 5's fix round: the Ready label and Set's source line, the pointer and the day-0 notes, the reveal's lines, and
    // the note and the metric button under fog)
    'run.labelReady': '{sim} · press Play', 'run.labelReadyShort': '{sim} · press Play', 'setup.srcThis': 'This run\'s starting settings.',
    'resp.jump': 'See the result', 'resp.order0': 'Day-0 order: Replay keeps it; the scenario code does not.',
    'resp.orders0': 'Day-0 orders: Replay keeps them; the scenario code does not.',
    'map.metric.fog': 'Show humans left', 'resp.noteFog': 'Changes apply immediately. Their effect shows at the end, when the truth comes out.',
    'rv.lateOne': '{country} first reported {late} after its first true case.', 'rv.whichNever': 'Show which countries never reported', 'rv.whichFrozen': 'Show which countries stopped reporting',
    // (plan 2.2.3: FW-2's summary and FW-4's true series at the end of a fog run; plan 2.6.1 and 2.6.2: the axis note and the metric button)
    'map.metric': 'Show humans left', 'map.metric.on': 'Show stages', 'tl.axis': 'Right scale: people, ×1,000 per step',
    'map.metric.said': 'Showing the humans left.', 'map.metric.saidOff': 'Showing the stages.', 'map.metric.saidFog': 'Showing the reported humans left.',
    'rv.sum': 'Reports showed {a} cases; in truth {b}.', 'tl.true0': 'Humans (true)', 'tl.true3': 'Dead (true)', 'tl.trueCap': 'The truth, revealed: reported lines against the true outbreak',
  };
  const W = (k, p) => (pg() ? T(k, p) : ZW[k].replace(/\{(\w+)\}/g, (m, x) => p[x]));
  const rvSum = (a, b) => W('rv.sum', { a, b });   // (package 14, FW-2: the reveal's summary, renderReveal)
  const rvLate = (country, late) => W('rv.lateOne', { country, late });   // (C3-1: one country reporting)
  let pf = null, pfSlow = [];
  document.addEventListener('visibilitychange', () => { const f = pf && !document.hidden && pf.wait; if (f) { pf.wait = null; pfShow(pf); yieldTask(f); } });
  const applyCh = (s, c) => (c.kind === 'p' ? s.setParams({ [c.key]: c.v }) : s.setOverride(c.key, { [c.kind]: c.v }));
  // Fresh luck for pair p after the run's change ci: the six random streams rewritten element by element from
  // hash32(seed, ci, p, stream), as createSim seeds them (hash32(seed, offset + i)). The reporting noise is not rewritten.
  const PF_RNG = ['_rng', '_arng', '_orng', '_rrng', '_drng', '_grng'];
  function pfLuck(snap, seed, ci, p) {
    const H = ZSim._internal.hash32, a = snap.clone();
    PF_RNG.forEach((k, j) => { const r = a[k], h = H(H(H(seed >>> 0, ci), p), j); for (let i = 0; r && i < r.length; i++) r[i] = H(h, i); });
    return a;
  }
  // A finished future: its outcome type, its end card category (endCat), its last day and its figure by day.
  const pfFut = (s, P) => ({ t: s.outcome ? s.outcome.type : 'survived', c: endCat(s.outcome, P), day: s.day, y: P ? s.pathogenSeries().everInfected : s.history.humans });
  const pfAt = (f, d) => f.y[Math.min(d, f.day)] / world.W0;
  const pfMed = (v) => { const s = v.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
  const pfPts = (n, u) => (n > 0 ? '+' : n < 0 ? MINUS : '') + Math.abs(n) + (u ? (Math.abs(n) === 1 ? ' point' : ' points') : '');
  // The common day (plan 2.2.1): the first day any future fell, since a fallen run stops though its losses would go on;
  // otherwise the last end day, with futures that ended sooner keeping their final figure. Points are differences of the
  // rounded figures shown (ZM-8); a pair moves by at least one point, its points deciding the direction, or else with a
  // change of end card category (endCat), a better one counting as more humans left or fewer people ever infected.
  function pfCmp(pairs, P) {
    const all = pairs.flat(), F = all.filter((f) => !f.c).map((f) => f.day);
    const D = F.length ? Math.min(...F) : Math.max(...all.map((f) => f.day)), R = (f) => Math.round(clamp01(pfAt(f, D)) * 100);
    const pp = pairs.map(([a, b]) => { const pts = R(b) - R(a); return { a: R(a), b: R(b), pts, dir: Math.sign(pts || (P ? a.c - b.c : b.c - a.c)) }; });
    return { D, pp, clear: pp.every((p) => p.dir && p.dir === pp[0].dir) };
  }
  // Each side's end card categories when they differ; when every future fell, how much later (or earlier) with the change.
  function pfOut(pairs) {
    const one = pairs.length < 2, C = (k) => pairs.reduce((m, p) => (m[p[k].c]++, m), [0, 0, 0, 0]), a = C(0), b = C(1);
    const L = (m) => m.map((n, i) => (n ? W('odds.s' + i).toLowerCase() + (one ? '' : ' ' + n) : '')).filter(Boolean).join(', ');
    if (a + '' !== b + '') return ` With it: ${L(b)}; without it: ${L(a)}.`;
    const v = pairs.map((p) => p[1].day - p[0].day), d = Math.round(pfMed(v)), e = Math.abs(d);
    return a[0] === pairs.length && d && v.every((x) => x * d > 0) ? W('pf.later', { all: one ? '' : ' in all ' + pairs.length, n: (one ? '' : 'about ') + e + (e === 1 ? ' day' : ' days'), when: d > 0 ? 'later' : 'earlier' }) : '';
  }
  // The batch's sentence by the wording rule: clear only when all five pairs moved the same way.
  function pfSay(b, r) {
    const n = [0, 0, 0], v = r.pp.map((p) => (n[p.dir + 1]++, p.pts)).sort((x, y) => x - y), lo = v[0], hi = v[v.length - 1];
    const q = { what: b.what, from: b.from, day: r.D, range: lo === hi ? pfPts(lo, 1) : `${pfPts(lo)} to ${pfPts(hi)} points`, out: pfOut(b.pairs) };
    // (package 14, SK1-3, RF-2: every pair within a point has its own words: "not the same in every future" was false of them)
    if (n[1] === r.pp.length) return W('pf.none', q);
    return r.clear ? W('pf.clear', Object.assign(q, { dir: W(n[2] ? 'pf.up' : 'pf.down'), med: pfPts(pfMed(v)) }))
      : W('pf.unclear', Object.assign(q, { counts: [[n[2], 'up'], [n[0], 'down'], [n[1], 'within a point']].filter((x) => x[0]).map((x) => x.join(' ')).join(', ') }));
  }
  // The one future's sentence (the ghost pair, on the live luck), on its own common day; two figures shown alike (">99%")
  // are no change.
  function pfOne(b) {
    const r = pfCmp([b.p1], b.P), p = r.pp[0], pct = fmtPct(pfAt(b.p1[1], r.D), 0), was = fmtPct(pfAt(b.p1[0], r.D), 0);
    if (b.gh) b.gh.day = r.D;
    return W('ghost.sentence', { what: b.what, pct, day: r.D, was, kept: b.kept || 'without it', diff: p.pts && pct !== was ? pfPts(p.pts, 1) : 'no change', out: pfOut([b.p1]) });
  }
  const pfOn = () => window.ZedBatches !== false && !(OFFLINE && slow.slow);
  // (a batch the tab's hiding paused keeps the note until it ends: its delay is why it is late, RI-G2R1-1)
  function pfShow(b) {
    const k = b.pairs.length + 1;
    respText = (b.pressed ? `Checking against luck (${k} of 5)…` : W('pf.wait', { what: b.what, k })) + (b.hid ? ' (paused while the tab was hidden)' : '');
    renderRespResult();
    if (b.pressed && k === 1) announce(respText, true);   // (package 14, RA-G2R2-1: a pressed check says it started)
  }
  // (package 14, RA-G2R2-2: the verdict is read once: where focus has just moved to the sentence, that reads it)
  function pfSaid() {
    const a = document.activeElement, res = $('resp-result');
    renderRespResult();
    if (a === res || document.activeElement !== res) announce(fogActive() && !sim.outcome ? FOG_RESP : respText);
  }
  function pfStop(b, why) {
    b.state = why;
    b.wait = null;
    respText = pfOne(b) + (why === 'cap' ? ' Not checked against luck: this took too long.' : '');
    if (b.gh) { drawGhosts(); placeEndLabels(); }
    pfSaid();
  }
  function pfStart(pressed) {
    const b = pf;
    if (!b || !b.snap || b.state === 'run' || b.owner !== sim) return;
    Object.assign(b, { state: 'run', pressed, pairs: [], ms: 0, hid: 0, cap: pressed ? 9e4 : 8e3, over: () => pfStop(b, 'cap') });
    const alive = () => pf === b && b.state === 'run' && sim === b.owner;
    const next = () => {
      if (!alive()) return;
      const k = b.pairs.length;
      // (five pairs give the verdict even when the last crossed the cap, which is tested only between pairs: RI-G2R1-3)
      if (k === 5) {
        const r = b.r = pfCmp(b.pairs, b.P);
        b.state = 'done';
        b.snap = null;
        respText = pfSay(b, r);
        if (b.gh) { b.gh.day = r.D; if (!r.clear) b.gh.note = W('ghost.note'); drawGhosts(); placeEndLabels(); }
        return pfSaid();
      }
      if (k && (b.ms > b.cap || (k === 1 && b.ms * 5 > b.cap))) return pfStop(b, 'cap');
      let A, B;
      try { A = pfLuck(b.snap, run.seed, b.ci, k); B = A.clone(); applyCh(B, b.ch); } catch (e) { return pfStop(b, 'off'); }
      pfShow(b);
      runSliced([A, B], alive, () => { b.ms += +pfSlow[k] || 0; b.pairs.push([pfFut(A, b.P), pfFut(B, b.P)]); next(); }, b);
    };
    next();
  }
  // kept: optional phrase for the ghost's old setting ("with nationwide cordons kept"); without it the ghost is
  // "This future without {what}". ch: the change (applyCh).
  function intervene(what, ch, kept) {
    // An exercise's actions refresh through exRefresh: no ghost line or projection (they are true futures).
    if (!sim || ex.lock) return;
    if (scrubbing()) setViewDay(sim.day);
    let g = null;
    if (sim.day > 0 && !sim.outcome) { try { g = lightClone(sim); } catch (e) { g = null; } }
    try { applyCh(sim, ch); } catch (e) { if (window.console) console.warn('Zed Atlas:', e); return; }
    const ci = run.log.push(Object.assign({ day: sim.day }, ch)) - 1;
    if (demoMode) leaveDemo();
    // Odds computed under the old settings no longer describe this run.
    resetOdds();
    handleFresh(takeEvents());
    drawStory(true);
    renderView();
    if (!g) return;
    const owner = sim, fromDay = sim.day, tok = ++ghostTok, P = isPgParams(g.params);
    let now = null, snap = null;
    try { now = lightClone(sim); snap = g.clone(); } catch (e) { now = null; }
    // (a running batch is dropped: its waiting text goes at once)
    if (pf && pf.state === 'run') { respText = ''; renderRespResult(); }
    const b = pf = { owner, ch, ci, what: cap1(what), kept, from: fromDay, P, snap, state: 'wait' };
    const alive = () => tok === ghostTok && sim === owner;
    setTimeout(() => {
      if (!alive()) return;
      runSliced(now ? [g, now] : [g], alive, () => {
        const gh = { text: (pct) => (kept ? W('ghost.kept', { kept, pct }) : W('ghost.label', { what, pct })), note: '', P, fromDay, endDay: g.day,
          humans: P ? Float64Array.from(g.pathogenSeries().everInfected, (x) => world.W0 - x) : Float64Array.from(g.history.humans.subarray(0, g.day + 1)) };
        ghosts.forEach((x) => { x.note = ''; });   // (package 14, SK1-13, rcU1-3: a newer change took the result the note points to)
        ghosts.push(gh);
        while (ghosts.length > 2) ghosts.shift();
        if (now && pf === b) {
          Object.assign(b, { gh, p1: [pfFut(g, P), pfFut(now, P)] });
          if (pfOn()) pfStart(false); else pfStop(b, 'off');
        }
        drawGhosts();
        placeEndLabels();
        checkDomain(true);   // an ended run's fitted chart widens to show a ghost that ran longer
      });
    }, 250);
  }

  /* ================
   * 18. Setup drawer
   * ================ */
  // region: patient zero's region, as an index within the country (package 4, Z3 codes); by default the region holding
  // the country's busiest airport (defRegion; the approved fix of item 3), 0 for a one-pool country.
  // Package 11: mode is the form's (zombie or pathogen, never stored), dis the disease settings, presp the pathogen run's
  // response levers (orders included) and ordersSet whether the orders lever was chosen by hand since the last preset.
  // Package 14: src, where each mode's start levers came from (D6); lastStrain and lastPg, Custom's "Back to"; desc, a
  // phone's descriptions shown; msg, the start levers' status line, by mode ({ zombie or pathogen: text }, RA-G1R3-5).
  const setup = { pz: '076', region: 0, strain: {}, month: 3, seed: 1, resp: {}, mode: 'zombie', dis: {}, presp: {}, ordersSet: false,
    src: { zombie: 'def', pathogen: 'def' }, lastStrain: 'shambler', lastPg: 'covid', desc: false, msg: '' };
  let setupReturn = null;

  // The params a run of the form starts with: a zombie run's never carry `model`.
  function setupParams(mode) {
    if ((mode || setup.mode) === 'pathogen') return Object.assign({ model: 'pathogen' }, setup.dis, { startMonth: setup.month }, setup.presp);
    return Object.assign({}, setup.strain, { startMonth: setup.month }, setup.resp);
  }

  function initSetup() {
    STRAIN_META.forEach((m) => { setup.strain[m.key] = ZSim.PRESETS.shambler.params[m.key]; });
    RESPONSE_META.forEach((m) => { setup.resp[m.key] = ZSim.DEFAULT_PARAMS[m.key]; });
    setup.month = ZSim.DEFAULT_PARAMS.startMonth || 3;
    setup.seed = randSeed();
    setup.pz = '076';
    setup.region = defRegion(world.indexOf(setup.pz));

    const sel = $('pz-select');
    const opts = world.countries.map((c, i) => ({ c, i })).filter((o) => world.inhabited[o.i])
      .sort((a, b) => a.c.name.localeCompare(b.c.name));
    sel.innerHTML = opts.map((o) => `<option value="${o.c.key}">${esc(o.c.name)}</option>`).join('');
    sel.addEventListener('change', () => { setup.pz = sel.value; setup.region = defRegion(world.indexOf(setup.pz)); fillRegionSelect(); updateCode(); });
    // "Start in" (package 4, SPEC §5.6): patient zero's region in a split country; a non-default choice writes a Z3 code.
    const rs = $('setup-region');
    if (rs) rs.addEventListener('change', () => { setup.region = startRegion(world.indexOf(setup.pz), +rs.value); updateCode(); });
    $('pz-random').addEventListener('click', () => {
      let total = 0;
      const w = opts.map((o) => { const v = Math.max(0, +o.c.airPaxM || 0); total += v; return v; });
      let r = Math.random() * total, pick = opts[0];
      for (let k = 0; k < opts.length; k++) { r -= w[k]; if (r <= 0) { pick = opts[k]; break; } }
      setup.pz = pick.c.key;
      setup.region = defRegion(pick.i);
      sel.value = setup.pz;
      fillRegionSelect();
      updateCode();
    });

    const po = $('preset-options');
    po.textContent = '';
    ZSim.PRESET_ORDER.forEach((id) => {
      const p = ZSim.PRESETS[id];
      const lab = hel('label', { class: 'preset' }, null, po);
      const r = hel('input', { type: 'radio', name: 'preset', value: id }, null, lab);
      hel('span', { class: 'preset-name' }, p.label, lab);
      hel('span', { class: 'preset-blurb' }, p.blurb, lab);
      r.addEventListener('change', () => { if (r.checked) applyPreset(id); });
    });
    const lab = hel('label', { class: 'preset', hidden: true }, null, po);
    hel('input', { type: 'radio', name: 'preset', value: 'custom', disabled: true }, null, lab);
    hel('span', { class: 'preset-name' }, 'Custom', lab);
    hel('span', { class: 'preset-blurb' }, 'Your own mix of strain settings.', lab);

    const ss = $('strain-sliders'), sa = $('strain-sliders-adv');
    ss.textContent = ''; sa.textContent = '';
    STRAIN_META.forEach((m) => (m.advanced ? sa : ss).appendChild(sliderRow(m, setup.strain[m.key], onStrainInput)));

    const ms = $('month-select');
    ms.innerHTML = MONTHS.map((n, k) => `<option value="${k + 1}">${n}</option>`).join('');
    ms.addEventListener('change', () => { setup.month = +ms.value || 3; updateCode(); });

    const si = $('seed-input');
    // (package 12, E10: the seed's format is stated before anything is typed, the field's visible description (WCAG 3.3.2),
    // in the drawer's help look. G3 review round 2: its status line has words only for a message, said once: while the
    // value is not valid, that it is not (WCAG 3.3.1: in words, not by colour alone), gone when it is valid again; on
    // leaving the field, that the previous seed was kept; any other change to the scenario takes the message away)
    $('seed-rule').textContent = SEED_RULE;
    si.addEventListener('input', () => {
      const s = parseSeed(si.value);
      if (s == null) { si.setAttribute('aria-invalid', 'true'); fieldStatus($('seed-status'), SEED_BAD, true); return; }
      si.removeAttribute('aria-invalid');
      fieldStatus($('seed-status'), '');
      setup.seed = s;
      updateCode();
    });
    si.addEventListener('blur', () => {
      const bad = si.getAttribute('aria-invalid') === 'true';
      si.value = seedStr(setup.seed);
      si.removeAttribute('aria-invalid');
      if (bad) fieldStatus($('seed-status'), `That seed was not valid, so the previous seed, ${seedStr(setup.seed)}, was kept.`);
    });
    $('seed-reroll').addEventListener('click', () => { setup.seed = randSeed(); si.value = seedStr(setup.seed); si.removeAttribute('aria-invalid'); fieldStatus($('seed-status'), ''); updateCode(); });

    $('code-copy').addEventListener('click', copyCode);
    $('code-load').addEventListener('click', () => {
      const inp = $('code-input');
      const dec = decodeCode(inp.value);
      if (!dec) {
        inp.setAttribute('aria-invalid', 'true');
        flashButton($('code-load'), 'Invalid');
        codeStatus(CODE_BAD, true, true);
        return;
      }
      loadIntoSetup(dec);
      // Show the loaded scenario in today's form (a Z1 code comes back as Z2), even while the field has focus, as it
      // does after Enter: updateCode() leaves a focused field alone, so Copy would hand out the old form.
      inp.value = encodeCode(setup.pz, setup.seed, setupParams(), setup.region) || inp.value;
      flashButton($('code-load'), 'Loaded');
      const di = world.indexOf(dec.pz), where = isSplit(di) ? `${rName(rFirstOf(di) + dec.region)}, ${nameOfKey(dec.pz)}` : nameOfKey(dec.pz);
      // (final review: a second Load of the same code is said again, as package 11's was)
      codeStatus(setup.mode === 'pathogen' ? T('setup.loaded', { where, preset: strainName(setup.dis), seed: seedStr(dec.seed) })
        : `Scenario loaded: ${where}, ${strainName(setup.strain)} strain, seed ${seedStr(dec.seed)}.`, false, true);
    });
    $('code-input').addEventListener('input', () => { $('code-input').removeAttribute('aria-invalid'); codeStatus(''); });
    $('code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('code-load').click(); } });

    $('btn-start').addEventListener('click', () => keepFocus(() => {
      // (package 11: a disease the engine refuses never starts; the disease block says why)
      if (setup.mode === 'pathogen' && !PGE.check(setup.dis).ok) return;
      flushSettle(true);
      closeSetup(false);
      startRun({ pz: setup.pz, region: setup.region, params: setupParams(), seed: setup.seed });
      rdyFocus();
    }));
    $('setup-close').addEventListener('click', () => closeSetup(true));
    // During an exercise #btn-setup reads "Exercise" and takes focus to the facilitator panel (package 10).
    $('btn-setup').addEventListener('click', () => (ex.lock ? exFocusIn($('ex-fac-title')) : $('setup').hidden ? openSetup($('btn-setup')) : closeSetup(true)));
    initPgSetup();
    suInit();
    syncSetupForm();
  }

  // Package 11 (plan section 6.1): the "Outbreak" choice (#outbreak-group, shown when pathogen mode is offered) and the disease
  // block (#pg-setup, built here): the framing stamp; the four presets, their blurbs and sources and the mpox-like caveat;
  // the nine disease settings; the derived values; why the engine refuses an infeasible disease (Start is then off); the
  // orders lever, pre-selected from the case fatality ratio's Pandemic Severity Index (or Never for a close-contact
  // preset) with its reason. The zombie controls are hidden while it shows, and come back exactly.
  const setupZ = {};
  function initPgSetup() {
    const grp = $('outbreak-group');
    if (!grp || !PGE) return;
    setupZ.pz = document.querySelector('label[for="pz-select"]').textContent;
    setupZ.fog = $('setup-fog-help').textContent;
    Object.assign(setup.dis, PGE.PRESETS.covid.params);
    PRESP_META.forEach((m) => { setup.presp[m.key] = PGE.DEFAULT_PARAMS[m.key]; });
    setup.presp.orders = PGE.ordersFor(setup.dis).level;
    grp.addEventListener('change', (e) => { if (e.target.name === 'outbreak') { setup.mode = e.target.value === 'pathogen' ? 'pathogen' : 'zombie'; syncSetupMode(); updateCode(); } });
    // (package 14, RA-G1R1-6: disease mode chosen by its family radio says which disease it holds, as a preset choice does)
    grp.addEventListener('change', (e) => { const P = e.target.value === 'pathogen' && PGE.PRESETS[PGE.presetOf(setup.dis)]; if (P) announce(`Disease outbreak: ${P.label}`, true); });
    setHidden(grp, false);
    const box = hel('div', { id: 'pg-setup', hidden: true });
    $('strain-advanced').after(box);
    box.innerHTML = `<p class="pg-stamp-line">${esc(T('stamp'))}</p><p class="help">${esc(T('mode.help'))}</p>` +
      `<fieldset id="pg-preset-group"><legend>${esc(T('setup.preset'))}</legend><div id="pg-preset-options"></div></fieldset>` +
      '<p id="pg-caveat" class="pg-caveat" hidden></p><p id="pg-totals" class="help"></p><p id="pg-sources" class="help"></p><div id="pg-sliders"></div>' +
      `<details id="pg-advanced"><summary>${esc(T('setup.advanced'))}</summary><div id="pg-sliders-adv"></div></details>` +
      `<p id="pg-derived" class="help"></p><p id="pg-cfr" class="help" hidden>${esc(T('setup.cfrNote'))}</p><p id="pg-check" class="pg-check" role="alert" hidden></p><div id="pg-orders"></div><p id="pg-orders-note" class="help"></p>`;
    const po = $('pg-preset-options');
    PGE.PRESET_ORDER.forEach((id, k) => {
      const P = PGE.PRESETS[id], lab = hel('label', { class: 'preset' }, null, po);
      const r = hel('input', { type: 'radio', name: 'pg-preset', value: id, 'aria-label': `${P.label}, simulation ${k + 2} of 5` }, null, lab);
      hel('span', { class: 'su-n', 'aria-hidden': 'true' }, String(k + 2), lab);
      hel('span', { class: 'preset-name' }, P.label, lab);
      hel('span', { class: 'preset-blurb' }, P.blurb, lab);
      r.addEventListener('change', () => {
        if (!r.checked) return;
        Object.assign(setup.dis, P.params);
        // (package 14: a preset chosen in zombie mode chooses disease mode; Stay-at-home is re-selected only while it was
        // not set by hand, carried over or loaded, and the status line says so, in disease mode only, RA-G1R3-5)
        if (!setup.ordersSet) { setup.presp.orders = PGE.ordersFor(setup.dis).level; setup.msg = { pathogen: `Stay-at-home set to ${PGM.orders.labels[setup.presp.orders]} for ${P.label}` }; }
        if (setup.mode !== 'pathogen') { setup.mode = 'pathogen'; syncSetupMode(); } else syncPgSetup();
        updateCode();
        announce(`Disease outbreak: ${P.label}`, true);
      });
    });
    const lab = hel('label', { class: 'preset', hidden: true }, null, po);
    hel('input', { type: 'radio', name: 'pg-preset', value: 'custom', disabled: true }, null, lab);
    hel('span', { class: 'preset-name' }, 'Custom', lab);
    hel('span', { class: 'preset-blurb' }, T('setup.custom'), lab);
    const onDis = (m, v) => {
      setup.dis[m.key] = v;
      if (!setup.ordersSet) setup.presp.orders = PGE.ordersFor(setup.dis).level;
      syncPgSetup();
      updateCode();
    };
    DIS_META.forEach((m) => (m.advanced ? $('pg-sliders-adv') : $('pg-sliders')).appendChild(sliderRow(m, setup.dis[m.key], onDis, null, 's')));
    $('pg-orders').appendChild(sliderRow(PGM.orders, setup.presp.orders, (m, v) => {
      setup.presp.orders = v;
      setup.ordersSet = true;
      setup.src.pathogen = 'you'; setup.msg = '';
      pgOrdersNote(PGE.PRESETS[PGE.presetOf(setup.dis)] || null);
      updateCode();
    }, null, 's', true));
    // (package 14, DM-5: the four levels as tick labels in the lever's row, the first and last at its ends)
    const tk = hel('div', { class: 'su-ticks', 'aria-hidden': 'true' });
    PGM.orders.labels.forEach((x) => hel('span', null, x, tk));
    $('sp-orders').after(tk);
  }
  // The form's mode on screen: its radios, the zombie controls or the disease block, the labels that differ.
  function syncSetupMode() {
    if (!PGE || !$('pg-setup')) return;
    const on = setup.mode === 'pathogen';
    document.querySelectorAll('#outbreak-group input[name="outbreak"]').forEach((r) => { r.checked = r.value === setup.mode; });
    for (const id of ['preset-group', 'strain-card', 'strain-sliders', 'strain-advanced']) setHidden($(id), on);
    setHidden($('pg-setup'), !on);
    setText(document.querySelector('label[for="pz-select"]'), on ? T('setup.pz') : setupZ.pz);
    setText($('setup-fog-help'), on ? T('setup.fogHelp') : setupZ.fog);
    suMode(on);
    syncPgSetup();
    if (selIdx >= 0 && sim) renderStart(selIdx);
  }
  function syncPgSetup() {
    if (!PGE || !$('pg-setup')) return;
    const d = setup.dis, id = PGE.presetOf(d), P = PGE.PRESETS[id] || null, c = PGE.check(d);
    // (package 14, G1-RI-R3-1: Custom's "Back to" names the last preset the form had, however it came there: a click, a code, a run)
    if (P) setup.lastPg = id;
    document.querySelectorAll('#pg-preset-options input[name="pg-preset"]').forEach((r) => { r.checked = setup.mode === 'pathogen' && r.value === (P ? id : 'custom'); });
    DIS_META.forEach((m) => setSlider(m.key, d[m.key], 's'));
    setSlider('orders', setup.presp.orders, 's');
    const cv = setup.mode === 'pathogen' && P && P.caveat || '';
    setText($('pg-caveat'), cv);
    setHidden($('pg-caveat'), !cv);
    setText($('pg-totals'), pgTotals(d));
    setText($('pg-sources'), P ? T('setup.sources', { list: P.sources.join('; ') }) : '');
    setHidden($('pg-sources'), !P);
    const days = (x) => `${+x.toFixed(1)} ${+x.toFixed(1) === 1 ? 'day' : 'days'}`;
    if (c.ok) {
      const D = PGE.derive(d);
      setText($('pg-derived'), T('setup.derived', { L: days(D.L), P: days(D.P), theta: pgShare(d.presym), D: days(D.D), hs: pgShare(D.hs), Dh: days(D.Dh), cfr: pgShare(D.cfr), psi: D.psi }));
      setHidden($('pg-cfr'), pgShare(D.cfr) === pgShare(+d.ifr));   // (package 14, DM-4: the second death rate says why it differs, when the two as shown differ)
    } else setHidden($('pg-cfr'), true);
    setHidden($('pg-derived'), !c.ok);
    pgFault(c);
    pgOrdersNote(P);
    const off = setup.mode === 'pathogen' && !c.ok;
    setDisabled($('btn-start'), off);
    if (off) $('btn-start').title = $('pg-check').textContent; else $('btn-start').removeAttribute('title');
  }
  // Package 14 (DM-9): an impossible disease says why next to the slider at fault, which is marked invalid: the message is
  // moved there before it is shown, an alert, once. Start's line above the pinned Start repeats it (suSync), and the message
  // is brought out from under that line.
  function pgFault(c) {
    const el = $('pg-check'), was = el.hidden, s = !c.ok && $('sp-' + c.key), row = s && s.closest('.slider-row');
    // (package 14, C2b-1: a share bounded by another: the other slider, which may be the one just moved, is marked and says why too)
    const o = !c.ok && $('sp-' + { ifr: 'ihr', ihr: 'subclinical' }[c.key]);
    // (the slider says why too, whenever it is reached again, not only once by the alert; its own help stays)
    const says = (i, on) => { const v = (i.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== 'pg-check').concat(on ? 'pg-check' : []); if (v.length) setAttr(i, 'aria-describedby', v.join(' ')); else i.removeAttribute('aria-describedby'); };
    DIS_META.forEach((m) => { const i = $('sp-' + m.key); if (i && i !== s && i !== o) { i.removeAttribute('aria-invalid'); says(i, false); } });
    [s, o].forEach((i) => { if (i) { setAttr(i, 'aria-invalid', 'true'); says(i, true); } });
    if (row && el.previousElementSibling !== row) row.after(el);
    if (s && $('pg-advanced').contains(s)) $('pg-advanced').open = true;
    setText(el, c.ok ? '' : T('check.off', { why: T('check.' + c.code, { label: PGM[c.key] ? pgLabel(PGM[c.key]) : c.key }) }));
    setHidden(el, c.ok);
    // (two frames on: this task's suSync may still grow the pinned foot over the message, and padSticky's observer then pads the drawer)
    if (was && !c.ok && !$('setup').hidden) requestAnimationFrame(() => requestAnimationFrame(() => { if (!el.hidden && el.getClientRects().length) el.scrollIntoView({ block: 'nearest' }); }));
  }
  // Package 11 (R-T step 9, round 3): a disease's totals are the model's, not those of the outbreak a preset is modelled
  // on: the sentence for its preset (or a custom disease) and, with note, the preset's own caveat after it (the end card).
  function pgTotals(p, note) {
    const P = PGE.PRESETS[PGE.presetOf(p)] || null;
    return T(P ? 'caveat.totals' : 'caveat.totalsCustom') + (note && P && P.caveat ? ' ' + P.caveat : '');
  }
  // The orders lever's note: the pre-selected level and why (the case fatality ratio's index, or the close-contact rule);
  // once the lever is set to another level by hand, that it is the visitor's choice and what was pre-selected.
  function pgOrdersNote(P) {
    const d = setup.dis, pre = PGE.ordersFor(d).level, level = PGM.orders.labels[pre], cfr = +d.ifr / (1 - +d.subclinical);
    setText($('pg-orders-note'), +setup.presp.orders !== pre ? T('setup.orders.changed', { level })
      : P && P.route === 'contact' ? T('setup.orders.contact') : T('setup.orders.psi', { level, cfr: pgShare(cfr), psi: PGE.psi(cfr) }));
  }

  function onStrainInput(meta, v) {
    setup.strain[meta.key] = v;
    syncPresetRadio();
    renderStrainCard();
    updateCode();
  }
  function applyPreset(id) {
    const p = ZSim.PRESETS[id];
    if (!p) return;
    STRAIN_META.forEach((m) => { setup.strain[m.key] = p.params[m.key]; setSlider(m.key, p.params[m.key]); });
    syncPresetRadio();
    renderStrainCard();
    updateCode();
  }
  function syncPresetRadio() {
    const id = ZSim.strainOf(setup.strain);
    const want = ZSim.PRESETS[id] ? id : 'custom';
    if (ZSim.PRESETS[id]) setup.lastStrain = id;   // (as syncPgSetup's lastPg, G1-RI-R3-1)
    document.querySelectorAll('#preset-options input[name="preset"]').forEach((r) => { r.checked = r.value === want; });
  }
  function renderStrainCard() {
    const p = setup.strain;
    const spread = clamp01(0.45 * (p.beta0 - 0.2) / 1.3 + 0.35 * Math.log(p.incubDays / 0.05) / Math.log(280) + 0.2 * p.stealth);
    const fero = clamp01(0.6 * (p.beta0 - 0.2) / 1.3 + 0.4 * (p.toughness - 0.5) / 1.5);
    const endu = clamp01(0.5 * Math.log(p.halfLife / 14) / Math.log(26.07) + 0.3 * p.coldTol + 0.2 * p.reanim / 0.2);
    cardBar('bar-spread', 'Spread', spread);
    cardBar('bar-ferocity', 'Ferocity', fero);
    cardBar('bar-endurance', 'Endurance', endu);
  }
  function cardBar(id, label, v) {
    const el = $(id);
    if (!el._fill) {
      el.textContent = '';
      el.setAttribute('role', 'img');
      hel('span', { class: 'bar-label', 'aria-hidden': 'true' }, label, el);
      const tr = hel('span', { class: 'bar-track', 'aria-hidden': 'true' }, null, el);
      el._fill = hel('span', { class: 'bar-fill' }, null, tr);
    }
    el._fill.style.width = (v * 100).toFixed(1) + '%';
    setAttr(el, 'aria-label', `${label}: ${Math.round(v * 10)} out of 10`);
  }

  // The "Start in" select: the regions of patient zero's country, its default region first ("Busiest airport:
  // {Region}", the region holding the country's busiest airport; the approved fix of item 3), then the others, the most
  // populous first. Option values are indexes within the country. Hidden for a one-pool country.
  function fillRegionSelect() {
    const row = $('setup-region-row'), rs = $('setup-region');
    if (!row || !rs) return;
    const i = world.indexOf(setup.pz), on = isSplit(i);
    setHidden(row, !on);
    if (!on) { setup.region = 0; rs.textContent = ''; rs._for = null; return; }
    if (rs._for !== setup.pz) {
      rs._for = setup.pz;
      // (an engine without ZSim.defaultRegion starts in region 0, the most populous)
      const r0 = rFirstOf(i), dk = defRegion(i), hub = map.rApts[r0 + dk] && map.rApts[r0 + dk].length > 0;
      const tag = typeof ZSim.defaultRegion !== 'function' ? 'Most populous' : hub ? 'Busiest airport' : 'Default';
      let h = `<option value="${dk}">${esc(`${tag}: ${rName(r0 + dk)}`)}</option>`;
      for (let r = r0; r < rEndOf(i); r++) if (r - r0 !== dk) h += `<option value="${r - r0}">${esc(rName(r))}</option>`;
      rs.innerHTML = h;
    }
    setup.region = startRegion(i, setup.region);
    rs.value = String(setup.region);
  }
  function syncSetupForm() {
    const sel = $('pz-select');
    if (sel.value !== setup.pz) sel.value = setup.pz;
    fillRegionSelect();
    syncSetupMode();
    STRAIN_META.forEach((m) => setSlider(m.key, setup.strain[m.key]));
    syncPresetRadio();
    renderStrainCard();
    $('month-select').value = String(setup.month);
    const si = $('seed-input');
    if (document.activeElement !== si) si.value = seedStr(setup.seed);
    updateCode();
  }

  // Z2 for the default region, Z3 for another region of a split country (package 4, SPEC §3.6; since the fix of item 3
  // the default is the busiest airport's region, so region 0 can write a Z3 code). A one-pool country passes no region.
  function encodeCode(pz, seed, params, region) {
    const i = world.indexOf(pz), rg = isSplit(i) ? startRegion(i, region) : undefined;
    // (package 11: a disease's P1 or P2 code; none for a disease the engine refuses)
    if (isPgParams(params)) { try { return PGE.encode({ patientZero: pz, seed: seed >>> 0, params, region: rg }, world); } catch (e) { return ''; } }
    try { return ZSim.encode({ patientZero: pz, seed: seed >>> 0, params, region: rg }); } catch (e) { return ''; }
  }
  function updateCode() {
    suSync();
    const inp = $('code-input');
    if (!inp) return;
    const code = encodeCode(setup.pz, setup.seed, setupParams(), setup.region);
    // (G3 review round 2: the seed's message is about the last thing typed in that field; a change to the scenario made
    // anywhere else (a code loaded, a preset, a setting, the drawer reopened, New seed) takes it away, so the line never
    // names a seed the field no longer holds)
    if (document.activeElement !== $('seed-input')) fieldStatus($('seed-status'), '');
    // (package 12, E10, G3 review: a field being typed in keeps its words and its state; one that is replaced by the
    // scenario's code is valid again, and a refusal still showing goes with its error state)
    if (document.activeElement === inp) return;
    inp.value = code;
    if (inp.getAttribute('aria-invalid') === 'true') { inp.removeAttribute('aria-invalid'); codeStatus(''); }
    // (final review: a message about the field's code, "Scenario loaded" or "Copied.", goes when the code changes (New seed,
    // a preset, a setting), as the seed's does, so the visible line never names a scenario the form no longer holds)
    else if ($('code-status')._code && $('code-status')._code !== code) codeStatus('');
  }
  function toKey(pz) {
    if (pz == null) return null;
    const s = String(pz);
    if (world.indexOf(s) >= 0) return s;
    const up = s.toUpperCase();
    const c = world.countries.find((x) => x.iso3 === up);
    return c ? c.key : null;
  }
  function decodeCode(str) {
    let d = null;
    try { d = ZSim.decode(String(str || '').trim()); } catch (e) { d = null; }
    // (package 11: a P1 or P2 code opens pathogen mode; its params carry model "pathogen")
    if (!d && PGE) { try { d = PGE.decode(String(str || '').trim(), world); } catch (e) { d = null; } }
    if (!d) return null;
    const key = toKey(d.patientZero);
    if (!key || !world.inhabited[world.indexOf(key)]) return null;
    // Z1 and Z2 decode with the default region's index (the engine's decode), Z3 with its own.
    return { pz: key, seed: d.seed >>> 0, params: d.params || {}, region: startRegion(world.indexOf(key), d.region) };
  }
  function loadIntoSetup(dec) {
    setup.pz = dec.pz;
    setup.region = startRegion(world.indexOf(dec.pz), dec.region);
    setup.seed = dec.seed;
    if (isPgParams(dec.params)) {
      // (package 11: a disease's code switches the form to pathogen mode, with the code's orders level)
      setup.mode = 'pathogen';
      setup.ordersSet = true;
      DIS_META.forEach((m) => { if (dec.params[m.key] != null) setup.dis[m.key] = dec.params[m.key]; });
      PRESP_META.forEach((m) => { if (dec.params[m.key] != null) setup.presp[m.key] = dec.params[m.key]; });
    } else {
      if (PGE) setup.mode = 'zombie';
      STRAIN_META.forEach((m) => { if (dec.params[m.key] != null) setup.strain[m.key] = dec.params[m.key]; });
      RESPONSE_META.forEach((m) => { if (dec.params[m.key] != null) setup.resp[m.key] = dec.params[m.key]; });
    }
    if (dec.params.startMonth != null) setup.month = dec.params.startMonth;
    setup.src[setup.mode] = 'code'; setup.msg = '';
    syncSetupForm();
  }
  // (package 12, E10: the outcome is also said in the row's status line, with what to do when the clipboard is refused)
  // (G3 review: Copy on a field that holds a refused code says its outcome and keeps the refusal, as the field keeps its
  // error state: the line and the field never disagree)
  function copyCode() {
    const inp = $('code-input'), text = inp.value, btn = $('code-copy');
    const say = (m) => { const bad = inp.getAttribute('aria-invalid') === 'true'; codeStatus(bad ? `${m.replace(/\.?$/, '.')} ${CODE_BAD}` : m, bad, true); };
    const fallback = () => { try { inp.focus(); inp.select(); } catch (e) { /* ignore */ } flashButton(btn, 'Selected'); say('Selected: press Ctrl+C or \u2318C'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => { flashButton(btn, 'Copied'); say('Copied.'); }, fallback);
      } else fallback();
    } catch (e) { fallback(); }
  }
  const CODE_BAD = 'That scenario code is not valid.';
  // The scenario-code row's own status line (role=status; package 12, E10: visible, and an error in the alarm colour).
  // (final review: the line remembers the code its message is about, so updateCode can take a stale one away)
  function codeStatus(text, err, again) { const el = $('code-status'); el._code = text ? $('code-input').value : ''; fieldStatus(el, text, err, again); }
  // Package 12 (E10): a field's status line (role=status). A new message is cleared first, then written a beat later, so it
  // is announced; the same message is not written again on every keystroke (G3 review: it was said once per key), unless
  // `again` asks for it (a deliberate repeat: Load, Copy, Enter in the search); the same words turning into an error are
  // said, and leaving the error state with the same words says nothing. Dispatches keep #live to themselves.
  function fieldStatus(el, text, err, again) {
    if (!el) return;
    text = text || '';
    err = !!(text && err);
    const was = el._msg || { text: el.textContent, err: el.classList.contains('is-error') };
    el._msg = { text, err };
    el.classList.toggle('is-error', err);
    if (!again && was.text === text && (was.err === err || !err)) return;
    clearTimeout(el._t);
    el.textContent = '';
    if (text) el._t = setTimeout(() => { el.textContent = text; }, 80);
  }
  const SEED_RULE = 'A seed is 1 to 7 letters or digits.', SEED_BAD = 'That seed is not valid: use 1 to 7 letters or digits.';
  function flashButton(btn, text) {
    if (!btn._label) btn._label = btn.textContent;
    btn.textContent = text;
    clearTimeout(btn._flash);
    btn._flash = setTimeout(() => { btn.textContent = btn._label; }, 1600);
  }

  function openSetup(trigger, first) {
    const el = $('setup');
    if (!el.hidden || ex.lock) return;
    // (final review: the drawer opened again starts without the last visit's message about the code, as the seed's line does)
    if ($('code-status')._code) codeStatus('');
    // (package 14, ZM-12: your own run pauses behind the drawer and stays paused; a settled panel change is applied first)
    flushSettle();
    if (ownRun()) pause();
    setup.msg = '';
    suPlace();
    syncSetupForm();
    el.hidden = false;
    el.scrollTop = 0;
    $('btn-setup').setAttribute('aria-expanded', 'true');
    setupReturn = trigger || (document.activeElement !== document.body ? document.activeElement : null);
    setTimeout(() => { const t = (first && first()) || $('pz-select'); focusEl(t); (t.closest('.preset, .mode-opt') || t).scrollIntoView({ block: 'nearest' }); }, 0);
  }
  function closeSetup(restore) {
    const el = $('setup');
    if (el.hidden) return;
    el.hidden = true;
    $('btn-setup').setAttribute('aria-expanded', 'false');
    // (G1-RI-R3-2: restore 0, focus gone from the drawer by keyboard, is a cancel too: the form's place and a phone's sheet
    // come back, and focus stays where it went)
    const z = restore !== false && suSheet, a = document.activeElement;
    if (z) [setup.pz, setup.region] = z;
    // (plan 5.4, acceptance's first step, WCAG 2.4.11: on a phone the sheet that comes back as the keyboard's focus leaves the drawer
    // moves the page to the map; the control the focus went to keeps it and comes back into view above the sheet, whose room is set first)
    // (acceptance's fix round 1, SK1-A0-1: so does the quick start that takes the focus back after Esc or x, inside the returned sheet's
    // own scroll)
    if (z && z[2]) { selectCountry(z[2], { trigger: z[3] }); setTimeout(() => { focusEl(restore ? $('cp-start') : a); if (restore) $('cp-start').scrollIntoView({ block: 'nearest' }); else if (a && a !== document.body && focusable(a)) { padSheet(); a.scrollIntoView({ block: 'nearest' }); } }, 0); }
    else if (restore && setupReturn && document.contains(setupReturn)) focusEl(setupReturn);
    setupReturn = suSheet = null;
    suViaSet = false;
    // (package 14, EP-2: a visit to New outbreak from the planner's step 1 returns to the plan)
    // (acceptance's fix round 1, C4A-1: its problems are checked again first, against the plan's values as they now stand: a change made
    // just before the visit was left while the plan was away, and its check waited for a sheet that was closed)
    if (ex.plBack) { ex.plBack = 0; if (!ex.lock) { if (ex.pl) ex.pl.probs = exPlProbs(); exOpenSheet('plan', $('btn-setup')); if (ex.pl && ex.pl.srcSaid) exSay(xt('planner.srcMoved')); } }
  }

  /* ================
   * 18a. Package 14 (plan 2.1): the chooser of five, World response at the start, Ready, the run label
   * ================ */
  // The form's mode (setup.mode) decides the start levers' metas, levels and defaults (Stay-at-home's: the disease's
  // pre-selection); the run's mode (MODE) decides Ready's words and the run label.
  const SRC = { def: 'Defaults for a new outbreak.', run: 'Carried over from the start of your last run.', demo: 'The demo\'s starting settings.', code: 'From the scenario code you loaded.', you: 'Your changes.' };
  const fPg = () => setup.mode === 'pathogen';
  const fLv = () => (fPg() ? setup.presp : setup.resp);
  const fMetas = () => (fPg() ? PRESP_META : RESPONSE_META);
  const fMeta = (k) => (fPg() && PGM[k]) || META_BY_KEY[k];
  const defLv = (P, p, k) => (k === 'orders' ? PGE.ordersFor(p).level : (P ? PGE.DEFAULT_PARAMS : ZSim.DEFAULT_PARAMS)[k]);
  const fDef = (k) => defLv(fPg(), setup.dis, k), rDef = (k) => defLv(pg(), run.params0, k);
  const ownRun = () => !!(run && !run.demo && sim && !ex.lock);
  // Ready (D2): your own run paused at day 0 before its first step; a panel change is then a starting setting.
  const ready = () => ownRun() && sim.day === 0 && !sim.outcome;
  // (RF-1: what the page shows of Ready: a Replay or New seed plays at once, and day 0 of a playing run is not Ready on screen)
  const readyShown = () => ready() && !playing;
  const lvList = (metas, p, def) => metas.filter((m) => stepIndex(m, p[m.key]) !== stepIndex(m, def(m.key))).map((m) => `${pgLabel(m)} ${fmtParam(m, p[m.key])}`).join(', ');
  const lvSay = () => { const l = lvList(respMeta(), run.params0, rDef); return l ? ` World response at the start: ${l}.` : ''; };
  const pgList = () => PGE.PRESET_ORDER.map((id) => PGE.PRESETS[id].label).join(', ');
  const suChecked = () => (fPg() ? document.querySelector('#pg-preset-options input:checked:not([value="custom"])') : null) || document.querySelector(`#outbreak-group input[value="${setup.mode}"]`);
  function rdyFocus(o) {
    if (exSheetOpen()) { focusEl($('ex-sheet-title')); return; }   // (package 14, EP-2: Start during a visit from the planner)
    focusEl($('btn-play'));
    rdyScroll(o);
  }
  // (acceptance's fix round 1: rdyFocus's scroll, which a code link's Ready also takes, rdyLink)
  function rdyScroll(o) {
    $('btn-play').scrollIntoView({ block: 'nearest' });
    if (!$('ready-cue').hidden) $('ready-cue').scrollIntoView({ block: 'nearest' });   // (G1-RI-R4-3: its Set too)
    // (acceptance's fix round 1, U5R-1, the user's answer of 22 November 2026: from 700 to 1,099 px, after the demo's quick start with a
    // country open under the map (o.orders), its Ground flights and Seal borders come into view too, as far as Play and the cue's Set stay
    // whole; the run label may then stand above the view)
    const cp = o && o.orders && !isPhone() && !isDesktop() && !$('country').hidden ? ['cp-air', 'cp-border'].filter((i) => $(i) && $(i).getClientRects().length) : [];
    if (cp.length) {
      const need = Math.ceil(Math.max(...cp.map((i) => $(i).getBoundingClientRect().bottom)) + 4 - innerHeight), lim = Math.floor(Math.min(...['btn-play', 'rc-set'].map((i) => ($(i).getClientRects().length ? $(i).getBoundingClientRect().top : innerHeight))) - 4);
      if (need > 0 && lim > 0) scrollBy(0, Math.min(need, lim));
    }
    // (plan 5.4, stage 7: then the page goes back up to the run label, as far as Play and the cue's Set stay whole in view,
    // with 4 px over the label's button for its focus ring. `all` is the room under the whole cue, `set` the room under
    // Play and Set; a hidden or missing part counts for nothing. Not while the transport is docked: the dock places Play.)
    const lab = $('run-label');
    if (lab.hidden || $('ready-cue').hidden || document.body.classList.contains('transport-docked')) return;
    const want = Math.ceil(4 - Math.min(lab.getBoundingClientRect().top, $('rl-all').getBoundingClientRect().top));
    if (want <= 0) return;
    const room = (...ids) => Math.floor(innerHeight - Math.max(...ids.map((i) => ($(i) ? $(i).getBoundingClientRect().bottom : 0))));
    const all = room('ready-cue', 'rc-set', 'rc-ex', ...cp), set = room('btn-play', 'rc-set', ...cp);
    const up = all >= want ? want : all >= want - 4 ? all : set >= want - 4 ? Math.min(want, set) : 0;
    if (up > 0) scrollBy(0, -up);
  }
  // (RA-G1R4-1, WCAG C43) A phone's open country sheet covers the page's foot: a control focused under it scrolls above it.
  // (plan 5.4, stage 7, WCAG 2.4.11: a phone's open end card is such a sheet too; and the page's end has room, by the open
  // sheet's height and 8 px, so that the page's last controls can scroll above the sheet as the others do)
  function phSheet() { return !isPhone() ? null : !$('country').hidden ? $('country') : !$('endcard').hidden ? $('endcard') : null; }
  function padSheet() {
    const s = phSheet(), v = s ? s.offsetHeight + 8 + 'px' : '';
    document.documentElement.style.scrollPaddingBottom = v;
    // (plan 5.4, stage 7: the room's removal is laid out at once, by itself. A change of main's padding stops the browser's
    // scroll anchoring for the layout it falls in, so the caller's next changes, such as the run that a phone sheet's quick
    // start begins, moved the page under the reader; laid out apart, they keep their place, as on the page as built)
    const had = !!$('main').style.getPropertyValue('padding-block-end');
    setPad($('main'), 'padding-block-end', v);
    if (had && !v) void $('main').offsetHeight;
  }
  // D6: the run's starting levels become its mode's start levers in the form, with where they came from.
  function carry(src) {
    respMeta().forEach((m) => { (pg() ? setup.presp : setup.resp)[m.key] = run.params0[m.key]; });
    setup.src[MODE] = src;
    if (pg()) setup.ordersSet = true;
  }
  // A panel change in Ready rebuilds the run from day 0 with the new starting level (the same start, seed and day-0 orders):
  // quiet, focus kept, no ghost or dispatch.
  // (acceptance's fix round 1, C1A-1) Another panel lever whose keyboard step still settles keeps its slider's place through the rebuild,
  // which sets every slider to the run's levels; its change then rebuilds from these new starting levels, so that neither is lost.
  function rebuild0(meta, v) {
    const a = document.activeElement;
    const queued = [...settles].filter((g) => g.meta && g.px === '' && g.meta.key !== meta.key && $('p-' + g.meta.key)).map((g) => [g.meta, +$('p-' + g.meta.key).value]);
    startRun({ pz: run.pz, region: run.region, params: Object.assign({}, run.params0, { [meta.key]: v }), seed: run.seed, seedCount: run.seedCount,
      orders0: run.orders0, autoplay: playing, quiet: `Starting setting: ${pgLabel(meta)} ${fmtParam(meta, v)}.` });
    queued.forEach(([m, x]) => setSlider(m.key, m.steps[x]));
    if (document.activeElement !== a) focusEl(a);
  }
  // The day-0 country orders in force (the last of each country and kind).
  function orders0Net() {
    const m = new Map();
    (run && run.orders0 || []).forEach((o) => m.set(o.key + o.kind, o));
    return [...m.values()].filter((o) => o.v === 'closed');
  }
  function note0() {
    const o = orders0Net().map((x) => `${nameIn(world.indexOf(x.key))} ${x.kind === 'air' ? (pg() ? 'grounds most flights' : 'grounds flights') : 'seals its borders'}`);
    return (pg() ? T('resp.note0') : 'Day 0: changes here are starting settings. Replay and the scenario code keep them.') +
      (o.length ? ` Day-0 orders: ${o.join('; ')}. Replay keeps them; the scenario code does not.` : '');
  }
  function syncReady() {
    const c = $('ready-cue'), on = readyShown();
    if (!c) return;
    setHidden(c, !on);
    setHidden($('resp-ready'), !on);
    if (on !== c._on) { c._on = on; syncResponseState(); respFold(); syncRunLabel(); }
    if (!on) return;
    // (SK1-14, RA-G1R4-4: named from 700 px; Set's and Adjust's descriptions are named at every width)
    const n = lvNames(run.params0);
    setText($('rc-lv'), `World response at the start: ${isPhone() ? lvLine(run.params0) : n}`);
    setText($('rc-names'), n);
    $('rc-set').ariaHasPopup = isDesktop() ? null : 'dialog';
  }
  const lvLine = (p) => respMeta().map((m) => fmtParam(m, p[m.key])).join(' · ');
  const lvNames = (p) => respMeta().map((m) => `${pgLabel(m)} ${fmtParam(m, p[m.key])}`).join(' · ');
  // The form takes this run's outbreak and starting levels (Set, and Ready's exercise link).
  function fromRun(src) { adoptRunSetup(); setup.seed = run.seed; carry(src || 'run'); }
  // Set: on a desktop the rail's World response unfolds in place at its first lever; narrower, New outbreak opens for this
  // run at its first lever.
  function rcSet() {
    if (!ready()) return;
    if (isDesktop()) { respOpen(); return; }
    suViaSet = true;
    fromRun('this');
    openSetup($('rc-set'), () => $('rp-surveillance'));
  }
  // ZM-4 (D10): from 700 px, with a country open, World response is one line, "World response: ×1 · … [Adjust]"; Adjust
  // (or Set) opens it in place until the panel closes.
  let respAdj = false, suSheet = null, suViaSet = false;
  function respFold() {
    const f = !!sim && !isPhone() && !$('country').hidden && !respAdj;
    $('response').classList.toggle('is-folded', f);
    if (!f) return;
    setText($('rb-lv'), `${readyShown() ? 'Ready · day 0 · ' : ''}World response: ${lvLine(sim.params)}`);
    setText($('rb-names'), lvNames(sim.params));
  }
  function respOpen() {
    const s = $('response-sliders');
    respAdj = !$('country').hidden;
    respFold();
    focusEl(s.querySelector('input'));
    s.scrollIntoView({ block: 'nearest' });
  }
  // ZM-3: outside the demo the quick start opens New outbreak (a dialog), and is not the panel's primary action.
  function cpKind() {
    const b = $('cp-start');
    b.classList.toggle('primary', demoMode);
    b.ariaHasPopup = demoMode ? null : 'dialog';
  }
  // The run label (plan 2.1 A): which of the five is on screen, outside the demo notice; hidden while the banner shows.
  function syncRunLabel() {
    const el = $('run-label');
    if (!el || !run) return;
    const show = !ex.lock && (!run.demo || $('demo-banner').hidden);
    setHidden(el, !show);
    if (!show) return;
    const P = isPgParams(run.params0), id = P ? PGE.presetOf(run.params0) : ZSim.strainOf(run.params0), k = P ? PGE.PRESET_ORDER.indexOf(id) : 0;
    let a, b;
    if (!P) { const c = !ZSim.PRESETS[id]; a = `Simulation 1 of 5: Zombie outbreak (fictional)${c ? ', custom strain' : ''}`; b = `1 of 5: Zombie (fictional)${c ? ', custom' : ''}`; }
    else if (k >= 0) { b = `${k + 2} of 5: ${PGE.PRESETS[id].label}`; a = 'Simulation ' + b; }
    else { a = 'Disease outbreak, custom settings'; b = 'Custom disease'; }
    // (SK1-12: in Ready it says to press Play, which a code link's first view may not show)
    const rd = readyShown();
    setText($('rl-long'), rd ? W('run.labelReady', { sim: a }) : P ? T('run.label', { sim: a }) : a);
    setText($('rl-short'), rd ? W('run.labelReadyShort', { sim: b }) : P ? T('run.labelShort', { sim: b }) : b);
  }
  // The drawer's parts, made from the markup's controls (ids kept): 1 where and when, 2 the chooser, 3 World response at
  // the start, 4 Fog of war (left column 1-2, right 3-4 from 700 px), 5 seed and code, 6 the folded settings, the footer.
  function suInit() {
    const d = $('setup'), head = d.querySelector('.panel-head');
    $('setup-close').before(hel('span', { id: 'su-paused', hidden: true }, 'Your run is paused'));
    const cols = hel('div', { id: 'su-cols' }), L = hel('div', { class: 'su-col' }, null, cols), R = hel('div', { class: 'su-col' }, null, cols);
    head.after(cols);
    const w = hel('div', { id: 'su-where' }, null, L), pzRow = $('pz-select').parentNode;
    w.append(pzRow);
    // (a phone: patient zero and a button for the rest, which shows Random, "Start in" and Start month in place)
    $('pz-random').before(hel('button', { id: 'su-more', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'su-when' }));
    hel('span', { id: 'su-mt' }, null, $('su-more'));
    const when = hel('div', { id: 'su-when' }, null, w);
    hel('div', { class: 'su-two' }, null, when).append($('setup-region-row'), $('month-select').parentNode);
    hel('p', { id: 'su-hint', class: 'help' }, null, $('month-select').parentNode);   // (RI-G5R0-1: in Start month's row)
    $('month-select').setAttribute('aria-describedby', 'su-hint');
    $('su-more').addEventListener('click', () => setAttr($('su-more'), 'aria-expanded', w.classList.toggle('is-open')));
    const ch = hel('div', { id: 'su-chooser', role: 'group', 'aria-labelledby': 'su-ch-h' }, null, L);
    const chh = hel('div', { class: 'su-rhead' }, null, ch);
    hel('h3', { id: 'su-ch-h', class: 'su-h' }, 'Simulation: choose 1 of 5', chh);
    hel('button', { id: 'su-dsc', type: 'button', class: 'link', hidden: true }, 'Description', chh).addEventListener('click', () => { setup.desc = !setup.desc; suDesc(); });
    ch.append($('outbreak-group'), $('preset-group'));
    $('outbreak-group').querySelector('input[value="zombie"]').setAttribute('aria-label', 'Zombie outbreak (fictional), simulation 1 of 5');
    hel('p', { id: 'su-sdesc', class: 'preset-blurb' }, null, ch);
    const cu = hel('div', { id: 'su-custom', hidden: true }, null, ch);
    hel('span', null, 'Custom: you changed the settings below', cu);
    hel('button', { id: 'su-back', type: 'button' }, null, cu).addEventListener('click', suBack);
    const r = hel('div', { id: 'su-resp', role: 'group', 'aria-labelledby': 'su-r-h' }, null, R), rh = hel('div', { class: 'su-rhead' }, null, r);
    hel('h3', { id: 'su-r-h', class: 'su-h' }, 'World response at the start', rh);
    hel('button', { id: 'su-reset', type: 'button', 'aria-label': 'Reset to defaults' }, 'Reset', rh).addEventListener('click', suReset);
    hel('p', { id: 'su-source', class: 'help', role: 'status' }, null, r);
    hel('div', { id: 'su-levers' }, null, r);
    R.append($('setup-fog-row'));
    hel('p', { class: 'help su-fognote' }, 'Also switches the view of the run on screen.', $('setup-fog-row'));
    const adj = hel('details', { id: 'su-adjust', class: 'su-fold' });
    hel('summary', null, 'Adjust strain settings', adj);
    $('code-status').after(adj);
    adj.append($('strain-card'), $('strain-sliders'), $('strain-advanced'));
    if (PGE) {
      const pgs = $('pg-setup');
      // (the stamp: the chooser's own, over the four; the disease block keeps package 11's, above its fold, U11-6)
      const stamp = pgs.querySelector('.pg-stamp-line');
      ch.append(stamp.cloneNode(true), $('pg-preset-group'));
      $('pg-preset-group').querySelector('legend').textContent = 'Disease outbreak (illustrative): 4 diseases';
      r.append($('pg-orders'));
      const why = hel('details', { id: 'su-why', class: 'su-fold' }, null, r);
      hel('summary', null, 'Why this level?', why);
      why.append($('pg-orders-note'));
      const ul = hel('ul', { class: 'help su-means' }, null, why);
      PGM.orders.steps.forEach((v) => hel('li', null, pgSliderHelp(PGM.orders, v), ul));
      const ab = hel('details', { id: 'su-about', class: 'su-fold' }), body = hel('div', { id: 'su-about-body' }, null, ab);
      ab.prepend(hel('summary', null, 'About this disease and its settings'));
      body.append(...pgs.childNodes);
      pgs.append(stamp, ab);
      adj.after(pgs);
    }
    // (the chooser's legends stay as its groups' names, visually hidden: the heading and the stamp name them on screen)
    ch.querySelectorAll('legend').forEach((l) => l.classList.add('sr-only'));
    r.insertBefore(hel('p', { id: 'su-use', class: 'help', hidden: true }), PGE ? $('su-why') : null).appendChild(hel('button', { type: 'button', class: 'link' })).addEventListener('click', suUse);
    r.insertBefore(hel('p', { id: 'su-fixed', class: 'help' }, 'Applies from day 0. You can still change every lever during the run.'), PGE ? $('su-why') : null);
    $('btn-start').before(hel('p', { id: 'su-foot', class: 'help' }));
    $('btn-start').setAttribute('aria-describedby', 'su-foot');
    // a phone: a tap on the checked card shows or hides the descriptions
    d.querySelectorAll('.preset').forEach((lab) => lab.addEventListener('click', (e) => {
      const i = lab.querySelector('input');
      if (e.target !== i && i.checked && isPhone()) { setup.desc = !setup.desc; suDesc(); }
    }));
    onMQ(MQ.phone, () => { suPlace(); suDesc(); respFold(); syncReady(); if (!$('setup').hidden) suSync(); });
    // the run label, outside the demo notice; the banner's button; Ready's cue under the transport and the panel's kicker
    const rl = hel('div', { id: 'run-label', role: 'region', 'aria-label': 'Simulation', hidden: true });
    $('demo-note').after(rl);
    hel('span', { id: 'rl-long', class: 'rl-long' }, null, rl);
    hel('span', { id: 'rl-short', class: 'rl-short' }, null, rl);
    hel('button', { id: 'rl-all', type: 'button', class: 'link', 'aria-haspopup': 'dialog' }, 'All five', rl).addEventListener('click', () => openSetup($('rl-all'), suChecked));
    $('demo-choose').ariaHasPopup = 'dialog';
    $('demo-choose').addEventListener('click', () => openSetup($('demo-choose'), suChecked));
    const rc = hel('p', { id: 'ready-cue', hidden: true });
    $('transport-slot').after(rc);
    new ResizeObserver(padSheet).observe($('country'));
    new ResizeObserver(padSheet).observe($('endcard'));   // (plan 5.4, stage 7: the card's height changes with the reveal and the true map's strip)
    // (plan 5.4, stage 7: the tiles' room is measured again when the tiles change size, a frame later so that nothing is
    // written inside the observer's own delivery, and once when the fonts are ready)
    new ResizeObserver(() => requestAnimationFrame(() => tileRoom(true))).observe($('tiles'));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => tileRoom(true));
    onMQ(MQ.phone, padSheet);
    hel('span', { id: 'rc-lv' }, null, rc);
    hel('span', { id: 'rc-names', class: 'sr-only', hidden: true }, null, rc);   // (RA-G5R0-8: read as the description only)
    hel('button', { id: 'rc-set', type: 'button', 'aria-describedby': 'rc-names' }, 'Set', rc).addEventListener('click', rcSet);
    $('resp-title').before(hel('p', { id: 'resp-ready', class: 'kicker', hidden: true }, 'Ready · day 0'));
    // (SK1-9: respPoint places it on the lever that changed)
    const rj = hel('button', { id: 'resp-jump', type: 'button', class: 'link', hidden: true }, W('resp.jump'), $('response'));
    rj.addEventListener('click', () => { focusEl($('resp-result')); $('resp-result').scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); });
    window.addEventListener('scroll', () => { if (!rj.hidden) respPoint(); }, { passive: true });
    // ZM-4's folded bar; RS-3's pause button in the phone sheet's head; RS-5's cover outside the drawer (a click there only
    // closes it)
    const rb = hel('p', { id: 'resp-bar' });
    $('response').prepend(rb);
    hel('span', { id: 'rb-lv' }, null, rb);
    hel('span', { id: 'rb-names', class: 'sr-only', hidden: true }, null, rb);
    hel('button', { id: 'rb-adj', type: 'button', class: 'link', 'aria-describedby': 'rb-names' }, 'Adjust', rb).addEventListener('click', respOpen);
    $('cp-close').before(hel('button', { id: 'cp-pause', type: 'button' }));
    $('cp-pause').addEventListener('click', () => $('btn-play').click());
    d.after(hel('div', { id: 'su-cover' }));   // (empty: nothing to hide from assistive technology)
    $('su-cover').addEventListener('click', () => closeSetup(true));
  }
  function suLevers() {
    const box = $('su-levers');
    if (box._m === setup.mode) return;
    box._m = setup.mode;
    box.textContent = '';
    fMetas().forEach((m) => { if (m.key !== 'orders') box.appendChild(sliderRow(m, fLv()[m.key], suInput, null, 'r', true)); });
  }
  function suInput(m, v) { fLv()[m.key] = v; setup.src[setup.mode] = 'you'; setup.msg = ''; updateCode(); }
  // Reset (the defaults) and the link (the run's levels now) set every lever of the form's mode, then focus the first.
  function suSet(get, src, msg) {
    if (fPg()) setup.ordersSet = src !== 'def';
    fMetas().forEach((m) => { fLv()[m.key] = get(m.key); });
    setup.src[setup.mode] = src;
    setup.msg = { [setup.mode]: msg };
    updateCode();
    focusEl($('rp-surveillance'));
  }
  function suReset() { suSet(fDef, 'def', 'Reset to defaults.'); }
  function suUse() { suSet((k) => sim.params[k], 'you', ''); }
  function suBack() {
    if (fPg()) { const r = document.querySelector(`#pg-preset-options input[value="${setup.lastPg}"]`); r.checked = true; r.dispatchEvent(new Event('change')); }
    else applyPreset(setup.lastStrain);
    focusEl(suChecked());
  }
  // The form's mode: its folds, Stay-at-home and its "Why this level?", the month's hint (DM-10).
  function suMode(on) {
    if (!$('su-adjust')) return;
    setHidden($('su-adjust'), on);
    setHidden($('pg-orders'), !on);
    setHidden($('su-why'), !on);
    setText($('su-hint'), on ? T('setup.monthHint') : 'Sets the season the outbreak starts in.');
  }
  // Descriptions: the checked strain's under the chips, the checked disease's on its own card; a phone shows them on a tap.
  function suDesc() {
    const ph = isPhone(), show = !ph || setup.desc, s = ZSim.PRESETS[ZSim.strainOf(setup.strain)], sd = $('su-sdesc'), bt = $('su-dsc');
    let d = null;
    $('setup').querySelectorAll('.preset').forEach((c) => {
      const i = c.querySelector('input'), b = c.querySelector('.preset-blurb'), on = i.checked && !!c.closest('#pg-preset-options');
      setHidden(b, !(show && on));
      i.removeAttribute('aria-describedby');
      if (b.id) b.removeAttribute('id');
      if (on && i.value !== 'custom') { b.id = 'su-pdesc'; d = b; }
    });
    setText(sd, s ? s.blurb : '');
    setHidden(sd, fPg() || !show || !s);
    if (!fPg() && s) d = sd;
    setHidden(bt, !ph || !d);
    if (!d) return;
    setAttr(bt, 'aria-controls', d.id);
    setAttr(bt, 'aria-expanded', show);
    const i = d === sd ? document.querySelector('#preset-options input:checked') : d.parentNode.querySelector('input');
    if (show && i) i.setAttribute('aria-describedby', d.id);
  }
  // The checked disease's caveat: under the grid from 700 px, first in the disease's fold on a phone.
  function suPlace() {
    const c = $('pg-caveat'), b = $('su-about-body');
    if (!c || !b) return;
    if (isPhone()) { if (c.parentNode !== b) b.prepend(c); } else if (c.previousElementSibling !== $('pg-preset-group')) $('pg-preset-group').after(c);
  }
  function suSync() {
    if (!$('su-resp')) return;
    const P = fPg(), lv = fLv(), own = ownRun();
    suLevers();
    let dif = false;
    fMetas().forEach((m) => {
      const px = m.key === 'orders' ? 's' : 'r', inp = $(px + 'p-' + m.key), d = fDef(m.key);
      if (!inp) return;
      setSlider(m.key, lv[m.key], px);
      const ch = stepIndex(m, lv[m.key]) !== stepIndex(m, d);
      dif = dif || ch;
      inp.closest('.slider-row').classList.toggle('is-changed', ch);
      if (ch) setAttr(inp, 'aria-valuetext', `${fmtParam(m, lv[m.key], true)}, changed from the default ${fmtParam(m, d, true)}`);
    });
    setDisabled($('su-reset'), !dif);
    const sk = setup.src[setup.mode];
    setText($('su-source'), setup.msg[setup.mode] || (sk === 'this' ? W('setup.srcThis') : SRC[sk]));
    // the run on screen changed its levels after day 0: offer them
    const rm = own && isPgParams(sim.params) === P ? respMeta() : [];
    const use = rm.some((m) => sim.params[m.key] !== run.params0[m.key]) && rm.some((m) => sim.params[m.key] !== lv[m.key]);
    setHidden($('su-use'), !use);
    if (use) setText($('su-use').firstChild, run.fromDemo ? `Use the levels you set on day ${run.setDay} (${lvList(rm, sim.params, (k) => run.params0[k])})` : `Use your run's levels on day ${run.setDay} instead`);
    const pa = own && !sim.outcome;
    setHidden($('su-paused'), !pa);
    if (pa) $('setup').setAttribute('aria-describedby', 'su-paused'); else $('setup').removeAttribute('aria-describedby');
    // (SK1-7: Set's Start drops the run's day-0 orders, and says which; SK1-8: a phone keeps it to one line)
    const o0 = own && sim.day === 0 ? orders0Net() : [], n0 = o0.length, ph = isPhone(), cnt = `${n0} day-0 order${n0 > 1 ? 's' : ''}`, on = n0 === 1 ? orderOf(o0[0].key, o0[0].kind) : cnt;
    const drop = suViaSet && n0 ? ` Drops ${ph && on.length > 30 ? cnt : on}.` : '';
    setText($('su-foot'), P && $('btn-start').disabled ? $('pg-check').textContent : ph && n0 ? (drop ? `Replaces your run.${drop}` : `Replaces your run (${cnt})`) : `Opens ready at day 0. ${!own ? 'Replaces the demo.' : n0 ? `Replaces your run (day 0, ${cnt}).${drop}` : `Replaces your run (day ${sim.day}).`}`);
    const cus = P ? !PGE.PRESETS[PGE.presetOf(setup.dis)] : !ZSim.PRESETS[ZSim.strainOf(setup.strain)];
    setHidden($('su-custom'), !cus);
    if (cus) setText($('su-back'), `Back to ${(P ? PGE.PRESETS[setup.lastPg] : ZSim.PRESETS[setup.lastStrain]).label}`);
    const i = world.indexOf(setup.pz);
    const mt = MONTHS[setup.month - 1] + (isSplit(i) ? ' · ' + rName(rFirstOf(i) + setup.region) : '');
    // (RI-G5R0-2: the month alone, whole on a phone; the place is in the name. RA-G5R1-3: no title, which would say the place again)
    setText($('su-mt'), MONTHS[setup.month - 1]);
    // (G1-RI-R3-7, RA-G1R3-4: its name starts with the value it shows, then says what it opens)
    setAttr($('su-more'), 'aria-label', `${mt}: more where and when settings`);
    suDesc();
  }

  /* ================
   * 19. End card
   * ================ */
  // (plan 5.4, acceptance's first step, F3, with its fix rounds 1 and 2; acceptance's second step, D2 and D3) The futures panel takes the
  // focus, a named region focusable while it holds the focus: its one button is disabled while its futures run, and a disabled control's
  // focus falls to the page's body. A blur while the window itself has lost the focus, another app or tab in front, keeps the tabindex, so
  // that the browser gives the panel its focus back on the return; when such a blur was ignored, the window's next focus gives up the
  // tabindex and the listener if the focus is no longer on the panel, since a script may move it while the window is away (one listener,
  // run once); any other blur removes them.
  function oddsHold() { const h = $('odds'), back = () => { if (document.activeElement !== h) off(); }, off = () => { if (!document.hasFocus()) { addEventListener('focus', back, { once: true }); return; } h.removeAttribute('tabindex'); h.removeEventListener('blur', off); }; h.setAttribute('tabindex', '-1'); focusEl(h); h.addEventListener('blur', off); }
  // (plan 5.4, acceptance's second step, D2, fix round 1) Whether the scroll to the futures' panel leaves `b` not wholly in the view or not
  // shown (P12_OBSCURED's test: its centre or a corner 2 px in takes the pointer), read where that scroll's own target puts it: the same call,
  // made at once and undone in this task before any frame, so that the page does not move and the focus does not wait for the scroll.
  function oddsAway(b) {
    const x = scrollX, y = scrollY;
    try { $('odds').scrollIntoView({ block: 'nearest', behavior: 'instant' }); } catch (e) { /* ignore */ }
    const r = b.getBoundingClientRect(), w = r.width - 4, h = r.height - 4;
    const seen = r.top >= -0.5 && r.left >= -0.5 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5 && [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]].some(([i, j]) => { const e = document.elementFromPoint(r.left + 2 + i * w, r.top + 2 + j * h); return !!e && (e === b || b.contains(e) || e.contains(b)); });
    scrollTo({ left: x, top: y, behavior: 'instant' });
    return !seen;
  }
  function initEndcard() {
    $('ec-replay').addEventListener('click', () => keepFocus(replay));
    $('ec-replay').title = 'Replay from day 0 with the same seed and starting settings (changes after day 0 are not kept)';
    $('ec-new').addEventListener('click', () => {
      if (run && run.demo) { closeEndcard(false); openSetup($('btn-setup')); }
      else keepFocus(newSeed);
    });
    $('ec-odds').addEventListener('click', () => {
      // (plan 5.4, acceptance's first step: on a phone the card closes as the keyboard's 'away' close does, the pill floating, and the
      // focus goes to the panel the button opens, a named region, focusable while it holds the focus: the panel's one button is disabled
      // while its futures run, and a disabled control's focus falls to the page's body)
      const b = $('ec-odds'), had = document.activeElement === b, ph = isPhone() && !$('endcard').hidden;
      if (ph) closeEndcard('away');
      runOdds();
      // (plan 5.4, acceptance's second step, D2, fix round 1: from 700 px oddsHold acts only when the button had the focus and oddsAway finds
      // that the scroll to the panel takes the button out of the view or covers it; otherwise the focus stays on the button, as on the page
      // before the step. The card stays open, and the futures and the scroll are unchanged)
      const away = had && !isPhone() && oddsAway(b);
      try { $('odds').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ }
      if (ph || away) oddsHold();
    });
    $('ec-close').addEventListener('click', () => closeEndcard(true));
    $('ec-title').setAttribute('tabindex', '-1');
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
    $('final-pill').addEventListener('click', () => {
      const ec = $('endcard');
      if (ec.hidden) showEndcard($('final-pill'));
      setHidden($('final-pill'), true);
      try { ec.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ }
      focusEl($('ec-title'));
      // (plan 5.4, stage 7, fix round 1: in a phone's true-map strip neither the title nor × is rendered, so the focus goes to the
      // strip's first control, and the card comes back with the focus inside it, as in every other state)
      if (!focusable($('ec-close')) && focusable($('ec-reveal-map'))) focusEl($('ec-reveal-map'));
    });
    // The pill goes away once the end card has been scrolled into view.
    window.addEventListener('scroll', () => { if (!$('final-pill').hidden) showFinalPill(); }, { passive: true });
  }
  function onOutcome() {
    // An exercise ends on its outcome day with the reveal, never the end card (package 10).
    if (ex.lock) { pause(); exArrive(); return; }
    pause();
    bodyClass('is-ended', true);
    updateTransport();
    // A keyboard step still settling on a response slider is dropped: show the run's real values.
    syncResponseSliders();
    syncResponseState();
    if (oddsLast) setOddsFigure(oddsLast);   // "…, like this one" now that this run has its ending
    // Final edition: flush the throttled panels so they show the last day now.
    boardT(true);
    panelT(true);
    if (tableOn) tableT(true);
    updateMapAria();
    // Fog of war: the end reveals the truth on the timeline (areas, ghost lines) and the response result.
    fogSyncControls();
    if (fogActive()) { drawAreas(); drawGhosts(); placeEndLabels(); }
    renderRespResult();
    if (endShownFor === sim) return;
    endShownFor = sim;
    const lost = focusLost();
    showEndcard();
    // Off phone the card may open off screen: the "Final edition" pill points to it. When nothing
    // had focus, the pill takes it, so the keyboard is one key away from the result.
    if (lost && !isPhone() && !$('final-pill').hidden) focusEl($('final-pill'));
  }
  // The longest-standing holdout: the earliest-reached country that has not fallen. Never patient
  // zero (the engine excludes it; this guards older summaries the same way).
  function holdoutOf(s, pzKey) {
    if (s.holdout && s.holdout.key !== pzKey) return s.holdout;
    const st = sim.state;
    let best = null;
    for (let i = 0; i < N; i++) {
      if (!world.inhabited[i] || keyOf(i) === pzKey || pop0[i] < 1e6) continue;
      const fd = st.firstDay[i];
      if (fd < 0 || st.status[i] === ST.FALLEN) continue;
      if (!best || fd < best.firstDay) best = { key: keyOf(i), firstDay: fd };
    }
    return best;
  }
  // Contained runs: the last country to declare itself zombie-free (the day its dispatch says so).
  // When several clear together on the run's last day, the one whose infection lasted longest.
  function lastToClear(o) {
    let day = -1;
    const cand = [];
    for (const e of sim.events) {
      if ((e.type !== 'cleared' && e.type !== 'fizzled') || !e.key || e.day > o.day) continue;
      if (e.day > day) { day = e.day; cand.length = 0; }
      if (e.day === day) cand.push(world.indexOf(e.key));
    }
    if (!cand.length) return null;
    const h = sim.hist;
    const lastCase = (i) => {
      if (!h || !h.E || !h.Z || i < 0) return -1;
      for (let d = day; d >= 0; d--) if (h.E[d * N + i] + h.Z[d * N + i] >= 0.5) return d;
      return -1;
    };
    let best = cand[0], bd = lastCase(best);
    for (let k = 1; k < cand.length; k++) {
      const i = cand[k], d = lastCase(i);
      if (d > bd || (d === bd && pop0[i] > pop0[best])) { best = i; bd = d; }
    }
    return { i: best, day };
  }
  function endTitle(o) {
    const s = o.summary || {};
    // (package 11: the engine's own words, Contained only when people ever infected stay within CONTAINED_FRAC of the world)
    if (pg()) return T(o.type === 'fell' ? 'ec.title.fell' : o.type !== 'contained' ? 'ec.title.night' : s.pathogen && s.pathogen.everInfected <= PGK.CONTAINED_FRAC * world.W0 ? 'ec.title.contained' : 'ec.title.big', { day: o.day });
    if (o.type === 'fell') return `The world fell. Day ${o.day}.`;
    if (o.type === 'contained') return s.humansLeftFrac > 0.99 ? `Contained. Day ${o.day}.` : `The dead are gone. Day ${o.day}.`;
    return `The long night. Day ${o.day}.`;
  }
  // Package 14 (DM-2): the end card's outcome as a category, by endTitle's rule: 0 the world fell (disease: the run stopped),
  // 1 the long night (still spreading at day 730), 2 the dead are gone (the epidemic over), 3 contained.
  function endCat(o, P) {
    const t = o ? o.type : 'survived', s = (o && o.summary) || {};
    return t === 'fell' ? 0 : t !== 'contained' ? 1 : (P ? s.pathogen && s.pathogen.everInfected <= PGK.CONTAINED_FRAC * world.W0 : s.humansLeftFrac > 0.99) ? 3 : 2;
  }
  // Humans (S+E1+E2, plus hiders) in the inhabited countries that have not fallen, from the final state. The
  // summary's world total stands in if the state has no status array.
  function standingHumans(s) {
    const st = sim.state;
    if (!st || !st.status) return s.humansLeft || 0;
    const R = st.R;
    let h = 0;
    for (let i = 0; i < N; i++) {
      if (!world.inhabited[i] || st.status[i] === ST.FALLEN) continue;
      h += st.S[i] + st.E1[i] + st.E2[i] + (R ? +R[i] || 0 : 0);
    }
    return h;
  }
  // Package 11: a pathogen run's end card: its sub-line, and peak ill, people ever infected, deaths, the countries reached,
  // the hardest hit (deaths per 100,000 among countries of 1M+), the peak in hospital and the last to clear; the stamp.
  function endcardPg(o, s, pzI) {
    const P = s.pathogen || {}, W0 = world.W0, H = sim.history, d = o.day, inhab = s.inhabited || world.inhabitedCount;
    // (R-T round 5, SHOULD: a peak on the run's last day is the highest so far, still rising at the end)
    const now = H.bitten[d] + H.zombies[d], never = Math.max(0, W0 - (P.everInfected || 0)), at = (n, day) => T(day === d ? 'ec.atDayRising' : 'ec.atDay', { n: fmtCount(n), day });
    let sub;
    if (o.type !== 'contained') sub = T(o.type === 'fell' ? 'ec.sub.fell' : 'ec.sub.night', { active: cap1(fmtPop(now)), humans: fmtPop(never) }); // (fell: the world-falls rule stopped it)
    else if (P.everInfected > PGK.CONTAINED_FRAC * W0) sub = T('ec.sub.big', { day: d, deaths: fmtPop(s.dead) });
    else if (s.countriesReached === 1) sub = T('ec.sub.never', { country: nameIn(pzI) });
    else sub = T('ec.sub.contained', { n: s.countriesReached, deaths: fmtPop(s.dead) });
    if (o.type === 'survived') sub += ' ' + T('ec.limit');   // (package 14, DM-6)
    let hard = -1, hx = 0;
    const st = sim.state;
    for (let i = 0; i < N; i++) {
      if (!world.inhabited[i] || pop0[i] < BOARD_MIN_POP) continue;
      const x = (st.C[i] + st.X[i]) / pop0[i];
      if (x > hx) { hx = x; hard = i; }
    }
    const rows = [
      [T('ec.peak'), P.peakIll > 0 ? at(P.peakIll, P.peakIllDay) : T('ec.none')],
      [T('ec.lost'), T('ec.share', { n: fmtCount(P.everInfected || 0), pct: fmtPct((P.everInfected || 0) / W0) })],
      [T('ec.deaths'), fmtCount(s.dead)],
      // (R-T step 9, round 4: the rule in the value, so the label fits its nowrap column)
      [T('ec.hospital'), P.peakHospital > 0 ? T(P.peakHospitalDay === d ? 'ec.atDayBedsRising' : 'ec.atDayBeds', { n: fmtCount(P.peakHospital), day: P.peakHospitalDay }) : T('ec.none')],
      [T('ec.countries'), T('ec.reached', { n: s.countriesReached, total: inhab })],
      // (package 14, DM-7: a rate that rounds to 0 reads "<1 death per 100,000")
      [T('ec.fastest'), hard < 0 ? T('ec.none') : (hx = (+(hx * 1e5).toPrecision(3)).toLocaleString('en-US')) === '0' ? T('ec.hardestLow', { country: nameStart(hard) }) : T('ec.hardest', { country: nameStart(hard), x: hx })],
    ];
    if (o.type === 'contained') { const lc = lastToClear(o); rows.push(['Last to clear', lc && lc.i >= 0 ? `${nameStart(lc.i)}, on day ${lc.day}` : 'None']); }
    return { sub, rows, note: pgTotals(sim.params, true) };
  }
  function showEndcard(trigger, first) {
    const o = sim && sim.outcome;
    if (!o) return;
    endClosed = false;
    const s = o.summary || {};
    const pzKey = s.patientZero || run.pz, pzI = world.indexOf(pzKey);
    const hold = holdoutOf(s, pzKey), holdI = hold ? world.indexOf(hold.key) : -1;
    const inhab = s.inhabited || world.inhabitedCount, fallen = s.countriesFallen || 0;
    // The world-falls rule's set: the countries drawn as shapes (realism package 3, SPEC §2.10).
    const fallenRule = s.countriesFallenRule != null ? s.countriesFallenRule : fallen;
    const rc = s.ruleCount || ruleCount(), smallFallen = Math.max(0, fallen - fallenRule);
    const title = endTitle(o), E = pg() ? endcardPg(o, s, pzI) : null;
    let sub;
    if (E) sub = E.sub;
    else if (o.type === 'fell') {
      // Say which rule ended it: half the countries on the map gone, or fewer than one person in ten left.
      const standing = Math.max(0, inhab - fallen);
      if ((s.humansLeftFrac || 0) < worldFallHumans()) {
        sub = `Fewer than one in ten people are left: ${fmtPop(s.humansLeft)} still hold out.`;
      } else {
        // "In N countries" counts the people of every country still standing (small ones too): since realism
        // package 2 a fallen country keeps its survivors in hiding, which the world total (s.humansLeft) includes.
        // Both counts on one basis: the standing countries, and how many of them are on the map (rc − fallenRule).
        const standMap = Math.max(0, rc - fallenRule);
        sub = `Half the countries on the map (${fallenRule} of ${rc}) are gone. ${cap1(fmtPop(standingHumans(s)))} people still hold out in ${standing} ${standing === 1 ? 'country' : 'countries'}` +
          (standing > standMap ? ` (${standMap} of them on the map).` : '.');
      }
      if (holdI >= 0) sub += ` ${nameStart(holdI)} has held out longest.`;
    } else if (o.type === 'contained') {
      if (s.humansLeftFrac > 0.99) {
        if (s.countriesReached === 1) {
          sub = `The outbreak never left ${nameIn(pzI)}.`;
          if (ZSim.strainOf(run.params0) === 'shambler') sub += ' Shamblers rarely escape a well-defended country: try a Sprinter or a Lurker.';
        } else sub = `${s.countriesReached} countries hit, ${fmtPop(s.dead)} dead.`;
      } else {
        sub = `The last zombie fell on day ${o.day}, at a cost of ${fmtPop(s.dead)} lives.`;
      }
    } else {
      sub = `${cap1(fmtPop(s.humansLeft))} humans hold the line against ${fmtPop(s.zombiesNow)} undead.`;
    }
    setText($('ec-kicker'), `Final edition · Day ${o.day}`);
    setText($('ec-title'), title);
    setText($('ec-sub'), sub);
    const lost = Math.max(0, (s.humansStart || world.W0) - (s.humansLeft || 0));
    const ff = s.fastestFall, ffI = ff ? world.indexOf(ff.key) : -1;
    // A "holdout" means nothing once the infection is gone: a contained run names the country where
    // it lasted longest instead.
    let lastRow;
    if (o.type === 'contained') {
      const lc = lastToClear(o);
      lastRow = ['Last to clear', lc && lc.i >= 0 ? `${nameStart(lc.i)}, on day ${lc.day}` : 'None'];
    } else {
      lastRow = ['Toughest holdout', holdI >= 0 ? `${nameStart(holdI)}, reached on day ${hold.firstDay}` : 'None'];
    }
    const rows = [
      ['Peak zombies', s.zombiesPeak > 0 ? `${fmtCount(s.zombiesPeak)} on day ${s.zombiesPeakDay}` : 'None'],
      ['Humans lost', `${fmtCount(lost)} (${fmtPct(1 - (s.humansLeftFrac || 0))})`],
    ];
    // Survivors in hiding at the end (counted among the humans left), when anyone still hides.
    if (+s.hidden >= 0.5) rows.push(['In hiding', fmtCount(s.hidden)]);
    rows.push(
      ['Countries fallen', pointCount ? `${fallenRule} of the ${rc} on the map, and ${smallFallen} of ${pointCount} small countries` : `${fallen} of ${inhab}`],
      ['Fastest fall', ffI >= 0 ? `${nameStart(ffI)}: ${ff.days} ${ff.days === 1 ? 'day' : 'days'} from first case` : 'No country fell'],
      lastRow,
    );
    // Package 4: the region holding out best in a big country that is losing ground ("Last stand: {Region}, {Country}
    // ({open}% in the open)"), when there is one. It is region text (data-regional).
    const ls = s.lastStand;
    // (package 14, ZM-13: "in the open" explained in a line of its own, a second value under the row)
    if (ls && ls.region >= 0 && regOn() && !E) rows.push(['Last stand', `${rNameStart(ls.region)}, ${nameOf(rCountryOf(ls.region))} (${fmtPct(clamp01(+ls.openFrac || 0), 0)} in the open)`, true,
      'In the open: the share of its people neither hiding, turned nor dead.']);
    setHTML($('ec-stats'), (E ? E.rows : rows).map(([k, v, reg, x]) => `<div${reg ? ' data-regional' : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd>${x ? `<dd class="ec-why">${esc(x)}</dd>` : ''}</div>`).join(''));
    // Package 11 (R-T step 9, round 3): under a disease run's totals, that they are the model's (and the preset's caveat)
    let en = $('ec-pg-note');
    if (!en && E) { en = hel('p', { id: 'ec-pg-note', class: 'pg-caveat' }); $('ec-stats').after(en); }
    if (en) { setText(en, E ? E.note : ''); setHidden(en, !E); }
    // Package 11: the framing stamp closes a pathogen run's card.
    const es = E ? pgStampEl('ec-stamp', $('endcard'), $('endcard').querySelector('.actions')) : $('ec-stamp');
    if (es) setHidden(es, !E);
    const chain = s.chain || [];
    const lastI = chain.length ? world.indexOf(chain[chain.length - 1].key) : -1;
    setText($('ec-chain-title'), chain.length > 1 && lastI >= 0 ? `Last country reached: ${nameOf(lastI)}` : chain.length ? 'Where it began' : '');
    setHTML($('ec-chain'), chain.map((c, k) => chainStepHTML(c.key, c.day, stepGlyph(typeof c.via === 'number' ? VIA[c.via] : c.via, k), 'link')).join(''));
    setText($('ec-new'), run && run.demo ? 'Start your own' : 'New seed');
    renderReveal();
    const ec = $('endcard');
    const wasHidden = ec.hidden;
    if (isPhone() && !$('country').hidden) closePanel(false);
    ec.hidden = false;
    // (plan 5.4, acceptance's first step, fix round 2: on a phone a card shown again with no first control comes back at the top of its
    // own scroll, where its close button stands, so that the button that takes the focus is shown inside it: after Replay and the run's
    // next end, the country sheet's way back and the pill alike, since a hidden card keeps its scroll. Not in the true map's strip.)
    if (wasHidden && !first && isPhone() && focusable($('ec-close'))) ec.scrollTop = 0;
    if (wasHidden) sheetOpened(ec, trigger || null, first);
    showFinalPill();
  }
  // Fog of war (SPEC §5.9): when fog was on at any point of the run, the end card says what the reports missed, from
  // obs.reveal() on the outcome day: official against true totals, the biggest gaps, the largest cover-up, the
  // countries hit that never reported, and those that stopped reporting (fallen or out of contact). While fog is on,
  // "Show the true map" switches the map to the truth for the rest of the run. On a phone, the top 3 gaps.
  const fogRatio = (x) => (x >= 10 ? Math.round(x).toLocaleString('en-US') : x.toFixed(1));
  // (package 14, FW-7: a country in the reveal is a button opening its panel; more than three names fold behind "Show which")
  const rvB = (i, nm) => `<button type="button" class="link rv-c" data-key="${keyOf(i)}">${esc(nm)}</button>`;
  // (RA-G2R1-3: each "Show which" has a name of its own)
  const rvList = (a, k) => { const b = a.map((i) => rvB(i, nameStart(i))).join(', '); return `<li class="rv-names">${a.length > 3 ? `<details><summary aria-label="${esc(W(k))}">Show which</summary>${b}</details>` : b}</li>`; };
  // (FW-9; plan 5.4, G2's rulings: the true-map toggle is a plain button with two labels, its on state a class)
  function rvMap(on) { const b = $('ec-reveal-map'); setClass(b, on ? 'on' : ''); setText(b, on ? 'Back to official figures' : 'Show the true map'); }
  // reveal()'s own tests on the truth, which is public at the end: [the countries hit that never reported, the frozen ones]
  function rvNames(R) {
    const st = sim.state, E = R.day, v = fogCall((o) => o.view(E), null), gd = sim._govDown || [], out = [[], []];
    if (!v) return null;
    for (let i = 0; i < N; i++) {
      if (!world.inhabited[i]) continue;
      const a = st.announceDay[i], o = v.status[i];
      if (!(a >= 0 && a <= E)) { if (st.firstDay[i] >= 0 && st.firstDay[i] <= E) out[0].push(i); }
      else if (o === OST.NODATA || (o === OST.FALLEN && (st.fallDay[i] < E || gd[i] === 1))) out[1].push(i);
    }
    return out;
  }
  function renderReveal() {
    const box = $('ec-reveal'), btn = $('ec-reveal-map');
    const R = sim && sim.outcome && fog.everOn && fog.obs && fog.sim === sim ? fogCall((o) => o.reveal(), null) : null;
    // (package 14, FW-2 and ZM-13: the card opens with the reveal, its summary and the toggle under the headline, and the
    // card's own totals are headed "In truth"; #ec-sub, true figures too, stands under that heading, the node moved, its text as set)
    for (const id of ['ec-rv-sum', 'ec-truth']) setHidden($(id), !R);
    $(R ? 'ec-truth' : 'ec-title').after($('ec-sub'));
    if (!R) { setHidden(box, true); return; }
    const total = (k, a, b, ka, kb) => `<li class="rv-total"><span class="rv-k">${esc(k)}</span> <span class="rv-o">${esc(a)} ${ka}</span> · <span class="rv-t">${esc(b)} ${kb}</span></li>`;
    const W = R.world || {}, items = [];
    // (pathogen mode: the reported cases against the infections in truth, as the gaps below say)
    if (W.cases) items.push(total('Cases', fmtCount(W.cases[0]), fmtCount(W.cases[1]), 'reported', pg() ? T('rv.cases.truth') : 'in truth'));
    if (W.deaths) items.push(total(pg() ? T('rv.dead') : 'Dead', fmtCount(W.deaths[0]), fmtCount(W.deaths[1]), 'reported', 'in truth'));
    // (pathogen mode: no country falls)
    if (W.fallenRule && !pg()) items.push(total('Countries fallen', String(W.fallenRule[0]), String(W.fallenRule[1]), 'known', 'in truth'));
    // (FW-6: reported cases and dead that read the same say why)
    if (W.cases && W.deaths && W.deaths[0] >= 1 && fmtCount(W.cases[0]) === fmtCount(W.deaths[0])) items.push('<li class="rv-note">Every reported death is also counted as a case</li>');
    setText($('ec-rv-line'), W.cases ? rvSum(fmtCount(W.cases[0]), fmtCount(W.cases[1])) : '');
    const gaps = (R.gaps || []).slice(0, isPhone() ? 3 : 5);
    // (FW-12 and DM-14: disease mode states its definition once; every gap row in the zombie form, in two columns)
    if (pg() && gaps.length) items.push(`<li class="rv-def">${esc(T('rv.def'))}</li>`);
    for (const g of gaps) {
      const i = world.indexOf(g.key);
      if (i < 0) continue;
      const ratio = g.ratio == null ? '' : g.cases > g.victims ? (pg() ? T('rv.overImported') : 'over-reported') : `${fogRatio(g.ratio)}×`;
      const s = pg() ? T(g.ratio == null ? 'rv.firstOnly' : 'rv.gap', { country: '', a: fmtCount(g.cases), b: fmtCount(g.victims), ratio })
        : g.ratio == null ? `: only its first case reported, ${fmtCount(g.victims)} in truth`
          : `: ${fmtCount(g.cases)} reported, ${fmtCount(g.victims)} in truth (${ratio})`;
      items.push(`<li class="rv-gap"><span>${rvB(i, nameStart(i) + ':')}</span> <span>${esc(s.slice(2))}</span></li>`);
    }
    let big = null;
    for (const c of R.coverups || []) if (!big || c.victims > big.victims) big = c;
    const bi = big ? world.indexOf(big.key) : -1;
    // (FW-12: the disease item starts with its country, capitalised)
    if (bi >= 0) items.push(`<li class="rv-coverup">${esc(pg() ? T('rv.coverup', { country: '\u0001', b: fmtCount(big.victims), n: big.days })
      : `The cover-up in \u0001 hid ${fmtCount(big.victims)} victims for ${big.days} ${big.days === 1 ? 'day' : 'days'}`).replace('\u0001', rvB(bi, pg() ? nameStart(bi) : nameIn(bi)))}</li>`);
    const S = R.silent || {}, nm = rvNames(R);
    if (S.count > 0 && pg()) items.push(`<li class="rv-silent">${esc(T('rv.never', { n: S.count }) + (S.coveredUp > 0 ? T('rv.neverKnew', { k: S.coveredUp }) : ''))}</li>`);
    else if (S.count > 0) {
      items.push(`<li class="rv-silent">${esc(`${S.count} ${S.count === 1 ? 'country was' : 'countries were'} hit but never reported a case` +
        (S.coveredUp > 0 ? (S.count === 1 ? ' (it knew and kept quiet)' : ` (${S.coveredUp} of them knew and kept quiet)`) : '') + (S.fell > 0 ? (S.count === 1 ? '; it fell' : `; ${S.fell} of them fell`) : ''))}</li>`);
    }
    // (FW-7: after the end, the countries behind each count, by reveal()'s own tests on the truth; the counts alone if
    // those differ)
    if (S.count > 0 && nm && nm[0].length === S.count) items.push(rvList(nm[0], 'rv.whichNever'));
    const F = R.frozen || {};
    // obs.reveal().frozen: announced and not reporting on day E, whether the government fell or lost contact
    if (F.count > 0) items.push(`<li class="rv-frozen">${esc(`${F.count} ${F.count === 1 ? 'country stopped reporting: its government fell or lost contact' : 'countries stopped reporting: their governments fell or lost contact'}`)}</li>`);
    if (F.count > 0 && nm && nm[1].length === F.count) items.push(rvList(nm[1], 'rv.whichFrozen'));
    setHTML($('ec-reveal-list'), items.join(''));
    // (FW-8: how late the first reports came, over the countries that announced)
    const L = [];
    let lone = -1;
    for (let i = 0; i < N; i++) { const f = sim.state.firstDay[i], r = f >= 0 && announcedBy(i, R.day) && fogReports(i); if (r && r.pub.length) { L.push(r.pub[0] - f); lone = i; } }
    const m = L.length ? Math.round(pfMed(L)) : -1;
    const late = `${m} ${m === 1 ? 'day' : 'days'}`;
    setText($('ec-rv-late'), m < 0 ? '' : L.length === 1 ? rvLate(nameStart(lone), late) : `Countries first reported a median of ${late} after their first true case.`);
    // The true map is one press away while fog is on; Replay and New seed reset it.
    setHidden(btn, !fog.on && !fog.trueMap);
    rvMap(fog.trueMap);
    setHidden(box, false);
  }
  // Tablet (and short or scrolled desktops): the end card can open off screen. A pill points to it
  // instead of yanking the page: over the map while the map's top is on screen, otherwise floating
  // at the bottom of the window; its arrow says which way the card is.
  // (package 14, rcU3-2: after × or Esc on an ended run's card the pill stays, with no arrow, and brings the card back; a phone's
  // country sheet covers it)
  let endClosed = false;
  function showFinalPill() {
    const pill = $('final-pill'), ec = $('endcard');
    if (!pill) return;
    let dir = endClosed && ec.hidden && !(isPhone() && !$('country').hidden) ? 2 : 0;
    if (!ec.hidden && !isPhone() && !tableOn) {
      // Off screen = less than 100 px of it in view (a sliver of buttons at an edge is not "seen").
      const r = ec.getBoundingClientRect(), vh = window.innerHeight;
      const seen = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      if (seen < Math.min(100, r.height)) dir = r.top > 0 ? 1 : -1;
    }
    const hadFocus = document.activeElement === pill;
    setHidden(pill, !dir);
    if (!dir) {
      // Scrolled to the card while the pill had focus: focus follows to the card's title.
      if (hadFocus && !ec.hidden) focusEl($('ec-title'));
      return;
    }
    const mt = map.wrap.getBoundingClientRect().top;
    // (U1R-2, U3R-1: the closed card's pill, and any pill while the true map's banner shows, floats at the window's foot, off the
    // land the map's top centre holds and off the banner's way back)
    const float = dir > 1 || !$('true-banner').hidden || dir < 0 || mt < 0 || mt > window.innerHeight - 80 || tableOn;
    // The map's containers use size containment (a containing block even for position: fixed),
    // so the floating pill moves to the document body, and back into the map when it docks there again.
    const home = float ? document.body : map.wrap;
    if (pill.parentNode !== home) {
      home.appendChild(pill);
      if (hadFocus) focusEl(pill);
    }
    pill.classList.toggle('is-floating', float);
    setText(pill.querySelector('.pill-arrow') || pill, dir > 1 ? '' : dir > 0 ? '↓' : '↑');
  }
  function closeEndcard(restore) {
    const ec = $('endcard');
    setHidden($('final-pill'), true);
    endClosed = false;
    if (ec.hidden) return;
    const hadFocus = ec.contains(document.activeElement);
    ec.hidden = true;
    padSheet();   // (plan 5.4, stage 7: the card's room goes with it, before the focus returns)
    // (plan 5.4, stage 7: 'away' is the keyboard's focus leaving a phone's card: the pill stays as after ×, the way back is dropped
    // and the focus stays where it landed. Its callers test that the card is open first: the lines above would lose the pill.)
    if ((restore === true || restore === 'away') && sim && sim.outcome) { endClosed = true; showFinalPill(); }
    sheetClosed(ec, restore === 'away' ? false : restore, hadFocus);
  }

  /* ================
   * 20. Odds ("Was it luck?")
   * ================ */
  let oddsTok = 0;
  const oddsVerb = (i, n) => W((n === 1 ? 'odds.one' : 'odds.v') + i);   // (package 14, rcU2-2: a count of 1 takes the singular)
  // The last finished batch, each future's {outcome, humansLeftFrac} in seed order (read by the smoke test's paired
  // futures mode through ZedDebug.oddsResults; SPEC §7.7).
  let oddsRes = null;

  function initOdds() {
    // (plan 5.4, acceptance's second step, D3: when a press by key or by a pointer leaves this button disabled while its futures run, the
    // panel takes the focus that the button had, by oddsHold's rule, so that it does not fall to the page's body)
    // (acceptance's fix round 1, U2A-1: from 700 px the panel then comes into view by the least scroll, where it fits the view)
    $('odds-run').addEventListener('click', () => { const b = $('odds-run'), had = document.activeElement === b; runOdds(); if (had && b.disabled) { oddsHold(); const h = $('odds'); if (!isPhone() && h.offsetHeight <= innerHeight) { try { h.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ } } } });
    // (package 14: the result's "Check against luck" and a pressed check's Cancel)
    $('resp-check').addEventListener('click', () => pfStart(true));
    $('resp-cancel').addEventListener('click', () => pf && pf.state === 'run' && pfStop(pf, 'cancel'));   // (focus: renderRespResult)
    $('resp-cancel').setAttribute('aria-describedby', 'resp-result');   // (RA-G2R2-1: what it would cancel)
    labelOdds();
  }
  // 20 futures on wider screens, 8 on phone; 10 with regions, which roughly double a run's cost, so the batch stays
  // under 3 s (SPEC §5.6, §7.7). The buttons say which.
  const oddsTotal = () => (isPhone() ? 8 : (world.nR > 0 ? 10 : 20));
  function labelOdds() {
    // (package 11: a pathogen run's batch is "replays", never "futures")
    const n = oddsTotal(), t = pg() ? T('odds.run', { n }) : `Run ${n} futures`;
    setText($('odds-run'), t);
    setText($('ec-odds'), t);
    // (package 14: what is replayed (DM-2), the phone's count (RS-13), the outcomes defined under the strip (ZM-7))
    setText($('odds-blurb'), W('odds.blurb', { nw: { 8: 'eight', 10: 'ten', 20: 'twenty' }[n] || n }) + (isPhone() ? W('odds.phone', { n }) : ''));
    setText($('odds-def'), W('odds.def', { x: fmtPct(pg() ? PGK.CONTAINED_FRAC : worldFallHumans(), 0) }));
    if ($('odds-figure').classList.contains('is-empty')) setOddsFigure(null);
  }
  // The panel's big figure: "20 futures" (outlined) before a run, then how many futures ended the way this run did (or,
  // mid-run, the commonest ending), in the end card's categories (package 14, DM-2). Decorative: #odds-text says it all.
  const ODDS_CLS = ['fell', 'night', 'gone', 'contained'];
  let oddsLast = null;
  function setOddsFigure(r) {
    const fig = $('odds-figure');
    oddsLast = r;
    if (!r) {
      setClass(fig, 'odds-figure is-empty');
      setText($('odds-num'), String(oddsTotal()));
      setText($('odds-unit'), pg() ? T('odds.unit') : 'futures');
      return;
    }
    const mine = sim && sim.outcome ? endCat(sim.outcome, pg()) : -1, key = mine >= 0 ? mine : r.n.indexOf(Math.max(...r.n));
    setClass(fig, 'odds-figure is-' + ODDS_CLS[key]);
    setText($('odds-num'), String(r.n[key]));
    setText($('odds-unit'), W('odds.unitOf', { total: r.total, verb: oddsVerb(key, r.n[key]) }) + (mine >= 0 ? ', like this one' : ''));
  }
  function cancelOdds() {
    oddsTok++;
    setDisabled($('odds-run'), false);
    $('odds-text').removeAttribute('aria-busy');
  }
  function resetOdds() {
    cancelOdds();
    setHTML($('odds-bar'), '');
    setText($('odds-text'), '');
    setOddsFigure(null);
    oddsPh();
  }
  // Package 12 (E16; WCAG 1.3.1, F87): the empty bar's words ("Fell · Long night · Contained", or pathogen mode's two
  // segments) are CSS-generated in an aria-hidden bar (test/terms.test.mjs holds them there); the same words are also text in
  // the page, visually hidden, for assistive technology and a page read without its styles. Empty once the bar has a result.
  function oddsPh() {
    const el = $('odds-ph');
    if (!el) return;
    setText(el, $('odds-bar').firstChild ? '' : (pg() ? [1, 2, 3] : [0, 1, 2, 3]).map((i) => W('odds.s' + i)).join(' \u00b7 '));
  }
  // Package 14 (plan 2.2.1 step 8): a replay of run r from day 0 on seed: its starting levels, its day-0 orders and every
  // logged change and order on its day. step() applies what is due, then steps a day; false once the replay has ended.
  function replayOf(r, seed) {
    const s = ZSim.createSim(world, Object.assign({}, r.params0), seed >>> 0, { history: false }), L = r.log || [];
    s.seedOutbreak(r.pz, r.seedCount || 5, seedOpts(r.pz, r.region));
    let i = 0;
    return { s, step: () => { while (i < L.length && L[i].day <= s.day) applyCh(s, L[i++]); return !simDone(s) && s.step(1); } };
  }
  function runOdds() {
    if (!sim || !run || ex.lock) return;
    const token = ++oddsTok, total = oddsTotal(), P = pg(), R0 = Object.assign({}, run, { log: run.log.slice() });
    oddsRes = null;
    const res = [];
    const btn = $('odds-run'), txt = $('odds-text');
    setDisabled(btn, true);
    txt.setAttribute('aria-busy', 'true');
    setHTML($('odds-bar'), '');
    oddsPh();
    setOddsFigure(null);
    setText(txt, P ? T('odds.running', { k: 1, n: total }) : `Running future 1 of ${total}…`);
    // Each future replays the run (replayOf) on its own seed (the run's + k + 1), stepped in short slices so the page
    // keeps playing and answering input while the futures run.
    let cur = null;
    const slice = () => {
      if (token !== oddsTok) return;
      const t0 = performance.now(), budget = sliceBudget();
      while (performance.now() - t0 < budget) {
        if (!cur) { try { cur = replayOf(R0, R0.seed + res.length + 1); } catch (e) { cur = null; } }
        if (cur && cur.step()) continue;
        const o = cur && cur.s.outcome;
        // (package 11: a pathogen replay also keeps its share ever infected; package 14: its end card category)
        res.push(o ? Object.assign({ outcome: o.type, humansLeftFrac: o.summary.humansLeftFrac, c: endCat(o, P) }, o.summary.pathogen ? { everInfectedFrac: o.summary.pathogen.everInfected / world.W0 } : null) : null);
        cur = null;
        if (res.length >= total) { finishOdds(res, total); return; }
        setText(txt, P ? T('odds.running', { k: res.length + 1, n: total }) : `Running future ${res.length + 1} of ${total}…`);
      }
      yieldTask(slice);
    };
    yieldTask(slice);
  }
  // A segment too narrow for its label shows no label (#odds-text has every number anyway).
  function fitSegLabels() {
    for (const l of document.querySelectorAll('#odds-bar .seg-label')) {
      l.hidden = false;
      l.hidden = l.scrollWidth > l.clientWidth + 0.5;
    }
  }
  function finishOdds(res, total) {
    const n = [0, 0, 0, 0], left = [], P = pg();
    for (const r of res) {
      if (r) n[r.c]++;
      const f = r && (P ? r.everInfectedFrac : r.humansLeftFrac);
      if (Number.isFinite(f)) left.push(f);
    }
    oddsRes = res.map((r) => (r ? Object.assign({ outcome: r.outcome, humansLeftFrac: r.humansLeftFrac }, r.everInfectedFrac != null ? { everInfectedFrac: r.everInfectedFrac } : null) : null));
    // (package 14, DM-2: counts in the end card's categories; a disease run stopped by the world-falls rule only when one was)
    const med = pfMed(left), cats = [0, 1, 2, 3].filter((i) => !P || i || n[i]);
    setHTML($('odds-bar'), cats.map((i) => (n[i] ? `<span class="seg seg-${ODDS_CLS[i]}" style="width:${(100 * n[i] / total).toFixed(2)}%"><span class="seg-label">${esc(W('odds.s' + i))} ${n[i]}</span></span>` : '')).join(''));
    fitSegLabels();
    oddsPh();
    const txt = $('odds-text');
    txt.removeAttribute('aria-busy');
    setText(txt, W('odds.text', { total, list: cats.map((i) => `${n[i]} ${oddsVerb(i, n[i])}`).join(', '), m: P ? fmtPct(med) : Math.round(med * 100) + '%' }));
    setOddsFigure({ n, total });
    setDisabled($('odds-run'), false);
  }

  /* ================
   * 21. Playback loop and transport
   * ================ */
  // rafId: 0 = idle, -1 = inside frame() (kick() is then a no-op), else the pending request.
  // Exactly one chain exists at a time: frame() schedules its successor once, at its end.
  let rafId = 0, lastT = 0;

  function kick() {
    if (rafId || document.hidden) return;
    lastT = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  // One render per frame; whole sim days accumulate from elapsed time × speed.
  function frame(t) {
    rafId = -1;
    let moving = false;
    try {
      const dt = Math.max(0, Math.min(250, t - lastT));
      lastT = t;
      if (playing && sim && !sim.outcome) {
        acc += dt * SPEED_DPS[speed] / 1000;
        let n = 0;
        while (acc >= 1 && n < 8) {
          // An exercise's turn stops on its boundary day (package 10).
          if (ex.lock && (sim.day >= ex.until || ex.halted)) { acc = 0; break; }
          acc -= 1;
          n++;
          if (!stepLive(sim) || sim.outcome) { acc = 0; break; }
        }
        if (acc > 1) acc = 1;
        if (n) onAdvance();
        if (ex.lock && playing && sim.day >= ex.until) exArrive();
      }
      moving = fxRender(t);
    } finally {
      rafId = !document.hidden && ((playing && sim && !sim.outcome) || moving) ? requestAnimationFrame(frame) : 0;
    }
  }

  function play() {
    if (!sim || sim.outcome) return;
    if (ex.lock && (exPh() !== 'play' || ex.halted || sim.day >= ex.until)) return;
    if (scrubbing()) setViewDay(sim.day);
    if (playing) return;
    playing = true;
    acc = 0.6;
    bodyClass('is-playing', true);
    updateTransport();
    kick();
  }
  function pause() {
    const was = playing;
    if (playing) { playing = false; bodyClass('is-playing', false); }
    updateTransport();
    if (sim) { wkTimeline(); if (selIdx >= 0 && !$('country').hidden) wkCountry(selIdx); }   // (package 12, E14: a paused run's last day)
    // (package 12, E5, G3 review: the map's name names the day on screen wherever the run stops, an exercise turn's end too,
    // not the last tenth day the tick refreshed it on)
    if (sim && !ex.halted) updateMapAria();
    // (package 14, ZM-15: the board sorts as the run stops, by any route)
    if (was && sim) boardT(true);
  }
  function togglePlay() { if (ex.lock) { exToggle(); return; } flushSettle(); if (playing) pause(); else play(); }
  function stepOnce() {
    flushSettle();
    if (!sim || sim.outcome || ex.lock) return;
    pause();
    if (scrubbing()) setViewDay(sim.day);
    if (stepLive(sim)) onAdvance();
    kick();
  }
  function setSpeed(n, persist) {
    n = clamp(Math.round(+n) || 2, 1, 3);
    speed = n;
    document.querySelectorAll('#speed [data-speed]').forEach((b) => {
      const on = +b.getAttribute('data-speed') === n;
      setAttr(b, 'aria-checked', on);
      b.tabIndex = on ? 0 : -1;
    });
    if (persist) store.set('zed.speed', String(n));
    updateTransport();
  }

  function updateTransport() {
    const b = $('btn-play');
    if (!b) return;
    const want = playing ? 'pause' : 'play';
    if (b._state !== want) { b._state = want; b.innerHTML = ICON[want]; b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
    const over = !sim || !!sim.outcome;
    setAttr(b, 'aria-disabled', over);
    setAttr($('btn-step'), 'aria-disabled', over);
    let status = '';
    if (!sim) status = '';
    else if (scrubbing()) status = `Viewing day ${viewDay()} of ${sim.day}`;
    else if (sim.outcome) status = `Final edition: day ${sim.outcome.day}`;
    else if (playing) status = `Playing · ${SPEED_DPS[speed]} days/s`;
    else status = ready() ? 'Ready · day 0 · press Play' : `Paused · day ${sim.day}`;
    setText($('transport-status'), status);
    syncReady();
    if (ex.lock) exTransport();
    // (package 14, rcU6-5, G1-RI-R4-5: the sheet's Play is Play as it now stands, name and disabled state, an exercise's too)
    const c = $('cp-pause');
    setHTML(c, b.innerHTML);
    setAttr(c, 'aria-label', b.getAttribute('aria-label'));
    setAttr(c, 'aria-disabled', b.getAttribute('aria-disabled'));
  }

  // (package 14, RS-8: the slider's own words. A press leaves focus on a button whose name does not change, or on Play, which
  // says no day)
  function sayDay() { live.dayDue = false; announce($('scrubber').getAttribute('aria-valuetext'), true); }
  // a: the element focused before the buttons changed. quiet: a new run, which says what it started.
  function syncDayBtns(a, quiet) {
    const on = scrubbing();
    // (focus on a button about to go, a key having reached the live day: to Play, as Live does (RA-G4R2-2), and the day said once
    // all that the key does is drawn, a Step's new day too, unless the button's own press says it (RA-G4R2-1))
    if (!on && ['btn-day-back', 'btn-day-fwd', 'btn-live'].some((id) => a === $(id))) {
      focusEl($('btn-play'));
      if (!quiet) { live.dayDue = true; queueMicrotask(() => { if (live.dayDue) sayDay(); }); }
    }
    setHidden($('btn-day-back'), !on);
    setHidden($('btn-day-fwd'), !on);
    setAttr($('btn-day-back'), 'aria-disabled', viewDay() <= 0);
  }
  function initTransport() {
    const play_ = $('btn-play'), step = $('btn-step');
    play_.innerHTML = ICON.play;
    play_._state = 'play';
    step.innerHTML = ICON.step;
    // Disabled during an exercise, a press still says why (in #ex-status and #transport-status, plan section 3.4).
    play_.addEventListener('click', () => { if (play_.getAttribute('aria-disabled') !== 'true') togglePlay(); else if (ex.lock && !ex.halted) exToggle(); });
    step.addEventListener('click', () => { if (step.getAttribute('aria-disabled') !== 'true') stepOnce(); });
    const radios = Array.from(document.querySelectorAll('#speed [data-speed]'));
    radios.forEach((r, k) => {
      r.addEventListener('click', () => setSpeed(+r.getAttribute('data-speed'), true));
      r.addEventListener('keydown', (e) => {
        let j = null;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (k + radios.length - 1) % radios.length;
        else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (k + 1) % radios.length;
        if (j == null) return;
        e.preventDefault();
        e.stopPropagation();
        setSpeed(+radios[j].getAttribute('data-speed'), true);
        focusEl(radios[j]);
      });
    });
    $('btn-live').addEventListener('click', () => { setViewDay(sim ? sim.day : 0); focusEl($('btn-play')); sayDay(); });
    // (package 14, RS-8: touch has no arrow keys. Reaching the live day leaves the past, and focus goes to Play, as with Live)
    [['btn-day-back', -1], ['btn-day-fwd', 1]].forEach(([id, k]) => $(id).addEventListener('click', () => {
      if ($(id).getAttribute('aria-disabled') === 'true' || !sim) return;
      setViewDay(viewDay() + k);
      if (!scrubbing()) focusEl($('btn-play'));
      sayDay();
    }));
    initTransportDock();
  }

  // Phone: the transport stays in the page flow (nothing on the first screen hides under it), and
  // docks to the bottom of the screen once it has scrolled up out of view, so Play stays in reach
  // while reading the timeline and the panels below.
  function initTransportDock() {
    const slot = $('transport-slot'), tr = $('transport');
    if (!slot) return;
    // (plan 5.4, acceptance's first step, RI-G7R3-1: askAt starts, and is reset, far in the past, as tabAt does, so that rule 6 (b) acts
    // only after rule 6 (a) asked, in the page's first 0.6 s too)
    let docked = false, raf = 0, focusAt = 0, askAt = -1e9;
    const set = (on) => {
      if (on === docked) return;
      if (on) slot.style.minHeight = tr.offsetHeight + 'px';
      docked = on;
      bodyClass('transport-docked', on);
      if (!on) slot.style.minHeight = '';
      // (plan 5.4, stage 7, WCAG 2.4.11; G7's fix round 2: a control of the transport that holds the focus as the transport leaves the
      // dock under an open phone sheet comes above it when the listener below asked within 0.6 s, so never on the reader's own scroll)
      if (!on) { const asked = performance.now() - askAt < 600; askAt = -1e9; if (asked && tr.contains(document.activeElement) && phSheet()) document.activeElement.scrollIntoView({ block: 'nearest' }); }
      // (G3 review round 2, WCAG 2.4.11: focus that reaches the page's end while the transport is in the flow (Shift+Tab
      // from the page's first stop wraps there) scrolls the page first, and that scroll docks the transport over it. A
      // control that took focus just before, and is now under the docked transport, is brought clear of it by the page's
      // end padding, which the dock has just added. Focus kept while the reader scrolls is left where the reader put it.)
      if (on && performance.now() - focusAt < 600) {
        const a = document.activeElement;
        if (a && a !== document.body && !tr.contains(a)) {
          // (plan 5.4, stage 7: or under the floating Final edition pill, which the dock has just lifted over the page's last control)
          const r = a.getBoundingClientRect(), t = tr.getBoundingClientRect(), q = $('final-pill'), p = q.getBoundingClientRect();
          if (r.height && ((r.bottom > t.top && r.top < t.bottom) || (!q.hidden && q.classList.contains('is-floating') && r.bottom > p.top && r.top < p.bottom && r.right > p.left && r.left < p.right))) a.scrollIntoView({ block: 'nearest' });
        }
      }
    };
    // (plan 5.4, stage 7, WCAG 2.4.11: the docked transport lies under an open phone sheet, where no scroll moves it. A control
    // of it that takes the focus there brings the transport's own place into view, a frame later, so that the keyboard's focus
    // has closed an end card first; the scroll listener below then takes the transport out of the dock, and set settles the control)
    document.addEventListener('focusin', (e) => {
      focusAt = performance.now();
      const t = e.target;
      if (docked && tr.contains(t)) requestAnimationFrame(() => { if (docked && document.activeElement === t && phSheet()) { askAt = performance.now(); slot.scrollIntoView({ block: 'nearest' }); } });
    });
    // Scrolled past (the slot is above the viewport): dock. Below or in view: in the flow.
    const evalDock = () => { raf = 0; set(isPhone() && slot.getBoundingClientRect().bottom <= 0); };
    const queue = () => { if (!raf) raf = requestAnimationFrame(evalDock); };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    onMQ(MQ.phone, queue);
    // Package 12 (E8, WCAG 2.4.11): the transport's height, measured (text spacing and zoom make it taller), pads the page's
    // scroller while it is docked (--transport-h), so a control that takes focus is never hidden under it.
    // (while the transport steps aside for typing, display: none, it keeps its last height: it comes back as focus moves on)
    const pad = () => { if (tr.offsetHeight) setPad(document.documentElement, '--transport-h', tr.offsetHeight + 'px'); };
    if (window.ResizeObserver) new ResizeObserver(pad).observe(tr); else window.addEventListener('resize', pad);
    pad();
  }
  // Package 12 (E8): a scroller with a sticky head (and foot) is padded by their heights, measured, so a control that takes
  // focus scrolls clear of them: the guide's head, a phone sheet's head, the Table's column heads (the setup drawer's head
  // and Start button: padDrawer).
  // (`when` says whether the scroller scrolls at all: a country panel does only as a phone's sheet. An inline style is written
  // only when it changes, and an emptied one is removed, so a page that never needed the padding carries no style attribute.)
  function setPad(el, prop, v) {
    if (el.style.getPropertyValue(prop) === v) return;
    if (v) el.style.setProperty(prop, v);
    else { el.style.removeProperty(prop); if (!el.getAttribute('style')) el.removeAttribute('style'); }
  }
  function padSticky(scroller, head, foot, when) {
    if (!scroller) return;
    const f = () => {
      const on = !when || when();
      setPad(scroller, 'scroll-padding-block-start', on && head && head.offsetHeight ? head.offsetHeight + 8 + 'px' : '');
      setPad(scroller, 'scroll-padding-block-end', on && foot && foot.offsetHeight ? foot.offsetHeight + 8 + 'px' : '');
    };
    if (window.ResizeObserver) { const ro = new ResizeObserver(f); for (const el of [head, foot]) if (el) ro.observe(el); } else window.addEventListener('resize', f);
    f();
  }
  // Package 12 (E8, with E21): the setup drawer's sticky Start button, measured with the band around it (the drawer's bottom
  // padding, where Start stands on its cover, a fixed 18 px in styles.css), pads the drawer's scroller at its end, and the
  // drawer's sticky head, measured, pads it at its top. (G3 review round 2: nothing else is measured.)
  function padDrawer() {
    const d = $('setup'), s = $('btn-start'), h = d ? d.querySelector('.panel-head') : null, n = $('su-foot');
    if (!d || !s) return;
    const f = () => {
      if (s.offsetHeight) setPad(d, 'scroll-padding-block-end', `calc(${s.offsetHeight + 34 + (n ? n.offsetHeight + 4 : 0)}px + env(safe-area-inset-bottom, 0px))`);
      if (h && h.offsetHeight) setPad(d, 'scroll-padding-block-start', h.offsetHeight + 8 + 'px');
    };
    if (window.ResizeObserver) { const ro = new ResizeObserver(f); ro.observe(s); if (h) ro.observe(h); if (n) ro.observe(n); } else window.addEventListener('resize', f);
    f();
  }
  // Package 12 (E12, WCAG 4.1.2): on a phone the country panel and the end card are bottom sheets over the page, so they are
  // dialogs, named by their headings (their focus behaviour is unchanged); wider, they are panels in the rail.
  function syncSheetRoles() {
    for (const id of ['country', 'endcard']) { const el = $(id); if (el) { if (isPhone()) setAttr(el, 'role', 'dialog'); else el.removeAttribute('role'); } }
  }

  /* ================
   * 22. Render pipeline and scrubbing
   * ================ */
  // A halted exercise has no observer, so nothing is drawn behind its cover, a call already queued included (package 10).
  const unhalted = (fn) => () => { if (!ex.halted) fn(); };
  const boardT = throttle(unhalted(renderBoard), 500);
  const tableT = throttle(unhalted(renderTable), 500);
  const panelT = throttle(unhalted(() => renderPanel(false)), 250);
  const tipT = throttle(unhalted(renderTip), 250);

  function renderView() {
    if (!sim || ex.halted) return;
    setHidden($('fog-empty'), !(fogActive() && fogNone(viewDay())));
    updateMapClasses();
    updateOverlays();
    updateAirports();
    tileRoom();   // (plan 5.4, stage 7: the disease tiles' room, measured when the run's mode or its fog changes)
    renderTiles();
    renderDayLabel();
    updateScrubberAria();
    updateTransport();
    boardT();
    if (tableOn) tableT();
    panelT();
    if (tip.idx >= 0) tipT();
  }

  function takeEvents() {
    const evs = sim.events;
    if (evCursor >= evs.length) return [];
    const out = evs.slice(evCursor);
    evCursor = evs.length;
    return out;
  }
  function handleFresh(evs) {
    // A halted exercise has no observer: its days' dispatches are the truth, and are never shown (plan section 3.14).
    if (ex.halted) return;
    // Fog of war: the new dispatches are the newly visible ones (announcements, public acts, released region news,
    // reported milestones), with pulses at announcements instead of arrivals.
    if (fogActive()) { handleFreshFog(fogFresh()); return; }
    if (!evs.length) return;
    let best = null;
    for (const e of evs) {
      if (prio(e) >= 60 && (!best || prio(e) >= prio(best))) best = e;
      const rg = e.data && e.data.region >= 0 ? +e.data.region : -1;
      if ((e.type === 'arrival' || e.type === 'reinfected' || e.type === 'outbreak') && e.key) fxArrival(world.indexOf(e.key), e.day, evs.length < 40, rg);
      // Package 4: a region newly reached gets a ring at its dot; a big one (pri ≥ 25) a pulse too.
      else if (e.type === 'regionReached' && e.key && rg >= 0) fxArrival(world.indexOf(e.key), e.day, evs.length < 40 && prio(e) >= REGION_FEED_PRI, rg);
    }
    if (!scrubbing()) {
      feedUpdate(evs);
      considerHeadline(evs);
      if (best) announce(evText(best));
    }
  }

  function handleFreshFog(evs) {
    if (!evs.length) return;
    let best = null;
    for (const e of evs) {
      if (prio(e) >= 60 && (!best || prio(e) >= prio(best))) best = e;
      if ((e.type === 'detected' || e.type === 'outbreak') && e.key) {
        fxArrival(world.indexOf(e.key), e.day, evs.length < 40, e.type === 'outbreak' && e.data && e.data.region >= 0 ? +e.data.region : -1);
      }
    }
    if (!scrubbing()) {
      feedUpdate(evs);
      considerHeadline(evs);
      if (best) announce(evText(best));
    }
  }
  // The arrival rings of the last 7 days, for the mode on screen (a new run, or fog switched).
  function fxRingsRebuild() {
    fx.rings = [];
    if (!sim) return;
    if (fogActive()) {
      for (const e of fogEvents()) {
        if ((e.type === 'detected' || e.type === 'outbreak') && e.key && e.day <= sim.day && sim.day - e.day < 7) {
          fxArrival(world.indexOf(e.key), e.day, false, e.type === 'outbreak' && e.data && e.data.region >= 0 ? +e.data.region : -1);
        }
      }
      return;
    }
    for (const e of sim.events) {
      if ((e.type === 'arrival' || e.type === 'outbreak' || e.type === 'regionReached') && e.key && sim.day - e.day < 7) {
        fxArrival(world.indexOf(e.key), e.day, false, e.data && e.data.region >= 0 ? +e.data.region : -1);
      }
    }
  }

  // Called after the live sim advanced by one or more days.
  function onAdvance() {
    // The observer failed during the steps just taken (the halt cover is up): nothing of those days is drawn or said.
    if (!sim || ex.halted) return;
    const fl = fxFlights(fxDay);
    fxDay = sim.day;
    fxAddFlights(fl, false);
    handleFresh(takeEvents());
    renderView();
    checkDomain(true);
    if (!tl.tween) { drawAreas(); drawStory(false); drawRules(); }
    // (package 12, E5: every tenth day while playing; every day otherwise: a step, ZedDebug's runs and a paused jump)
    if (sim.day % 10 === 0 || !playing) updateMapAria();
    // (R-T step 9, round 4: in disease mode a paused run's board is never left behind its tiles after a jump; playback keeps
    // the throttle, as zombie mode does)
    if (pg() && !playing) boardT(true);
    if (sim.outcome) onOutcome();
  }

  function setViewDay(d) {
    if (!sim) return;
    d = clamp(Math.round(+d || 0), 0, sim.day);
    const next = d === sim.day ? null : d;
    if (next === scrubDay) return;
    const was = scrubDay != null;
    if (next != null && playing) pause();
    const had = document.activeElement;   // (package 14, RA-G4R2-2: read before Live goes)
    scrubDay = next;
    const now = scrubDay != null;
    if (now !== was) {
      bodyClass('is-scrubbing', now);
      setHidden($('btn-live'), !now);
      fxClearMotion();
    }
    syncDayBtns(had);
    rebuildFeed();
    headlineForView();
    renderView();
    updateMapAria();   // (package 12, E5: the map's name follows the viewed day)
    drawRules();
    panelT(true);
    if (tip.idx >= 0) tipT(true);
    if (!now || pg()) boardT(true);
    fxRender(performance.now());
  }

  /* ================
   * 23. Runs: start, replay, demo, hash
   * ================ */
  function startRun(cfg) {
    // During an exercise only its own adoption of a prepared run ({sim, obs}: Begin, Resume, Reopen) starts one.
    if (ex.lock && !cfg.adopt) return false;
    cancelOdds();
    pause();
    if (tl.tween) { tl.tween.stop(); tl.tween = null; }
    ghosts = [];
    let s;
    const fogWas = Object.assign({}, fog);
    try {
      if (cfg.adopt) {
        s = cfg.adopt.sim;
        fogCodes(zOfficial());
        Object.assign(fog, { obs: cfg.adopt.obs, sim: s, failed: false, everOn: true, trueMap: false, failMsg: '' });
      } else {
        s = ZSim.createSim(world, cfg.params, cfg.seed >>> 0, { history: true });
        s.seedOutbreak(cfg.pz, cfg.seedCount || 5, seedOpts(cfg.pz, cfg.region));
        pgNote(s);
        // Fog of war: a fresh observer follows every live run from before its first stepped day (guarded).
        fogAttach(s);
        // (package 14, D7: day-0 country orders, re-applied in their order by Replay, New seed and a day-0 rebuild)
        (cfg.orders0 || []).forEach((o) => s.setOverride(o.key, { [o.kind]: o.v }));
        while (s.day < (cfg.preDays || 0) && !s.outcome) { if (!stepLive(s)) break; }
      }
    } catch (e) {
      Object.assign(fog, fogWas);
      if (window.console) console.error('Zed Atlas: could not start the run', e);
      return false;
    }
    sim = s;
    // Package 11: the run's mode is the page's (every surface built for a mode follows, before anything is drawn).
    applyMode(isPgParams(sim.params) ? 'pathogen' : 'zombie');
    run = { pz: cfg.pz, pzIdx: world.indexOf(cfg.pz), region: startRegion(world.indexOf(cfg.pz), cfg.region),
      params0: Object.assign({}, sim.params, cfg.adopt ? cfg.params : null), seed: sim.seed, seedCount: cfg.seedCount || 5, demo: !!cfg.demo,
      orders0: (cfg.orders0 || []).slice(), setDay: 0, log: (cfg.orders0 || []).map((o) => Object.assign({ day: 0 }, o)) };
    selRegion = -1;
    feed.open.clear();
    headline.seen.clear();
    respText = '';
    pf = null;
    fogLostC = null;   // (package 14, FW-1's frozen days)
    board.sort = null;   // (package 14, ZM-15's order held for a week)
    renderRespResult();
    fogModeSync();
    // (pathogen mode: the share map's key follows the run's disease, R-T round 3)
    if (pg()) fillLegendStages();
    demoMode = run.demo;
    bodyClass('is-demo', demoMode);
    setHidden($('demo-banner'), !demoMode || store.get('zed.demoDismissed') === '1');
    syncRunLabel();
    scrubDay = null;
    bodyClass('is-scrubbing', false);
    setHidden($('btn-live'), true);
    syncDayBtns(document.activeElement, true);
    bodyClass('is-ended', false);
    endShownFor = null;
    closeEndcard(false);
    // The hidden end card keeps nothing of the finished run (package 8): showEndcard rewrites all of it at the next end.
    ['ec-kicker', 'ec-title', 'ec-sub', 'ec-chain-title'].forEach((id) => setText($(id), ''));
    ['ec-stats', 'ec-chain', 'ec-reveal-list'].forEach((id) => setHTML($(id), ''));
    setHidden($('ec-reveal'), true);
    ['ec-rv-line', 'ec-rv-late'].forEach((id) => setText($(id), ''));
    rvMap(false);
    vcache.sim = null;
    evCursor = sim.events.length;
    fxDay = sim.day;
    fxClearMotion();
    fx.rings = [];
    fx.staticList = null;
    fx.staticKey = '';
    fxRingsRebuild();
    tl.xMax = domainWant();
    tl.axisKey = ''; tl.storyKey = '';
    tl.ints = []; tl.intHover = false;
    hideStoryTip();
    endDisplaced = false;
    resetOdds();
    syncResponseSliders();
    syncResponseState();
    if (!cfg.adopt && !run.demo) carry(cfg.src || 'run');
    rebuildFeed();
    headlineForView();
    positionPz();
    renderView();
    boardT(true);
    panelT(true);
    drawTimelineAll();
    updateMapAria();
    // An exercise's run never writes the URL hash or the setup form (package 10).
    if (!run.demo && !cfg.adopt) {
      const code = encodeCode(run.pz, run.seed, run.params0, run.region);
      if (code) { try { history.replaceState(null, '', '#' + code); } catch (e) { /* sandboxed */ } }
      setup.seed = run.seed; adoptRunSetup();
    }
    const willPlay = !!(cfg.autoplay && !reduced());
    // The live region forgets the old run and says what just started.
    const pzWhere = pzRegion() >= 0 ? rAddress(pzRegion()) : nameIn(run.pzIdx);
    if (cfg.quiet) announce(cfg.quiet, true);
    else if (cfg.adopt) resetLive(cfg.live || '');
    else resetLive((pg() ? T('live.start', { kind: 'New outbreak', preset: strainName(run.params0), where: pzWhere })
      : `${run.demo ? 'Demo outbreak' : 'New outbreak'}: ${strainName(run.params0)} strain, patient zero in ${pzWhere}. `) +
      (willPlay || (run.demo && !reduced()) ? 'Playing.' : ready() ? 'Ready at day 0: press Play to begin.' + lvSay() : `Paused at day ${sim.day}.`) + (fogActive() ? ' Fog of war is on: you see only official figures.' : ''));
    // An observer that failed while the run was starting says so once.
    if (fog.failMsg) { announce(fog.failMsg); fog.failMsg = ''; }
    if (willPlay) play();
    else updateTransport();
    fxRender(performance.now());
    return true;
  }

  // The seeding options for patient zero's region: in a split country always {region}, the chosen region or else the
  // default one (startRegion), so the run starts where the setup and the code say; none for a one-pool country.
  function seedOpts(pz, region) {
    const i = world.indexOf(pz);
    return isSplit(i) ? { region: startRegion(i, region) } : undefined;
  }
  function replay() {
    if (!run || ex.lock) return;
    flushSettle();
    startRun({ pz: run.pz, region: run.region, params: run.params0, seed: run.seed, seedCount: run.seedCount, demo: run.demo, orders0: run.orders0, autoplay: true });
  }
  function newSeed() {
    if (!run || ex.lock) return;
    flushSettle();
    startRun({ pz: run.pz, region: run.region, params: run.params0, seed: randSeed(), seedCount: run.seedCount, demo: false, orders0: run.orders0, autoplay: true });
  }
  // A run of the visitor's own becomes the setup form's starting point: its patient zero, strain
  // and start month (so the panel's "Start a {Strain} outbreak here" names the strain on screen,
  // not the form's default, after a quick start from the demo).
  function adoptRunSetup() {
    if (!run) return;
    setup.pz = run.pz;
    setup.region = startRegion(run.pzIdx, run.region);
    fillRegionSelect();
    // (package 11: the form follows the run's mode, and a disease run's settings)
    if (PGE) setup.mode = MODE;
    if (pg()) DIS_META.forEach((m) => { if (run.params0[m.key] != null) setup.dis[m.key] = run.params0[m.key]; });
    else STRAIN_META.forEach((m) => { if (run.params0[m.key] != null) setup.strain[m.key] = run.params0[m.key]; });
    if (run.params0.startMonth != null) setup.month = run.params0.startMonth;
    updateCode();
    if (selIdx >= 0) renderStart(selIdx);
  }
  function leaveDemo() {
    if (!demoMode || ex.lock) return;
    demoMode = false;
    if (run) { run.demo = false; run.fromDemo = true; adoptRunSetup(); carry('demo'); }
    bodyClass('is-demo', false);
    setHidden($('demo-banner'), true);
    syncRunLabel();
    if (selIdx >= 0) { renderLevers(selIdx); renderStart(selIdx); cpKind(); }
    if (!$('endcard').hidden) setText($('ec-new'), 'New seed');
  }

  function startDemo() {
    const D = ZSim.DEMO;
    const params = Object.assign({}, ZSim.DEFAULT_PARAMS, ZSim.PRESETS[D.preset].params);
    const ok = startRun({ pz: D.patientZero, params, seed: D.seed, seedCount: D.seedCount, demo: true, preDays: D.startDay, autoplay: false });
    if (!ok) return;
    // (package 14, ZM-9: the form starts from the demo's own outbreak, its country and strain)
    STRAIN_META.forEach((m) => { setup.strain[m.key] = params[m.key]; });
    setup.pz = D.patientZero; setup.region = defRegion(world.indexOf(D.patientZero));
    syncSetupForm();
    // First frame: the last 3 days of infected flights, already in the air.
    fxAddFlights(fxFlights(D.startDay - 3), true);
    fxRender(performance.now());
    // (package 14, rcU6-3: under reduced motion focus takes Play with no scroll, so the first view keeps the banner whole)
    if (!reduced()) play();
    else focusEl($('btn-play'));
  }

  // (acceptance's fix round 1, U2A-2: a code link opens Ready with the page at its top; on a desktop, where Play or the cue's Set then stands
  // below the view, the page takes Start's Ready scroll, and the focus stays where it is)
  // (acceptance's fix round 4, RF-A3-1, SK1-A3-1, SK2-A3-1, RA-A3-1, and fix round 5, SK1-A4-1, RF-A4-5: for both callers, a code link
  // opened fresh and a hash change on a page already loaded, this scroll is skipped only while a focused control other than Play and the
  // cue's Set is rendered and its box meets the view. A control that the new run hid or that is out of the view, the page's body and #main,
  // which the skip link focuses, do not skip it. What it and the browser leave out of the view is rdyKeep's.)
  function rdyLink() {
    if (!readyShown() || !isDesktop() || $('ready-cue').hidden) return;
    const a = focusLost() ? null : document.activeElement, r = a && a.getBoundingClientRect();
    if (r && ![$('btn-play'), $('rc-set'), $('main')].includes(a) && (!a.checkVisibility || a.checkVisibility()) && r.bottom > 0 && r.top < innerHeight) return;
    if (['btn-play', 'rc-set'].some((i) => $(i).getClientRects().length && $(i).getBoundingClientRect().bottom > innerHeight)) rdyScroll();
  }
  // (acceptance's fix round 5, RF-A4-1, SK1-A4-1: the last word after a code link opened fresh that nobody has moved, a hash change, and Back
  // or Forward between code links, where the browser restores the place it kept just before it tells the hash change. On a desktop, once the
  // focused control has stood still for two frames (at most 30), it comes into view by the least scroll, with its focus ring, where its box is
  // not wholly in the view; what is taller than the view needs only to meet it. Nothing moves with the focus on the page's body or #main, or
  // once the reader has scrolled meanwhile (a wheel up or down, a finger's move).)
  function rdyKeep() {
    if (!isDesktop()) return;
    const ev = ['wheel', 'touchmove'], mv = (e) => { if (!(Math.abs(e.deltaX) > Math.abs(e.deltaY))) off = true; };
    let off = false, last = '', same = 0, n = 0;
    ev.forEach((t) => addEventListener(t, mv, { capture: true, passive: true }));
    const tick = () => {
      const a = focusLost() || document.activeElement === $('main') ? null : document.activeElement, r = a && a.getBoundingClientRect(), at = r ? `${r.top} ${r.bottom}` : '';
      same = at === last ? same + 1 : 0; last = at;
      if (!off && same < 2 && ++n < 30) { requestAnimationFrame(tick); return; }
      ev.forEach((t) => removeEventListener(t, mv, { capture: true }));
      if (off || !r || (r.top >= -0.5 && r.bottom <= innerHeight + 0.5) || (r.height > innerHeight && r.bottom > 0 && r.top < innerHeight)) return;
      const s = getComputedStyle(a), k = s.outlineStyle === 'none' ? 0 : Math.max(0, (parseFloat(s.outlineWidth) || 0) + (parseFloat(s.outlineOffset) || 0));
      setPad(a, 'scroll-margin', k + 0.49 + 'px');   // (rounded outward: a scroll lands on a whole pixel)
      a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      setPad(a, 'scroll-margin', '');
    };
    requestAnimationFrame(tick);
  }
  // (acceptance's fix round 2, SK1-A1-1: at load the layout has not settled yet (the fonts and the layout frames they bring still move the
  // cue), so a code link opened fresh is measured once it has: after the fonts are ready, when the cue's Set has stood still for two frames
  // (at most 30), and only while the page is still in Ready and nobody has moved it (no wheel, touch, press or key, and the page's scroll as
  // the link left it). A hash change on a page already loaded measures at once, as before.)
  // (acceptance's fix round 3, RA-A2-1, with fix rounds 4 and 5: a control may have taken the focus meanwhile with no key, from assistive
  // technology, the browser's own controls or a script: rdyLink's focus test and then rdyKeep, which a hash change calls too, see to it)
  function rdyLinkSettled() {
    const y0 = scrollY, ev = ['wheel', 'touchstart', 'pointerdown', 'keydown'], mv = () => { moved = true; };
    let moved = false, last = null, same = 0, n = 0;
    ev.forEach((t) => addEventListener(t, mv, { capture: true, passive: true }));
    const at = () => { const e = $('rc-set'); return e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().top + scrollY) : -1; };
    const tick = () => {
      const a = at();
      same = a === last ? same + 1 : 0; last = a;
      if (same < 2 && ++n < 30) { requestAnimationFrame(tick); return; }
      ev.forEach((t) => removeEventListener(t, mv, { capture: true }));
      if (!moved && scrollY === y0) { rdyLink(); rdyKeep(); }
    };
    const go = () => requestAnimationFrame(tick);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go); else go();
  }
  function loadFromHash() {
    let h = '';
    try { h = decodeURIComponent(String(window.location.hash || '').replace(/^#/, '')); } catch (e) { h = ''; }
    if (!h) return false;
    const dec = decodeCode(h);
    if (!dec) return false;
    loadIntoSetup(dec);
    return startRun({ pz: dec.pz, region: dec.region, params: Object.assign({}, isPgParams(dec.params) ? PGE.DEFAULT_PARAMS : ZSim.DEFAULT_PARAMS, dec.params), seed: dec.seed, src: 'code', autoplay: false });
  }

  /* ================
   * 24. Keyboard shortcuts and help
   * ================ */
  const SHORTCUTS = [
    [['Space'], 'Play or pause'], [['.'], 'Step one day'], [['←', '→'], 'View day −1 / +1 (Shift: ±10)'],
    [['1', '2', '3'], 'Speed: 2, 5 or 15 days a second'], [['R'], 'Replay (same seed)'], [['N'], 'New seed'], [['/'], 'Find a country'],
    [['S'], 'Open setup'], [['T'], 'Cycle theme: system, light, dark'], [['F'], 'Fog of war on or off'], [['G'], 'How it works'], [['Esc'], 'Close sheet, drawer or popover'],
    [['?'], 'Shortcuts and data sources'],
  ];
  // Package 12 (E1, K10; WCAG 2.1.4): the single-key shortcuts can be turned off in the help ("Single-key shortcuts", on by
  // default, stored as zed.shortcuts). Off, the character keys (letters, digits, ".", "/", "?") do nothing, and nothing
  // advertises them: the title hints lose "(G)", "(?)", "(F)" and the theme button's "(T)", and the help marks their key
  // caps as off. Esc, Space and the arrow keys are not character keys and keep working.
  let keysOn = true;
  const CHAR_KEY = /^(?:[A-Z0-9]|[./?])$/;
  // The key a shortcut reads (K10's matcher): e.key as today when it is ASCII (letters upper case); the digits 1 to 3 also
  // by their physical keys without Shift (AZERTY's unshifted & é ", an Arabic layout's digits); and a key that types a
  // character outside ASCII by its physical key (an Arabic layout's letters, and . / ? on the US Period and Slash keys). On
  // QWERTY no key reads differently. Named keys (Escape, the arrows, Tab) come back as they are.
  function shortcutKey(e) {
    const k = e.key, c = String(e.code || '');
    if (typeof k !== 'string' || k.length !== 1 || e.isComposing) return k;
    if (/^[1-3]$/.test(k)) return k;
    if (/^Digit[1-3]$/.test(c) && !e.shiftKey) return c.slice(5);
    if (/^[\x21-\x7e]$/.test(k)) return /^[a-z]$/.test(k) ? k.toUpperCase() : k;
    if (k === ' ') return k;
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (c === 'Period') return '.';
    if (c === 'Slash') return e.shiftKey ? '?' : '/';
    return k;
  }
  // The title hints and the help's key caps follow the switch.
  function syncKeyHints() {
    $('btn-guide').title = keysOn ? 'How it works (G)' : 'How it works';
    $('btn-help').title = keysOn ? 'Shortcuts and data sources (?)' : 'Shortcuts and data sources';
    const list = $('help-list');
    list.classList.toggle('keys-off', !keysOn);
    for (const dd of list.querySelectorAll('[data-char] dd')) {
      const s = dd.querySelector('.key-off');
      if (!keysOn && !s) hel('span', { class: 'key-off' }, 'Off', dd); else if (keysOn && s) s.remove();
    }
    const fb = $('btn-fog');
    if (fb && !fb.disabled) fb.title = keysOn ? 'Show only official figures (F)' : 'Show only official figures';
    const tb = $('btn-theme');
    if (tb) tb.title = themeTitle();
  }
  function initHelp() {
    // (F only with the observer module: without it there is no fog of war; package 12: a row of character keys can be
    // marked as off)
    $('help-list').innerHTML = SHORTCUTS.filter(([keys]) => keys[0] !== 'F' || !!zOfficial()).map(([keys, what]) => {
      const ch = keys.some((k) => CHAR_KEY.test(k));
      return `<div${ch ? ' data-char' : ''}><dt>${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join(' ')}</dt><dd>${esc(what)}</dd></div>`;
    }).join('');
    const sw = $('opt-keys');
    keysOn = store.get('zed.shortcuts') !== '0';
    if (sw) {
      sw.checked = keysOn;
      sw.addEventListener('change', () => { keysOn = sw.checked; store.set('zed.shortcuts', keysOn ? '1' : '0'); syncKeyHints(); });
    }
    syncKeyHints();
    $('help').setAttribute('tabindex', '-1');
    $('btn-help').addEventListener('click', () => toggleHelp());
    // (package 14, RS-5: as the drawer's: a press outside lands on the cover, which only closes the help, on its click: closed
    // on the press itself, the tap's click would reach what is underneath)
    $('help').after(hel('div', { id: 'help-cover' }));   // (empty: nothing to hide from assistive technology)
    $('help-cover').addEventListener('click', () => closeHelp(true));
    $('help-close').addEventListener('click', () => closeHelp(true));
    document.addEventListener('pointerdown', (e) => {
      if ($('help').hidden) return;
      if (e.target.closest && e.target.closest('#help, #btn-help, #help-cover')) return;
      closeHelp(false);
    });
    const touch = matchMedia('(pointer: coarse)');
    helpTouch(touch.matches);
    touch.addEventListener('change', (e) => helpTouch(e.matches));
  }
  // Package 14 (RS-11): on touch the page's order is the guide's link and the data sources, then the shortcuts in a fold, so
  // the order on screen stays the order in the page.
  function helpTouch(on) {
    const h = $('help'), keys = [$('help-title'), h.querySelector('.help-switch'), $('help-list'), h.querySelector('.help-note')];
    let f = $('help-keys');
    if (on === !!f) return;
    h.setAttribute('aria-labelledby', on ? 'about-title help-title' : 'help-title about-title');
    if (on) {
      f = hel('details', { id: 'help-keys' }, null, h);
      hel('summary', null, null, f).append(keys[0]);
      f.append(...keys.slice(1));
    } else { $('help-close').after(...keys); f.remove(); }
  }
  function openHelp() {
    const h = $('help');
    h.hidden = false;
    $('btn-help').setAttribute('aria-expanded', 'true');
    focusEl(h);
  }
  function closeHelp(restore) {
    const h = $('help');
    if (h.hidden) return;
    h.hidden = true;
    $('btn-help').setAttribute('aria-expanded', 'false');
    if (restore) focusEl($('btn-help'));
  }
  function toggleHelp() { if ($('help').hidden) openHelp(); else closeHelp(true); }
  // Package 12 (final review, MUST; WCAG 2.4.11): the setup drawer and the help are non-modal layers fixed over the page, so
  // keyboard focus that left one (Tab past its last control, Shift+Tab past its first, or back in from the browser's own
  // controls) landed on controls hidden under it. Such a move now closes the layer, focus staying where it went (as a
  // pointer press outside closes the help); a pointer's focus (a click beside the drawer) and the page's own focus moves
  // leave it open.
  let tabAt = -1e9, docLeft = false;
  function initFocusLeave() {
    window.addEventListener('keydown', (e) => { if (e.key === 'Tab') tabAt = performance.now(); }, true);
    window.addEventListener('blur', () => { docLeft = true; });
    document.addEventListener('focusin', (e) => {
      const t = e.target, byKey = docLeft || performance.now() - tabAt < 1000;
      docLeft = false;
      if (!byKey || !t || !t.closest || !keyFocus(t) || t.closest('#guide, #ex-sheet, #ex-halt')) return;
      if (!$('help').hidden && !t.closest('#help')) closeHelp(false);
      if (!$('setup').hidden && !t.closest('#setup, #help')) closeSetup(0);
      // (plan 5.4, stage 7, WCAG 2.4.11: so does a phone's open end card, a sheet over the page's foot: the focus stays where it
      // landed and comes into view, nothing is said, and the Final edition pill brings the card back)
      if (isPhone() && !$('endcard').hidden && !t.closest('#endcard, #setup, #help')) { closeEndcard('away'); t.scrollIntoView({ block: 'nearest' }); }
    });
  }

  // Package 12 (E2, K17; WCAG 1.4.13): Esc dismisses the map's tooltip (it stays away until the pointer leaves that
  // country) and the timeline's story or order tip, before anything else it closes.
  const tipsShown = () => !!(tip.el && !tip.el.hidden) || !!(tl.tip && !tl.tip.hidden);
  function hideTips() {
    if (tip.el && !tip.el.hidden) { tip.gone = tip.idx; setHidden(tip.el, true); }
    if (tl.tip && !tl.tip.hidden) hideStoryTip();
  }
  function handleEscape() {
    // Exercise mode (package 10): halted, Esc acts on nothing behind the cover (the page is inert), and only disarms the
    // cover's own two-press control; otherwise its sheet closes first, and an armed two-press control disarms.
    if (ex.halted) { exDisarm(); return true; }
    if (tipsShown()) { hideTips(); return true; }
    // (package 14, EP-2: in the planner Esc does nothing while a text field has the focus, and a changed plan asks first)
    // (U4R-1: while Start asks, Esc ends only the question, the planner open and focus on Start)
    if (exSheetOpen() && exArmedOn($('ex-pl-start'))) { exDisarm(); return true; }
    if (exSheetOpen()) { if (!document.activeElement.matches('#ex-pl textarea, #ex-pl input:not([type=radio], [type=checkbox])')) exClose(); return true; }
    if (exDisarm()) return true;
    if (guideOpen()) { closeGuide(true); return true; }
    if (!$('help').hidden) { closeHelp(true); return true; }
    if (!$('setup').hidden) { closeSetup(true); return true; }
    if (!$('country').hidden) { closePanel(true); return true; }
    if (!$('endcard').hidden) { closeEndcard(true); return true; }
    return false;
  }

  function onKey(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target || document.body;
    const tag = t.tagName;
    if (e.key === 'Escape') { if (handleEscape()) e.preventDefault(); return; }
    // (package 14, ER-1: under the reload cover there is no run, and no shortcut acts)
    if (!sim) return;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || t.isContentEditable) return;
    // Exercise mode (package 10): its sheet is modal like the guide (only Esc acts), and during an exercise the run's own
    // shortcuts (R, N, S, F, ".") do nothing and say why; Space plays or pauses only inside a turn.
    if (exSheetOpen() || (ex.lock && exKey(e, tag, t))) return;
    // Package 12 (E1): the key as the shortcuts read it (K10's matcher); with single-key shortcuts off, a character key
    // does nothing.
    const k = shortcutKey(e);
    if (!keysOn && CHAR_KEY.test(k)) return;
    // The guide is modal: only Esc and G (which closes it) act while it is open.
    if (guideOpen()) { if (k === 'G') { e.preventDefault(); closeGuide(true); } return; }
    // Inside the setup drawer or the help popover, only Esc and "?" act: R, N, Space and the arrows
    // would otherwise replay, reseed or scrub the run behind the dialog. (package 14, C1-2: with the drawer open, wherever focus is)
    if ((t.closest && t.closest('#setup, #help')) || !$('setup').hidden) { if (k === '?') toggleHelp(); return; }
    const role = t.getAttribute ? t.getAttribute('role') : null;
    switch (k) {
      case ' ': case 'Spacebar':
        if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || role === 'tab' || role === 'radio') return;
        e.preventDefault();
        togglePlay();
        break;
      case '.': e.preventDefault(); stepOnce(); break;
      case 'ArrowLeft': case 'ArrowRight':
        if (role === 'tab' || role === 'radio' || role === 'slider') return;
        if (!sim) return;
        e.preventDefault();
        setViewDay(viewDay() + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1));
        sayDay();   // (package 14, RA-G4R1-6: as the day buttons do)
        break;
      case '1': case '2': case '3': setSpeed(+k, true); announce(document.querySelector(`#speed [data-speed="${k}"]`).getAttribute('aria-label'), true); break;
      case 'R': keepFocus(replay); break;
      case 'N': keepFocus(newSeed); break;
      case '/': {
        e.preventDefault(); if (tableOn) setTable(false); focusEl($('country-search'));
        // (plan 5.4, stage 7: "/" is a move by keyboard: a phone's open end card closes as it does for Tab, and the field comes
        // clear of an open sheet, which the focus call alone does not do)
        const card = isPhone() && !$('endcard').hidden;
        if (card) closeEndcard('away');
        // (plan 5.4, acceptance's first step: on a phone with no sheet open the field comes into view too, by the least scroll that
        // shows it)
        if (isPhone()) $('country-search').scrollIntoView({ block: 'nearest' });
        // (plan 5.4, acceptance's second step, D1 with fix round 1: from 700 px, the end card open or not, the page stays where the field's box
        // already stands whole in the view and clear of the floating pill; else it moves by the least scroll that puts the field with its focus
        // ring whole in the view and clear of that pill, computed, so that the root's scroll padding for the pill adds nothing to the move)
        else {
          const f = $('country-search'), r = f.getBoundingClientRect(), q = $('final-pill'), p = q.getBoundingClientRect(), s = getComputedStyle(f);
          const k = s.outlineStyle === 'none' ? 0 : Math.max(0, (parseFloat(s.outlineWidth) || 0) + (parseFloat(s.outlineOffset) || 0));
          const side = (d) => !q.hidden && q.classList.contains('is-floating') && r.right + d > p.left && r.left - d < p.right;
          const d = r.top - k < 0 ? r.top - k : r.bottom + k - (side(k) ? p.top : innerHeight);   // (rounded outward: a scroll lands on a whole pixel)
          if (r.top < 0 || r.bottom > innerHeight || (side(0) && r.bottom > p.top && r.top < p.bottom)) scrollBy(0, d < 0 ? Math.floor(d) : Math.ceil(d));
        }
        break;
      }
      case 'S': openSetup(document.activeElement); break;
      case 'T': cycleTheme(); break;
      // Fog of war: F alone (ignored with Shift as with Ctrl, Alt or Meta).
      case 'F': if (!e.shiftKey) { e.preventDefault(); toggleFog(); } break;
      case 'G': {
        e.preventDefault();
        const a = document.activeElement;
        openGuide(a && a !== document.body ? a : $('btn-guide'));
        break;
      }
      case '?': toggleHelp(); break;
      default: break;
    }
  }

  /* ================
   * 25. Map tools, search, banner, resize
   * ================ */
  // (package 14, DM-8: the button's label says what a press will do, in place of aria-pressed, as the true-map toggle's two
  // labels do (plan 5.4, G2's rulings); a class styles its on state)
  function syncMetric() {
    const b = $('btn-metric');
    setText(b, W(metricHumans ? 'map.metric.on' : fogActive() ? 'map.metric.fog' : 'map.metric'));   // (package 14, rcU2-5, C2b-2: under fog it opens the reported figures)
    b.classList.toggle('on', metricHumans);
  }
  function initMapTools() {
    document.querySelectorAll('#region-chips button').forEach((b) => b.addEventListener('click', () => setRegion(b.dataset.region, true)));
    $('btn-metric').addEventListener('click', () => {
      metricHumans = !metricHumans;
      bodyClass('metric-humans', metricHumans);
      syncMetric();
      fillLegendStages();
      updateMapClasses();
      announce(W(metricHumans ? (fogActive() ? 'map.metric.saidFog' : 'map.metric.said') : 'map.metric.saidOff'), true);
    });
    $('btn-table').addEventListener('click', () => setTable(!tableOn));
    $('btn-theme').addEventListener('click', cycleTheme);

    const dl = $('country-options');
    const names = world.countries.filter((c) => c.key !== '010').map((c) => c.name).sort((a, b) => a.localeCompare(b));
    dl.innerHTML = names.map((n) => `<option value="${esc(n)}"></option>`).join('');
    const inp = $('country-search');
    // (package 12, E10, G3 review: the search's status line starts under its field, at every width: the field's start in the
    // row of map tools (--search-x), measured while the line has words and again when the row's width changes; Enter is a
    // deliberate search, so its "No country matches." is said again on a repeat)
    const tools = $('map-tools'), sst = $('search-status');
    const alignSearch = () => {
      if (!sst.textContent && !sst._t) return;
      const x = Math.max(0, Math.round(inp.getBoundingClientRect().left - tools.getBoundingClientRect().left - (parseFloat(getComputedStyle(tools).paddingLeft) || 0)));
      setPad(tools, '--search-x', x + 'px');
    };
    const searchStatus = (text) => { fieldStatus(sst, text, true, true); alignSearch(); };
    if (window.ResizeObserver) new ResizeObserver(alignSearch).observe(tools); else window.addEventListener('resize', alignSearch);
    // Enter is an explicit search (a partial name finds the first match). A list pick, or leaving the
    // box, opens a country only when the text is exactly its name, short name or ISO3 code, so
    // half-typed text never opens an unrelated country on blur.
    const go = (fuzzy) => {
      const q = inp.value.trim().toLowerCase();
      if (!q) return;
      const all = world.countries.filter((c) => c.key !== '010');
      const c = all.find((x) => x.name.toLowerCase() === q) ||
        all.find((x) => (x.shortName || '').toLowerCase() === q || (x.iso3 || '').toLowerCase() === q) ||
        (fuzzy ? all.find((x) => x.name.toLowerCase().startsWith(q)) || all.find((x) => x.name.toLowerCase().indexOf(q) >= 0) : null);
      // (package 12, E10: no match is said in a visible status line, not only by aria-invalid)
      if (!c) { if (fuzzy) { inp.setAttribute('aria-invalid', 'true'); searchStatus('No country matches.'); } return; }
      inp.removeAttribute('aria-invalid');
      // (final review: a search that finds a country says which one it opened, as a miss says "No country matches.", so
      // Enter is never silent; said again on a repeat)
      fieldStatus(sst, `Showing ${c.name}.`, false, true);
      alignSearch();
      // (RR1-1: Enter on the country already open takes the same way to it as a new pick; a list pick or leaving the box does not)
      if (selIdx === world.indexOf(c.key) && !$('country').hidden && !fuzzy) return;
      selectCountry(c.key, { trigger: inp });
      // (C1R-1: the status line takes its height 80 ms later, above the rail from 700 px: the route's scroll is measured again then)
      const k = c.key;
      setTimeout(() => { if (!isPhone() && !$('country').hidden && selIdx === world.indexOf(k)) selectCountry(k, { trigger: inp }); }, 120);
    };
    inp.addEventListener('change', () => go(false));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(true); } });
    inp.addEventListener('input', (e) => {
      inp.removeAttribute('aria-invalid');
      fieldStatus($('search-status'), '');
      if (e.inputType === 'insertReplacementText') go(false);   // picked from the list
    });

    // (final review: the skip link moves focus to the simulation without writing "#main" over the address's scenario code,
    // so a reload still opens the visitor's run; #main takes focus only for that move)
    const skip = document.querySelector('a.skip-link[href="#main"]'), main = $('main');
    if (skip && main) {
      skip.addEventListener('click', (e) => {
        e.preventDefault();
        main.setAttribute('tabindex', '-1');
        focusEl(main);
        try { main.scrollIntoView({ block: 'start' }); } catch (err) { /* ignore */ }
      });
      main.addEventListener('blur', () => main.removeAttribute('tabindex'));
    }
    if (mq('(pointer: coarse)').matches) setText($('demo-verb'), 'Tap');
    $('demo-dismiss').addEventListener('click', () => {
      setHidden($('demo-banner'), true);
      syncRunLabel();
      store.set('zed.demoDismissed', '1');
      focusEl($('btn-play'));
    });
  }

  /* ================
   * 25a. Fog of war: the toggle and the switch (package 6, SPEC §5.9)
   * ================ */
  // The labels that say "reported" while fog is on: [element, fog off, fog on].
  const fogLabelEls = () => (pg() ? [
    [document.querySelector('#tile-humans .tile-label'), T('tile.people'), T('tile.people.fog')],
    [document.querySelector('#tile-zombies .tile-label'), T('tile.active'), T('tile.active.fog')],
    [document.querySelector('#tile-fallen .tile-label'), T('tile.third'), T('tile.third.fog')],
    [$('cp-humans').previousElementSibling, T('cp.people'), T('cp.people.fog')],
    [$('cp-zombies').previousElementSibling, T('cp.active'), T('cp.active.fog')],
    [$('cp-dead').previousElementSibling, T('cp.dead'), T('cp.dead.fog')],
  ] : [
    [document.querySelector('#tile-humans .tile-label'), 'Humans left', 'Humans left (reported)'],
    [document.querySelector('#tile-zombies .tile-label'), 'Zombies', 'Zombies (reported)'],
    [document.querySelector('#tile-fallen .tile-label'), 'Countries fallen', 'Countries fallen (known)'],
    [$('cp-humans').previousElementSibling, 'Humans left', 'Humans left (reported)'],
    [$('cp-zombies').previousElementSibling, 'Zombies', 'Reported zombies'],
    [$('cp-dead').previousElementSibling, 'Dead', 'Reported dead'],
  ]);
  // The toggle's three controls (the map tools' button, the setup's checkbox and F) agree; without the observer
  // module they are hidden, and after an observer failure they are disabled for the rest of the run.
  function fogSyncControls() {
    const avail = !!zOfficial(), btn = $('btn-fog'), box = $('setup-fog');
    if (!btn || !box) return;
    setHidden(btn, !avail);
    setHidden($('setup-fog-row'), !avail);
    const failDis = avail && fog.failed && !!sim && fog.sim === sim, dis = failDis || (ex.lock && !exRevealed());
    setDisabled(btn, dis);
    setDisabled(box, dis);
    // An exercise locks fog on (package 10): the controls say so, and the viewer's own choice (zed.fog) is kept.
    const why = ex.lock ? xt('tr.locked') : FOG_UNAVAILABLE;
    btn.title = dis ? why : keysOn ? 'Show only official figures (F)' : 'Show only official figures';
    if (dis) box.title = why; else box.removeAttribute('title');
    const on = (fog.on || ex.lock) && !failDis;
    // While "Show the true map" is on, the button reads not pressed: the official view is not on screen
    setAttr(btn, 'aria-pressed', on && !fog.trueMap);
    if (box.checked !== on) box.checked = on;
    setHidden($('fog-stamp'), !fogActive());
    // (package 14, FW-9 and RS-2: the true map says so in the masthead and on the map, and a phone's end card folds to a
    // strip under it; FW-3: the fog note goes when fog does)
    // (rcU6-2: an exercise's true map too, which can end with no outcome)
    const tm = !!(fog.trueMap && sim && (sim.outcome || ex.lock) && fog.sim === sim && fog.obs);
    setHidden($('true-stamp'), !tm);
    setHidden($('true-banner'), !tm);
    if (!$('final-pill').hidden) showFinalPill();   // (U3R-1: the pill leaves the banner's place as it shows)
    $('endcard').classList.toggle('is-strip', tm && isPhone());
    // (C3-4: the note says the truth comes at the end, so it goes then, and the stamp has nothing to open; an exercise's stays)
    const over = !!(sim && sim.outcome && !ex.lock);
    if (!fogActive() || over) fogNote(false);
    // (RA-G5R0-2: a stamp disabled while it holds focus first hands focus to Play, in view, so it never falls to the page)
    if (over && document.activeElement === $('fog-stamp')) { focusEl($('btn-play')); $('btn-play').scrollIntoView({ block: 'nearest' }); }
    setDisabled($('fog-stamp'), over);
    bodyClass('fog-on', fogActive());
  }
  // Package 11: the framing stamp's element (id), made once in parent before `before` (pathogen mode only).
  function pgStampEl(id, parent, before, cls) {
    let el = $(id);
    if (!el && PGE && parent) { el = hel(cls ? 'span' : 'p', { id, class: cls || 'pg-stamp-line' }, ZT.STAMP); parent.insertBefore(el, before || null); }
    return el;
  }
  // Package 11: the run on screen changed mode (startRun). Everything built for a mode follows: the static texts (the
  // zombie ones restored exactly as the page's markup has them), the masthead's stamp, the timeline's fifth band and
  // hospital line, the panel's chart, the World response's levers, the odds' words, the fallen strip, the guide (rebuilt
  // when next opened); fogModeSync then rebuilds the labels, the legend, the table head and the board.
  let modeTexts = null;
  function applyMode(mode) {
    if (mode === MODE || !PGE) return;
    MODE = mode;
    const on = pg();
    if (!modeTexts) {
      // [element, its zombie text (the markup's), the pathogen key]; the standfirst (package 14: zombie mode's names the five
      // simulations; disease mode's counts the countries, #standfirst-n)
      modeTexts = [[document.querySelector('.standfirst'), null, 'mast.standfirst'],
        [$('cp-bitten').previousElementSibling, null, 'cp.exposed'], [$('cp-hidden-row').querySelector('dt'), null, 'cp.fifth'],
        [$('cp-route-title'), null, 'cp.route'], [$('cp-why-title'), null, 'cp.why'], [$('board-title'), null, 'board.title'], [$('fog-note-t'), null, 'fog.note']];
      for (const m of modeTexts) m[1] = m[0].textContent;
    }
    for (const [el, z, key] of modeTexts) {
      const t = on ? T(key, { n: $('standfirst-n').textContent }) : z;
      if (el.textContent !== t) el.textContent = t;
    }
    syncMetric();
    bodyClass('is-pathogen', on);
    // (plan 5.4, stage 7: a reset that no present path needs, since applyMode acts only on a change of mode and that always
    // changes tileRoom's key; it stays so that the first render of a run measures the tiles' room under that run's own layout)
    tileKey = -1;
    oddsPh();   // (package 12, E16: the empty bar's words in the mode's terms)
    setHidden(pgStampEl('pg-stamp', $('fog-stamp').parentNode, $('fog-stamp').nextSibling, 'pg-stamp'), !on);
    setHidden($('fallen-strip'), on);
    pgTimeline(on);
    initResponse();
    labelOdds();
    if (table.sort === 'humans') table.dir = on ? -1 : 1;
    $('cp-bars')._for = -1;
    guide.built = false;
    fogShown = null;
  }
  // The timeline's and the panel chart's pathogen marks (the recovered band; the world in hospital on the log axis, with
  // its label; the recovered band's label), made on entering pathogen mode and removed on leaving it, so a zombie
  // run's charts are exactly as before.
  function pgTimeline(on) {
    if (on && !tl.pRec) {
      tl.pRec = sv('path', { class: 'area-recovered' });
      tl.svg.insertBefore(tl.pRec, tl.pDead);
      tl.pHospHalo = sv('path', { class: 'line-log-halo line-log-halo--thin' });
      tl.pHosp = sv('path', { class: 'line-hosp-log' });
      tl.svg.insertBefore(tl.pHospHalo, tl.labels[0]);
      tl.svg.insertBefore(tl.pHosp, tl.labels[0]);
      tl.recLabel = sv('text', { class: 'band-label', dy: '0.35em' });
      tl.hospLabel = sv('text', { class: 'log-label log-label--hosp', dy: '0.35em' });
      tl.recLabel.textContent = T('tl.band.recovered');
      tl.hospLabel.textContent = T('tl.log.hospital');
      tl.svg.insertBefore(tl.recLabel, tl.hidLabel);
      tl.svg.insertBefore(tl.hospLabel, tl.hidLabel);
      tl.pgPaths = [tl.pRec, tl.pHosp, tl.pHospHalo];
      tl.pgLabels = [tl.recLabel, tl.hospLabel];
      cpc.pRec = sv('path', { class: 'area-recovered' });
      cpc.svg.insertBefore(cpc.pRec, cpc.pDead);
    } else if (!on && tl.pRec) {
      for (const el of tl.pgPaths.concat(tl.pgLabels, [cpc.pRec])) el.remove();
      tl.pRec = tl.pHosp = tl.pHospHalo = tl.recLabel = tl.hospLabel = cpc.pRec = null;
      tl.pgPaths = tl.pgLabels = null;
    }
    tl.labels.forEach((el, k) => { el.textContent = on ? T('tl.band.' + k) : ['Humans', 'Bitten', 'Zombies', 'Dead'][k]; el._len = 0; });
    tl.logLabels.forEach((el, k) => { el.textContent = on ? T('tl.log.' + k) : ['Zombies', 'Bitten'][k]; el._len = 0; });
    tl.offLabels[1].textContent = on ? T('tl.off.1') : 'Zombies (reported)';
    tl.offLabels[1]._len = 0;
    tl.axisKey = '';
  }
  // The mode on screen changed (a new run, the toggle, "Show the true map", or a failure): everything that depends on it
  // at build time follows (labels, legend, table head, Regions list, board rows, caches, the dispatches already seen).
  let fogShown = false;   // the mode the surfaces were last built for
  function fogModeSync() {
    const on = fogActive();
    fogSyncControls();
    vcache.sim = null; rvcache.sim = null; ovc.obs = null;
    fogMarkSeen();
    syncMetric();
    if (on === fogShown) return;
    fogShown = on;
    for (const [el, off, onText] of fogLabelEls()) if (el) setText(el, on ? onText : off);
    // (pathogen mode in fog, R-T round 3: the reported active cases are a re-estimate at the day's rate of counting, which
    // can exceed the reported cases; the tile and the panel's row say why. No title otherwise, as zombie mode has none)
    if (PGE) for (const el of [$('tile-zombies'), $('cp-zombies').previousElementSibling]) { if (on && pg()) setAttr(el, 'title', T('active.fogTitle')); else el.removeAttribute('title'); }
    setHidden($('cp-bitten').parentNode, on);
    setHidden($('cp-asof'), !on);
    if (on && table.sort === 'first') table.sort = 'last';
    else if (!on && table.sort === 'last') table.sort = 'first';
    buildTableHead();
    measuresHead();
    for (const li of board.items.values()) li.remove();
    board.items.clear();
    cpr.i = -1;
    fillLegendStages();
    fillLegendMarks();
    if (META_BY_KEY.surveillance) setSlider('surveillance', sim ? sim.params.surveillance : setup.resp.surveillance);
  }
  // Switch every surface within one frame: map, tiles, timeline, feed, story bar, board, table, panel, tooltip, legend
  // and the fallen strip; turning fog off shows the truth at once.
  function fogRefresh() {
    if (!sim) return;
    fogModeSync();
    fxClearMotion();
    fx.staticList = null;
    fx.staticKey = '';
    fxRingsRebuild();
    map.ovSig = [];   // (package 14, SPEC B.1 item 34: every overlay drawn again, so the true map's outlines go with it)
    rebuildFeed();
    headlineForView();
    tl.storyKey = '';
    tl.storySig = '';
    drawTimelineAll();
    syncResponseState();
    renderRespResult();
    renderView();
    updateMapAria();
    boardT(true);
    panelT(true);
    if (tableOn) tableT(true);
    if (tip.idx >= 0) tipT(true);
    if (sim.outcome && !$('endcard').hidden) renderReveal();
    fxRender(performance.now());
  }
  const FOG_ON_TEXT = 'Fog of war on: you see only what governments report, as of their last report.';
  const FOG_OFF_TEXT = 'Fog of war off: you see the true state.';
  // (package 14, FW-3: × dismisses the note for the page session, in memory, D20 and D16; the stamp still opens it)
  let fogNoteGone = false;
  function fogNote(on) {
    setHidden($('fog-note'), !on);
    setAttr($('fog-stamp'), 'aria-expanded', !!on);
  }
  function setFog(on) {
    // Locked during an exercise: zed.fog is never written (package 10). (Package 14, ER-11: after the reveal the toggle
    // shows the true map or the official figures.)
    if (!zOfficial() || ex.lock) { if (ex.lock) exMapFlip(); return; }
    on = !!on;
    if (fog.failed && sim && fog.sim === sim) { fogSyncControls(); return; }   // unavailable for this run
    // (package 14, rcU3-3: switched off at the end of a fog run, the view is "Show the true map"'s, with its stamp, banner and way back)
    const end = !on && (fog.on || fog.trueMap) && !!(sim && sim.outcome && fog.sim === sim && fog.obs);
    const changed = fog.on !== on || fog.trueMap !== end;
    fog.on = on;
    fog.trueMap = end;
    store.set('zed.fog', on ? '1' : '0');
    if (fogActive()) fog.everOn = true;
    if (!changed) { fogSyncControls(); return; }
    fogRefresh();
    announce(end ? 'Showing the true map.' : on ? FOG_ON_TEXT : FOG_OFF_TEXT, true);
  }
  // The button and F: after "Show the true map", one press returns to the official view (fog stays on).
  // (package 14, FW-3: fog switched on by the button or F shows the note under the map)
  // (acceptance's fix round 1, U3A-1, U2A-2, C5A-1: the note opens above the map's tools, so the page moves by what that adds above them, and
  // Fog of war, the transport and Ready's cue keep their place where the tools stood in the view. U3A-2: on a phone, leaving the true map's
  // strip brings the end card back over the page; a focus outside it goes to the card's toggle, as the banner's way back does)
  function toggleFog() {
    const n = $('fog-note'), t = $('map-tools'), was = n.hidden, y0 = t.getBoundingClientRect().top, strip = fog.trueMap;
    setFog(fog.trueMap ? true : !fog.on); if (fogActive() && !fogNoteGone && !sim.outcome) fogNote(true);
    if (was && !n.hidden && y0 >= 0 && y0 < innerHeight) { const dy = t.getBoundingClientRect().top - y0; if (dy > 0) scrollBy(0, dy); }
    const ec = $('endcard'), b = $('ec-reveal-map');
    if (strip && !fog.trueMap && isPhone() && !ec.hidden && !ec.contains(document.activeElement) && focusable(b)) { focusEl(b); b.scrollIntoView({ block: 'nearest' }); }
  }
  function initFog() {
    fog.on = store.get('zed.fog') === '1';
    $('btn-fog').addEventListener('click', toggleFog);
    $('setup-fog').addEventListener('change', (e) => setFog(e.target.checked));
    // (package 14: FW-9's two states, said at once (FW-10); RS-2: on phones and tablets the map comes into view, and its
    // banner turns the official figures back on)
    const tmap = (on) => {
      if (!fog.obs || !sim || !sim.outcome) return;
      fog.trueMap = on;
      if (!on && !fog.on) { fog.on = true; store.set('zed.fog', '1'); }   // (rcU3-3: the official figures, after fog was switched off at the end)
      fogRefresh();
      announce(on ? 'Showing the true map.' : 'Back to official figures.', true);
      if (on && !isDesktop()) {
        // (package 14, C6-2: when the press moves the page, off a phone's fixed sheet, focus goes with it to the banner's way back)
        const to = Math.min(scrollY + map.wrap.getBoundingClientRect().top, document.documentElement.scrollHeight - innerHeight), moved = !isPhone() && Math.abs(to - scrollY) > 1;
        try { map.wrap.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ }
        if (moved) focusEl($('true-off'));
      }
    };
    $('ec-reveal-map').addEventListener('click', () => tmap(!fog.trueMap));
    $('true-off').addEventListener('click', () => {
      if (ex.lock) exMapFlip(); else tmap(false);
      const b = $('ec-reveal-map'), t = focusable(b) ? b : $('btn-fog');   // (with the card closed, Fog of war)
      focusEl(t);
      t.scrollIntoView({ block: 'nearest' });
    });
    // (FW-3: the stamp reopens the note; the note links to the guide's section and can be dismissed, focus going back to
    // Fog of war, or to the stamp while Fog of war is disabled, as in an exercise)
    // (RA-G2R1-2: the stamp says so in aria-expanded and brings the note into view; when that takes the stamp out of it, focus
    // goes with the note; open and in view, a press closes it)
    $('fog-stamp').addEventListener('click', () => {
      const n = $('fog-note'), foot = viewFoot(), r0 = n.getBoundingClientRect();
      if (!n.hidden && r0.top >= 0 && r0.bottom <= foot) { fogNoteGone = true; fogNote(false); return; }
      fogNote(true);
      const r = n.getBoundingClientRect(), dy = r.top < 0 ? r.top - 8 : Math.max(0, r.bottom - foot + 8);
      if (!dy) return;
      const sb = $('fog-stamp').getBoundingClientRect(), away = sb.top - dy < 0 || sb.bottom - dy > foot;   // (RA-G5R0-11: whole, or away)
      scrollBy({ top: dy, behavior: reduced() ? 'auto' : 'smooth' });
      if (away) focusEl(n);
    });
    // (RA-G5R0-3: the focused control comes into view, above a phone's dock, as sheetClosed's does)
    $('fog-note-x').addEventListener('click', () => {
      const f = $('btn-fog'), t = f.disabled ? $('fog-stamp') : f;
      fogNoteGone = true; fogNote(false); focusEl(t);
      const b = t.getBoundingClientRect();
      if (b.top < 0 || b.bottom > viewFoot()) t.scrollIntoView({ block: 'nearest' });
    });
    $('fog-note-g').addEventListener('click', () => {
      openGuide($('fog-note-g'));
      const s = $('g-official'), h = s && (s.querySelector('h3, h4') || s);
      if (h) { if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.scrollIntoView(); focusEl(h); }
    });
    // (FW-7: a country named in the reveal opens its panel, as a route step does)
    $('ec-reveal-list').addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (b) selectCountry(b.getAttribute('data-key'), { trigger: b }); });
    fogSyncControls();
  }

  let layoutRaf = 0;
  function scheduleLayout() {
    if (layoutRaf || ex.halted) return;
    layoutRaf = requestAnimationFrame(() => {
      layoutRaf = 0;
      if (!tableOn) layoutMap(false);
      layoutTimeline(false);
      tl.hScale = null;
      drawRules();
      positionCallout();
      fitSegLabels();
      if (!$('final-pill').hidden) showFinalPill();
    });
  }
  function initResize() {
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(scheduleLayout);
      ro.observe(map.wrap);
      ro.observe($('timeline'));
    }
    window.addEventListener('resize', scheduleLayout);
    onMQ(MQ.phone, () => { scheduleLayout(); labelOdds(); if (selIdx >= 0) renderPanel(true); });
    onMQ(MQ.desktop, () => { positionCallout(); exFacPlace(); syncReady(); });
    onMQ(MQ.reduced, () => { fxClearMotion(); fx.staticList = null; fxRender(performance.now()); });
    onMQ(MQ.dark, onThemeChange);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (rafId > 0) { cancelAnimationFrame(rafId); rafId = 0; } }
      else kick();
    });
    window.addEventListener('hashchange', () => {
      if (ex.lock || ex.resume) return;   // never during an exercise (package 10) or under the reload cover (package 14)
      let h = '';
      try { h = decodeURIComponent(String(window.location.hash || '').replace(/^#/, '')); } catch (e) { h = ''; }
      const dec = decodeCode(h);
      // (acceptance's fix round 5: also where nothing starts below: an entry whose code is the run's own, or the page's address with no code)
      if (dec || !h) rdyKeep();
      if (!dec) return;
      const cur = run && !run.demo ? encodeCode(run.pz, run.seed, run.params0, run.region) : '';
      if (encodeCode(dec.pz, dec.seed, dec.params, dec.region) === cur) return;
      loadIntoSetup(dec);
      startRun({ pz: dec.pz, region: dec.region, params: Object.assign({}, isPgParams(dec.params) ? PGE.DEFAULT_PARAMS : ZSim.DEFAULT_PARAMS, dec.params), seed: dec.seed, src: 'code', autoplay: false });
      rdyLink();
    });
  }

  /* ================
   * 25b. How it works: the guide (realism package 3, SPEC §5.8)
   * ================ */
  // Formula ranges that are not engine constants. Each is read off one expression in src/sim.js, which must still
  // appear there verbatim (test/build.test.mjs checks it). A package that changes an expression changes its text here
  // in the same change.
  const GUIDE_FORMULA_FACTS = Object.freeze({
    closeLag: { text: 'after 2–10 days', expr: 'Math.round(2 + 8 * (1 - gov[i]))' },
    lockLag: { text: 'after 1–5 days', expr: 'Math.round(1 + 4 * (1 - gov[i]))' },
    airKeep: { text: 'keep 1–30% of their traffic', expr: '1 - (0.7 + 0.29 * gov[j])' },
    borderStop: { text: 'stops 60–95% of bitten people', expr: '1 - (0.6 + 0.35 * gov[j])' },
    collapseAt: { text: '3–20% of the crowd', expr: 'zp > 0.03 + 0.12 * g + 0.05 * mil[i]' },
    substeps: { text: 'four to twenty-four small steps', expr: 'Math.min(24, Math.max(4,' },
  });
  const ff = (id) => esc(GUIDE_FORMULA_FACTS[id].text);
  // (R-T round 5: the share of flights a grounding cuts, "by 70–99%", read off airKeep's range, so the disease guide's Travel
  // rule follows the expression test/build.test.mjs checks in src/sim.js)
  const airCutText = () => { const m = /(\d+)–(\d+)%/.exec(GUIDE_FORMULA_FACTS.airKeep.text); return m ? `by ${100 - +m[2]}–${100 - +m[1]}%` : ''; };
  const medianOf = (a) => {
    const s = a.slice().sort((x, y) => x - y), n = s.length;
    return !n ? 0 : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  };
  const inhabitedGov = () => { const g = []; for (let i = 0; i < N; i++) if (world.inhabited[i]) g.push(+world.gov[i] || 0); return g; };
  // Numbers the guide derives from the engine's constants and world (smoke test U-5 recomputes each one directly).
  const GUIDE_DERIVED = Object.freeze({
    annTypical: { about: 'ANN_MEAN × (1 − the median govIndex of the inhabited countries)', f: (K) => K.ANN_MEAN * (1 - medianOf(inhabitedGov())) },
    annBest: { about: 'ANN_MEAN × (1 − the largest govIndex)', f: (K) => K.ANN_MEAN * (1 - Math.max(...inhabitedGov())) },
    // Readiness after the global alert is 1 − exp(−t·(0.2 + govIndex)/PREP_DAYS): 63% of the way after PREP_DAYS/(0.2 + gov) days.
    prepBest: { about: 'PREP_DAYS / (0.2 + the largest govIndex)', f: (K) => K.PREP_DAYS / (0.2 + Math.max(...inhabitedGov())) },
    prepTypical: { about: 'PREP_DAYS / (0.2 + the median govIndex)', f: (K) => K.PREP_DAYS / (0.2 + medianOf(inhabitedGov())) },
    prepWorst: { about: 'PREP_DAYS / (0.2 + the smallest govIndex)', f: (K) => K.PREP_DAYS / (0.2 + Math.min(...inhabitedGov())) },
    worldFallsAt: { about: 'ceil(WORLD_FELL_COUNTRIES × ruleCount)', f: (K) => Math.ceil(K.WORLD_FELL_COUNTRIES * ruleCount()) },
    seaExodusMin: { about: 'SEA_BOAT_VOL × SEA_EXODUS', f: (K) => K.SEA_BOAT_VOL * K.SEA_EXODUS },
    kappaLock: { about: 'KAPPA_MAX × LOCK_RESP_MULT', f: (K) => K.KAPPA_MAX * K.LOCK_RESP_MULT },
    sigmaLock: { about: 'SIGMA_MAX × LOCK_RESP_MULT', f: (K) => K.SIGMA_MAX * K.LOCK_RESP_MULT },
    // Fog of war (package 6): from ZOfficial's own helpers, over the inhabited countries, never re-derived here. Shares are
    // a Shambler's (DEFAULT_PARAMS: stealth 0.2) at surveillance ×1, counting fully ramped up.
    obsLagTypical: { about: 'the median of ZOfficial.lagOf(world, i).cases', f: () => medianOf(fogOverWorld((Z, i) => Z.lagOf(world, i).cases)) },
    obsCaseTypical: { about: 'the median of ZOfficial.caseShare(world, i, DEFAULT_PARAMS)', f: () => medianOf(fogOverWorld((Z, i) => Z.caseShare(world, i, ZSim.DEFAULT_PARAMS))) },
    obsCaseBest: { about: 'the largest ZOfficial.caseShare(world, i, DEFAULT_PARAMS)', f: () => Math.max(...fogOverWorld((Z, i) => Z.caseShare(world, i, ZSim.DEFAULT_PARAMS))) },
    obsCaseWorst: { about: 'the smallest ZOfficial.caseShare(world, i, DEFAULT_PARAMS)', f: () => Math.min(...fogOverWorld((Z, i) => Z.caseShare(world, i, ZSim.DEFAULT_PARAMS))) },
    obsDeathTypical: { about: 'the median of ZOfficial.deathShare(world, i)', f: () => medianOf(fogOverWorld((Z, i) => Z.deathShare(world, i))) },
  });
  // A ZOfficial helper's value for every inhabited country (empty without the module).
  function fogOverWorld(fn) {
    const Z = zOfficial(), out = [];
    if (!Z) return out;
    for (let i = 0; i < N; i++) if (world.inhabited[i]) out.push(+fn(Z, i));
    return out;
  }
  // Fog of war: the evidence the official-figures model is anchored on, as the guide quotes it. Literals only from here,
  // each a fragment of a row of SPEC §2.13's evidence table (as reviewer R-E verified it); test/build.test.mjs (U6-B)
  // checks that every text appears there.
  const GUIDE_EVIDENCE = Object.freeze([
    { text: 'a median of about 51 infections per confirmed case worldwide in the third quarter of 2020 (about 1.9% reported), and 10.5 in the third quarter of 2021 (about 9.5%)', source: 'Bergeri et al. 2022, PLOS Medicine' },
    { text: 'CDC multiplied reported Ebola cases by 2.5 (about 40% reported)', source: 'Meltzer et al. 2014, MMWR' },
    { text: '14.83M excess deaths against 5.42M reported, so 2.74× (about 36% reported)', source: 'Msemburi et al. 2023, Nature' },
    { text: 'Nearly 40% of the world\'s deaths go unregistered', source: 'WHO SCORE assessment' },
    { text: 'the median outbreak took 20 days from its start to discovery and 32 days from its start to public communication', source: 'Kluberg et al. 2016, Emerging Infectious Diseases' },
    { text: 'symptom onset to report averaged 3.2 days', source: 'Shim et al. 2022, J Clin Med (Korea)' },
    { text: 'the median time from onset to laboratory confirmation was 12 days (range 8–18) in early January 2020 and 3 (1–7) by early February', source: 'WHO–China Joint Mission, 2020' },
    { text: 'Tanzania stopped publishing COVID-19 figures at 509 cases and 21 deaths', source: 'BBC News, 2020' },
  ]);

  // world.<name>: counts read off the world the page runs on.
  function guideWorld() {
    const w = world, nL = w.landFrom[N];
    let land = 0, link = 0, open = 0, restricted = 0;
    for (let e = 0; e < nL; e++) {
      if (w.landIsLink && w.landIsLink[e]) { link++; continue; }
      land++;
      const c = w.landClass ? w.landClass[e] : 0;
      if (c === 1) open++; else if (c === 2) restricted++;
    }
    // Package 4: regions and split countries (splitSmall: split by the 80M rule though under 1M km²).
    let splitSmall = 0, rMin = Infinity, rMax = 0;
    for (let i = 0; i < N; i++) {
      if (!isSplit(i)) continue;
      if (+w.countries[i].areaKm2 < SPLIT_RULE.areaKm2) splitSmall++;
      rMin = Math.min(rMin, rCount(i)); rMax = Math.max(rMax, rCount(i));
    }
    return {
      inhabitedCount: w.inhabitedCount, ruleCount: ruleCount(), points: pointCount,
      airEdges: w.airTo.length, airports: w.airports.length,
      landPairs: land / 2, linkPairs: link / 2, openPairs: open / 2, restrictedPairs: restricted / 2,
      nR: NR, splitCount: NR ? +w.splitCount || 0 : 0, splitSmall, regionsMin: NR ? rMin : 0, regionsMax: rMax,
    };
  }
  // zdata.<name>: the sea list and the closed borders, from window.ZDATA.
  function guideZdata() {
    const sea = ZDATA.sea || [], vol = { ferry: [], boat: [] };
    for (const r of sea) for (const v of r.vol || []) if (v != null && v > 0 && vol[r.kind]) vol[r.kind].push(+v);
    const mult = (ZDATA.closedBorders || []).map((b) => +b.mult).filter((m) => isFinite(m));
    const lo = (a) => (a.length ? Math.min(...a) : NaN), hi = (a) => (a.length ? Math.max(...a) : NaN);
    return {
      seaRoutes: sea.length, seaFerryMin: lo(vol.ferry), seaFerryMax: hi(vol.ferry), seaBoatMin: lo(vol.boat), seaBoatMax: hi(vol.boat),
      closedBorders: (ZDATA.closedBorders || []).length, closedMultMin: lo(mult), closedMultMax: hi(mult),
    };
  }
  // The value behind a data-src: CONSTANTS.<K>, PARAM_META.<key>.<field>, PRESETS.<id>.params.<key>,
  // DEFAULT_PARAMS.<key>, world.<name>, world.c.<ISO3>, zdata.<name> or derived.<name>.
  let guideCache = null;
  function guideValue(src) {
    const p = src.split('.');
    if (!guideCache) guideCache = { w: guideWorld(), z: guideZdata() };
    switch (p[0]) {
      case 'CONSTANTS': return KC[p[1]];
      case 'OFFICIAL': { const Z = zOfficial(); return Z && Z.CONSTANTS ? Z.CONSTANTS[p[1]] : undefined; }
      case 'PARAM_META': return META_BY_KEY[p[1]] ? META_BY_KEY[p[1]][p[2]] : undefined;
      case 'PRESETS': return ZSim.PRESETS[p[1]] ? ZSim.PRESETS[p[1]].params[p[3]] : undefined;
      case 'DEFAULT_PARAMS': return ZSim.DEFAULT_PARAMS[p[1]];
      case 'world': {
        if (p[1] === 'c') { const i = world.countries.findIndex((c) => c.iso3 === p[2]); return i >= 0 ? world.c[i] : undefined; }
        return guideCache.w[p[1]];
      }
      case 'zdata': return guideCache.z[p[1]];
      case 'derived': return GUIDE_DERIVED[p[1]] ? GUIDE_DERIVED[p[1]].f(KC) : undefined;
      // Package 11: PG.CONSTANTS.<K>[.<k>], PG.PRESETS.<id>.params.<key>, PG.derive.<id>.<field>, PG.derived.<name>.
      case 'PG': {
        if (!PGE) return undefined;
        const P = PGE.PRESETS[p[2]];
        if (p[1] === 'CONSTANTS') { const v = PGK[p[2]]; return p.length > 3 ? (v ? v[p[3]] : undefined) : v; }
        if (p[1] === 'PRESETS') return P ? P.params[p[4]] : undefined;
        if (p[1] === 'derive') return P ? PGE.derive(P.params)[p[3]] : undefined;
        if (p[1] === 'derived') return PG_DERIVED[p[2]] ? PG_DERIVED[p[2]]() : undefined;
        return undefined;
      }
      default: return undefined;
    }
  }
  // Package 11: numbers the pathogen guide derives from PATHOGEN.CONSTANTS, the COVID-19-like preset and ZSim.CONSTANTS
  // (smoke test U11-8 recomputes each one directly). At the ORDER_SCALE anchor's France (ANCHOR.GOV, ANCHOR.HEALTH), full
  // readiness, tracing saturated and fear below the cut: isolation's share qZ; Rt/R0 under guidance and isolation alone,
  // and with a full order; the effectiveness at which the cut reaches ORDER_CAP; the orders lever's lines (1 in N people).
  const PG_DERIVED = {
    qZFrance: () => { const A = PGK.ANCHOR, D = PGE.derive(PGE.PRESETS.covid.params).D, sg = A.HEALTH * (0.3 + 0.7 * A.GOV) / PGK.ISO_DELAY; return sg / (sg + 1 / D); },
    guidance: () => { const th = PGE.PRESETS.covid.params.presym; return (1 - PGK.ORDER_SCALE * 0.15 * PGK.ANCHOR.GOV) * (th + (1 - th) * (1 - PG_DERIVED.qZFrance())); },
    fullOrder: () => { const th = PGE.PRESETS.covid.params.presym; return (1 - Math.min(PGK.ORDER_CAP, PGK.ORDER_SCALE * 0.4 * PGK.ANCHOR.GOV)) * (th + (1 - th) * (1 - PG_DERIVED.qZFrance())); },
    capGov: () => PGK.ORDER_CAP / (0.4 * PGK.ORDER_SCALE),
    halfClear: () => PGK.PG_CLEAR_DAYS / 2,
    lateInv: () => 1 / (PGK.ORDER_LEVELS[1] * KC.LOCK_Z),
    countInv: () => 1 / (PGK.ORDER_LEVELS[2] * KC.LOCK_Z),
    earlyInv: () => 1 / (PGK.ORDER_LEVELS[3] * KC.LOCK_Z),
  };
  // Formats: n (as is, thousands separated), pct (×100 with "%"), pctr (×100 rounded to a whole percent, for shares
  // derived from the data, such as the official-figures medians), x ("×" prefix), inv (1/value, thousands separated),
  // int, days (a whole number of days).
  function gvFormat(v, fmt) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    const clean = (x) => +(+x).toPrecision(10);
    const num = (x) => { x = clean(x); return Math.abs(x) >= 1000 ? x.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(x); };
    switch (fmt) {
      case 'pct': return num(v * 100) + '%';
      case 'pctr': return Math.round(v * 100) + '%';
      case 'x': return '×' + num(Math.round(v * 100) / 100);
      case 'inv': return Math.round(1 / v).toLocaleString('en-US');
      case 'int': return Math.round(v).toLocaleString('en-US');
      case 'days': return String(Math.round(v));
      // (package 11: a disease share, as the setup shows it; one or three decimals)
      case 'share': return pgShare(v);
      case 'd1': return String(+v.toFixed(1));
      case 'd3': return String(+v.toFixed(3));
      case 'd5': return String(+v.toFixed(5));
      default: return num(v).replace(/^-(?=\d)/, MINUS); // a true minus sign, as in the tables
    }
  }
  const gv = (src, fmt) => `<span class="gv" data-src="${esc(src)}" data-fmt="${fmt || 'n'}">${esc(gvFormat(guideValue(src), fmt || 'n'))}</span>`;
  const K_ = (k, fmt) => gv('CONSTANTS.' + k, fmt);

  // The Regions section (package 4, #guide-regions) only with an engine and data that have regions.
  const GUIDE_SECTIONS_ALL = [
    ['g-what', 'What this is'], ['g-day', 'One day'], ['g-people', 'Seven groups'], ['g-rules', 'The rules'],
    ['guide-regions', 'Regions'], ['g-strains', 'The strains'], ['g-data', 'The data'], ['g-real', 'How realistic'],
    ['g-unreal', 'Deliberately unrealistic'],
  ];
  const guideSections = () => GUIDE_SECTIONS_ALL.filter(([id]) => id !== 'guide-regions' || NR > 0);
  // attrs: extra attributes on the section (data-regional on the Regions section).
  const gSec = (id, title, body, attrs) => `<section class="g-sec" id="${id}" aria-labelledby="${id}-h"${attrs || ''}><h3 id="${id}-h" tabindex="-1">${esc(title)}</h3>${body}</section>`;
  // Sentences that name sub-national regions carry data-regional (SPEC §5.3); empty without regions.
  const gReg = (html) => (NR > 0 ? `<span data-regional>${html}</span>` : '');
  const gRule = (title, body, id) => `<div class="g-rule"${id ? ` id="${id}"` : ''}><h4>${esc(title)}</h4>${body}</div>`;
  const gSw = (cls) => `<svg class="g-sw" viewBox="0 0 22 12" width="22" height="12" aria-hidden="true" focusable="false"><rect class="${cls}" x="0.5" y="0.5" width="21" height="11"/>${cls === 'area-bitten' ? '<rect class="area-bitten-hatch" x="0.5" y="0.5" width="21" height="11"/>' : ''}</svg>`;
  const gChip = (cls, label) => `<span class="chip chip--${cls}">${esc(label)}</span>`;
  // A table that scrolls sideways inside its own frame on a narrow screen; its title stays outside, always readable.
  let gTableN = 0;
  const gTable = (cls, title, head, body) => {
    const id = 'g-tbl-' + (++gTableN);
    return (title ? `<p class="g-cap" id="${id}">${esc(title)}</p>` : '') +
      `<div class="g-table-wrap" tabindex="0" role="region"${title ? ` aria-labelledby="${id}"` : ' aria-label="Table"'}><table class="g-table ${cls}"${title ? ` aria-labelledby="${id}"` : ''}><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  };
  // A harness display string, with true minus signs.
  const dispText = (t) => String(t == null ? '' : t).replace(/(^|[\s[(·])-(?=\d)/g, '$1' + MINUS);
  const rho = (v) => (typeof v === 'number' && isFinite(v) ? dispText(v.toFixed(2)) : '—');
  // "0.60 [0.46, 0.71] (n=85)": a score with its 90% interval and n, two decimals like the baselines; '' without an interval.
  const rhoCI = (r) => (r && typeof r.value === 'number' && Array.isArray(r.ci90) && r.ci90.length === 2
    ? `${rho(r.value)} [${rho(r.ci90[0])}, ${rho(r.ci90[1])}]${typeof r.n === 'number' ? ` (n=${r.n})` : ''}` : '');
  // A bundled row's result pill: "Pass" or "Fail" (or the harness's own word). Package 5 (SPEC §5.8): a passing row
  // the harness flags as near its limit gets a second pill, "Near limit", whose title is the margin. The flag is
  // information only: it never shows on a row that does not pass.
  const gNear = (r) => !!(r && r.status === 'PASS' && r.near && r.near.warn === true);
  const gStatus = (r) => (r && r.status
    ? `<span class="g-status g-status--${r.status === 'PASS' ? 'pass' : 'fail'}">${esc(r.status === 'PASS' ? 'Pass' : r.status === 'FAIL' ? 'Fail' : r.status)}</span>` +
      (gNear(r) ? ` <span class="g-status g-status--near" title="${esc(r.near.text || '')}">Near limit</span>` : '')
    : '');
  // Whether the bundled scores carry near-limit flags at all (scores files before package 5 do not).
  const gNearFlags = (Z) => !!(Z && Array.isArray(Z.rows) && Z.rows.some((r) => r && Object.prototype.hasOwnProperty.call(r, 'near')));
  const G_NEAR_RULE = 'Near limit: the check passes, but by no more than its margin (0.03 in ρ; one run or one item; 10% of the bound; 15% for run times).';

  function guideRealism() {
    const Z = window.ZREALISM || null;
    if (!Z || !Array.isArray(Z.rows)) return '<p>The realism scores are not bundled with this build.</p>';
    const row = (id) => Z.rows.find((r) => r.id === id) || null;
    let h = '';
    if (Z.stale) h += '<p class="g-stale" role="note">These scores were measured on an earlier build of the engine or its data.</p>';
    h += '<p>We let a COVID-like strain spread with no government response and compare the order in which the model reaches countries with the order in which real outbreaks reached them. Spearman\'s ρ is 1 when the order matches and 0 when there is no relation. The bracket shows how much the score depends on which countries are in the reference.</p>';
    h += '<p>Two naive rules set the bar: <em>distance</em> (the country nearer the origin reports first) and <em>airport size</em> (the country with the bigger airports reports first).</p>';
    const status = gStatus;
    const arrival = [['covid.rho', 'COVID-19, mapped countries'], ['covid.full', 'COVID-19, every country'],
      ['h1n1.rho', 'H1N1 2009, mapped countries'], ['h1n1.full', 'H1N1 2009, every country']];
    let tb = '';
    for (const [id, name] of arrival) {
      const r = row(id);
      if (!r) continue;
      tb += `<tr data-row="${esc(id)}"><th scope="row">${esc(name)}</th><td>${esc(rhoCI(r) || dispText(r.display))}</td><td>${rho(r.rhoDist)}</td><td>${rho(r.rhoPax)}</td><td>${esc(r.target || '')}</td><td>${status(r)}</td></tr>`;
    }
    h += gTable('g-num g-arrival', 'Arrival order: outbreaks the air network was chosen on',
      '<th scope="col">Outbreak</th><th scope="col">Model <span class="nocase">ρ</span> [90% interval] <span class="nocase">(n)</span></th><th scope="col">Distance rule</th><th scope="col">Airport-size rule</th><th scope="col">Target</th><th scope="col"><span class="sr-only">Result</span></th>', tb);
    const cr = row('covid.rho'), cp = row('covid.basePax') || cr;
    const paxRho = cp ? (cp.id === 'covid.basePax' ? cp.value : cp.rhoPax) : null;
    if (cr && typeof paxRho === 'number') {
      h += paxRho > cr.value
        ? `<p>On COVID-19, the naive rule “the country with the bigger airports reports first” (${rho(paxRho)}) still beats the model (${rho(cr.value)}).</p>`
        : `<p>On COVID-19, the model (${rho(cr.value)}) beats the naive rule “the country with the bigger airports reports first” (${rho(paxRho)}).</p>`;
    }
    // Held out: never used to tune the model. The verdict sentences are computed from the numbers, never chosen by hand.
    const held = [['heldout.sarsMap', 'SARS 2003, from China (November 2002), mapped countries'], ['heldout.sarsFull', 'SARS 2003, every country'],
      ['heldout.sarsHK', 'SARS 2003, from Hong Kong (February 2003)'], ['heldout.mpoxMap', 'mpox 2022, from the United Kingdom (April 2022), mapped countries'],
      ['heldout.mpoxFull', 'mpox 2022, every country'], ['heldout.mpoxNGA', 'mpox 2022, from Nigeria (March 2022)']];
    tb = '';
    for (const [id, name] of held) {
      const r = row(id);
      if (!r) continue;
      const model = rhoCI(r) || dispText(String(r.display || '').split(' · ')[0].replace(/^ρ\s*/, ''));
      tb += `<tr data-row="${esc(id)}"><th scope="row">${esc(name)}</th><td>${esc(model)}</td><td>${rho(r.rhoDist)}</td><td>${rho(r.rhoPax)}</td></tr>`;
    }
    h += gTable('g-num g-held', 'Held out: never used to tune the model',
      '<th scope="col">Outbreak</th><th scope="col">Model <span class="nocase">ρ</span> [90% interval] <span class="nocase">(n)</span></th><th scope="col">Distance rule</th><th scope="col">Airport-size rule</th>', tb);
    h += '<ul class="g-list">';
    // SARS: the sentence follows the numbers (n, the score, the baselines, whether the interval includes zero).
    const sm = row('heldout.sarsMap');
    if (sm && typeof sm.value === 'number') {
      const ci = Array.isArray(sm.ci90) && sm.ci90.length === 2 ? sm.ci90 : null;
      const spans0 = !!ci && ci[0] < 0 && ci[1] > 0;
      let t = `${typeof sm.n === 'number' ? `${sm.n} countries` : 'A small set of countries'}. The model scores ${rho(sm.value)}`;
      if (typeof sm.rhoDist === 'number' && typeof sm.rhoPax === 'number') t += ` against ${rho(sm.rhoDist)} for distance and ${rho(sm.rhoPax)} for airport size`;
      if (ci) t += spans0 ? ', and its 90% interval includes zero: this test cannot tell the model from chance.' : `; its 90% interval runs from ${rho(ci[0])} to ${rho(ci[1])}.`;
      else t += '.';
      h += `<li><strong>SARS:</strong> ${t}</li>`;
    }
    const mp = row('heldout.mpoxMap');
    if (mp && typeof mp.rhoDist === 'number' && typeof mp.rhoPax === 'number') {
      const beats = mp.value > mp.rhoDist && mp.value > mp.rhoPax;
      h += `<li><strong>mpox:</strong> ${beats ? 'the model beats both naive rules' : 'the model does not beat both naive rules'} (${rho(mp.value)} against ${rho(mp.rhoDist)} for distance and ${rho(mp.rhoPax)} for airport size).</li>`;
    }
    h += '</ul>';
    // The survivor check's seeds (package 5, SPEC §7.4): the row's n (72 since the re-base), else the count in its
    // label (6 before). The world row keeps the first 6 seeds of those runs.
    const seedsInLabel = (r) => { const m = r ? /(\d+) seeds\b/.exec(String(r.label || '')) : null; return m ? +m[1] : null; };
    const tailRow = row('tail.brazil'), reBased = !!tailRow && typeof tailRow.n === 'number';
    const tbN = reBased ? tailRow.n : seedsInLabel(tailRow), twN = seedsInLabel(row('tail.world')) || 6;
    const tailName = tbN
      ? `Sprinter from Brazil at the long night, ${tbN} seeds: Brazil's humans left${reBased ? ' (median [range where Brazil fell] · seeds above 5% · modes)' : ''}`
      : 'Sprinter from Brazil at the long night: Brazil\'s humans left';
    const worldName = tbN && tbN !== twN ? `The first ${twN} of those runs: the world's humans left` : 'The same runs: the world\'s humans left';
    // Everything else the harness checks, each as label, value and target.
    const other = [
      ['climate.maeAll', 'Monthly temperatures: average error, °C'],
      ['borders.korPrk', 'A Shambler outbreak in South Korea crossing into North Korea overland'],
      ['borders.indChn', 'With flights off, an outbreak in India crossing into China overland'],
      ['borders.usLand', 'US land arrivals from Mexico against Canada (measured crossings, by construction)'],
      ['flights.bitten1000', 'Passengers who land still only bitten after a medium-haul flight'],
      ['tail.brazil', tailName],
      ['tail.world', worldName],
      ['personalities.shambler', 'Shambler: share of runs fallen / contained / survived · fall day · mapped countries reached · humans left, all runs · runs not contained (medians)'],
      ['personalities.sprinter', 'Sprinter: the same'], ['personalities.lurker', 'Lurker: the same'], ['personalities.revenant', 'Revenant: the same'],
      ['demo.end', 'The demo outbreak'],
      ['perf.futures', 'The “Was it luck?” futures: engine time in Node for the slowest strain (a fresh page takes longer the first time)'],
    ];
    tb = '';
    for (const [id, name] of other) {
      const r = row(id);
      if (!r) continue;
      tb += `<tr data-row="${esc(id)}"><th scope="row" title="${esc(r.label || '')}">${esc(name)}</th><td>${esc(dispText(r.display))}</td><td>${esc(r.target || 'report')}</td><td>${status(r)}</td></tr>`;
    }
    h += gTable('g-other', 'Other checks', '<th scope="col">Check</th><th scope="col">Value</th><th scope="col">Target</th><th scope="col"><span class="sr-only">Result</span></th>', tb);
    if (gNearFlags(Z)) h += `<p class="g-small g-near-rule">${esc(G_NEAR_RULE)}</p>`;
    h += `<p class="g-small">Scores from <code>${esc(Z.source || 'tools/realism-v5.json')}</code>, measured on engine version ${esc(Z.zsimVersion || '?')}.</p>`;
    return h;
  }

  // The split rule (SPEC §2.2.6; it lives in tools/regions/build.py, not in the engine). The smoke test checks it
  // against the world: a mapped, inhabited country is split exactly when it meets it.
  const SPLIT_RULE = Object.freeze({ areaKm2: 1e6, minPop: 1e6, pop: 8e7 });
  // A bundled harness score in running text: <span class="zr" data-zr="{row id}" data-zk="{field}">, so the smoke test
  // can check it against window.ZREALISM. field: '' (the row's value) or a path into the row ("usa.off.median").
  function zrRow(id) {
    const Z = window.ZREALISM;
    return Z && Array.isArray(Z.rows) ? Z.rows.find((r) => r.id === id) || null : null;
  }
  function zrGet(id, field) {
    const r = zrRow(id);
    if (!r) return null;
    let v = r;
    for (const k of (field || 'value').split('.')) v = v != null ? v[k] : null;
    return typeof v === 'number' && isFinite(v) ? v : null;
  }
  const zrFmt = (v, digits) => (v == null ? '—' : dispText((Math.round(v * 10 ** digits) / 10 ** digits).toFixed(digits)));
  // scale: 100 shows a share as a percentage number (the "%" stays outside the span).
  const zr = (id, field, digits, scale = 1) => {
    const v = zrGet(id, field);
    return `<span class="zr" data-zr="${esc(id)}" data-zk="${esc(field || 'value')}" data-digits="${digits}"${scale !== 1 ? ` data-scale="${scale}"` : ''}>${esc(zrFmt(v == null ? null : v * scale, digits))}</span>`;
  };

  // The Regions section (package 4, SPEC §5.8): read from the engine (the world, the REG_* constants) and from the
  // bundled scores. Timing is told as a step ("takes a median N days longer"), never as a pooled slope per tenfold area;
  // the holdout is set by the walking speed, calibrated, not measured.
  // "A, B and C"; and a capitalised first letter ("The United States ...").
  const listAnd = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
  const capFirst = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);
  // The countries a split country's region r borders by land or fixed link (the engine's border attachments,
  // world.lrReg), or with r = −1 every country that country i borders; sorted by name.
  function landNeighbours(i, r) {
    const w = world, out = new Set();
    for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) {
      if (r < 0) { out.add(w.landTo[e]); continue; }
      if (!w.lrFrom || !w.lrReg) continue;
      for (let q = w.lrFrom[e]; q < w.lrFrom[e + 1]; q++) if (w.lrReg[q] === r && (!w.lrF || w.lrF[q] > 0)) out.add(w.landTo[e]);
    }
    return [...out].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  }
  function guideRegions() {
    const R = (k, fmt) => K_(k, fmt);
    let h = `<p>The ${gv('world.splitCount', 'int')} largest countries are split into ${gv('world.nR', 'int')} regions: states and provinces, grouped, ${gv('world.regionsMin', 'int')} to ${gv('world.regionsMax', 'int')} per country, most populous first. ` +
      `A country is split when it is on the map and has <span data-rule="area">${(SPLIT_RULE.areaKm2 / 1e6).toLocaleString('en-US')} million km²</span> and <span data-rule="minPop">${(SPLIT_RULE.minPop / 1e6).toLocaleString('en-US')} million people</span> or more, or <span data-rule="pop">${(SPLIT_RULE.pop / 1e6).toLocaleString('en-US')} million people</span> or more. ` +
      `The second rule splits ${gv('world.splitSmall', 'int')} smaller countries, such as Germany, Japan and Nigeria: a crowd of 80 million spans cities hundreds of kilometres apart, so its first wave needs travel between them too. Every other country stays one crowd.</p>`;
    h += '<p><strong>Regional:</strong> each region is a crowd of its own, with its own people, monthly temperatures (cold, and how fast the dead rot), its own search for people once its streets empty, hideouts and airports. ' +
      '<strong>National:</strong> the government ladder, announcements and denial, closures, martial law, cordons, fear, fighters\' learning, crowding and containment are worked out on the country\'s totals. The map colours the whole country by them; its dots show its regions.</p>';
    // The internal road rate is LAND_E × REG_OPEN_E × the people near the boundary: the rate of an open border (CLASS_OPEN)
    // when the two multipliers are equal, as shipped.
    const openSame = +KC.REG_OPEN_E === +KC.CLASS_OPEN;
    // An engine with the approved fixes of items 3 and 4 (SPEC Appendix A3) exposes ZSim.defaultRegion; on one without them (the
    // package-4 engine before the fixes) patient zero starts in region 0 and arrivals do not follow the route's airport.
    const airFix = typeof ZSim.defaultRegion === 'function';
    h += '<ul class="g-list">' +
      `<li><strong>By road.</strong> Bitten people cross into neighbouring regions at ${R('REG_OPEN_E', 'x')} the rate of a normal border with as many people near it${openSame ? ', as across an open border' : ''}. A trip takes half the distance between the regions' centres at ${R('REG_ROAD_KMH')} km/h, and only those who will still be bitten when they arrive set out. Martial law cuts road travel to ${R('REG_LOCK', 'x')}.</li>` +
      '<li><strong>By domestic flight.</strong> Bitten passengers fly between regions with airports, and can turn in flight. When a country grounds its flights, its domestic flights stop too.</li>' +
      `<li><strong>On foot.</strong> Zombies walk to neighbouring regions at ${R('REG_WALK_KMD')} km a day, centre to centre, taking at most ${R('REG_DELAY_MAX')} days, and rot on the way.</li>` +
      (airFix
        ? `<li><strong>Abroad.</strong> International routes and volumes are the country's own, as before. A flight takes off from the region holding its departure airport and lands in the region holding its arrival airport${+KC.REG_AIR_IN_MIX > 0 ? ` (${R('REG_AIR_IN_MIX', 'pct')} of arrivals are spread over the country by population instead)` : ''}, so a country's first cases appear around the airport they flew into. ${R('REG_AIR_MIX', 'pct')} of a country's air travellers come from anywhere in it, in proportion to its people, so a region without an airport still sends travellers abroad through another region's airport. Land crossings use the regions along that border, and boats the region of their port. On the map a flight's arc ends at its airport, or at the dot of the region holding it while the country's dots show.</li></ul>`
        : `<li><strong>Abroad.</strong> International routes and volumes are the country's own, as before. Departures are weighted toward regions with airports, border regions and ports (${R('REG_AIR_MIX', 'pct')} of air travellers leave from anywhere, in proportion to its people); arrivals land in them. Land crossings use the regions along that border, and boats the region of their port.</li></ul>`);
    h += `<p>A region is <em>overrun</em> once fewer than ${R('REG_OVERRUN', 'pct')} of its people are in the open, and <em>falls</em> below ${R('FALL_FRAC', 'pct')}. A country falls on its totals, so a region holding more than ${R('FALL_FRAC', 'pct')} of the country's people in the open keeps it standing.</p>`;
    // Where it starts (the approved fix of item 3, SPEC Appendix A3): the default region of China and of the United States, the
    // region holding the busiest airport (live, from the engine), and how much the share of contained runs moves there
    // with regions (regions.origins, from the bundled scores: quoted only when they were measured from that region).
    const pzNote = (iso) => {
      const i = world.countries.findIndex((c) => c.iso3 === iso);
      if (!isSplit(i)) return null;
      const r = rFirstOf(i) + defRegion(i), k = map.rApt[r], A = k >= 0 ? world.airports[k] : null;
      const og = zrRow('regions.origins'), o = og && og.origins ? og.origins[iso] : null;
      const cells = o && o.region === rName(r) ? o.presets || {} : {};
      let best = null, gain = 0;
      for (const [id, c] of Object.entries(cells)) {
        if (!c || !c.regions || !c.onePool) continue;
        const g = c.regions.contained - c.onePool.contained;
        if (best === null || Math.abs(g) > Math.abs(gain)) { gain = g; best = id; }
      }
      return { iso, i, r, name: rNameIn(r), city: A ? String(A.city || A.name || '') : '', country: nameIn(i), best, gain,
        nb: landNeighbours(i, r), all: landNeighbours(i, -1) };
    };
    const chn = pzNote('CHN'), usa = pzNote('USA');
    if (chn && usa) {
      const at = (p) => `${esc(p.name)}${p.city ? ` (${esc(p.city)})` : ''}`;
      const strain = (id) => esc(ZSim.PRESETS[id] ? ZSim.PRESETS[id].label : id);
      // A shift of a quarter of the runs or more is quoted with both shares and, when the default region has no land
      // border while the country has, that is said; a smaller one is given as the largest shift over the strains.
      const shift = (p) => {
        if (!p.best) return '';
        if (Math.abs(p.gain) < 0.25) return `From ${esc(p.country)}, no strain's share of contained runs moves by more than ${Math.round(Math.abs(p.gain) * 100)} points with regions.`;
        const why = p.gain > 0 && p.nb.length === 0 && p.all.length > 0
          ? `: ${esc(p.name)} has no land border, while the whole country borders ${esc(listAnd(p.all.map((j) => nameIn(j))))}` : '';
        return `A ${strain(p.best)} outbreak from ${esc(p.country)} is contained in ${zr('regions.origins', `origins.${p.iso}.presets.${p.best}.regions.contained`, 0, 100)}% of runs, against ${zr('regions.origins', `origins.${p.iso}.presets.${p.best}.onePool.contained`, 0, 100)}% as one crowd${why}.`;
      };
      const shifts = [shift(usa), shift(chn)].filter(Boolean);
      h += `<p><strong>Where it starts.</strong> A patient zero starts in ${airFix ? 'the region holding the country\'s busiest airport' : 'the country\'s most populous region'}, unless the setup's “Start in” picks another: in ${esc(chn.country)} that is ${at(chn)}, and in ${esc(usa.country)} ${at(usa)}. That region matters, because it has only its own climate, airports and borders, where one crowd has the whole country's.` +
        (shifts.length ? ` ${shifts.join(' ')} The row “Outbreaks from the biggest countries” below gives every strain.</p>` : '</p>');
    }
    const Z = window.ZREALISM;
    if (!Z || !Array.isArray(Z.rows) || !zrRow('regions.timingStepOn')) {
      h += '<p>The region scores are not bundled with this build.</p>';
      return h;
    }
    // Timing (decision D1, option (a), SPEC Appendix A1): the added delay (a step), over the split countries that lose half
    // their people both ways, is what regions claim; then, plainly, that it does not grow with area and that the target
    // pre-registered for that growth failed, with its values (from the bundled scores, never typed in).
    const stepOn = zrRow('regions.timingStepOn'), stepOff = zrRow('regions.timingStepOff');
    const slOn = zrRow('regions.timingOn'), slOff = zrRow('regions.timingOff');
    const stepT = (r) => !!(r && r.target && r.target !== 'report' && r.status);
    const stepClaim = stepT(stepOn) && stepT(stepOff)
      ? (stepOn.status === 'PASS' && stepOff.status === 'PASS' ? `, and it meets its target (${esc(dispText(stepOn.target))}) with responses on and off` : `; its target (${esc(dispText(stepOn.target))}) is ${stepOn.status === 'PASS' ? 'met' : 'missed'} with responses on and ${stepOff.status === 'PASS' ? 'met' : 'missed'} with them off`)
      : '';
    // The pre-registered target of the slope rows: their preRegistered field, else the number in their target text.
    const preOf = (r) => {
      if (r && r.preRegistered && typeof r.preRegistered.target === 'number') return r.preRegistered.target;
      const m = r ? /≥\s*([\d.]+)/.exec(String(r.target || '')) : null;
      return m ? +m[1] : null;
    };
    const metOf = (r, t) => (r && r.preRegistered && typeof r.preRegistered.met === 'boolean' ? r.preRegistered.met
      : r && typeof r.value === 'number' && t != null ? r.value >= t : null);
    const pre = preOf(slOn), preTxt = slOn && slOn.preRegistered && typeof slOn.preRegistered.target === 'number'
      ? zr('regions.timingOn', 'preRegistered.target', 0) : esc(String(pre));
    const failed = pre != null && metOf(slOn, pre) === false && metOf(slOff, pre) === false;
    const lo = (r) => (r && Array.isArray(r.ci90) && typeof r.ci90[0] === 'number' ? r.ci90[0] : null);
    const zeroBoth = lo(slOn) != null && lo(slOff) != null && lo(slOn) <= 0 && lo(slOff) <= 0;
    h += `<p><strong>Time to fall.</strong> Measured on each country alone with a Sprinter outbreak, in the ${zr('regions.timingStepOn', 'n', 0)} split countries that lose half their people both as regions and as one crowd with responses on (${zr('regions.timingStepOff', 'n', 0)} with responses off), losing half the people takes a median ${zr('regions.timingStepOn', 'value', 1)} days longer than it would as one crowd (${zr('regions.timingStepOff', 'value', 1)} with responses off). ` +
      `That added delay is what regions claim${stepClaim}. ` +
      (failed
        ? `${zeroBoth ? 'It does not grow measurably with area within the split countries.' : 'It grows far less with area than we set out to show.'} Before building regions we set ourselves a target of ${preTxt} days more for every tenfold increase in a split country's area, and that target failed: the delay changes by ${zr('regions.timingOn', 'value', 1)} days per tenfold area with responses on and ${zr('regions.timingOff', 'value', 1)} with them off` +
          (zeroBoth ? `, and the 90% intervals of both reach zero (from ${zr('regions.timingOn', 'ci90.0', 1)} and ${zr('regions.timingOff', 'ci90.0', 1)}).` : '.') +
          (stepT(stepOn) && stepT(stepOff) ? ' Regions add a step, not a slope, so after that failure the added delay itself became the target.</p>' : ' Regions add a step, not a slope.</p>')
        : `Within those countries the delay grows with area: ${zr('regions.timingOn', 'value', 1)} days per tenfold area${pre != null ? `, meeting the target of ${preTxt} set before regions were built` : ''}.</p>`);
    // Holdout: calibrated by the walking speed; runs whose last region is never overrun count as day 730.
    const ho = zrRow('regions.holdout');
    const left = ho && Array.isArray(ho.leftOut) ? ho.leftOut.map((iso) => world.countries.findIndex((c) => c.iso3 === iso)).filter((i) => i >= 0) : [];
    const leftTxt = left.length ? listAnd(left.map((i) => nameIn(i)).sort((a, b) => a.replace(/^the /, '').localeCompare(b.replace(/^the /, '')))) : '';
    const usOn = zrGet('regions.holdoutDetail', 'usa.on.median'), usOff = zrGet('regions.holdoutDetail', 'usa.off.median');
    const usPart = (v, field, resp) => { const cen = zrGet('regions.holdoutDetail', `usa.${resp}.censored`) > 0, none = zrGet('regions.holdoutDetail', `usa.${resp}.noOverrun`) > 0; return v != null ? `a last stand of ${zr('regions.holdoutDetail', field, 0)} days with responses ${resp}` : `no last stand with responses ${resp} (${cen && !none ? 'the country never loses half its people' : cen ? 'no region is overrun, or the country never loses half its people,' : 'no region is overrun'} in those runs)`; };
    h += `<p><strong>Last stands.</strong> In countries of 2M km² or more, in runs where the country loses half its people, the last region of 100,000 people or more is overrun a median ${zr('regions.holdout', 'value', 0)} days after the first, or is never overrun by day 730, which then counts as day 730: that is the case in ${zr('regions.holdout', 'never', 0)} of those ${zr('regions.holdout', 'n', 0)} runs. Over the ${zr('regions.holdout', 'allOverrun.n', 0)} runs in which every region is overrun, the median is ${zr('regions.holdout', 'allOverrun.median', 0)} days.` +
      (leftTxt ? ` ${esc(capFirst(leftTxt))} never count: none of their regions is overrun, or they never lose half their people.` : '') +
      ` This is set by the walking speed (${R('REG_WALK_KMD')} km a day), which is calibrated, not measured. ` +
      `Alemi et al. found remote areas of the United States holding out; in this model the United States shows ${usPart(usOn, 'usa.on.median', 'on')}, and ${usPart(usOff, 'usa.off.median', 'off')}.</p>`;
    const status = gStatus;
    const rows = [
      ['regions.timingStepOn', 'Losing half the people: days regions add, responses on (median [90% interval])'],
      ['regions.timingStepOff', 'The same, responses off'],
      ['regions.timingOn', 'Growth of that delay with area, within split countries, responses on (days per tenfold area)'],
      ['regions.timingOff', 'The same, responses off'],
      ['regions.holdout', 'Countries of 2M km² or more: days from the first region overrun to the last, day 730 when never (median)'],
      ['regions.holdoutDetail', 'The same with responses off; 1M km² or more; the United States; people still standing 120 days on'],
      ['regions.origins', 'Outbreaks from the biggest countries: % contained · % fallen, with regions / as one crowd'],
      ['regions.data', 'Region data: regions · split countries · people sum error · regions with no way in · worst daily debit'],
    ];
    // A slope row that no longer carries its target (decision D1, option (a)) shows the target it was pre-registered with
    // and that target's result: "Pre-registered: ≥ 15 d per tenfold area (report)" and "Failed".
    const preCell = (r) => {
      if (!r || !/^regions\.timing(On|Off)$/.test(r.id) || r.status || (r.preRegistered && r.preRegistered.carriesTarget)) return null;
      const t = preOf(r), met = metOf(r, t);
      if (t == null || met == null) return null;
      return { target: `Pre-registered: ≥ ${dispText(String(t))} d per tenfold area (report)`,
        status: `<span class="g-status g-status--${met ? 'pass' : 'fail'}" title="The target set before regions were built">${met ? 'Met' : 'Failed'}</span>` };
    };
    let tb = '';
    for (const [id, name] of rows) {
      const r = zrRow(id);
      if (!r) continue;
      const pc = preCell(r);
      tb += `<tr data-row="${esc(id)}"><th scope="row" title="${esc(r.label || '')}">${esc(name)}</th><td>${esc(dispText(r.display))}</td><td>${esc(pc ? pc.target : r.target || 'report')}</td><td>${pc ? pc.status : status(r)}</td></tr>`;
    }
    h += gTable('g-other g-regions', 'Region checks', '<th scope="col">Check</th><th scope="col">Value</th><th scope="col">Target</th><th scope="col"><span class="sr-only">Result</span></th>', tb);
    h += '<p class="g-small">On the map, a split country\'s regions show as dots when you zoom in to a continent, or when the country is selected: a plain dot is untouched, a dot ringed in red infected, a solid red dot overrun, and a dot in the colour of the text fallen. A blue ring marks a country\'s last free region, and the crosshair the region where patient zero began. The country\'s own colour stays national, from its totals. On a phone only the selected country\'s dots show, often under its panel: its Regions list is the way to follow them there.</p>';
    return h;
  }

  // "on day 103, about three and a half months into play", from the bundled scores' demo row (else the target window).
  function demoFallText() {
    const Z = window.ZREALISM, r = Z && Array.isArray(Z.rows) ? Z.rows.find((x) => x.id === 'demo.end') : null;
    const m = r && /fell day (\d+)/.exec(String(r.display || ''));
    if (!m) return 'between day 100 and day 130 of play';
    const half = Math.round(+m[1] / (365.25 / 12) * 2) / 2, whole = Math.floor(half);
    const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
    const words = WORDS[whole] ? WORDS[whole] + (half > whole ? ' and a half' : '') + (half === 1 ? ' month' : ' months') : `${half} months`;
    return `on day ${m[1]}, about ${words} into play`;
  }
  // "Official figures (fog of war)", a sub-section of the rules, right after "Noticing, telling and covering up"
  // (#g-official). Numbers through gv: OFFICIAL.<K> are ZOfficial.CONSTANTS, derived.obs* ZOfficial's helpers. Without
  // the observer module there is no fog of war, and no sub-section.
  function guideOfficial() {
    const Z = zOfficial();
    if (!Z || !Z.CONSTANTS) return '';
    const O = (k, fmt) => gv('OFFICIAL.' + k, fmt);
    const ev = GUIDE_EVIDENCE.map((e) => `<li>${esc(e.text)} <span class="g-small">(${esc(e.source)})</span></li>`).join('');
    return gRule('Official figures (fog of war)', '<ul class="g-list">' +
      '<li><strong>What you see.</strong> With fog of war on (the “Fog of war” button under the map, the setup\'s checkbox, or F), the map, the tiles, the timeline, the panels and the dispatches show only what governments have reported. The outbreak is the same either way, and scenario codes don\'t change.</li>' +
      '<li><strong>Nothing before the announcement.</strong> A country reports nothing until it announces its outbreak, so a cover-up stays invisible until it leaks or is admitted. The figures shown start at the announcement, so a government that covered up acted on more than the fog view shows. A government that loses contact, or a country that falls, stops reporting: its figures freeze, and the map shows “No data” (or “Fallen”, once it has fallen).</li>' +
      `<li><strong>Weekly and late.</strong> Each government publishes every ${O('CADENCE')} days, on a weekday of its own. Its case figures run late, by between ${O('LAG_MIN')} days for a perfectly effective government and ${O('LAG_MAX')} for one with no effectiveness at all (${gv('derived.obsLagTypical', 'days')} days for a typical one), and its deaths by a further ${O('LAG_DEATH')} days. A first report, and the first after contact returns, gives that day's figures.</li>` +
      `<li><strong>Under-counted.</strong> Only part of each new case is counted, set by the health system: from ${O('A_LO', 'pct')} to ${O('A_HI', 'pct')} of the truth, never more than ${O('A_CAP', 'pct')}. For a Shambler that is about ${gv('derived.obsCaseTypical', 'pctr')} in a typical country, ${gv('derived.obsCaseWorst', 'pctr')} in the weakest and ${gv('derived.obsCaseBest', 'pctr')} in the strongest. A stealthy strain hides more: the share is multiplied by 1 − ${O('STEALTH_K')} × stealth. Deaths are counted by state capacity, from ${O('D_LO', 'pct')} to ${O('D_HI', 'pct')}, about ${gv('derived.obsDeathTypical', 'pctr')} for a typical government. Counting starts low after a government's first report (at ${O('RAMP0_C', 'pct')} of its capacity for cases and ${O('RAMP0_D', 'pct')} for deaths) and improves over about ${O('RAMP_DAYS')} days. Missed cases are not added later, but every reported death also counts as a reported case, so a country's reported cases never fall below its reported dead; in most reports the dead set them. Each report's new figures are also off by a random factor, e raised to a power between −${O('NOISE')} and ${O('NOISE')}.</li>` +
      `<li><strong>Surveillance.</strong> Raising surveillance raises the reported figures too: the counted share grows with surveillance to the power ${O('SURV_POW')}, so ×4 surveillance doubles it.</li>` +
      '<li><strong>The reveal.</strong> The end card says what the reports missed: official against true totals, the biggest gaps, the largest cover-up, and the countries that never reported. In fog, the panels\' routes from patient zero stay hidden; after “Show the true map”, a country\'s panel shows its route.</li></ul>' +
      `<p>The curves sit between COVID-19, whose mild cases were mostly missed, and Ebola, a severe disease that was mostly seen. Evidence they are anchored on:</p><ul class="g-list">${ev}</ul>`, 'g-official');
  }
  function guideHTML() {
    const L = (k) => (META_BY_KEY.travelPolicy && META_BY_KEY.travelPolicy.labels ? META_BY_KEY.travelPolicy.labels[k] : '');
    const C = (k) => (META_BY_KEY.cordons && META_BY_KEY.cordons.labels ? META_BY_KEY.cordons.labels[k] : '');
    const S = STATUS_LABEL;
    let h = '<p class="g-lede">Figures <span class="gv-sample">set like this</span> are read from the running simulation, so this page cannot drift from it.</p>';

    h += gSec('g-what', 'What this is',
      `<p>Zed Atlas simulates a fictional zombie virus spreading through ${gv('world.inhabitedCount', 'int')} countries: ${gv('world.ruleCount', 'int')} drawn as shapes on the map and ${gv('world.points', 'int')} small countries drawn as dots. ` +
      (NR > 0 ? gReg(`The ${gv('world.splitCount', 'int')} largest countries are split into ${gv('world.nR', 'int')} regions, each a crowd of people of its own; every other country is one crowd. There are no cities.`)
        : 'Each country is one crowd of people, with no cities inside it.') +
      ' Every day, in every country, people are bitten, turn, fight back, hide or die, and some of them travel.</p>' +
      '<p>The randomness is seeded: the same seed and settings replay exactly, and a scenario code stores both. The virus, the strains and the news are invented. The countries, their people, airports, borders, climate and sea routes are real data.</p>' +
      (PGE ? `<p>There are five simulations: this fictional zombie virus and four illustrative diseases (${esc(pgList())}). Choose one in New outbreak.</p>` : '') +
      (ZX ? `<p class="g-use">${esc(ZX.USE)} To run one, open <strong>New outbreak</strong> and choose <strong>Plan an exercise</strong>.</p>` : ''));

    h += gSec('g-day', 'One day in the simulation', '<ol class="g-steps">' +
      '<li>The calendar moves on, and temperatures follow each country\'s monthly normals.</li>' +
      `<li>People react: fear rises with the past ${K_('FEAR_RISE')} days' attacks and fades over about ${K_('FEAR_MEMORY')} days, and fighters learn.</li>` +
      '<li>Governments notice, announce or deny, close airports and borders, declare martial law, or collapse.</li>' +
      `<li>Each country's outbreak runs in ${ff('substeps')}${gReg(', region by region in the largest countries')}.</li>` +
      '<li>People travel: bitten people fly, cross borders, bridges and tunnels, and take ferries and boats; zombies only walk.' +
      gReg(' Inside the largest countries, bitten people also travel between regions by road and on domestic flights, and zombies walk from region to region.') + '</li>' +
      '<li>The news is written.</li>' +
      '<li>The world is counted, and the end checked.</li></ol>');

    const people = [
      ['area-humans', 'People in the open', 'Everyone who is neither bitten nor hiding: they can be bitten, and they fight back. Only the bitten travel.'],
      ['area-bitten', 'Bitten, first stage', 'Still human, still fighting, and they can travel.'],
      ['area-bitten', 'Bitten, second stage', 'Still human, still fighting, and they can travel, but close to turning.'],
      ['area-zombies', 'Zombies', 'Walk, never fly or sail.'],
      ['area-dead', 'Corpses', 'May rise again.'],
      ['area-dead', 'Removed', 'Destroyed, buried, or isolated for good.'],
      ['area-hidden', 'In hiding', 'Out of the crowd; they count as humans but never travel or fight.'],
    ];
    h += gSec('g-people', 'Seven groups of people', '<p>Every person in a country is in exactly one group. The timeline and the country charts use the same colours.</p>' +
      gTable('g-people', '', '<th scope="col"><span class="sr-only">Colour</span></th><th scope="col">Group</th><th scope="col">What they do</th>',
        people.map(([c, n, t]) => `<tr><td>${gSw(c)}</td><th scope="row">${esc(n)}</th><td>${esc(t)}</td></tr>`).join('')));

    let r = '';
    r += gRule('Bites', `<p>A zombie attacks at the strain's infectivity in a crowd of humans. Crowding scales it from ${K_('CROWD_MIN', 'x')} to ${K_('CROWD_MAX', 'x')} by how closely a country's people live: Bangladesh ${gv('world.c.BGD', 'x')}, Canada ${gv('world.c.CAN', 'x')}. Cold slows zombies of strains that do not tolerate it. Caution cuts contact: curfews ordered by the government, or fear, which on its own cuts contact by up to ${K_('FEAR_MAX', 'pct')} (the larger of the two applies). Cordons cut it further. The strain's lethality is the share of attacks that kill outright instead of infecting.</p>` +
      `<p>Once fewer than ${K_('DENS_FLOOR', 'pct')} of the people are on the streets, zombies have to search for them.</p>`);
    r += gRule('Turning and isolation', `<p>Bitten people turn after the strain's incubation, in two stages of equal length; until then they are human and can travel. Health authorities isolate the bitten, at up to ${K_('KAPPA_MAX')} a day at full response in a strong health system, ${K_('LOCK_RESP_MULT', 'x')} under martial law (${gv('derived.kappaLock')} a day). A stealthy strain hides bites from them, and from airport screening.</p>`);
    r += gRule('Fighting, containment and learning', '<ul class="g-list">' +
      `<li>People fight back: each zombie is put down at ${K_('ALPHA0')} a day when surrounded by humans, more with guns and an army, less against a tough strain. ${K_('H_PERM', 'pct')} of destroyed zombies are gone for good; the rest are corpses.</li>` +
      `<li>Containment squads capture up to ${K_('SIGMA_MAX')} of the zombies a day, ${K_('LOCK_RESP_MULT', 'x')} under martial law (${gv('derived.sigmaLock')}), until their capacity saturates: a big outbreak overwhelms them.</li>` +
      `<li>Fighters learn from their own fight: their skill runs from ${K_('LEARN_START', 'x')} at first to ${K_('LEARN_MAX', 'x')} with experience.</li></ul>`);
    r += gRule('Rot, weather and seasons', `<p>Zombies rot. The strain's half-life holds at ${K_('ROT_REF_C')} °C; it halves for every ${K_('ROT_STEP_C')} °C warmer and doubles for every ${K_('ROT_STEP_C')} °C colder, down to ${K_('ROT_FLOOR_C')} °C. Frost slows zombies of strains that do not tolerate cold, so a northern winter helps the living. Corpses rise again at the strain's reanimation rate, or are disposed of: up to ${K_('OMEGA0')} of them a day at full capacity.</p>`);
    r += gRule('Noticing, telling and covering up', '<ul class="g-list">' +
      '<li><strong>Noticing.</strong> An undetected outbreak is noticed by chance, sooner with more zombies, a stronger health system, wider surveillance and the readiness a global alert brings, later for a stealthy strain.</li>' +
      `<li><strong>Noticing is not telling.</strong> A government that notices its outbreak waits before announcing it: a random delay with a mean of ${K_('ANN_MEAN')} × (1 − government effectiveness) days, so about ${gv('derived.annTypical', 'days')} days for a typical government and ${gv('derived.annBest', 'days')} for the most effective.</li>` +
      `<li><strong>Denying.</strong> Meanwhile it fights quietly at home, but takes no public step because of its own outbreak: it does not ground flights or seal its borders for it, impose cordons or declare martial law. Nobody abroad reacts to its outbreak either: it raises no global alert, and no neighbour seals its border because of it. It still closes airports and borders, like any other country, when its neighbours, its air partners or the global alert call for it. The map gives it a dash-dot outline, which then stands in for the sealed-border dashes, and a ${gChip('denying', 'Denying')} chip; the tooltip shows its borders and flights.</li>` +
      `<li><strong>Leaks.</strong> Each day of denial, video of attacks can leak and force the announcement: a ${K_('LEAK_BASE', 'pct')} chance a day, more with zombies on the streets. A planned silence of ${K_('COVERUP_DAYS')} days or more makes the news as a cover-up.</li>` +
      '<li><strong>What cannot be hidden.</strong> Martial law, a collapse, a fall, or zombies walking off a plane force the announcement at once.</li>' +
      '<li><strong>What a government knows.</strong> From the day it notices, a government counts its outbreak the way it would report it (weekly, days behind, only the share of cases its health system finds), and orders martial law on that count. A government covering up counts too; only the world sees nothing.</li>' +
      `<li><strong>Imported cases.</strong> A bitten traveller who lands can be caught by doctors: a ${K_('IMPORT_P', 'pct')} chance per traveller, scaled by the health system, the strain's stealth and surveillance, and ${K_('IMPORT_PRE', 'x')} before the global alert. An imported case is announced at once.</li>` +
      '<li><strong>Screening.</strong> Airport screening turns some bitten travellers back before they enter. Nobody diagnoses them, so screening alerts no one. An imported case is different: a traveller who got in and was confirmed by doctors, which the country announces at once.</li>' +
      `<li><strong>The global alert</strong> sounds ${K_('GLOBAL_ALERT_DELAY')} days after the first announcement anywhere, or after the first plane that lands zombies anywhere, even if airport crews contain them. Every country then gets ready, the more effective governments faster: 63% of the way in about ${gv('derived.prepBest', 'days')} days for the most effective, ${gv('derived.prepTypical', 'days')} for a typical one and ${gv('derived.prepWorst', 'days')} for the least effective.</li>` +
      '<li>Government effectiveness stands in for honesty; real governments differ.</li></ul>');
    r += guideOfficial();
    r += gRule('The government ladder', '<ul class="g-ladder">' +
      `<li>${gChip('clean', S[0])} No infection yet.</li>` +
      `<li>${gChip('hidden', S[1])} Infected, and nobody has noticed.</li>` +
      `<li>${gChip('detected', S[2])} The government knows. While it keeps quiet the chip reads ${gChip('denying', 'Denying')}.</li>` +
      `<li>${gChip('lockdown', S[3])} Declared once the government's own count of active cases passes one in ${K_('LOCK_Z', 'inv')} people, ${ff('lockLag')}. It seals the borders, and isolation and capture run ${K_('LOCK_RESP_MULT', 'x')}.</li>` +
      `<li>${gChip('collapsed', S[4])} When zombies reach ${ff('collapseAt')} (more for strong governments and armies). Only civilians fight on, and bitten people flee across land borders at ${K_('REFUGEE_MULT', 'x')} the usual rate. After ${K_('REBUILD_DAYS')} quiet days a government rebuilds.</li>` +
      `<li>${gChip('fallen', S[5])} Fewer than ${K_('FALL_FRAC', 'pct')} of its people are left on the streets, the bitten included (hiders don't count).</li>` +
      `<li>${gChip('cleared', S[6])} After ${K_('CLEAR_DAYS')} days with no infection. A government that knows its outbreak also waits for a report covering those days that shows none.</li></ul>`);
    r += gRule('Travel policy', '<ul class="g-list">' +
      `<li><strong>${esc(L(0))}:</strong> no government closes anything on news alone. Borders are sealed only under martial law, and airports shut when a government collapses.</li>` +
      `<li><strong>${esc(L(1))}:</strong> a country grounds its flights once it has announced cases, and seals its borders when a neighbour announces.</li>` +
      `<li><strong>${esc(L(2))}:</strong> it also grounds flights once a top air partner announces cases after the global alert, and screens arrivals harder.</li>` +
      `<li><strong>${esc(L(3))}:</strong> every country closes everything after the global alert.</li></ul>` +
      `<p>Closures come ${ff('closeLag')}, sooner for effective governments. Closed airports ${ff('airKeep')}, and a sealed border ${ff('borderStop')}.</p>`);
    r += gRule('Internal cordons', `<p>${esc(C(0))}, ${esc(C(1))} (only where martial law has been ordered) or ${esc(C(2))} (from a country's announcement). A cordon's strength grows with the government's effectiveness. Crowds mix less, by ${K_('CORDON_BETA', 'pct')} × the strength, and fewer bitten people leave; but health workers on the checkpoints isolate fewer of the bitten, ${K_('CORDON_KAPPA', 'pct')} × the strength fewer. A denying government cannot cordon districts without saying why.</p>`);
    r += gRule('Travel', '<ul class="g-list">' +
      `<li><strong>Air.</strong> ${gv('world.airEdges', 'int')} routes join ${gv('world.airports', 'int')} airports, sized by passengers and distance. Bitten passengers can turn in flight: a flight lasts ${K_('FLIGHT_BASE_H')} hours plus an hour for every ${K_('FLIGHT_KMH', 'int')} km, and airport crews hold up to ${K_('TARMAC_MAX', 'pct')} of the zombies who walk off. Zombies never board.</li>` +
      `<li><strong>Land.</strong> ${gv('world.landPairs', 'int')} borders, each sized by the people living within 50 km of each side, with the same capacity both ways. Open borders carry ${K_('CLASS_OPEN', 'x')}, ${gv('world.restrictedPairs', 'int')} restricted ones ${K_('CLASS_RESTRICTED', 'x')}, and ${gv('zdata.closedBorders', 'int')} closed ones let through ${gv('zdata.closedMultMin', 'pct')}–${gv('zdata.closedMultMax', 'pct')}. The US–Mexico and US–Canada volumes are measured. Zombies walk across land borders too.</li>` +
      `<li><strong>Fixed links.</strong> ${gv('world.linkPairs', 'int')} tunnels, bridges, causeways and short ferry links, such as the Channel Tunnel and the Singapore causeways.</li>` +
      `<li><strong>Sea.</strong> ${gv('zdata.seaRoutes', 'int')} routes. Each carries the crossings a day its source documents, in the directions it documents: ferries ${gv('zdata.seaFerryMin')}–${gv('zdata.seaFerryMax')} where operators publish a count, else ${K_('SEA_FERRY_VOL')} each way; boat routes ${gv('zdata.seaBoatMin')}–${gv('zdata.seaBoatMax')}, else ${K_('SEA_BOAT_VOL')}. When a government falls apart, at least ${gv('derived.seaExodusMin')} a day put out on every route, and ${K_('SEA_EXODUS')} times the usual traffic on a busy ferry. Bitten people only. A sealed border cuts them as it cuts land crossings, but a sea route never makes a country seal its border.</li></ul>`);
    r += gRule('Hiding and fear', '<ul class="g-list">' +
      `<li>Hiding starts once zombies pass one in ${K_('HIDE_Z_LO', 'inv')} people: up to ${K_('HIDE_BASE', 'pct')} + ${K_('HIDE_RURAL', 'pct')} × the rural share of the people go into hiding. Hideouts are found at ${K_('HIDE_EPS', 'pct')} of the street rate, and people come out once zombies fall below one in ${K_('HIDE_SAFE', 'inv')}.</li>` +
      `<li>Fear cuts contact by up to ${K_('FEAR_MAX', 'pct')} and travel by up to ${K_('FEAR_AIR', 'pct')}. After months of it, people grow tired of keeping apart.</li></ul>`);
    r += gRule('How the world ends', '<ul class="g-list">' +
      `<li><strong>It falls</strong> when fewer than ${K_('WORLD_FELL_HUMANS', 'pct')} of humans are left (hiders count), or when ${gv('derived.worldFallsAt', 'int')} of the ${gv('world.ruleCount', 'int')} countries drawn as shapes have fallen. The ${gv('world.points', 'int')} small countries drawn as dots don't count towards this. The rule keeps the threshold the simulation had before they were added: it is about the map's coverage, not about size.</li>` +
      '<li><strong>It is contained</strong> once the last infection is gone: “Contained” when almost everyone survived, else “The dead are gone”.</li>' +
      `<li><strong>The long night</strong> falls on day ${gv('DEFAULT_PARAMS.maxDays', 'int')} if neither has happened.</li></ul>`);
    h += gSec('g-rules', 'The rules', r);
    if (NR > 0) h += gSec('guide-regions', 'Regions', guideRegions(), ' data-regional');

    // The strains: PRESETS × the strain parameters, labels and units from PARAM_META.
    const ids = ZSim.PRESET_ORDER || Object.keys(ZSim.PRESETS);
    let rowsS = '';
    for (const m of STRAIN_META) {
      rowsS += `<tr><th scope="row">${esc(m.label)}<span class="g-unit">${esc(m.unit || '')}</span></th>` +
        ids.map((id) => `<td>${gv('PRESETS.' + id + '.params.' + m.key)}</td>`).join('') + '</tr>';
    }
    let st = '<p>A strain is nine settings. The four presets:</p>' +
      gTable('g-num g-strains', '', '<th scope="col">Setting</th>' + ids.map((id) => `<th scope="col">${esc(ZSim.PRESETS[id].label)}</th>`).join(''), rowsS);
    st += '<ul class="g-list">' + ids.map((id) => `<li><strong>${esc(ZSim.PRESETS[id].label)}.</strong> ${esc(ZSim.PRESETS[id].blurb)}</li>`).join('') + '</ul>';
    h += gSec('g-strains', 'The strains', st);

    h += gSec('g-data', 'Where the data comes from', '<ul class="g-list">' +
      '<li>The map is Natural Earth\'s 1:110m countries (public domain).</li>' +
      '<li>Climate: monthly temperature normals for 1991–2020 from NOAA PSL\'s GHCN_CAMS (NOAA PSL, Boulder, Colorado, USA, psl.noaa.gov).</li>' +
      '<li>Where people live, to weight temperatures and size border crossings: GeoNames places of 15,000 people or more (CC BY 4.0, geonames.org).</li>' +
      '<li>Borders: US land-border crossings from the U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data 2024 (public domain); border elevation from NOAA ETOPO1 (public domain); openness classes curated from public sources (Schengen and other open-border areas, restricted and closed borders).</li>' +
      `<li>Countries: the attributes are estimates, and the ${gv('world.airports', 'int')} airports carry approximate yearly passengers.</li>` +
      '<li>Small countries: World Bank World Development Indicators and Worldwide Governance Indicators (CC BY 4.0), the UHC service coverage index (WHO/World Bank), capitals from GeoNames (CC BY 4.0), land boundaries from the CIA World Factbook (public domain), and airports\' 2023 passenger reports.</li>' +
      '<li>Sea routes: curated from ferry operators and from UNHCR, IOM, the U.S. Coast Guard and national agencies. Each route carries the daily crossings its source reports where one is published.</li>' +
      (NR > 0 ? '<li data-regional>Regions: states and provinces from Natural Earth admin-1 v5.1.1 (public domain), grouped into regions. Regional populations derived from GHS-POP R2023A (European Commission, Joint Research Centre; Schiavina et al. 2023), CC BY 4.0. Regional temperatures follow the climate sources above.</li>' : '') +
      '<li>Validation: the first confirmed cases of COVID-19 (JHU CSSE, CC BY 4.0) and of 2009 H1N1. Held out, and test-only: WHO\'s SARS table of probable cases by country, and WHO\'s mpox data (CC BY-NC-SA 3.0 IGO) via Our World in Data. None of their dates are in this page.</li></ul>');

    h += gSec('g-real', 'How realistic it is', guideRealism());

    h += gSec('g-unreal', 'What is deliberately unrealistic', '<ul class="g-list">' +
      '<li>Zombies never fly or sail.</li>' +
      '<li>Strains are sliders, not biology.</li>' +
      '<li>There are no age groups or contact patterns.</li>' +
      (NR > 0 ? `<li data-regional>People are crowds, not maps: each of the ${gv('world.nR', 'int')} regions of the ${gv('world.splitCount', 'int')} largest countries is one crowd, and every other country is one crowd. A front moves from region to region, not street by street, and second waves stay rare.</li>`
        : '<li>Each country is one crowd, so there are no travelling fronts and almost no second waves.</li>') +
      '<li>Every scenario uses today\'s air network.</li>' +
      '<li>Small countries are dots, and the 1:110m map is coarse.</li>' +
      '<li>Government effectiveness stands in for honesty.</li>' +
      '<li>Governments order martial law on their own under-counted figures; every other choice follows announcements or events. Fog of war changes only what you see.</li>' +
      '<li>Ferries without a published count carry a flat stand-in volume.</li>' +
      `<li>The demo is chosen so that the world falls ${demoFallText()}.</li></ul>`);
    return h;
  }


  // Package 11 (plan section 6.5): the guide in pathogen mode, the same nine sections with pathogen bodies. Its numbers come from
  // PATHOGEN.CONSTANTS, the presets, derive() and ZSim.CONSTANTS through gv() (never literals). It names what was checked
  // and how, never a score: the results are in the README (J29). It states no held-out fact.
  function guideHTMLPg() {
    const G = (k, fmt) => gv('PG.CONSTANTS.' + k, fmt), D = (k, fmt) => gv('PG.derived.' + k, fmt), ids = PGE.PRESET_ORDER;
    const L = (k) => (PGM.travelPolicy.labels ? PGM.travelPolicy.labels[k] : ''), C = (k) => (PGM.cordons.labels ? PGM.cordons.labels[k] : '');
    const S = PGE.STATUS_LABEL, O = PGM.orders.labels;
    let h = `<p class="pg-stamp-line">${esc(ZT.STAMP)}</p><p class="g-lede">Figures <span class="gv-sample">set like this</span> are read from the running simulation, so this page cannot drift from it.</p>`;

    h += gSec('g-what', T('guide.toc.g-what'),
      `<p>Disease mode runs an illustrative infectious disease through the tool's model world: ${gv('world.inhabitedCount', 'int')} countries, ${gv('world.ruleCount', 'int')} drawn as shapes on the map and ${gv('world.points', 'int')} small countries drawn as dots` +
      (NR > 0 ? gReg(`, the ${gv('world.splitCount', 'int')} largest split into ${gv('world.nR', 'int')} regions`) : '') + '. The same governments notice, deny, announce, close airports and borders and order people to stay at home, and the same model of official figures publishes what they report.</p>' +
      '<p>A disease is nine settings taken from published estimates. Four presets are modelled on COVID-19 in early 2020, the 2009 H1N1 influenza pandemic, SARS in 2003 and mpox in 2022, and every setting can be changed. The values are illustrative: every run is a scenario for training and tabletop exercises, never a statement about a real outbreak.</p>' +
      '<p>The randomness is seeded: the same seed and settings replay exactly, and a scenario code (beginning P1 or P2) stores both.</p>' +
      `<p>${esc(T('guide.five', { list: pgList() }))}</p>` +
      (ZX ? `<p class="g-use">${esc(ZX.USE)} ${esc(ZX.t('use.disease'))} To run an exercise, open <strong>New outbreak</strong>, choose <strong>Disease outbreak</strong> and then <strong>Plan an exercise</strong>.</p>` : ''));

    h += gSec('g-day', 'One day in the simulation', '<ol class="g-steps">' +
      '<li>The calendar moves on. A disease here has no seasons.</li>' +
      `<li>People react: fear rises with the new cases of the past ${K_('FEAR_RISE')} days and fades over about ${K_('FEAR_MEMORY')} days.</li>` +
      '<li>Governments notice severe cases, announce or deny, close airports and borders, and order people to stay at home or lift those orders.</li>' +
      `<li>Each country's outbreak runs in small steps, at least eight a day${gReg(', region by region in the largest countries')}: people are infected, become infectious, fall ill, recover, go into hospital, and recover there or die.</li>` +
      '<li>People travel: only infected people who are not yet ill fly, cross borders, bridges and tunnels, and take ferries and boats; the ill and those in hospital stay where they are.' +
      gReg(' Inside the largest countries, they also travel between regions by road and on domestic flights.') + '</li>' +
      '<li>The news is written.</li><li>The world is counted, and the end checked.</li></ol>');

    const people = [
      ['area-humans', 'Susceptible', 'At risk, and not yet infected.'],
      ['area-bitten', 'Infected, not yet infectious', 'The first half of the incubation period. They can travel.'],
      ['area-bitten', 'Infectious before symptoms', 'The second half of the incubation period, weighted so that this stage carries the disease\'s share of spread before symptoms. People who never have symptoms recover from here. They can travel.'],
      ['area-zombies', 'Ill in the community', 'Infectious until they recover or become severely ill. They never travel.'],
      ['area-zombies', 'In hospital', 'Severely ill: not infectious, and never travel. They recover or die.'],
      ['area-recovered', 'Recovered', 'Immune for the rest of the run.'],
      ['area-dead', 'Died', 'Every death comes from the hospital stage.'],
      ['area-humans', 'Outside the chains of spread', 'The people not at risk of the disease at all. They never mix with the infectious and are counted with the susceptible on the charts.'],
    ];
    h += gSec('g-people', 'Eight groups of people', '<p>Every person in a country is in exactly one group. The timeline and the country charts show five bands: the susceptible (with the people outside the chains of spread), the infected not yet ill, the ill (in hospital included), the recovered and the dead.</p>' +
      gTable('g-people', '', '<th scope="col"><span class="sr-only">Colour</span></th><th scope="col">Group</th><th scope="col">What they do</th>',
        people.map(([c, n, t]) => `<tr><td>${gSw(c)}</td><th scope="row">${esc(n)}</th><td>${esc(t)}</td></tr>`).join('')));

    let r = '';
    r += gRule('From published values to rates', '<p>A disease is set by numbers published for it: the basic reproduction number R0; the incubation period; the generation interval, taken from the same source as R0, because an R0 estimated from growth depends on the interval assumed with it; the share of spread before symptoms; the share of infections without symptoms; deaths and hospital admissions per infection; the time from symptom onset to death; and the share of people at risk. One fixed function turns them into the model\'s rates:</p><ul class="g-list">' +
      '<li>the stage before infectiousness and the infectious stage before symptoms each last half the incubation period;</li>' +
      '<li>the ill stage lasts the generation interval less the incubation period, divided by one less the share of spread before symptoms;</li>' +
      '<li>the stage before symptoms is weighted so that it carries exactly that share, and the contact rate so that one infected person infects R0 others when everyone around can catch it;</li>' +
      '<li>the severe share of people with symptoms is admissions per infection divided by the share with symptoms; deaths come from the severe, after a stay that makes the onset-to-death time come out right.</li></ul>' +
      '<p>A combination this cannot represent is refused, with the reason: a generation interval too close to the incubation period, more deaths than admissions, more admissions than people with symptoms, or a death sooner than a day after the ill stage. Each stage ends at a constant rate, so the time between generations is more spread out than in the sources and early growth is faster than a source\'s own doubling time.</p>');
    r += gRule('Infection', `<p>In each country${gReg(' or region')}, the infectious mix with everyone not in hospital: the susceptible, the infected, the ill and the recovered. Crowding, cold and seasons play no part. Contact is cut by the larger of two things: guidance and stay-at-home orders, or people's own fear, which on its own cuts contact by up to ${K_('FEAR_MAX', 'pct')}. Cordons cut it further, by ${K_('CORDON_BETA', 'pct')} × their strength. Only the share of people at risk can be infected; everyone else stays outside the chains of spread for the whole run.</p>`);
    r += gRule('Isolation and tracing', `<p>Once a country has noticed its outbreak (or is getting ready after the global alert), its health authorities isolate people with symptoms. The rate is health × (0.3 + 0.7 × government effectiveness) ÷ ${G('ISO_DELAY')} days, and it stops a share of each ill person's spread: ${D('qZFrance', 'pctr')} at France's values. ${G('ISO_DELAY')} days is the delay from symptoms to isolation that contact tracing achieved in Shenzhen early in 2020 (Bi et al. 2020). Contact tracers stop part of the spread before symptoms, at up to ${K_('KAPPA_MAX')} a day at full response, ${K_('LOCK_RESP_MULT', 'x')} under a stay-at-home order, until the outbreak outgrows their capacity (set by public-health capacity). Nobody is moved anywhere: isolation and tracing stop shares of spread, so the course of illness and the timing of deaths stay as the sources give them.</p>`);
    r += gRule('Guidance and stay-at-home orders', `<p>A government that has noticed its outbreak (or is ready after the global alert) gives guidance, which cuts contact by ${G('ORDER_SCALE', 'd3')} × 0.15 × its effectiveness × its readiness. An order adds ${G('ORDER_SCALE', 'd3')} × 0.25 × its effectiveness, growing over the order's first weeks. Together they never cut more than ${G('ORDER_CAP', 'pct')}, which only a government of effectiveness ${D('capGov', 'd5')} or more reaches.</p>` +
      `<p>The scale ${G('ORDER_SCALE', 'd3')} is set so that France's whole response under its 2020 lockdown, guidance, isolation and the order together, cuts R from ${gv('PG.CONSTANTS.ANCHOR.R_BEFORE')} to ${gv('PG.CONSTANTS.ANCHOR.R_AFTER')} (Salje et al. 2020): with the COVID-19-like disease at France's values, Rt is ${D('fullOrder', 'pctr')} of R0 under a full order. The anchor comes from COVID-19 itself, so the COVID-19-like checks cannot test it. Guidance and isolation alone already bring France's Rt to ${D('guidance', 'pctr')} of R0 before any order: far stronger than France managed before its lockdown, a stated limit.</p>`);
    r += gRule('Ordering people to stay at home', `<p>A government orders people to stay at home when its own count of active cases passes a line set by the Stay-at-home orders lever: ${esc(O[0])}; ${esc(O[1])}, at 1 in ${D('lateInv', 'int')} people; ${esc(O[2])}, at 1 in ${D('countInv', 'int')}; or ${esc(O[3])}, at 1 in ${D('earlyInv', 'int')}. An order is public: it announces the outbreak and seals the country's borders, which stay sealed after it lifts. It lifts after ${G('LIFT_DAYS')} days in a row below a quarter of the line, and at once with the lever at ${esc(O[0])}.</p>` +
      `<p>Choosing a disease pre-selects the lever from its case fatality ratio, through the Pandemic Severity Index of CDC's 2007 pandemic influenza planning guidance: under ${gv('PG.CONSTANTS.PSI_CFR.0', 'pct')} (category 1) ${esc(O[0])}, from ${gv('PG.CONSTANTS.PSI_CFR.0', 'pct')} to under ${gv('PG.CONSTANTS.PSI_CFR.2', 'pct')} (categories 2 and 3) ${esc(O[1])}, and ${gv('PG.CONSTANTS.PSI_CFR.2', 'pct')} or more (categories 4 and 5) ${esc(O[2])}. That index concerns school closures and distancing for influenza, and was superseded in 2017: mapping it to stay-at-home orders is this tool's design choice. A disease spread by close, mostly sexual, contact (the mpox-like preset) pre-selects ${esc(O[0])}, because stay-at-home orders are not a measure for it. A facilitator or player can always change the pre-selection.</p>`);
    r += gRule('Noticing, telling and covering up', '<ul class="g-list">' +
      '<li><strong>Noticing.</strong> An outbreak is noticed through its severe cases: by chance each day, sooner with more people in hospital, a stronger health system, wider surveillance and the readiness a global alert brings. A country whose ill have not yet reached hospital cannot notice by itself; imported cases and other countries\' news still reach it. Each severe case is assumed to be as noticeable as one case in the tool\'s other outbreak mode; that is an assumption, not a measured value.</li>' +
      `<li><strong>Noticing is not telling.</strong> A government that notices its outbreak waits a random delay with a mean of ${K_('ANN_MEAN')} × (1 − government effectiveness) days before announcing it, and meanwhile has not announced it: the map gives it a dash-dot outline and a ${gChip('denying', T('cp.chip.notAnnounced'))} chip.</li>` +
      `<li><strong>Leaks.</strong> Each day before the announcement, reports from hospitals can leak and force the announcement: a ${K_('LEAK_BASE', 'pct')} chance a day, more with more people in hospital.</li>` +
      '<li><strong>What cannot be hidden.</strong> A stay-at-home order forces the announcement at once.</li>' +
      '<li><strong>What a government knows.</strong> From the day it notices, a government counts its outbreak the way it would report it, and orders people to stay at home on that count.</li>' +
      `<li><strong>Imported cases.</strong> An infected traveller who lands can be confirmed by doctors: a ${K_('IMPORT_P', 'pct')} chance per traveller, scaled by the health system, the share of infections without symptoms and surveillance. Airport screening turns some infected travellers back before they enter, and alerts no one.</li>` +
      `<li><strong>The global alert</strong> sounds ${K_('GLOBAL_ALERT_DELAY')} days after the first announcement anywhere, and every country then gets ready.</li></ul>`);
    r += gRule('Official figures (fog of war)', `<p>The official figures come from the tool's reporting model, unchanged from its other outbreak mode. Each government publishes cases, deaths and active cases every ${gv('OFFICIAL.CADENCE')} days, late, and counting only part of the truth: more with a stronger health system and wider surveillance, less when more infections have no symptoms. Recoveries, tests and hospital figures are never published. The model was anchored on COVID-19, Ebola, cholera and death registration, so its gaps are wrong for diseases unlike those: too small for a mild influenza-like disease such as the 2009 H1N1-like preset, whose infections far outnumbered its reported cases, and too large for a severe disease whose cases are nearly all found, such as the SARS-like preset.</p>`, 'g-official');
    r += gRule('The government ladder', '<ul class="g-ladder">' +
      `<li>${gChip('clean', S[0])} No infection yet.</li>` +
      `<li>${gChip('hidden', S[1])} Infected, and nobody has noticed.</li>` +
      `<li>${gChip('detected', S[2])} The government knows. Until it announces, the chip reads ${gChip('denying', T('cp.chip.notAnnounced'))}.</li>` +
      `<li>${gChip('lockdown', S[3])} The government has ordered people to stay at home (above). When the order lifts it is back to ${esc(S[2])}.</li>` +
      `<li>${gChip('cleared', S[6])} After ${G('PG_CLEAR_DAYS')} days with no infection, twice the ${D('halfClear')}-day longest incubation usually assumed for COVID-19 (WHO's rule of thumb): a value derived from COVID-19 and applied to every disease. A government that knows its outbreak also waits for a report covering those days that shows none.</li></ul>` +
      '<p>No government collapses and no country falls in this mode.</p>');
    r += gRule('Travel policy', '<ul class="g-list">' +
      `<li><strong>${esc(L(0))}:</strong> ${esc(T('resp.policy.0').replace(/^[^:]*: /, ''))}</li>` +
      `<li><strong>${esc(L(1))}:</strong> a country grounds its flights once it has announced cases, and seals its borders when a neighbour announces.</li>` +
      `<li><strong>${esc(L(2))}:</strong> it also grounds flights once a top air partner announces cases after the global alert, and screens arrivals harder.</li>` +
      `<li><strong>${esc(L(3))}:</strong> every country closes everything after the global alert.</li></ul>` +
      `<p>${esc(C(0))}, ${esc(C(1))} (only where a stay-at-home order is in force) or ${esc(C(2))} (from a country's announcement): internal cordons cut contact and keep infected people in, but tracers reach fewer of the infected.</p>`);
    r += gRule('Travel', `<p>Only infected people who are not yet ill travel: by air, over land borders, by fixed links and by sea, along the same routes as in the tool's other outbreak mode, with fear, cordons, closures and screening acting on them in the same way. Grounding a country's flights cuts them ${esc(airCutText())}, more for a more effective government; the rest still fly, so infected travellers can still leave and arrive. Whole travellers come first from the infectious stage before symptoms. People at risk travel as much as anyone.</p>`);
    r += gRule('How a run ends', `<ul class="g-list"><li><strong>Contained</strong> once nobody is infected any more and no more than ${G('CONTAINED_FRAC', 'pct')} of the world was ever infected.</li>` +
      '<li><strong>The epidemic is over</strong> once nobody is infected any more after a wider spread.</li>' +
      `<li><strong>Still spreading</strong> on day ${gv('DEFAULT_PARAMS.maxDays', 'int')} otherwise.</li></ul>`);
    h += gSec('g-rules', 'The rules', r);
    if (NR > 0) h += gSec('guide-regions', 'Regions', `<p>The ${gv('world.splitCount', 'int')} largest countries are split into ${gv('world.nR', 'int')} regions, each a crowd of its own; every other country is one crowd. Infected people who are not yet ill travel between regions by road and on domestic flights. A region is reached when its first infections appear; in this mode that is the only mark a region carries.</p>`, ' data-regional');

    // The diseases: the presets' nine settings and what derive() makes of them, their blurbs, sources and caveat.
    const sh = (m) => (m.unit === 'share' ? 'share' : 'n');
    let rowsS = '';
    for (const m of DIS_META) rowsS += `<tr><th scope="row">${esc(pgLabel(m))}<span class="g-unit">${esc(m.unit === 'share' ? '%' : m.unit === 'people' ? '' : m.unit)}</span></th>` + ids.map((id) => `<td>${gv('PG.PRESETS.' + id + '.params.' + m.key, sh(m))}</td>`).join('') + '</tr>';
    const dv = [['L', 'Not yet infectious', 'days', 'd1'], ['P', 'Infectious before symptoms', 'days', 'd1'], ['D', 'Ill in the community', 'days', 'd1'], ['Dh', 'In hospital (every admission)', 'days', 'd1'],
      ['eps', 'Weight before symptoms', '', 'd3'], ['beta', 'Contacts that infect', 'per day', 'd3'], ['hs', 'Admitted to hospital, of those with symptoms', '%', 'share'], ['fc', 'Deaths among those admitted', '%', 'share'],
      ['cfr', 'Case fatality ratio', '%', 'share'], ['psi', 'Pandemic Severity Index category', '', 'n']];
    let rowsD = dv.map(([k, l, u, f]) => `<tr><th scope="row">${esc(l)}<span class="g-unit">${esc(u)}</span></th>` + ids.map((id) => `<td>${gv('PG.derive.' + id + '.' + k, f)}</td>`).join('') + '</tr>').join('');
    rowsD += '<tr><th scope="row">Stay-at-home orders, pre-selected</th>' + ids.map((id) => `<td>${esc(O[PGE.ordersFor(PGE.PRESETS[id].params).level])}</td>`).join('') + '</tr>';
    const head = '<th scope="col">Setting</th>' + ids.map((id) => `<th scope="col">${esc(PGE.PRESETS[id].label)}</th>`).join('');
    let st = '<p>A disease is nine settings. The four presets:</p>' + gTable('g-num g-strains', '', head, rowsS) +
      '<p>What the model makes of them:</p>' + gTable('g-num g-strains', '', head, rowsD);
    st += '<ul class="g-list">' + ids.map((id) => { const P = PGE.PRESETS[id]; return `<li><strong>${esc(P.label)}.</strong> ${esc(P.blurb)}${P.caveat ? ' ' + esc(P.caveat) : ''} <span class="g-small">Sources: ${esc(P.sources.join('; '))}.</span></li>`; }).join('') + '</ul>';
    // (R-T: what the provenance table's verdicts support, data/pathogens.json's "unverified" and "transcriptionFixes"
    // lists, final at the table commit; U11-8 holds this paragraph to them)
    st += '<p class="g-prov">Each value was checked against its source, where the source could be reached, before any of the model\'s code was written, and is recorded with its source, setting, estimand and how it was mapped in the provenance table (data/pathogens.json). ' +
      `Two could not be confirmed, because the full text of their source could not be reached: the 2009 H1N1-like preset's symptom onset to death (${gv('PG.PRESETS.h1n1.params.onsetDeath')} days, Louie et al., JAMA 2009) and the SARS-like preset's deaths per infection (${gv('PG.PRESETS.sars.params.ifr', 'share')}, Leung et al., Ann Intern Med 2004). Both keep the value planned for them and are marked unverified in the table. ` +
      'Two planned values were corrected at that check, before the table was committed, and are recorded there as transcription corrections: symptom onset to death for the SARS-like and the mpox-like presets. ' +
      'A value later found wrong is recorded as a known limit and left for a later package: nothing is changed after a result has been seen.</p>';
    h += gSec('g-strains', 'The diseases', st);

    h += gSec('g-data', 'Where the data comes from', '<ul class="g-list">' +
      '<li>The world is the one the whole tool uses: Natural Earth\'s 1:110m countries (public domain); GeoNames places (CC BY 4.0); US land-border crossings from the U.S. Bureau of Transportation Statistics (public domain); border elevation from NOAA ETOPO1 (public domain); openness classes curated from public sources; World Bank indicators (CC BY 4.0) and the UHC service coverage index (WHO/World Bank) for the small countries; sea routes from ferry operators, UNHCR, IOM, the U.S. Coast Guard and national agencies.</li>' +
      `<li>Countries: the attributes are estimates, and the ${gv('world.airports', 'int')} airports carry approximate yearly passengers.</li>` +
      (NR > 0 ? '<li data-regional>Regions: states and provinces from Natural Earth admin-1 v5.1.1 (public domain), grouped into regions. Regional populations derived from GHS-POP R2023A (European Commission, Joint Research Centre; Schiavina et al. 2023), CC BY 4.0.</li>' : '') +
      '<li>Disease settings: the published studies named with each disease above.</li>' +
      '<li>Validation: the first confirmed cases of COVID-19 (JHU CSSE, CC BY 4.0) and of 2009 H1N1. Held out, and test-only: WHO\'s SARS table of probable cases by country, and WHO\'s mpox data (CC BY-NC-SA 3.0 IGO) via Our World in Data. None of their dates are in this page.</li></ul>');

    h += gSec('g-real', 'What was checked', '<p>Pathogen mode was checked in these ways. The disease values, the rules and the checks were fixed first, and nothing was tuned on a result.</p><ul class="g-list">' +
      '<li><strong>The arithmetic.</strong> On single countries cut off from the world, the model reproduces what its settings imply: the early growth rate and the final size the equations give, deaths and admissions per infection, and the time from symptom onset to death. It keeps every person, and halving its time step barely changes it.</li>' +
      `<li><strong>The rules.</strong> Made-up diseases and countries set by hand test each rule: the strength of orders at France's values, lifting after ${G('LIFT_DAYS')} days, the orders lever, clearing after ${G('PG_CLEAR_DAYS')} days, that the ill and the hospitalised never travel, that only severe cases are noticed, that no government collapses and no country falls.</li>` +
      '<li><strong>Arrival order, in-sample.</strong> The order in which the COVID-19-like and 2009 H1N1-like presets reach countries is compared with the real first confirmed cases of COVID-19 and 2009 H1N1, and with the tool\'s other outbreak mode\'s own score on the same countries. These references helped choose the air network, so they are in-sample.</li>' +
      '<li><strong>Arrival order, held out.</strong> The SARS-like and mpox-like presets are compared once with the first reported cases of SARS in 2003 and mpox in 2022, after the model, its settings and the measuring code are frozen. Nothing is chosen on that comparison, and it is not repeated.</li>' +
      '<li><strong>What arrival order shows.</strong> Arrival order mostly tests the air network and where an outbreak starts, not the disease parameters, which are illustrative values from the published literature: making a disease many times faster or slower barely changes the order in which countries are reached.</li>' +
      '<li><strong>Reporting.</strong> The official figures are compared with published estimates of how much of COVID-19 and 2009 H1N1 was reported.</li></ul>' +
      '<p>The results, good or bad, with what was expected before they were measured, are in the README. This page carries no score of pathogen mode.</p>');

    h += gSec('g-unreal', 'What is deliberately unrealistic', '<ul class="g-list">' +
      '<li>Disease settings are illustrative values from published estimates; a run is a training scenario, not a statement about any real outbreak.</li>' +
      '<li>Everyone in a country or region mixes evenly. There are no age groups, households or contact patterns, and nobody starts immune, so with responses off a mild influenza-like disease infects far more people than serology found in 2009 (with the default responses, about as many).</li>' +
      '<li>Deaths per infection are the same everywhere, whatever a country\'s age profile, so death rates in young countries run high.</li>' +
      '<li>Each stage ends at a constant rate, so early growth is faster than the sources\' own doubling times; the stage before symptoms is half the incubation period for every disease.</li>' +
      '<li>Isolation and tracing stop shares of spread; nobody is moved into isolation.</li>' +
      '<li>Stay-at-home orders act on every route of spread alike, which overstates them for a disease spread by sexual contact.</li>' +
      '<li>Outbreaks are noticed through severe cases, each assumed to be as noticeable as one case in the tool\'s other outbreak mode: an assumption, not a measured value.</li>' +
      '<li>The ill and the hospitalised never travel; travellers come first from the stage before symptoms; people at risk travel as much as anyone.</li>' +
      '<li>Borders sealed with an order stay sealed after it lifts.</li>' +
      '<li>There are no vaccines, treatments or waning immunity, and hospitals never fill up.</li>' +
      '<li>Everyone admitted to hospital, survivors too, stays as long as the time from symptoms to death implies, so hospital figures run high for diseases with short stays.</li>' +
      `<li>One clearing rule (${G('PG_CLEAR_DAYS')} days, derived from COVID-19) serves every disease.</li>` +
      '<li>The mpox-like preset\'s group at risk is an even share of every country (half of one British survey\'s share of men reporting a male partner, applied to every man everywhere), so its totals reflect that simplification, not the size of a real outbreak.</li>' +
      '<li>Some presets pair values from different studies (the 2009 H1N1-like stages, the mpox-like generation interval and spread before symptoms); each pairing is recorded in the provenance table.</li>' +
      '<li>Every scenario uses today\'s air network, and the news is in English.</li></ul>');
    return h;
  }

  const guide = { built: false, opener: null, resume: false };
  function buildGuide() {
    guideCache = null;
    gTableN = 0;
    // (package 11: the mode on screen's bodies and index; the section ids are the same)
    $('guide-toc').innerHTML = guideSections().map(([id, label]) =>
      `<button type="button" data-target="${id}"${id === 'guide-regions' ? ' data-regional' : ''}>${esc(pg() ? T('guide.toc.' + id) : label)}</button>`).join('');
    $('guide-body').innerHTML = pg() ? guideHTMLPg() : guideHTML();
    // (package 12, E15: a table frame without a caption of its own is named after its section's heading, "<heading>: table",
    // numbered when the section has more than one, so no two frames share a name; the realism section's frames stay as the
    // shared helper made them)
    for (const s of $('guide-body').querySelectorAll('.g-sec')) {
      const h = s.querySelector('h3'), ws = [...s.querySelectorAll('.g-table-wrap[aria-label="Table"]')];
      if (!h || s.id === 'g-real' || s.closest('#g-real')) continue;
      ws.forEach((w, k) => w.setAttribute('aria-label', `${h.textContent}: table${ws.length > 1 ? ' ' + (k + 1) : ''}`));
    }
    guide.built = true;
  }
  function initGuide() {
    const el = $('guide');
    if (!el) return;
    $('btn-guide').addEventListener('click', () => (el.hidden ? openGuide($('btn-guide')) : closeGuide(true)));
    $('guide-close').addEventListener('click', () => closeGuide(true));
    $('help-guide').addEventListener('click', () => { closeHelp(false); openGuide($('btn-help')); });
    // TOC: buttons, never "#" links (the URL hash holds scenario codes): each scrolls its section into view.
    // The index marks the section being read (the last one whose heading has passed under the sticky masthead).
    let spyRaf = 0;
    const spy = () => {
      spyRaf = 0;
      const top = el.getBoundingClientRect().top + ($('guide-title').closest('.guide-head').offsetHeight || 0) + 24;
      const secs = guideSections();
      let cur = secs[0][0];
      for (const [id] of secs) { const sec = $(id); if (sec && sec.getBoundingClientRect().top <= top) cur = id; }
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) cur = secs[secs.length - 1][0];
      for (const b of $('guide-toc').querySelectorAll('button[data-target]')) {
        if ((b.getAttribute('data-target') === cur) !== (b.getAttribute('aria-current') === 'true')) {
          if (b.getAttribute('data-target') === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        }
      }
    };
    el.addEventListener('scroll', () => { if (!spyRaf) spyRaf = requestAnimationFrame(spy); }, { passive: true });
    guide.spy = spy;
    $('guide-toc').addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button[data-target]') : null;
      if (!b) return;
      const sec = $(b.getAttribute('data-target'));
      if (!sec) return;
      try { sec.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (err) { sec.scrollIntoView(); }
      focusEl(sec.querySelector('h3'));
    });
    // Tab is trapped inside: past the last control it wraps to the first, and back. Focus may sit on a heading (the
    // title, or a section the index jumped to), so the next stop is found by document position.
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
      const f = Array.from(el.querySelectorAll('button, [href], input, select, textarea, [tabindex]'))
        .filter((x) => x.tabIndex >= 0 && focusable(x));
      if (!f.length) return;
      const a = document.activeElement;
      const next = !el.contains(a) ? null : e.shiftKey
        ? f.filter((x) => x !== a && (a.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING)).pop()
        : f.find((x) => x !== a && (a.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) && !(a.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_CONTAINED_BY));
      if (next) return;
      e.preventDefault();
      (e.shiftKey ? f[f.length - 1] : f[0]).focus();
    });
  }
  // Package 12 (E11, WCAG 4.1.2): the page behind a modal layer is inert and hidden from assistive technology: every child of
  // <body> but `except` (ids), the scripts and styles and what is inert already. It returns what it changed, for unsetInert.
  // The guide and the exercise's halt cover (package 10) share it.
  function setInert(except) {
    const out = [];
    for (const el of Array.from(document.body.children)) {
      if (except.includes(el.id) || el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.inert) continue;
      el.inert = true;
      el.setAttribute('aria-hidden', 'true');
      out.push(el);
    }
    return out;
  }
  function unsetInert(list) { for (const el of list || []) { el.inert = false; el.removeAttribute('aria-hidden'); } }
  function openGuide(opener) {
    const el = $('guide');
    if (!el || !el.hidden) return;
    if (!guide.built) buildGuide();
    const a = document.activeElement;
    guide.opener = opener || (a && a !== document.body ? a : null);
    // Playback pauses while the guide is open and resumes on close, unless it was already paused.
    guide.resume = playing;
    pause();
    closeHelp(false);
    el.hidden = false;
    guide.inerted = setInert(['guide', 'live', 'ex-status', 'ex-halt']);
    setAttr($('btn-guide'), 'aria-expanded', 'true');
    bodyClass('guide-open', true);
    if (guide.spy) guide.spy();
    focusEl($('guide-title'));
  }
  function closeGuide(restore) {
    const el = $('guide');
    if (!el || el.hidden) return;
    el.hidden = true;
    unsetInert(guide.inerted);
    guide.inerted = null;
    setAttr($('btn-guide'), 'aria-expanded', 'false');
    bodyClass('guide-open', false);
    if (guide.resume && sim && !sim.outcome) play();
    guide.resume = false;
    if (restore !== false) focusEl(focusable(guide.opener) ? guide.opener : $('btn-guide'));
    guide.opener = null;
  }
  const guideOpen = () => !!$('guide') && !$('guide').hidden;

  /* ================
   * 26. Debug hook (automated tests)
   * ================ */
  function exposeDebug() {
    window.ZedDebug = {
      get sim() { return sim; },
      get viewDay() { return viewDay(); },
      get world() { return world; },
      get timelineMax() { return tl.xMax; },
      get ghostEnds() { return ghosts.map((g) => g.endDay); },
      // (package 14, ZM-5: each ghost's visible end, its own last day, and the figure at each)
      get ghostEdge() { return ghosts.map((g) => { const end = Math.min(g.endDay, Math.floor(tl.xMax)), at = (t) => (g.P ? world.W0 - g.humans[t] : g.humans[t]) / world.W0; return { end, last: g.endDay, at: at(end), atLast: at(g.endDay) }; }); },
      // The last finished "Was it luck?" batch: each future's outcome and humans left, in seed order (or null).
      get oddsResults() { return oddsRes ? oddsRes.map((r) => (r ? Object.assign({}, r) : null)) : null; },
      // Package 14 (plan 2.2.1): the paired-futures switch (window.ZedBatches; false, set before the page's scripts, turns
      // batches off: the smoke's set-up); the latest change's batch; a test hook adding compute time (ms) to each pair in
      // turn; the run's log replayed once (on run.seed unless given); a code's PRESET_ORDER index by the page's own decoder.
      get batches() { return window.ZedBatches !== false; },
      set batches(v) { window.ZedBatches = !!v; },
      get batch() { const b = pf; return b && JSON.parse(JSON.stringify(b, (k, v) => (k === 'owner' || k === 'gh' || k === 'y' ? undefined : k === 'snap' ? !!v : v))); },
      set batchSlow(v) { pfSlow = [].concat(v || []); },
      replayLog(seed) {
        if (!run) return null;
        const x = replayOf(run, seed == null ? run.seed : seed);
        while (x.step());
        const o = x.s.outcome;
        return o ? { type: o.type, day: o.day, humansLeftFrac: o.summary.humansLeftFrac, ever: o.summary.pathogen ? o.summary.pathogen.everInfected : null } : null;
      },
      codeIndex(c) { const d = decodeCode(c); return !d ? null : isPgParams(d.params) ? PGE.PRESET_ORDER.indexOf(PGE.presetOf(d.params)) : -1; },
      setSpeed(n) { setSpeed(n, false); },
      play() { play(); },
      pause() { pause(); },
      runToEnd() {
        if (!sim) return null;
        pause();
        if (scrubbing()) setViewDay(sim.day);
        let guard = 0;
        while (!sim.outcome && guard++ < 10000) { if (!stepLive(sim)) break; }
        checkDomain(false);
        onAdvance();
        drawTimelineAll();
        return sim.outcome;
      },
      // Steps the live run to a day (paused), as playback would, with the headline of that day.
      runTo(day) {
        if (!sim) return null;
        pause();
        if (scrubbing()) setViewDay(sim.day);
        while (sim.day < day && !sim.outcome) { if (!stepLive(sim)) break; }
        fxDay = Math.max(fxDay, sim.day - 1);   // only the last day's flights take off
        onAdvance();
        headlineForView();
        fxRender(performance.now());
        kick();
        return sim.day;
      },
      // Views a past day (as the scrubber does); the live day returns to live.
      view(day) { setViewDay(day); return viewDay(); },
      // Opens a country's panel, as a click on it does (package 7).
      select(key) { selectCountry(key); },
      // Arcs on the canvas by kind (0 bitten, 1 zombies aboard, 2 held) and the first-arrival notes.
      fxStats() {
        const kinds = [0, 0, 0], still = [0, 0, 0];
        fx.arcs.forEach((a) => { kinds[a.kind]++; });
        (fx.staticList || []).forEach((a) => { still[a.kind]++; });
        const n = arrivedAs.get(sim);
        // Sea crossings (realism package 3): moving and still arcs, with the port each starts from.
        const seaArc = (a) => ({ from: keyOf(a.from), to: keyOf(a.to), start: a.pa || null, seeded: !!a.seeded });
        return { arcs: fx.arcs.length, kinds, still, arrivedAsZombies: n ? Array.from(n).filter((x) => x > 0).length : 0,
          sea: fx.sea.map(seaArc), seaStill: (fx.staticSea || []).map(seaArc) };
      },
      // Package 4 (the approved fix of item 4): the moving arcs and where they end (lon/lat: the arrival airport, or the dot
      // of the region holding it while that dot is drawn), with the region each landed in and the region of its airport.
      arcEnds() {
        return fx.arcs.map((a) => ({ to: keyOf(a.to), toAirport: a.toAirport, toRegion: a.toRegion, aptRegion: aptRegionOf(a.toAirport),
          endR: a.endR, end: a.end, dot: a.endR >= 0 ? map.rLL[a.endR] : null, apt: world.airports[a.toAirport] ? [world.airports[a.toAirport].lon, world.airports[a.toAirport].lat] : null }));
      },
      // Client coordinates of a country's centre on the map: its dot (clamped into the plate at the world view), or
      // its shape's projected centroid.
      mapXY(key) {
        const i = world.indexOf(key), xy = i >= 0 ? map.cxy[i] : null;
        if (!xy) return null;
        const r = map.svg.getBoundingClientRect(), k = r.width / (map.w || 1);
        return { x: r.left + xy[0] * k, y: r.top + xy[1] * k };
      },
      get guideOpen() { return guideOpen(); },
      // Package 4: the shown region dots (client coordinates and radius, and plate coordinates), the picked region
      // and patient zero's region (index within the country).
      regionDots() {
        const rr = map.svg.getBoundingClientRect(), k = rr.width / (map.w || 1);
        return map.rdots.filter((D) => D.on).map((D) => ({ r: D.r, key: keyOf(D.i), name: rName(D.r), x: rr.left + D.x * k, y: rr.top + D.y * k,
          rad: D.rad * k, px: D.x, py: D.y, prad: D.rad, cls: D.cls }));
      },
      get selRegion() { return selRegion; },
      get runRegion() { return run ? run.region || 0 : 0; },
      // Fog of war (package 6): the live run's observer (null once detached), the mode, the switch, and the dispatches
      // fog shows (type, key, day, text) as the page words them.
      get obs() { return fog.obs; },
      get fog() { return { on: fog.on, active: fogActive(), failed: fog.failed, everOn: fog.everOn, trueMap: fog.trueMap, avail: !!zOfficial() }; },
      // (package 14, FW-1: a country's contact-lost day on the view day, filling the cache; the cache's last scanned day)
      lostDay(k) { return fogLost(world.indexOf(k), viewDay()); },
      get lostCache() { return fogLostC ? fogLostC.t : -1; },
      // (package 14, stage 4: the countries the map marks under a stay-at-home order, shapes and dots, by key; the day the
      // board last sorted, with its order)
      get ordersMarked() { const m = (map.ovSig[4] || '').split(',').filter(Boolean).map((s) => keyOf(+s)); for (const D of map.dots) if (D.gcls && /\bis-orders\b/.test(D.gcls)) m.push(keyOf(D.i)); return m.sort(); },
      get boardSort() { return board.sort ? { day: board.sort.day, keys: board.sort.order.map(keyOf) } : null; },
      setFog(on) { setFog(on); return fogActive(); },
      fogEvents(upto) { const u = upto == null ? viewDay() : upto; return fogActive() ? fogEvents().filter((e) => e.day <= u).map((e) => ({ type: e.type, key: e.key, day: e.day, text: evText(e), region: e.data && e.data.region >= 0 ? +e.data.region : -1, fogDay: e.fogDay == null ? null : e.fogDay })) : null; },
      tokens() { return Object.assign({}, tok); },
      // Package 11: the mode on screen and the setup form's (pathogen mode is offered when `pathogen` is true).
      get mode() { return MODE; },
      get setupMode() { return setup.mode; },
      // Package 14: the run's start (its levels and day-0 orders; ev, the event cursor; pg0, pgNote's day 0 kept for this sim),
      // Ready, and the form's start levers with their source.
      get run() { return run ? { pz: run.pz, region: run.region, seed: run.seed, demo: run.demo, params0: Object.assign({}, run.params0), orders0: (run.orders0 || []).map((o) => Object.assign({}, o)), log: (run.log || []).map((o) => Object.assign({}, o)), ev: evCursor, pg0: !!(pgRec.get(sim) && pgRec.get(sim).has[0]) } : null; },
      get ready() { return ready(); },
      get setupLevels() { return { levels: Object.assign({}, fLv()), src: setup.src[setup.mode], ordersSet: setup.ordersSet }; },
      get pathogen() { return !!PGE; },
      // (U11-5) how the page treats an event type in the mode on screen: a callout of its own, a feed group, its fog class
      classify(type) { return { callout: !!CALLOUT[type], group: !!groupText(type), fog: FOG_NEVER.has(type) ? 'never' : FOG_IF_ANNOUNCED.has(type) ? 'announced' : 'visible' }; },
      // Package 10: exercise mode's test hook (the same functions its controls call).
      exercise: exApi,
      // Package 12: the output (out, storage prefix) and a key as this output stores it; K14's slow-engine probe in the
      // offline file (null in the fragment, which has no probe), and its notice shown on demand (tests).
      get output() { return { out: ZB.out, prefix: ZB.prefix }; },
      skey(k) { return skey(String(k)); },
      get slow() { return OFFLINE ? Object.assign({}, slow) : null; },
      slowNotice() { slowNotice(); return !!$('slow-note'); },
    };
  }

  /* ================
   * 27. Exercise mode (package 10, SPEC §5.10)
   * ================ */
  // A tabletop exercise played on the official figures in weekly turns (docs/package-10-plan.md section 3). ZExercise
  // (src/exercise.js) keeps the record, numbers and applies every act through its adapter and builds the briefs; this
  // section renders them and steps the live run through stepLive. ex.on: an exercise sheet or the exercise is up; ex.lock:
  // the exercise's run is on screen (fog forced, every other path that writes the engine refused). Both stay false outside
  // an exercise, and every line this section adds to the functions above is guarded by them.
  const ZX = (() => {
    const X = window.ZExercise;
    return X && typeof X === 'object' && typeof X.adapter === 'function' && typeof X.session === 'function' ? X : null;
  })();
  // (package 12: read and written through store, so the offline file keeps it under its own prefix, skey)
  const EX_KEY = 'zed.exercise';
  // The facilitator's countdown of ms milliseconds, stopped and full.
  const exCd = (ms) => ({ total: ms, left: ms, run: false, at: 0, said: '' });
  const ex = {
    on: false, lock: false, halted: false, phase: 'none', A: null, S: null, rec: null, until: -1, store: true, locale: 'en',
    role: '', form: null, edit: -1, armed: null, sheet: '', opener: null, pasted: null, notice: '', facNote: '', weeks: 1,
    t0: 0, tick: 0, cd: exCd(600000), check: null, checkTok: 0, saveT: 0,
    facts: null, briefHTML: '', inerted: [], orig: null, fmt: null, countries: '', resume: null, rtText: '', footMsg: '',
  };
  // (package 11: in the words of the adapter's engine mode, pathogen mode's from ZExercise.STRINGS.pathogen)
  const xt = (key, p) => (ZX ? ZX.t(key, p || null, ex.locale, ex.A ? ex.A.mode : undefined) : key);
  // Package 11: the adapter of an engine mode (the zombie one unless pathogen mode is offered), and the exercise's own
  // meta, status labels and official status labels (its adapter's mode, which may differ from the run on screen's
  // while the planner or a pasted record is open).
  const exAOf = (mode) => (mode === 'pathogen' && ex.Ap ? ex.Ap : ex.Az);
  const exPg = () => !!(ex.A && ex.A.mode === 'pathogen');
  // The intended-use statement (ZX.USE, package 10's, unchanged) says the virus is fictional; in pathogen mode it is
  // followed by disease mode's sentence (use.disease), on the planner and briefing card 1 as in the report and records.
  const exUse = () => (exPg() ? ZX.USE + ' ' + xt('use.disease') : ZX.USE);
  const exMetaOf = (k) => (exPg() && PGM[k]) || META_BY_KEY[k];
  // A record's text decoded by the adapter of its own mode: the zombie adapter, then (refused with `engine`) the pathogen one.
  function exDecode(text) {
    const d = ZX.decode(text, { adapter: ex.Az, world });
    if (d.error && d.error.code === 'engine' && ex.Ap) { const p = ZX.decode(text, { adapter: ex.Ap, world }); if (!p.error) return Object.assign(p, { A: ex.Ap }); }
    return Object.assign(d, { A: ex.Az });
  }
  // Package 11: why a record was refused by this exercise's adapter. A record of the other outbreak mode (its engine block
  // differs, and the other mode's adapter reads it) says so, rather than "another version".
  function exRefusal(text, d) {
    let other = false;
    if (d.error.code === 'engine' && ex.A && ex.Ap) {
      const B = ex.A === ex.Ap ? ex.Az : ex.Ap;
      try { other = !ZX.decode(text, { adapter: B, world }).error; } catch (e) { other = false; }
    }
    return xt(other ? 'refuse.otherMode' : d.error.key || 'refuse.schema');
  }
  // xt, escaped for HTML.
  const exT = (key, p) => esc(xt(key, p));
  const exPh = () => (ex.S ? ex.S.phase() : ex.phase);
  const exPlan = () => ex.rec.plan;
  const exCell = () => ex.rec.plan.cell;
  const exHome = () => (exCell().kind === 'country' ? exCell().home : null);
  const exRoles = () => ZX.ROLES[exCell().kind];
  // The cell as the desk, the run sheet and the planner name it: a Country cell by its home (a key), or International.
  const exCellText = (home) => (home ? xt('cell.country.named', { country: nameIn(world.indexOf(home)) }) : xt('cell.international'));
  const exAt = () => { const p = exPh(); return p === 'decide' || p === 'ready'; };
  const exRevealed = () => { const p = exPh(); return p === 'reveal' || p === 'review'; };
  // Patient zero (and its region) stays concealed during an exercise unless the plan discloses it (D23).
  const exBtn = (e) => (e.target.closest ? e.target.closest('button') : null);
  // A card of a sheet (a heading and its body), and a list of a card.
  const exCard = (h, body) => `<section class="ex-card"><h3>${esc(h)}</h3>${body}</section>`, exList = (body) => `<ul class="ex-list">${body}</ul>`;
  // A button (its label a STRINGS key; more: further attributes), a primary one, and a field with its label's text.
  const exB = (id, key, more) => `<button type="button" id="${id}"${more || ''}>${exT(key)}</button>`, exP = (id, key, more) => exB(id, key, ' class="primary"' + (more || ''));
  const exFld = (label, inner, more) => `<label class="ex-field"${more || ''}><span>${esc(label)}</span>${inner}</label>`;
  // An <option> (value and label escaped), selected or not; and a checkbox or radio (its attributes) with its label.
  const exOpt = (v, on, label) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
  const exChk = (attrs, on, label) => `<label class="ex-chk"><input ${attrs}${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;
  // The fallback of Copy: the text shown in its read-only box, selected (plan D16).
  function exShowText(ta, text) { ta.value = text; setHidden(ta, false); try { ta.focus(); ta.select(); } catch (e) { /* ignore */ } exSay(xt('status.selected')); }
  const exHideOrigin = () => !!(ex.lock && ex.rec && !exRevealed() && !ex.rec.plan.disclose.origin);
  // (package 11, R-T round 4: the disease stays undisclosed, as the strain lock has it)
  const exHideStrain = () => !!(ex.lock && ex.rec && !exRevealed() && !(ex.rec.plan.disclose && ex.rec.plan.disclose.strain));
  // With the origin hidden, country i's region stamps (the fog's tooltip and Regions list) carry no order where it could
  // name patient zero's region (D23): up to its first report's data day c they read "by day c" alike (the regions that
  // report brings in), or, when week 1 starts later, before the start "before day S". [last collapsed day, keys, day], or
  // null.
  const exEarly = (i) => {
    if (!exHideOrigin()) return null;
    const S = ex.rec.plan.start.day, r = fogReports(i), c = r && r.asOf && r.asOf.length ? r.asOf[0] : -1;
    return c >= S ? [c, 'tip.by', 'tip.byShort', c] : [S - 1, 'tip.before', 'tip.beforeShort', S];
  };
  function exRoleLabel(role, l) { const k = 'role.' + role; return l ? ZX.t(k, null, l, ex.A && ex.A.mode) : xt(k); }
  function exTeam(role) { const t = ex.rec && exCell().teams.find((x) => x.role === role); return t ? t.name : exRoleLabel(role); }
  function exPhaseLabel(p) { const k = 'phase.' + p; return xt(k); }
  const exDec = (kind) => ZX.DECISIONS.find((d) => d.kind === kind) || null;
  const exInj = (kind) => ZX.INJECTS.find((d) => d.kind === kind) || null;
  // Country names and numbers come from the page's formatters (plan section 3.18).
  function exFmt() {
    const mode = ex.A ? ex.A.mode : 'zombie', P = mode === 'pathogen';
    if (ex.fmt && ex.fmt.locale === ex.locale && ex.fmt.mode === mode) return ex.fmt;
    const ix = (k) => world.indexOf(k);
    ex.fmt = {
      locale: ex.locale, mode, name: (k) => nameIn(ix(k)), nameStart: (k) => nameStart(ix(k)), bare: (k) => nameOf(ix(k)),
      count: (x) => (x < 0 ? MINUS + fmtCount(-x) : fmtCount(x)), address: (r) => rAddress(r), strain: (p) => strainName(p),
      // (R-T step 9: a disclosed disease's blurb carries its preset's caveat, as the setup and the guide show it; only the
      // mpox-like preset has one, so the zombie strains and the other diseases read as before. Round 3: a close-contact
      // disease's blurb then says that governments still close travel by the same rules for every disease.)
      strainBlurb: (p) => { const B = isPgParams(p) ? PGE.PRESETS[PGE.presetOf(p)] : ZSim.PRESETS[ZSim.strainOf(p)]; return B && B.blurb ? B.blurb + (B.caveat ? ' ' + B.caveat : '') + (isPgParams(p) && B.route === 'contact' ? ' ' + T('travel.contact') : '') : ''; },
      ostatus: (c) => (P && c === OST.LOCKDOWN ? T('ost.lockdown') : OST_LABEL[c] || ''), status: (c) => (P ? PGE.STATUS_LABEL : STATUS_LABEL)[c] || '',
      param: (k, v) => (exMetaOf(k) ? fmtParam(exMetaOf(k), v) : String(v)),
    };
    return ex.fmt;
  }
  // Every inhabited country, by name, as <option>s (the home left out where an order or a request cannot name it).
  function exCountryOpts(sel, skip, blank) {
    if (!ex.countries) {
      ex.countries = world.countries.map((c, i) => [c.key, i]).filter(([, i]) => world.inhabited[i])
        .sort((a, b) => nameOf(a[1]).localeCompare(nameOf(b[1])));
    }
    return (blank ? `<option value="">${blank === true ? '' : esc(blank)}</option>` : '') + ex.countries.filter(([k]) => k !== skip)
      .map(([k, i]) => exOpt(k, k === sel, nameOf(i))).join('');
  }

  // #ex-status (role=status): cleared, then written a beat later, as codeStatus does; #live keeps the dispatches.
  function exSay(text) {
    const el = $('ex-status');
    if (!el) return;
    clearTimeout(el._t);
    el.textContent = '';
    el._said = text;
    if (text) el._t = setTimeout(() => { el.textContent = text; }, 80);
  }
  // A refused key or control: said in #ex-status and shown in #transport-status until the next change.
  function exBlocked(text) { ex.notice = text; exSay(text); setText($('transport-status'), text); }

  // A same-day re-sample (an import, an admission, going public) leaves the observer's last day where it was: the page's
  // caches keyed on it are dropped (the official view, the reports, the visible dispatches, the view data).
  function fogInvalidate() {
    ovc.obs = null;
    fogRep = { obs: null, last: -2, by: new Map() };
    fev = { sim: null, obs: null, n: -1, last: -2, list: [] };
    vcache.sim = null;
    rvcache.sim = null;
  }
  // The page's read-only logs follow every day the exercise's run takes (its replays included).
  function exNote(s) { noteArrivals(s); noteSea(s); pgNote(s); }

  // ---- two-press controls (plan section 3.17): the first press says what the next does; armed until blur or Esc, no time limit
  // (package 14: rcU5-3 and RA-G3R3-7, a button that grew or moved with its armed words stays in view, above a phone's dock; C5-1,
  // a press elsewhere disarms at its click, not on its mouse-down, where the shorter label moved the row and lost the press;
  // RI-G3R3-2, the armed words go with the arming, from #ex-status and the transport's line too)
  function exTwo(btn, label, act) {
    // the second press: the confirmation's words leave #ex-status (never hidden) before the act says its own
    if (ex.armed && ex.armed.btn === btn) { exDisarm(); exSay(''); act(); return; }
    exDisarm();
    ex.armed = { btn, text: btn.textContent, al: btn.getAttribute('aria-label'), label };
    btn.textContent = label;
    btn.removeAttribute('aria-label');   // (package 14: the armed words are its name, WCAG 2.5.3)
    btn.classList.add('ex-armed');
    btn.addEventListener('blur', exBlurred, { once: true });
    exSay(label);
    if (btn === document.activeElement) exInView(btn);
  }
  const EX_PRESS_END = ['mouseup', 'dragend', 'contextmenu', 'keydown'];
  function exBlurred(e) {
    if (!ex.down) { exDisarm(e); return; }
    // (a press that ends with no click: its mouse-up or key disarms a moment later, after the click it may still bring)
    const a = ex.armed, later = () => setTimeout(done, 0), done = () => {
      document.removeEventListener('click', done, true);
      EX_PRESS_END.forEach((n) => document.removeEventListener(n, later, true));
      if (ex.armed === a) exDisarm(e);
    };
    document.addEventListener('click', done, true);
    EX_PRESS_END.forEach((n) => document.addEventListener(n, later, true));
  }
  function exDisarm(e) {
    const a = ex.armed;
    if (!a) return false;
    ex.armed = null;
    a.btn.classList.remove('ex-armed');
    a.btn.removeEventListener('blur', exBlurred);
    // (U4R-1: words said before the question, such as Start's warnings, go with it)
    const said = $('ex-status') && $('ex-status')._said;
    if (said && (said === a.label || said.endsWith(' ' + a.label))) exSay('');
    if (ex.notice === a.label) { ex.notice = ''; updateTransport(); }
    if (a.btn.isConnected) a.btn.textContent = a.text;
    if (a.al) a.btn.setAttribute('aria-label', a.al);
    // (package 14, RI-G3R5-1: a planner problem held back while a control stood armed is said once focus leaves that control)
    if (e && ex.sheet === 'plan' && ex.pl && ex.pl.held && ex.pl.held.length) { exSay(ex.pl.held.join(' ')); ex.pl.held = []; }
    return true;
  }
  const exArmedOn = (el) => !!(ex.armed && ex.armed.btn === el);
  function exLabel(el, text) { if (el && !exArmedOn(el)) setText(el, text); }

  // ---- persistence (D15): one key, the record's text, written at once after every applied act
  function exBrowser() {
    const u = String((navigator && navigator.userAgent) || '');
    return /Firefox\//.test(u) ? 'gecko' : /Chrome\/|Chromium\/|Edg\//.test(u) ? 'blink' : /AppleWebKit\//.test(u) ? 'webkit' : 'blink';
  }
  const exClock = () => (ex.t0 ? performance.now() - ex.t0 : 0);
  function exMeta() { return { saved: new Date().toISOString(), clock: Math.round(exClock() / 1000), browser: exBrowser() }; }
  function exText() {
    if (!ex.S) return ex.rtText || '';
    ex.rec.meta = exMeta();
    try { return ZX.encode(ex.rec, ex.A.cadence); } catch (e) { return ex.rtText || ''; }
  }
  function exSave() {
    clearTimeout(ex.saveT);
    ex.saveT = 0;
    if (!ex.S) return false;
    let text;
    ex.rec.meta = exMeta();
    try { text = ZX.encode(ex.rec, ex.A.cadence); } catch (e) {
      try { if (window.console) console.warn('Zed Atlas: the exercise record could not be written.', e); } catch (e2) { /* ignore */ }
      return false;
    }
    ex.rtText = text;
    ex.store = store.put(EX_KEY, text);
    if (ex.store) exScrollRestore(false);
    return true;
  }
  // While an exercise is saved on this device, a reload opens at the page's top, where the resume offer is: the
  // browser's scroll restoring is off, and on again once the saved exercise is gone (pages without one are unchanged).
  function exScrollRestore(on) {
    try { if ((history.scrollRestoration === 'manual') === on) history.scrollRestoration = on ? 'auto' : 'manual'; } catch (e) { /* sandboxed */ }
  }
  // Staged edits and notes only: written a beat later, and at once when the page is hidden or left (a reload, a closed
  // tab, a phone switching apps), so a reload right after Stage or a note resumes with it.
  function exSaveSoon() { clearTimeout(ex.saveT); ex.saveT = setTimeout(exSave, 400); }
  function exSaveNow() { if (ex.saveT) exSave(); }
  function exDrop() { store.remove(EX_KEY); exScrollRestore(true); }

  // ---- entry, static nodes and the resume banner
  function initExercise() {
    if (!ZX || !zOfficial()) return;
    try { ex.A = ex.Az = ZX.adapter(ZSim, zOfficial()); } catch (e) { ex.A = null; return; }
    // Package 11: pathogen mode's adapter, when the engine and the page offer pathogen mode.
    if (PGE) { try { ex.Ap = ZX.adapter(ZSim, zOfficial(), { mode: 'pathogen' }); } catch (e) { ex.Ap = null; } }
    const box = $('setup-ex');
    if (!box || !$('ex-sheet') || !$('ex-desk') || !$('ex-fac')) return;
    box.className = 'ex-entry';
    box.innerHTML = `<h3 class="ex-entry-h">${exT('entry.heading')}</h3><p class="ex-entry-help">${exT('entry.help')}</p>` +
      `<div class="actions">${exB('ex-plan', 'entry.plan')}${exB('ex-open', 'entry.open')}</div>`;
    setHidden(box, false);
    // (package 14, EP-2: the planner opens on its draft, kept while the page is open; Ready's link on this run's outbreak)
    $('ex-plan').addEventListener('click', () => { closeSetup(false); exOpenSheet('plan', $('btn-setup')); });
    $('ex-open').addEventListener('click', () => { closeSetup(false); ex.pasted = null; exOpenSheet('record', $('btn-setup')); });
    // Package 14 (EP-1): after Fog of war, a line that scrolls to this block and focuses "Plan an exercise" (the drawer stays
    // open); in Ready, a link that plans an exercise with this outbreak (its day-0 orders are not carried)
    const ep = hel('p', { id: 'su-ex', class: 'help' });
    $('setup-fog-row').after(ep);
    hel('button', { type: 'button', class: 'link', 'aria-describedby': 'su-exh' }, xt('entry.five'), ep).addEventListener('click', () => { box.scrollIntoView({ block: 'nearest' }); focusEl($('ex-plan')); });
    hel('span', { id: 'su-exh' }, ' ' + xt('entry.fiveHelp'), ep);
    const rx = hel('button', { id: 'rc-ex', type: 'button', class: 'link', 'aria-describedby': 'rc-exh' }, xt('entry.fromReady'), $('ready-cue'));
    hel('span', { id: 'rc-exh', class: 'muted' }, xt('entry.fromReadyHelp'), $('ready-cue'));
    // (G1-RI-R3-6: a pending keyboard step on a panel lever is applied first, as before anything that reads the start)
    rx.addEventListener('click', () => { flushSettle(); if (!ready()) return; fromRun(); if (ex.pl) ex.pl.src = 'setup'; exOpenSheet('plan', rx); });
    ex.orig = { setup: $('btn-setup').textContent, stamp: $('fog-stamp').textContent, air: $('cp-air').textContent, border: $('cp-border').textContent, route: $('cp-route-title').textContent };
    // a static node's class and attributes
    const attrs = (el, cls, o) => { el.className = cls; for (const k in o) el.setAttribute(k, o[k]); return el; };
    // #ex-status speaks with or without an exercise (the resume offer, the banner's Discard, the record sheet and the
    // planner from the setup drawer): un-hidden from here on, read by assistive technology only, politely.
    const st = attrs($('ex-status'), 'sr-only', { role: 'status', 'aria-live': 'polite' });
    setHidden(st, false);
    const sh = attrs($('ex-sheet'), 'ex-sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ex-sheet-title' });
    sh.innerHTML = '<div class="ex-sheet-in"><header class="ex-sheet-head"><p id="ex-sheet-stamp" class="ex-stamp" hidden></p>' +
      `<h2 id="ex-sheet-title" tabindex="-1"></h2><button type="button" id="ex-sheet-close" aria-label="${exT('sheet.close')}">×</button></header>` +
      '<div id="ex-sheet-body" class="ex-sheet-body"></div></div>';
    // The sticky head never covers the focused control or its ring (WCAG 2.4.11): the frame's scroll padding follows the
    // head's height, which varies with the width, the stamp and the title (as the phone dock's padding does).
    const head = sh.querySelector('.ex-sheet-head');
    // (closed, the sheet keeps no style attribute: the page after Leave is the fresh page's)
    ex.pad = () => { if (head.offsetHeight) sh.style.scrollPaddingBlockStart = head.offsetHeight + 8 + 'px'; else sh.removeAttribute('style'); };
    if (window.ResizeObserver) new ResizeObserver(ex.pad).observe(head); else window.addEventListener('resize', ex.pad);
    exTrap(sh);
    sh.addEventListener('click', exSheetClick);
    // Enter in a field (implicit submission) never stages or issues: only the buttons act.
    sh.addEventListener('submit', (e) => e.preventDefault());
    sh.addEventListener('change', exSheetChange);
    // (package 11: a code pasted or typed that decodes to the other engine mode redraws the planner in that mode at once)
    sh.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('#ex-pl')) { exPlRead(e.target); exPlSees(e.target); exPlModeRedraw(); } });
    // (package 14: see exPlChange; a key too ends a press, for one whose mouse-up went astray, as a scroll bar's can. RI-G3R4-2: a
    // list's own press opens a menu and its mouse-up may never come, so its wait has a limit)
    sh.addEventListener('mousedown', (e) => {
      ex.press = !e.button;
      clearTimeout(ex.pressT);
      if (ex.press && e.target.closest('select')) ex.pressT = setTimeout(exPlPress, 350);
    }, true);
    EX_PRESS_END.forEach((n) => document.addEventListener(n, exPlPress, true));
    document.addEventListener('mousedown', () => { ex.down = true; }, true);
    EX_PRESS_END.forEach((n) => document.addEventListener(n, () => { ex.down = false; }, true));
    const halt = attrs($('ex-halt'), 'ex-halt', { role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'ex-halt-text' });
    halt.addEventListener('click', exHaltClick);
    exTrap(halt);
    exTrap(attrs($('ex-resume'), 'ex-resume', { role: 'dialog', 'aria-labelledby': 'ex-resume-t' }));
    $('ex-resume').addEventListener('click', exResumeClick);
    const d = attrs($('ex-desk'), 'panel ex-desk', { 'aria-labelledby': 'ex-desk-title' });
    d.addEventListener('click', exDeskClick);
    d.addEventListener('change', exDeskChange);
    d.addEventListener('submit', (e) => e.preventDefault());
    d.addEventListener('keydown', exTabKey);
    const f = attrs($('ex-fac'), 'panel ex-fac', { 'aria-labelledby': 'ex-fac-title' });
    f.addEventListener('click', exFacClick);
    f.addEventListener('change', (e) => { const t = e.target; if (t.id === 'ex-weeks') { ex.weeks = +t.value || 1; exRenderDesk(); exRenderFac(); updateTransport(); const w = $('ex-weeks-warn'); if (!w.hidden) exSay(w.textContent); } else if (t.id === 'ex-proj') { bodyClass('ex-proj', t.checked); if ($('ex-desk-more')) $('ex-desk-more').open = !t.checked; scheduleLayout(); } });
    const sk = hel('button', { type: 'button', id: 'ex-skip', class: 'skip-link ex-skip', hidden: true }, xt('desk.skip'));
    $('masthead').after(sk);
    // the desk's title is at the top of its own scroll box (desktops), which may be scrolled down to the foot
    sk.addEventListener('click', () => { $('ex-desk-main').scrollTop = 0; exScroll('desk', true); focusEl($('ex-desk-title')); });
    // Phones: the docked transport steps aside while a reason or a note is typed.
    const typing = (e) => {
      const t = e.target;
      bodyClass('ex-typing', e.type === 'focusin' && !!(t && t.closest && t.closest('#ex-desk, #ex-sheet, #ex-fac')) && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT'));
    };
    document.addEventListener('focusin', typing);
    document.addEventListener('focusout', typing);
    window.addEventListener('pagehide', exSaveNow);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') exSaveNow(); });
    exResumeOffer();
  }
  // Tab stays inside a modal (the guide's rule).
  function exTrap(el) {
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
      const f = Array.from(el.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]')).filter((x) => x.tabIndex >= 0 && focusable(x));
      if (!f.length) return;
      const a = document.activeElement, first = f[0], last = f[f.length - 1];
      if (e.shiftKey ? (a === first || !el.contains(a) || a === $('ex-sheet-title')) : a === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    });
  }
  function exResumeOffer() {
    const el = $('ex-resume');
    if (!el || !ex.A) return;
    const text = store.get(EX_KEY);
    const d = text && !ex.lock ? exDecode(text) : null;
    ex.resume = d && d.record ? d.record : null;
    // No offer (nothing saved, a record Left or cleared in another tab, or one that does not decode): the browser's
    // scroll restoring is on again, as on a page that never saved an exercise.
    if (!ex.resume) { setHidden(el, true); exScrollRestore(true); return; }
    const offer = xt('resume.text', { title: ex.resume.plan.title, week: exLastWeek(ex.resume) });
    // (package 14, ER-1: a neutral full-page cover, the page behind it inert; no demo and no run until Resume or Discard)
    el.innerHTML = `<div><p id="ex-resume-t">${esc(offer)}</p><p id="ex-resume-msg" class="ex-resume-msg" hidden></p>` +
      `${exB('ex-resume-go', 'resume.resume')}${exB('ex-resume-discard', 'resume.discard')}</div>`;
    setHidden(el, false);
    exCov(1);
    // A reload mid-exercise would restore the old scroll and leave the offer above the view: the page opens at its top
    // (also when a restore comes with the load), and the offer is said.
    exScrollRestore(false);
    const top = () => { if (!el.hidden) window.scrollTo(0, 0); };
    top();
    if (document.readyState !== 'complete') window.addEventListener('load', top, { once: true });
    exSay(offer);
    focusEl($('ex-resume-go'));
  }
  const exCov = (on) => { unsetInert(ex.inerted); ex.inerted = on ? setInert(['ex-resume', 'ex-status', 'live']) : []; };
  function exResumeClick(e) {
    const b = exBtn(e);
    if (!b || !ex.resume) return;
    if (b.id === 'ex-resume-go') {
      exCov(0);
      const why = exResume(ex.resume);
      if (why) { exCov(1); setText($('ex-resume-msg'), why); setHidden($('ex-resume-msg'), false); exSay(why); }
    } else if (b.id === 'ex-resume-discard') {
      // (package 14, ER-1: the demo, or the scenario code in the URL, only now)
      exTwo(b, xt('resume.discardConfirm'), () => { exDrop(); ex.resume = null; setHidden($('ex-resume'), true); exCov(0); if (!sim && !loadFromHash()) startDemo(); exFocusIn($('btn-play')); });
    }
  }

  // ---- entering and leaving
  function exEnter(S) {
    // (package 11: the exercise keeps the adapter that built its session; leaving the exercise it replaces and closing the
    // planner's or the record's sheet put back the zombie one)
    const A = ex.A;
    if (ex.lock) exUnlock();
    exCloseSheet(false);
    ex.A = A;
    ex.S = S;
    ex.rec = S.rec;
    ex.on = ex.lock = true;
    ex.halted = false;
    ex.phase = S.phase();
    ex.role = ''; ex.form = null; ex.edit = -1; ex.notice = ''; ex.facNote = ex.issued = ''; ex.check = null; ex.until = -1; ex.weeks = 1;
    // (package 14, ER-1: an exercise begun or resumed takes the reload cover's place)
    exCov(0);
    ex.resume = null;
    ex.t0 = performance.now() - (ex.rec.meta && ex.rec.meta.clock > 0 ? ex.rec.meta.clock * 1000 : 0);
    // (package 14, ER-10: a Country cell's home outlined and labelled, and its continent in view)
    ex.hi = world.indexOf(exHome());
    // (the boxes overlap: the one whose centre it is nearest, for its size; none past their edges)
    const c = !exRevealed() && ex.hi >= 0 && world.countries[ex.hi].centroid, q = (r) => { const [[a, b], [x, y]] = REGION_BOX[r]; return Math.max(Math.abs(2 * c[0] - a - x) / (x - a), Math.abs(2 * c[1] - b - y) / (y - b)); };
    const r = c ? Object.keys(REGION_BOX).sort((u, v) => q(u) - q(v))[0] : 0, g = r && q(r) <= 1 ? r : 'world';
    if (g !== region) setRegion(g, true);
    closeSetup(false);
    closeHelp(false);
    if (guideOpen()) closeGuide(false);
    // The URL hash is cleared once, and never written during the exercise.
    try { if (window.location.hash) history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* sandboxed */ }
    setHidden($('ex-resume'), true);
    exLockUI(true);
    clearInterval(ex.tick);
    ex.tick = setInterval(exTickClock, 1000);
  }
  // Puts a session's run on screen through startRun's adoption path (its resets, no new run).
  function exAdopt(r, liveText) {
    const s = exPlan().scenario;
    fogInvalidate();
    const ok = startRun({ adopt: r, pz: s.pz, region: s.region, params: Object.assign({}, s.params), seed: s.seed, seedCount: s.seedCount, live: liveText || '' });
    exDeskBuild();
    exFacBuild();
    exRender();
    return ok;
  }
  // (package 14, RS-10: below 1,100 px an exercise's facilitator panel follows the desk in the page's order too, as on
  // screen, so Tab reaches it next; after #odds otherwise, as in the markup)
  function exFacPlace() {
    const f = $('ex-fac'), r = $(ex.lock && !isDesktop() ? 'ex-desk' : 'odds'), a = document.activeElement;
    if (f && r && r.nextElementSibling !== f) { r.after(f); if (f.contains(a)) a.focus(); }
  }
  function exLockUI(on) {
    bodyClass('is-exercise', on);
    for (const id of ['odds', 'response', 'btn-step']) setHidden($(id), on);
    for (const id of ['ex-desk', 'ex-fac', 'ex-skip']) setHidden($(id), !on);
    exFacPlace();
    const bs = $('btn-setup'), o = ex.orig;
    if (on) { setText(bs, xt('tr.exercise')); bs.removeAttribute('aria-expanded'); }
    else {
      setText(bs, o.setup);
      bs.setAttribute('aria-expanded', 'false');
      setText($('fog-stamp'), o.stamp);
      setText($('cp-air'), o.air);
      setText($('cp-border'), o.border);
      setText($('cp-route-title'), o.route);
      // Play's exercise label (title and aria-label) goes with it: updateTransport writes its own aria-label again
      $('btn-play')._state = '';
      $('btn-play').removeAttribute('title');
      for (const id of ['ex-desk', 'ex-fac']) $(id).textContent = '';
      $('ex-fac').classList.remove('ex-done');
    }
    exYou();
    fogSyncControls();
  }
  // Leave: the exercise is cleared from the device, every lock released, and the demo starts.
  function exLeave() {
    exUnlock();
    exDrop();
    ex.resume = null;
    setRegion('world');
    startDemo();
    scheduleLayout();
    // the control pressed (on the panel, the report or the halt cover) is gone: the focus goes to Play, in view
    if (focusLost()) exFocusIn($('btn-play'));
  }
  function exUnlock() {
    ex.checkTok++;
    clearInterval(ex.tick);
    clearTimeout(ex.saveT);
    ex.tick = 0;
    ex.saveT = 0;
    pause();
    exDisarm();
    exCloseSheet(false);
    unsetInert(ex.inerted);
    ex.inerted = [];
    setHidden($('ex-halt'), true);
    $('ex-halt').textContent = '';
    // (package 14, ER-16: the session clock and the home go with the exercise)
    Object.assign(ex, { on: false, lock: false, halted: false, phase: 'none', S: null, rec: null, until: -1, role: '', form: null, edit: -1,
      notice: '', facNote: '', check: null, facts: null, briefHTML: '', pasted: null, rtText: '', aar: null, A: ex.Az, t0: 0, hi: -1 });
    ex.cd = exCd(600000);
    exLockUI(false);
    exSay('');
    fogInvalidate();
  }

  // ---- starting: a plan → the run built to its start day, the briefing (D6)
  function exPlanFrom(input) {
    const r = ZX.newPlan(input, { adapter: ex.A, world });
    return r.error ? { error: r.error.key || 'refuse.schema', msg: r.error.msg, field: r.error.field } : r;
  }
  function exBegin(plan) {
    // (package 14, ER-16: a new session's meta has its clock at 0:00, also over a running exercise, whose clock stays)
    let b, t0 = ex.t0;
    ex.t0 = 0;
    try { b = ZX.begin(ex.A, world, plan, { meta: exMeta(), onStep: exNote }); } catch (e) { b = { error: {} }; }
    ex.t0 = t0;
    if (b.error) return b.error.reasonKey || 'refuse.scenario';
    exEnter(b.session);
    exAdopt({ sim: b.session.sim, obs: b.session.obs }, xt('live.start', { title: plan.title, day: plan.start.day }));
    exSave();
    exOpenSheet('brief', $('ex-again'));
    return null;
  }
  // Resume (a saved or pasted record): replayed to its boundary; a record that does not replay here is not used.
  function exResume(rec) {
    let r;
    // (package 11: replayed by the adapter of its own mode)
    const A0 = ex.A;
    ex.A = exAOf(rec && rec.engine ? rec.engine.mode : 'zombie');
    try { r = ZX.resume(ex.A, world, rec, { onStep: exNote }); } catch (e) { ex.A = A0; return xt('refuse.schema'); }
    if (!r.session) ex.A = A0;
    if (r.divergence) {
      const fam = r.browser, mine = exBrowser();
      return xt('resume.diverged', { week: r.divergence.turn }) + (fam && fam !== mine ? ' ' + xt('resume.otherBrowser', { family: fam }) : '');
    }
    if (!r.session) return xt('refuse.schema');
    exEnter(r.session);
    exAdopt({ sim: r.session.sim, obs: r.session.obs }, '');
    exSave();
    const ph = exPh();
    if (ph === 'brief' || ph === 'plan') { if (ph === 'plan') ex.S.setPhase('brief'); exOpenSheet('brief', $('ex-again')); }
    else if (exRevealed()) { exAarStart(); exOpenSheet(ph === 'review' ? 'report' : 'reveal', $('ex-again')); }
    else { exSay(xt('status.week', { week: ex.S.week() })); exFocusDesk(); exScroll('desk'); }
    return null;
  }

  // ---- every act goes through here: applied by the session (adapter.apply), saved at once, then the surfaces refresh
  function exAct(fn) {
    if (!ex.S || ex.halted) return null;
    let r;
    const ph = exPh();
    try { r = fn(ex.S); } catch (e) { exHalt(e); return null; }
    // a commit or a new week ends the desk's edit or proposal
    if (exPh() !== ph) { ex.form = null; ex.edit = -1; }
    ex.notice = '';
    exSave();
    exRefresh();
    return r;
  }
  // intervene's refresh without its ghost: new dispatches, the story bar, the view; then the desk and the panel.
  function exRefresh() {
    if (!sim || !ex.lock) return;
    if (scrubbing()) setViewDay(sim.day);
    fogInvalidate();
    handleFresh(takeEvents());
    if (!tl.tween) { drawAreas(); drawStory(true); drawRules(); }
    renderView();
    panelT(true);
    exRender();
  }
  function exRender() {
    if (!ex.lock || !ex.S) return;
    exRenderDesk();
    exRenderFac();
    exMastStamp();
    fogSyncControls();
    updateTransport();
    if (selIdx >= 0 && sim) renderLevers(selIdx);
  }
  function exMastStamp() {
    if (!ex.lock || !ex.S) return;
    const fac = ex.sheet === 'truth' || ex.sheet === 'runsheet' || ex.sheet === 'recordtext' || ex.sheet === 'plan';
    setText($('fog-stamp'), fac ? xt('stamp.masthead') : xt('stamp.exercise', { week: ex.S.week() }));
  }
  // The Day tile's sub-line during the exercise ("Began in … · {strain}" names the origin and the strain).
  const exTileSub = () => (ex.lock && ex.S && !exRevealed() ? xt('tile.week', { week: ex.S.week() }) : '');
  // (package 14, ER-10) The home's label on the map, "You: …", at its centroid; hidden without a Country cell's exercise.
  function exYou() {
    const t = map.you || (map.you = sv('text', { class: 'ex-you' }, map.svg)), xy = map.cxy[ex.hi];
    setHidden(t, !xy);
    if (xy) { t.setAttribute('x', xy[0]); t.setAttribute('y', xy[1]); t.textContent = xt('map.you', { country: nameOf(ex.hi) }); }
  }
  // Focus never lands off-screen (WCAG 2.4.7): its target is brought into view, the least distance (the phone dock's and
  // the sheet head's scroll padding kept).
  function exFocusIn(el) {
    focusEl(el);
    if (el && el === document.activeElement) exInView(el);
  }
  function exInView(el) {
    try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ }
    // and its focus ring (a 2 px outline 2 px out) with it: 8 px clear of the window's edge when the window scrolled
    const r = el.getBoundingClientRect(), h = window.innerHeight;
    if (r.height > h - 16) return;
    if (r.bottom > h - 8) window.scrollBy(0, r.bottom - (h - 8));
    else if (r.top < 8 && window.scrollY > 0) window.scrollBy(0, r.top - 8);
  }
  function exScroll(where, force) {
    if (isDesktop() && !force) return;
    const el = where === 'desk' ? $('ex-desk') : $('map-col');
    try { el.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ }
  }

  // ---- turns (D5, plan section 3.5)
  const exWeeks = () => Math.max(1, Math.min(ex.weeks || 1, ZX.LIMITS.maxTurnWeeks, ex.S ? ex.S.weeksLeft() : 1));
  function exBeginWeek() {
    if (!ex.S || exPh() !== 'brief') return;
    const r = exAct((S) => S.begin());
    if (!r) return;
    exCloseSheet(false);
    exWeekSay();
    exFocusDesk();
    exScroll('desk');
  }
  // "Week 3 begins. 4 countries reported this week. 1 new inject."
  function exWeekSay() {
    const S = ex.S, tn = S.turn(), turns = ex.rec.session.turns, since = turns.length > 1 ? turns[turns.length - 2].day : (tn ? tn.day - ex.A.cadence : 0);
    const v = officialView(sim.day), due = S.due().length;
    let n = 0;
    if (v) for (let i = 0; i < N; i++) if (v.pub[i] > since && v.pub[i] <= sim.day) n++;
    exSay([xt('status.week', { week: S.week() }), xt('status.reported', { n }), due ? xt('status.injects', { n: due }) : ''].filter(Boolean).join(' '));
  }
  // Why Play waits in this phase (plan section 3.4): the briefing, the decisions, or the end; '' while it can act.
  function exWait() {
    const ph = exPh();
    return ph === 'brief' ? xt('tr.beginFirst') : ph === 'decide' ? xt('tr.commitFirst', { week: ex.S.week() }) : exRevealed() ? xt('status.ended') : '';
  }
  function exToggle() {
    const ph = exPh();
    if (ph === 'ready') exGo($('btn-play'));
    else if (ph === 'play') { if (playing) pause(); else play(); }
    else if (exWait()) exBlocked(exWait());
  }
  // (package 14, D14) Play from the desk or the transport: with scheduled injects due, the first press says they will carry
  // over to a later week (on the desk's Play and the transport's line) and the second plays; that rule itself is unchanged.
  function exGo(b) {
    const n = exPh() === 'ready' ? ex.S.due().length : 0, pl = $('ex-play');
    if (!n || exArmedOn(pl)) { if (exDisarm()) exSay(''); exPlay(); return; }
    exTwo(pl, xt('desk.playDue', { n }), exPlay);
    if (b !== pl) exBlocked(pl.textContent);
  }
  function exPlay() {
    if (!ex.S || ex.halted || exPh() !== 'ready') return;
    const r = exAct((S) => S.play(exWeeks()));
    if (!r) return;
    ex.until = r.until;
    exScroll('map');
    if (reduced()) { exRunTo(ex.until); return; }
    play();
    // #ex-play is disabled now: the focus it had goes to #btn-play (Pause), so a keyboard turn keeps its place.
    if (focusLost()) focusEl($('btn-play'));
  }
  // At a boundary the focus goes to the desk's title, brought into view, as at the start of week 1; unless a dialog is
  // open or the facilitator is typing (a note, a reason), whose text keeps the focus.
  function exFocusDesk() {
    const a = document.activeElement, h = $('ex-desk-title');
    if (!h || exSheetOpen() || guideOpen() || (a && a.closest && a.closest('#help'))) return;
    if (!focusLost() && a.matches && a.matches('textarea, input:not([type="checkbox"]):not([type="radio"])')) return;
    focusEl(h);
    if (isDesktop()) { try { h.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } }
  }
  // Reduced motion: the turn advances at once, by the same stepLive loop as ZedDebug.runTo.
  function exRunTo(day) {
    pause();
    if (scrubbing()) setViewDay(sim.day);
    while (sim.day < day && !sim.outcome && !ex.halted) { if (!stepLive(sim)) break; }
    if (ex.halted) return;
    fxDay = Math.max(fxDay, sim.day - 1);
    onAdvance();
    if (exPh() === 'play') exArrive();
  }
  // The boundary (frame() stops on it), or the outcome: a new turn, or the end.
  function exArrive() {
    if (!ex.S || ex.halted || exPh() !== 'play') return;
    pause();
    let why = null;
    try { why = ex.S.endDue(); } catch (e) { exHalt(e); return; }
    if (why) { exEnd(why); return; }
    if (sim.day < ex.until) return;
    const r = exAct((S) => S.arrive());
    if (!r) return;
    ex.until = -1;
    ex.facNote = ex.issued = '';
    exWeekSay();
    exFocusDesk();
    exScroll('desk');
    exCheck();
  }
  function exEnd(why) {
    pause();
    if (!exAct((S) => { const e = S.end(why); S.reveal(); return e; })) return;
    // (package 14, ER-10: the truth is compared on the whole world, at once)
    setRegion('world');
    exSay(xt('status.ended'));
    exAarStart();
    // Esc returns the focus to the desk's "The truth revealed", which opens the reveal again
    exOpenSheet('reveal', $('ex-again'));
  }
  // One slice of a replay: r.step(4) until it is done or the slice's time is spent; true when done (or failed).
  function exSlice(r) {
    const t0 = performance.now();
    let done = false;
    try { while (!(done = r.step(4)) && performance.now() - t0 < sliceBudget()); } catch (e) { done = true; }
    return done;
  }
  // The running check (plan section 3.5): the record replayed to this boundary in slices, its sums against the live run's.
  function exCheck() {
    if (!ex.S) return;
    const tok = ++ex.checkTok, k = ex.S.week();
    let want, snap, r;
    try { want = ex.A.sum(sim, fog.obs); snap = JSON.parse(JSON.stringify(ex.rec)); r = ZX.replayer(ex.A, world, snap, {}); } catch (e) { return; }
    const tick = () => {
      if (tok !== ex.checkTok || !ex.S) return;
      if (!exSlice(r)) { yieldTask(tick); return; }
      const res = r.result();
      let ok = !res.divergence && !!res.sim;
      try { ok = ok && ex.A.sum(res.sim, res.obs) === want; } catch (e) { ok = false; }
      ex.check = { ok, week: res.divergence ? res.divergence.turn : k };
      if (!ok) exSay(xt('fac.checkFailed', { week: ex.check.week }));
      exRenderFac();
    };
    yieldTask(tick);
  }

  // ---- the halt cover (plan section 3.4): an observer failure never falls back to the truth
  function exHalt(err) {
    if (ex.halted || !ex.lock) return;
    ex.halted = true;
    ex.checkTok++;
    try { if (window.console && err) console.error('Zed Atlas: the exercise cannot continue.', err); } catch (e) { /* ignore */ }
    pause();
    exDisarm();
    exCloseSheet(false);
    hideTips();   // (package 12, E2: the tips go with the halt)
    // #live stays outside the inert page (its last words are not cut off), but nothing queued is said after the halt
    if (live.timer) clearTimeout(live.timer);
    live.timer = 0;
    live.pending = null;
    ex.inerted = ex.inerted.concat(setInert(['ex-halt', 'ex-status', 'live']));   // (package 12, E11: the shared helper)
    const h = $('ex-halt');
    h.innerHTML = `<div class="ex-halt-in"><p id="ex-halt-text" class="ex-halt-text">${exT('halt.text')}</p>` +
      `<div class="actions">${exP('ex-halt-copy', 'halt.copy')}${exB('ex-halt-leave', 'halt.leave')}</div>` +
      `<div id="ex-halt-box" hidden><p class="ex-stamp">${exT('stamp.facilitator')}</p><p class="ex-note">${exT('recordtext.help')}</p>` +
      `<textarea id="ex-halt-rec" class="ex-rec" readonly rows="8" aria-label="${exT('sheet.recordtext')}"></textarea></div></div>`;
    setHidden(h, false);
    focusEl($('ex-halt-copy'));
  }
  function exHaltClick(e) {
    const b = exBtn(e);
    if (!b) return;
    if (b.id === 'ex-halt-leave') exLeave();
    else if (b.id === 'ex-halt-copy') {
      exCopy(b, () => { setHidden($('ex-halt-box'), false); exShowText($('ex-halt-rec'), exText()); });
    }
  }

  // ---- Copy (D16): the clipboard; before the reveal its fallback shows the record only after a second press, stamped
  // (package 14, ER-9: a Copy button reads "Copied." for a moment)
  const exFlash = (b) => () => flashButton(b, xt('status.copied'));
  function exCopy(btn, reveal) { exClip(exText(), () => (exRevealed() ? reveal() : exTwo(btn, xt('recordtext.confirm'), reveal)), exFlash(btn)); }
  function exClip(text, fallback, ok) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => { exSay(xt('status.copied')); if (ok) ok(); }, fallback);
      else fallback();
    } catch (e) { fallback(); }
  }

  // ---- keys (plan section 3.14): R, N, S, F and "." do nothing and say why; Space plays or pauses within a turn only
  function exKey(e, tag, t) {
    // (package 12, E1: the key as the shortcuts read it, so the "off" message names the Latin key, R and not an Arabic
    // layout's letter on that key)
    const k = shortcutKey(e);
    // Halted, only the cover's controls act (Tab, Enter, Space); every other key does nothing.
    if (ex.halted) { if (k !== 'Tab' && !(t.closest && t.closest('#ex-halt'))) e.preventDefault(); return true; }
    // (package 12, E1: with single-key shortcuts off a character key is no shortcut: it is neither blocked nor announced)
    if (!keysOn && CHAR_KEY.test(k)) return false;
    if (/^[RNS.]$/.test(k) || (k === 'F' && !e.shiftKey && !exRevealed())) {
      e.preventDefault();
      exBlocked(xt('tr.keyOff', { key: k }));
      return true;
    }
    if (k === ' ' || k === 'Spacebar') {
      const role = t.getAttribute ? t.getAttribute('role') : null;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || role === 'tab' || role === 'radio') return true;
      e.preventDefault();
      if (exPh() === 'play') togglePlay();
      else exBlocked(exWait() || xt('tr.keyOff', { key: 'Space' }));
      return true;
    }
    return false;
  }
  // The transport during the exercise: Play runs the turn, Pause and Resume act inside it, otherwise it says why not.
  function exTransport() {
    const b = $('btn-play'), ph = exPh(), S = ex.S;
    if (!b || !S) return;
    const k = S.week(), d = sim ? sim.day : 0;
    let label = xt('desk.play', { n: exWeeks() }), dis = true, status = '';
    if (ex.halted) status = xt('phase.halted');
    else if (ph === 'ready') { dis = false; status = xt('tr.waiting', { week: k, day: d }); }
    else if (ph === 'play') { dis = false; label = playing ? xt('tr.pause') : xt('tr.resume'); status = xt('tr.playing', { week: k, day: d }); }
    else status = exWait();
    setAttr(b, 'aria-label', label);
    b.title = label;
    setAttr(b, 'aria-disabled', dis);
    if (scrubbing()) status = `Viewing day ${viewDay()} of ${sim.day}`;
    else if (ex.notice) status = ex.notice;
    setText($('transport-status'), status);
    setText($('ex-desk-week'), xt('desk.week', { week: k, weeks: exPlan().weeks, day: d }));
  }

  // ---- the country panel's orders become proposals (plan section 3.6)
  function exLevers(i) {
    const air = $('cp-air'), bor = $('cp-border'), key = keyOf(i), home = exHome();
    setText(air, xt('cp.proposeAir'));
    setText(bor, xt('cp.proposeBorder'));
    air.removeAttribute('aria-pressed');
    bor.removeAttribute('aria-pressed');
    let why = '';
    if (!world.inhabited[i]) why = xt('refuse.country');
    else if (exPh() !== 'decide' || scrubbing()) why = xt('desk.notNow');
    else if (key === home) { try { const g = ex.A.gate(sim, fog.obs, exCell()); if (!g.orders.ok) why = xt(g.orders.reasonKey); } catch (e) { why = ''; } }
    setDisabled(air, !!why || !airDeg[i]);
    setDisabled(bor, !!why || !sealDeg[i]);
    air.title = why;
    bor.title = why;
    const note = $('cp-note');
    setText(note, why);
    setHidden(note, !why);
  }
  function exPropose(field) {
    if (selIdx < 0 || !ex.lock || exPh() !== 'decide') return;
    const key = keyOf(selIdx), home = exHome();
    let role, pre;
    if (key === home) { role = 'border'; pre = { kind: field, value: 'closed' }; }
    else { role = exCell().kind === 'country' ? 'foreign' : 'relations'; pre = { kind: 'req.close', key, value: field }; }
    ex.form = Object.assign({ role }, pre);
    ex.edit = -1;
    if (isPhone()) closePanel(false);
    exSelectRole(role, false);
    // The desk may be out of view (on desktops the country panel sits below it): its reason field is brought in.
    const rf = $('ex-f-reason');
    focusEl(rf);
    try { rf.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ }
    exSay(xt('status.proposed', { role: exTeam(role) }));
  }

  // ---- the desk (plan section 3.4): role tabs, this week's brief, the decisions, the staged list, Commit and Play
  function exDeskBuild() {
    const d = $('ex-desk'), m = $('ex-desk-main'), y = m ? m.scrollTop : 0;
    if (!ex.S) return;
    const roles = exRoles();
    if (roles.indexOf(ex.role) < 0 && ex.role !== 'log') ex.role = roles[0];
    const tabs = roles.map((r) => [r, exTeam(r)]).concat([['log', xt('role.log')]]);
    // (package 14: ER-14, the objectives and a Briefing button; RS-10, a jump to the facilitator panel on narrow screens;
    // ER-4, each tab's staged count; ER-3, the turn strip, and ER-4, the staged summary, in the turn bar above Commit, with
    // the strip's step 1 beside Commit while an inject is due)
    d.innerHTML = `<div id="ex-desk-main"><header class="ex-desk-head"><h2 id="ex-desk-title" tabindex="-1">${esc(exPlan().title)}</h2><p id="ex-desk-week" class="ex-desk-week"></p>` +
      // (package 14, C5-2: under Large text these three lines fold, so the figures reach the first view)
      `<details id="ex-desk-more" class="ex-desk-more"${document.body.classList.contains('ex-proj') ? '' : ' open'}><summary>${exT('desk.more')}</summary>` +
      `<p class="ex-desk-cell">${esc(exCellText(exHome()))}</p><p class="ex-desk-obj">${exT('card.objectives')}: ${esc(exPlan().objectives || xt('card.noObjectives'))}</p>` +
      `<p id="ex-desk-saved" class="ex-desk-saved"></p></details>${exB('ex-brief-btn', 'brief.title')}${exB('ex-jump', 'fac.jump')}</header>` +
      `<div class="ex-tabs" role="tablist" aria-labelledby="ex-desk-title">${tabs.map(([r, label]) => `<button type="button" role="tab" id="ex-tab-${r}" data-role="${r}" ` +
        `aria-controls="ex-pane" aria-selected="${r === ex.role}" tabindex="${r === ex.role ? 0 : -1}">${esc(label)}<span class="ex-n"></span></button>`).join('')}</div>` +
      `<div id="ex-pane" class="ex-pane" role="tabpanel" aria-labelledby="ex-tab-${ex.role}"></div></div>` +
      '<div class="ex-desk-foot"><ol id="ex-strip" class="ex-strip"></ol><p id="ex-sum" class="ex-note" hidden></p><p id="ex-desk-note" class="ex-note" hidden></p>' + exB('ex-bar-issue', 'fac.issueNext') + '<button type="button" id="ex-commit" class="primary"></button>' +
      '<button type="button" id="ex-reopen"></button><button type="button" id="ex-play" class="primary"></button><button type="button" id="ex-again" class="primary" hidden></button></div>';
    // a rebuilt strip (Reopen keeps the role) brings the selected tab in
    exTabIn($('ex-tab-' + ex.role));
    exPaneBuild();
    $('ex-desk-main').scrollTop = y;   // (Reopen rebuilds the desk where it stood)
  }
  // The phone's sideways strip of role tabs: the selected tab is brought fully in by the strip's own scroll, the least
  // distance (never scrollIntoView, which would move the page too), whatever selected it: a tap, a key, a proposal.
  function exTabIn(b) {
    const s = b && b.parentNode;
    if (!s || s.scrollWidth <= s.clientWidth) return;
    const l = b.getBoundingClientRect().left - s.getBoundingClientRect().left - s.clientLeft + s.scrollLeft, r = l + b.offsetWidth;
    if (l < s.scrollLeft) s.scrollLeft = l;
    else if (r > s.scrollLeft + s.clientWidth) s.scrollLeft = Math.min(l, r - s.clientWidth);
  }
  function exPaneBuild() {
    const p = $('ex-pane'), role = ex.role;
    if (!p) return;
    p.setAttribute('aria-labelledby', 'ex-tab-' + role);
    if (role === 'log') { p.innerHTML = '<div id="ex-log"></div>'; exRenderDesk(); return; }
    p.innerHTML = `<section class="ex-sec"><h3>${exT('desk.thisWeek')}</h3><div id="ex-brief" class="ex-brief"></div></section>` +
      // (package 14, ER-11: no Decide form after the reveal)
      (exRevealed() ? '' : `<section class="ex-sec"><h3>${exT('desk.decide')}</h3>${exFormHTML(role)}</section>`) +
      `<section class="ex-sec"><h3>${exT('desk.staged')}</h3><ol id="ex-staged" class="ex-list"></ol></section>`;
    ex.briefHTML = '';
    exRenderDesk();
  }
  function exSelectRole(role, focus) {
    ex.role = role;
    // an edit or a proposal stays on its own role's tab
    if ((ex.form || {}).role !== role) { ex.form = null; ex.edit = -1; }
    document.querySelectorAll('#ex-desk [role="tab"]').forEach((b) => {
      const on = b.getAttribute('data-role') === role;
      setAttr(b, 'aria-selected', on);
      b.tabIndex = on ? 0 : -1;
      if (on) { if (focus) b.focus(); exTabIn(b); }
    });
    exPaneBuild();
  }
  function exTabKey(e) {
    const t = e.target;
    if (!t || t.getAttribute('role') !== 'tab' || !t.closest('#ex-desk')) return;
    const tabs = Array.from(document.querySelectorAll('#ex-desk [role="tab"]')), k = tabs.indexOf(t);
    let j = -1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (k + tabs.length - 1) % tabs.length;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (k + 1) % tabs.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = tabs.length - 1;
    if (j < 0) return;
    e.preventDefault();
    e.stopPropagation();
    exSelectRole(tabs[j].getAttribute('data-role'), true);
  }
  // The desk's live parts: the header, the brief (recomputed at boundaries and after acts, kept during play), the form's
  // state, the staged or committed list and the foot.
  function exRenderDesk() {
    if (!ex.S || !$('ex-pane')) return;
    if (exRevealed() && $('ex-form')) { exPaneBuild(); return; }
    const ph = exPh(), S = ex.S;
    setText($('ex-desk-week'), xt('desk.week', { week: S.week(), weeks: exPlan().weeks, day: sim ? sim.day : 0 }));
    setText($('ex-desk-saved'), ex.store ? xt('desk.saved') : xt('desk.storageBlocked'));
    if (ex.role === 'log') { setHTML($('ex-log'), exLogHTML()); exRenderFoot(); return; }
    if (ph !== 'play' || !ex.briefHTML) ex.briefHTML = exBriefHTML(ex.role);
    setHTML($('ex-brief'), ex.briefHTML);
    setHTML($('ex-staged'), exStagedHTML(ex.role));
    const nw = $('ex-f-now');
    if (nw) { const n = exNowHTML($('ex-f-kind').value); setHTML(nw, n); setHidden(nw, !n); }
    exFormSync();
    exRenderFoot();
  }
  function exBriefHTML(role) {
    let pub;
    const S = ex.S, turns = ex.rec.session.turns, tn = S.turn(), prev = turns.length > 1 ? turns[turns.length - 2] : null, f = exFmt();
    try { pub = ex.A.pub(S.sim, S.obs, null, { cell: exCell(), since: prev ? prev.day : undefined, fmt: f, hideOrigin: exHideOrigin() }); } catch (e) { exHalt(e); return ''; }
    ex.pub = pub;
    const items = tn ? tn.acts.map((a) => ZX.actText(a, { plan: exPlan(), fmt: f })).filter(Boolean) : [];
    const b = ZX.brief(pub, { role, items, fmt: f });
    return b.sections.map((s) => {
      let h = `<section class="ex-bf ex-bf-${esc(s.id)}"><h4>${esc(s.heading)}${s.notPublic ? ` <span class="ex-chip ex-chip--private">${esc(s.note || xt('desk.notPublic'))}</span>` : ''}</h4>`;
      if (s.rows) h += '<dl>' + s.rows.map((r) => `<div><dt>${esc(r.label)}</dt><dd><span class="ex-v${String(r.value).length > 14 ? ' ex-v--long' : ''}" data-ex-fmt>${esc(r.value)}</span>` +
        `${r.note ? `<span class="ex-bf-note">${esc(r.note)}</span>` : ''}</dd></div>`).join('') + '</dl>';
      if (s.items) h += '<ul class="ex-items">' + s.items.map((x) => `<li${x.tag && REGION_EVENTS.has(x.tag) ? ' data-regional' : ''}>` +
        `${x.day != null ? `<span class="ex-d" data-ex-fmt>D${x.day}</span> ` : ''}<span${s.id === 'news' && x.tag ? ' data-ex-fmt' : ''}>${esc(x.text)}</span></li>`).join('') + '</ul>';
      return h + '</section>';
    }).join('');
  }
  const exLever = (role, kind) => ex.A.levers(exCell().kind, role).find((l) => l.kind === kind) || null;
  function exFormHTML(role) {
    const levers = ex.A.levers(exCell().kind, role), pre = ex.form && ex.form.role === role ? ex.form : null;
    // (package 14, ER-17: the form opens on the first decision the government can take today)
    const kind = pre && levers.some((l) => l.kind === pre.kind) ? pre.kind : (levers.find((l) => !exGateWhy(l.kind)) || levers[0]).kind;
    return '<form id="ex-form" class="ex-form" novalidate><fieldset id="ex-f-set" class="ex-fs">' +
      exFld(xt('desk.decide'), `<select id="ex-f-kind">${levers.map((l) => exOpt(l.kind, l.kind === kind, xt(l.labelKey))).join('')}</select>`) +
      `<div id="ex-f-fields">${exFieldsHTML(role, kind, pre)}</div></fieldset>` +
      `<p id="ex-f-why" class="ex-why" hidden></p><button type="button" id="ex-f-stage">${exT('desk.stage')}</button></form>`;
  }
  // The plan tells the room the disease, and it is a close-contact preset (its brief carries the same travel note).
  const exContactDisclosed = () => {
    if (!ex.rec || !ex.rec.plan.disclose || !ex.rec.plan.disclose.strain || !sim || !isPgParams(sim.params)) return false;
    const B = PGE.PRESETS[PGE.presetOf(sim.params)];
    return !!(B && B.route === 'contact');
  };
  function exEffKey(kind) {
    const d = exDec(kind), e = d ? d.effect : 'recorded';
    return e === 'engine' ? 'desk.yourOrder' : e === 'request' ? 'desk.request' : 'desk.recordedOnly';
  }
  // (package 14, ER-6: "Currently: Closed by standing policy since day N", plan 2.4.4's words, from the public state; it was
  // no order of the room's, so the chip never says "by order")
  function exNowHTML(kind) {
    const v = officialView(sim.day), i = world.indexOf(exHome()), ov = sim.overrides.get(exHome()) || {}, s = ((ex.pub || {}).home || {})[kind + 'Since'];
    return v && i >= 0 && (v.flags[i] & (kind === 'air' ? FLAG.AIR_CLOSED : FLAG.BORDER_CLOSED)) && ov[kind] !== 'closed' ? `${exT('desk.now')} <span class="ex-chip" title="${exT('desk.standing')}">${s >= 0 ? exT('desk.nowStanding', { day: s }) : exT('desk.nowStandingAny')}</span>` : '';
  }
  function exFieldsHTML(role, kind, pre) {
    const l = exLever(role, kind), p = pre || {}, chips = new Set(p.chips || []), L = ZX.LIMITS;
    if (!l) return '';
    let h = `<p class="ex-help"><span class="ex-chip">${exT(exEffKey(kind))}</span> ${exT(l.helpKey)}</p>`;
    // (R-T step 9, round 4: for a disclosed close-contact disease the home's stay-at-home order repeats the setup's note;
    // under the lock, with the disease not disclosed, nothing of it shows)
    if (kind === 'lock' && exContactDisclosed()) h += `<p class="ex-note">${esc(T('lock.contact'))}</p>`;
    // (package 14, ER-17: a request's country starts blank)
    if (l.target === 'other') h += exFld(xt('desk.target'), `<select id="ex-f-key">${exCountryOpts(p.key, exHome(), !p.key && xt('planner.choose'))}</select>`);
    if (l.values) {
      const cur = p.value !== undefined ? p.value : l.param ? sim.params[l.param] : (kind === 'air' || kind === 'border') ? 'closed' : l.values[0].value;
      h += exFld(xt('desk.value'), '<select id="ex-f-value">' + l.values.map((v) => exOpt(v.value, String(v.value) === String(cur), v.labelKey ? xt(v.labelKey) : v.label)).join('') + '</select>');
    }
    // The home's closures in force without an order are its government's own (public flags in the official view).
    if (kind === 'air' || kind === 'border') { const n = exNowHTML(kind); h += `<p id="ex-f-now" class="ex-note"${n ? '' : ' hidden'}>${n}</p>`; }
    if (l.text) h += exFld(xt('desk.text'), `<textarea id="ex-f-text" rows="2" maxlength="${L.text}">${esc(p.text || '')}</textarea>`);
    h += exFld(xt('desk.reason'), `<textarea id="ex-f-reason" rows="2" maxlength="${L.long}">${esc(p.reason || '')}</textarea>`);
    // (package 14, ER-17: an International cell has no ministry's own count and no neighbour of its own)
    h += `<fieldset class="ex-chips"><legend>${exT('desk.chips')}</legend>${ZX.REASON_CHIPS.filter((c) => exHome() || !/^(own|neighbour)$/.test(c.id)).map((c) => exChk(`type="checkbox" value="${esc(c.id)}"`, chips.has(c.id), xt(c.labelKey))).join('')}</fieldset>`;
    h += exFld(xt('desk.conf'), `<select id="ex-f-conf"><option value=""></option>${ZX.CONFIDENCE.map((c) => exOpt(c.id, p.conf === c.id, xt(c.labelKey))).join('')}</select>`);
    return h;
  }
  function exFormRead(role) {
    const kind = $('ex-f-kind').value, l = exLever(role, kind), dec = { role, kind };
    if ($('ex-f-key')) dec.key = $('ex-f-key').value;
    if ($('ex-f-value')) { const v = $('ex-f-value').value; dec.value = l && l.param ? +v : v; }
    if ($('ex-f-text')) dec.text = $('ex-f-text').value;
    const r = $('ex-f-reason').value;
    if (r.trim()) dec.reason = r;
    dec.chips = Array.from(document.querySelectorAll('#ex-f-fields .ex-chips input:checked')).map((x) => x.value);
    if ($('ex-f-conf').value) dec.conf = $('ex-f-conf').value;
    return dec;
  }
  // The gate's refusal of going public or a home order today, in words ('' when it allows it, or for an ungated decision).
  const exGateWhy = (kind) => {
    if (exCell().kind !== 'country' || !/^(public|air|border)$/.test(kind)) return '';
    try { const g = ex.A.gate(sim, fog.obs, exCell()), x = kind === 'public' ? g.public : g.orders; return x.ok ? '' : xt(x.reasonKey); } catch (e) { return ''; }
  };
  // The form is live only before the commit; an order the gate refuses says why (going public, a lost government).
  function exFormSync(msg) {
    const set = $('ex-f-set'), btn = $('ex-f-stage'), why = $('ex-f-why');
    if (!set) return;
    const ph = exPh(), gw = msg || ph !== 'decide' ? '' : exGateWhy($('ex-f-kind').value), w = msg || gw || (ph !== 'decide' ? xt('desk.notNow') : '');
    set.disabled = ph !== 'decide';
    setDisabled(btn, ph !== 'decide' || !!gw);
    // (package 14, ER-17: "staged only before the commit" in a neutral colour, a refusal in the warning colour)
    why.className = msg || gw ? 'ex-why' : 'ex-note';
    setText(why, w);
    setHidden(why, !w);
  }
  function exStage() {
    if (!ex.S || exPh() !== 'decide' || !$('ex-f-kind')) return;
    const role = ex.role, dec = exFormRead(role);
    const r = ex.edit >= 0 ? ex.S.restage(ex.edit, dec) : ex.S.stage(dec);
    if (!r.ok) { const w = xt(r.reasonKey, { n: ZX.LIMITS.long }); exFormSync(w); exSay(w); return; }
    ex.edit = -1;
    ex.form = null;
    exSaveSoon();
    $('ex-f-fields').innerHTML = exFieldsHTML(role, dec.kind, null);
    exRenderDesk();
    exSay(xt('status.staged', { role: exTeam(role) }));
  }
  function exDecLabel(a, bare) {
    const d = exDec(a.kind);
    let s = d ? xt(d.labelKey) : a.kind;
    if (a.value !== undefined && d) {
      if (d.values) { const v = d.values.find((x) => x.value === a.value); s += ': ' + (v ? xt(v.labelKey) : String(a.value)); }
      else if (d.param && exMetaOf(d.param)) s += ': ' + fmtParam(exMetaOf(d.param), a.value);
    }
    if (!bare && a.key && (!d || d.target !== 'home')) s += ' · ' + nameOf(world.indexOf(a.key));
    return s;
  }
  // (package 14, ER-5: a reason chip is a reason, "Reason: Precaution"; "No reason recorded" only with neither; the chips
  // beside a written reason and the confidence follow, in the staged list as in the Log)
  function exDecLine(x) {
    const ch = (x.chips || []).map((c) => { const y = ZX.REASON_CHIPS.find((z) => z.id === c); return y ? xt(y.labelKey) : c; }).join(' · '), cf = x.conf && ZX.CONFIDENCE.find((c) => c.id === x.conf);
    return `<span class="ex-dec">${esc(exDecLabel(x))}</span> <span class="ex-chip">${exT(exEffKey(x.kind))}</span>` +
      (x.text ? `<span class="ex-txt">${esc(x.text)}</span>` : '') +
      `<span class="ex-reason${x.reason || ch ? '' : ' is-none'}">${esc(x.reason || (ch ? xt('aar.dec.reason', { text: ch }) : xt('log.noReason')))}</span>` +
      (x.reason && ch ? `<span class="ex-chips-l">${esc(ch)}</span>` : '') + (cf ? `<span class="ex-conf">${exT('log.conf', { conf: xt(cf.labelKey) })}</span>` : '');
  }
  function exOutLine(a) {
    const o = a.out || {};
    if (o.applied === false) return `<span class="ex-out is-no">${exT('desk.notApplied', { why: exWhy(o.why) })}</span>`;
    return '';
  }
  function exWhy(w) { const k = 'why.' + w; return w ? xt(k) : ''; }
  function exStagedHTML(role) {
    const none = `<li class="ex-empty">${exT('desk.noStaged')}</li>`;
    if (exPh() === 'decide') {
      const items = ex.rec.session.staged.map((x, i) => [x, i]).filter(([x]) => x.role === role);
      if (!items.length) return none;
      return items.map(([x, i]) => `<li class="ex-item">${exDecLine(x)}<span class="ex-acts"><button type="button" data-ex="edit" data-i="${i}">${exT('desk.edit')}</button>` +
        `<button type="button" data-ex="remove" data-i="${i}">${exT('desk.remove')}</button></span></li>`).join('');
    }
    const tn = ex.S.turn(), acts = tn ? tn.acts.filter((a) => a.t === 'decision' && a.role === role) : [];
    if (!acts.length) return none;
    return acts.map((a) => `<li class="ex-item">${exDecLine(a)}<span class="ex-chip ex-chip--done">${exT('desk.committed')}</span>${exOutLine(a)}</li>`).join('');
  }
  function exRenderFoot() {
    const ph = exPh(), S = ex.S, k = S.week(), commit = $('ex-commit'), reo = $('ex-reopen'), pl = $('ex-play'), note = $('ex-desk-note');
    if (!commit) return;
    setHidden(commit, ph !== 'decide');
    setHidden(reo, ph !== 'ready');
    setHidden(pl, !(ph === 'decide' || ph === 'ready' || ph === 'play'));
    // The briefing and the reveal, closed with Esc, open again from here.
    const again = $('ex-again'), sheetAgain = exAgainMode();
    setHidden(again, !sheetAgain);
    if (sheetAgain) setText(again, xt(EX_TITLE[sheetAgain]));
    setHidden($('ex-brief-btn'), !!sheetAgain);
    exLabel(commit, xt('desk.commit', { week: k }));
    // (package 14, D14: armed from the transport Play has no blur: an issue that changes what is due disarms it)
    const due = exAt() ? S.due().length : 0;
    if (exArmedOn(pl) && pl.textContent !== xt('desk.playDue', { n: due })) exDisarm();
    exLabel(pl, xt('desk.play', { n: exWeeks() }));
    setDisabled(pl, ph !== 'ready' || ex.halted);
    let why = '';
    if (ph === 'ready') {
      const c = S.canReopen();
      setText(reo, xt('desk.reopen', { week: k }));
      setDisabled(reo, !c.ok);
      if (!c.ok) why = xt(c.reasonKey);
    }
    if (ex.footMsg) why = ex.footMsg;
    setText(note, why);
    setHidden(note, !why);
    // (package 14, ER-3: the turn strip, its step marked; ER-4: each tab's staged count and the cell's summary)
    const st = ex.rec.session.staged, by = {}, sum = $('ex-sum');
    for (const x of st) by[x.role] = (by[x.role] || 0) + 1;
    const cur = ph === 'decide' ? (due ? 0 : st.length ? 2 : 1) : ph === 'ready' ? (due ? 0 : 3) : ph === 'play' ? 3 : -1;
    setHTML($('ex-strip'), [xt('strip.inj', { n: due }), xt('desk.decide'), xt('strip.commit'), xt('strip.play')].map((s, i) => `<li${i === cur ? ' aria-current="step"' : ''}>${esc(s)}</li>`).join(''));
    setHidden($('ex-strip'), cur < 0);
    document.querySelectorAll('#ex-desk .ex-n').forEach((s) => { const n = by[s.parentNode.dataset.role]; setText(s, n ? ' / ' + n : ''); });
    setText(sum, st.length ? xt('desk.sum', { list: exRoles().filter((r) => by[r]).map((r) => exTeam(r) + ' ' + by[r]).join(', ') }) : '');
    setHidden(sum, !st.length);
    setHidden($('ex-bar-issue'), !due);
  }
  const exAgainMode = () => { const ph = exPh(); return ph === 'brief' ? 'brief' : ph === 'reveal' ? 'reveal' : ph === 'review' ? 'report' : ''; };
  function exLogHTML() {
    const groups = ZX.logEntries(ex.rec).filter((g) => g.entries.length), req = ex.S.requests();
    if (!groups.length) return `<h3>${exT('log.heading')}</h3><p class="ex-empty">${exT('log.empty')}</p>`;
    const f = exFmt();
    return `<h3>${exT('log.heading')}</h3>` + groups.map((g) => `<section class="ex-log-week"><h4>${exT('log.week', { week: g.k, day: g.day })}</h4><ol class="ex-list">` +
      g.entries.map((e) => {
        let st = '';
        if (e.withdrawn) st = xt('log.withdrawn');
        else if (e.effect === 'engine') st = e.out && e.out.applied === false ? xt('desk.notApplied', { why: exWhy(e.out.why) }) : xt('log.applied');
        else if (e.effect === 'request') {
          const r = req.get(e.seq);
          if (r && r.state === 'answered' && r.answer) { const a = ZX.actText(r.answer, { plan: exPlan(), fmt: f }); st = a ? a.text : xt('log.recorded'); }
          else st = r && r.state === 'lapsed' ? xt('answer.lapsed', { country: nameIn(world.indexOf(e.key)) }) + ' · ' + xt('log.lapsed') : xt('log.pending');
        } else st = xt('log.recorded');
        return `<li class="ex-item${e.withdrawn ? ' is-withdrawn' : ''}"><span class="ex-seq" data-ex-fmt>#${e.seq}</span> <span class="ex-team">${esc(exTeam(e.role))}</span>` +
          ` ${exDecLine(e)}<span class="ex-out">${esc(st)}</span></li>`;
      }).join('') + '</ol></section>').join('');
  }
  function exDeskClick(e) {
    const b = exBtn(e);
    if (!b || !ex.S) return;
    if (b.getAttribute('role') === 'tab') { exSelectRole(b.getAttribute('data-role'), false); return; }
    const what = b.getAttribute('data-ex'), i = +b.getAttribute('data-i');
    if (what === 'edit') {
      const x = ex.rec.session.staged[i];
      if (!x || exPh() !== 'decide') return;
      ex.form = Object.assign({}, x);
      ex.edit = i;
      $('ex-pane').querySelector('.ex-form').outerHTML = exFormHTML(ex.role);
      exFormSync();
      // the form sits above the staged list: brought into view on a long desk
      exFocusIn($('ex-f-kind'));
    } else if (what === 'remove') {
      if (exPh() !== 'decide') return;
      ex.S.unstage(i);
      if (ex.edit === i) ex.edit = -1; else if (ex.edit > i) ex.edit--;
      exSaveSoon();
      exRenderDesk();
      exFocusIn($('ex-f-kind'));
    } else if (b.id === 'ex-commit') exCommit(b);
    else if (b.id === 'ex-reopen') exReopen();
    else if (b.id === 'ex-f-stage') exStage();
    else if (b.id === 'ex-play') exGo(b);
    else if (b.id === 'ex-again') exOpenSheet(exAgainMode(), b);
    else if (b.id === 'ex-brief-btn') exOpenSheet('brief', b);
    else if (b.id === 'ex-jump') {
      // (package 14, rcU5-5: the panel's title at the top of the view, not at its foot)
      exFocusIn($('ex-fac-title'));
      try { $('ex-fac-title').scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ }
    }
    else if (b.id === 'ex-bar-issue') {
      // (the panel's own line may be out of view; with nothing left to issue the focus stays in the bar)
      $('ex-issue-next').click();
      ex.footMsg = ex.issued;
      exRenderFoot();
      ex.footMsg = '';
      if (b.hidden) exFocusIn($(exPh() === 'ready' ? 'ex-play' : 'ex-commit'));
    }
  }
  function exDeskChange(e) {
    if (e.target.id === 'ex-f-kind') {
      const pre = ex.edit >= 0 ? ex.form : null;
      $('ex-f-fields').innerHTML = exFieldsHTML(ex.role, e.target.value, pre && pre.kind === e.target.value ? pre : null);
      exFormSync();
    }
  }
  function exCommit(btn) {
    if (!ex.S || exPh() !== 'decide') return;
    ex.footMsg = '';
    if (!ex.rec.session.staged.length) { ex.footMsg = xt('desk.commitEmpty'); exRenderFoot(); exSay(ex.footMsg); ex.footMsg = ''; return; }
    const go = () => {
      const r = exAct((S) => S.commit());
      if (!r) return;
      if (!r.ok) { exSay(xt(r.reasonKey)); return; }
      exSay(xt('status.committed', { week: ex.S.week() }));
      // Play may sit below the desk's own scroll box (1280 × 720): brought into view with the focus
      exFocusIn($('ex-play'));
    };
    const miss = ex.S.missingReasons();
    if (miss) exTwo(btn, xt('desk.commitMissing', { n: miss }), go); else go();
  }
  function exReopen() {
    if (!ex.S || exPh() !== 'ready') return;
    exDisarm();   // (package 14, RI-G3R3-2: Play armed from the transport has no blur)
    let r;
    try { r = ex.S.reopen({ onStep: exNote }); } catch (e) { exHalt(e); return; }
    if (!r.ok) { exSay(r.reasonKey ? xt(r.reasonKey) : xt('fac.checkFailed', { week: ex.S.week() })); exRender(); return; }
    exAdopt(r.run, '');
    exSave();
    exSay(xt('status.reopened', { week: ex.S.week() }));
    // the desk is rebuilt at its top: Commit, at its foot, is brought into view with the focus
    exFocusIn($('ex-commit'));
  }

  // ---- the facilitator panel (plan section 3.4): projector-safe; no truth, no unplayed inject's content
  function exFacBuild() {
    const f = $('ex-fac');
    if (!ex.S) return;
    // (package 14, ER-11: after the reveal the live controls, class ex-live, give way to the debrief bar #ex-db: the
    // report, the true map or the official figures, then Copy the record and Leave as before)
    const B = exB, L = ' class="ex-live"';
    // (package 14: ER-8, the projector switch, kept while the page is open; ER-3, the weeks warning; ER-9, the saved notes)
    f.innerHTML = `<h2 id="ex-fac-title" tabindex="-1">${exT('fac.heading')}</h2><p id="ex-fac-turn" class="ex-fac-turn"></p>` +
      exChk('type="checkbox" id="ex-proj"', document.body.classList.contains('ex-proj'), xt('fac.projector')) +
      `<div id="ex-db" class="ex-acts" hidden>${exP('ex-db-aar', 'sheet.report')}${B('ex-db-map', 'rv.trueMap')}</div>` +
      `<div class="ex-row ex-live"><label for="ex-weeks">${exT('fac.weeksTurn')}</label><select id="ex-weeks" aria-describedby="ex-weeks-warn"></select></div><p id="ex-weeks-warn" class="ex-why ex-live" hidden></p>` +
      '<p id="ex-clock" class="ex-clock" data-ex-fmt></p>' +
      `<div class="ex-row ex-cd ex-live"><span>${exT('fac.countdown')}</span><span id="ex-cd-v" class="ex-cd-v" data-ex-fmt></span>${B('ex-cd-go', 'fac.cdStart')}${B('ex-cd-reset', 'fac.cdReset')}</div>` +
      `<h3${L}>${exT('aar.s.injects')}</h3><p id="ex-inj-label" class="ex-inj-label ex-live" tabindex="-1"></p>` +
      `<div class="ex-acts ex-live">${B('ex-issue-next', 'fac.issueNext')}${B('ex-issue-all', 'fac.issueAll')}${B('ex-new-inject', 'fac.newInject')}</div>` +
      '<p id="ex-fac-note" class="ex-note ex-live" hidden></p><p id="ex-issued" class="ex-note ex-live" hidden></p>' +
      `<h3 id="ex-req-h"${L} tabindex="-1">${exT('fac.requests')}</h3><ul id="ex-req" class="ex-list ex-live"></ul>` +
      `<h3 id="ex-notes-h"${L}>${exT('fac.notes')}</h3><textarea id="ex-note-text"${L} rows="2" maxlength="${ZX.LIMITS.long}" aria-labelledby="ex-notes-h"></textarea>` +
      `<div class="ex-acts ex-live">${B('ex-note-save', 'fac.noteSave')}</div><ul id="ex-notes" class="ex-list ex-live"></ul>` +
      `<h3>${exT('fac.record')}</h3><div class="ex-acts">${B('ex-copy', 'fac.copyRecord')}${B('ex-open-rec', 'fac.openRecord')}</div>` +
      '<p id="ex-store-note" class="ex-note"></p><p id="ex-check" class="ex-note" hidden></p>' +
      `<div class="ex-acts ex-fac-sheets" role="group" aria-label="${exT('role.facilitator')}">${B('ex-truth', 'fac.truth', L)}${B('ex-runsheet', 'fac.runsheet', L)}${B('ex-end', 'fac.endNow', L)}${B('ex-leave', 'fac.leave')}</div>` +
      '<p id="ex-end-why" class="ex-note ex-live" hidden></p>';
    exTickClock();
  }
  function exRenderFac() {
    if (!ex.S || !$('ex-fac-turn')) return;
    const S = ex.S, ph = exPh(), tn = S.turn(), at = exAt() && !ex.halted, done = exRevealed();
    $('ex-fac').classList.toggle('ex-done', done);
    setHidden($('ex-db'), !done);
    exLabel($('ex-db-map'), xt(fog.trueMap ? 'rv.backMap' : 'rv.trueMap'));   // (package 14, RI-G3R3-4 and rcU6-2: FW-9's label)
    // (package 14, rcU5-8: after the end, the day the desk shows, not the last turn's boundary)
    setText($('ex-fac-turn'), done ? xt('fac.turnEnd', { week: S.week(), day: sim.day, phase: exPhaseLabel(ph) }) : xt('fac.turn', { week: S.week(), day: tn ? tn.day : exPlan().start.day, phase: exPhaseLabel(ph) }));
    const sel = $('ex-weeks'), n = Math.max(1, Math.min(ZX.LIMITS.maxTurnWeeks, S.weeksLeft()));
    if (sel.options.length !== n) sel.innerHTML = Array.from({ length: n }, (x, j) => exOpt(j + 1, false, j + 1)).join('');
    ex.weeks = Math.min(ex.weeks || 1, n);
    sel.value = String(ex.weeks);
    setDisabled(sel, !at);
    // (package 14, ER-3: the scheduled injects this many weeks would carry over)
    const iss = exIssued(), k = S.week(), late = at ? exPlan().injects.filter((x) => !iss.has(x.id) && x.week > k && x.week < k + ex.weeks).length : 0;
    setText($('ex-weeks-warn'), late ? xt('fac.carry', { n: late }) : '');
    setHidden($('ex-weeks-warn'), !late);
    const tns = ex.rec.session.turns, ns = ex.rec.session.notes;
    setHTML($('ex-notes'), ns.length ? ns.map((n) => { const t = tns.filter((x) => x.day <= n.day).pop(); return `<li>${exT('log.week', { week: t ? t.k : 1, day: n.day })}: ${esc(n.text)}</li>`; }).join('') : `<li class="ex-empty">${exT('tn.never')}</li>`);
    const due = at ? S.due() : [];
    setText($('ex-inj-label'), due.length ? xt('inj.label', { i: 1, n: due.length }) : xt('fac.injNone'));
    setDisabled($('ex-issue-next'), !due.length);
    setDisabled($('ex-issue-all'), !due.length);
    setDisabled($('ex-new-inject'), !at);
    setText($('ex-fac-note'), ex.facNote);
    setHidden($('ex-fac-note'), !ex.facNote);
    setText($('ex-issued'), ex.issued || '');
    setHidden($('ex-issued'), !ex.issued);
    const reqs = Array.from(S.requests().values()).filter((r) => r.state === 'pending' && r.act.kind !== 'req.share');
    // (package 14, ER-17: "Foreign affairs asks Brazil to ground flights")
    setHTML($('ex-req'), reqs.length ? reqs.map((r) => `<li class="ex-item"><span>${exT(EX_ASK[r.act.kind === 'req.close' ? r.act.value : r.act.kind] || 'req.waiting', { role: exTeam(r.act.role), country: nameIn(world.indexOf(r.act.key)), what: exDecLabel(r.act, true) })}</span>` +
      `<span class="ex-acts">${[['agree', 'fac.agree'], ['decline', 'fac.decline'], ['noreply', 'fac.noreply']].map(([x, key]) => `<button type="button" data-ex="${x}" data-seq="${r.act.seq}"${at ? '' : ' disabled'}>${exT(key)}</button>`).join('')}</span></li>`).join('')
      : `<li class="ex-empty">${exT('fac.reqNone')}</li>`);
    setText($('ex-store-note'), ex.store ? xt('fac.saved') : xt('desk.storageBlocked'));
    const ck = $('ex-check');
    if (ex.check) setText(ck, ex.check.ok ? xt('fac.checkOk', { week: ex.check.week }) : xt('fac.checkFailed', { week: ex.check.week }));
    ck.classList.toggle('is-bad', !!(ex.check && !ex.check.ok));
    setHidden(ck, !ex.check);
    setDisabled($('ex-end'), !at);
    setText($('ex-end-why'), ph === 'play' ? xt('fac.endBlocked') : '');
    setHidden($('ex-end-why'), ph !== 'play');
    setDisabled($('ex-truth'), ex.halted);
    setDisabled($('ex-runsheet'), ex.halted);
  }
  const EX_ASK = { air: 'req.ask.air', border: 'req.ask.border', 'req.assist': 'req.ask.assist' };
  function exFacClick(e) {
    const b = exBtn(e);
    if (!b || !ex.S) return;
    const id = b.id, what = b.getAttribute('data-ex');
    // An act redraws the request list or disables the button pressed: the focus then goes to the next request (or the
    // Requests heading), or to the inject label, never to the page's body (plan section 3.17).
    if (what === 'agree' || what === 'decline' || what === 'noreply') {
      const li = b.closest('li'), k = li ? Array.prototype.indexOf.call(li.parentNode.children, li) : 0;
      const r = exAct((S) => S.answer(+b.getAttribute('data-seq'), what));
      if (r && r.error) exSay(xt(r.error.reasonKey)); else if (r) exSay(xt('status.answered'));
      const rows = $('ex-req').children, nx = rows[Math.min(k, rows.length - 1)];
      if (focusLost()) focusEl((nx && nx.querySelector('button')) || $('ex-req-h'));
      return;
    }
    if (id === 'ex-issue-next' || id === 'ex-issue-all') {
      const ids = ex.S.due().map((d) => d.id), notes = [], iss = [];
      for (const x of id === 'ex-issue-next' ? ids.slice(0, 1) : ids) { const a = exAct((S) => S.issue(x)); if (!a) break; exFacNoteOf(a); notes.push(ex.facNote); iss.push(ex.issued); }
      ex.facNote = notes.filter(Boolean).join(' · ');
      ex.issued = iss.filter(Boolean).join(' · ');
      if (ids.length) exSay(xt('status.issued'));
      exRenderFac();
      if (focusLost()) focusEl($('ex-inj-label'));
    } else if (id === 'ex-new-inject') exOpenSheet('inject', b);
    else if (id === 'ex-db-aar') exOpenAar(b);
    // (C6R-1, C6R-2: at every size the true map comes into view when it is not, and focus goes with the page to the banner's way
    // back; back to official figures, the page and focus stay)
    else if (id === 'ex-db-map') { if (exMapFlip() && fog.trueMap) { const m = $('map-wrap').getBoundingClientRect(); if (m.top < 0 || m.bottom > innerHeight) { exScroll('map', true); focusEl($('true-off')); } } }
    else if (id === 'ex-note-save') {
      const ta = $('ex-note-text');
      if (!ta.value.trim()) return;
      let r;
      try { r = ex.S.note(ta.value); } catch (err) { r = { error: { reasonKey: 'refuse.text' } }; }
      if (r && r.error) { exSay(xt(r.error.reasonKey, { n: ZX.LIMITS.long })); return; }
      ta.value = '';
      exSaveSoon();
      exRenderFac();
      exSay($('ex-notes').lastChild.textContent);   // (package 14: the saved note, with its week)
    } else if (id === 'ex-copy') exCopy(b, () => exOpenSheet('recordtext', b));
    else if (id === 'ex-open-rec') { ex.pasted = null; exOpenSheet('record', b); }
    else if (id === 'ex-truth') exTwo(b, xt('fac.truthConfirm'), () => exOpenSheet('truth', b));
    else if (id === 'ex-runsheet') exTwo(b, xt('fac.runsheetConfirm'), () => exOpenSheet('runsheet', b));
    else if (id === 'ex-end') {
      if (exPh() === 'play') { exBlocked(xt('fac.endBlocked')); return; }
      // (package 14, ER-15: the armed label names the staged decisions it would drop)
      const n = ex.rec.session.staged.length;
      if (exAt()) exTwo(b, n ? xt('fac.endStaged', { n }) : xt('fac.endConfirm'), () => exEnd('facilitator'));
    } else if (id === 'ex-leave') exTwo(b, xt('fac.leaveConfirm'), exLeave);
    else if (id === 'ex-cd-go') { const c = ex.cd; if (c.run) { exTickClock(); c.run = false; } else { c.run = true; c.at = performance.now(); } exTickClock(); }
    else if (id === 'ex-cd-reset') { ex.cd = exCd(ex.cd.total); exTickClock(); }
  }
  // (package 14, ER-11) After the reveal, the true map or the official figures again: the reveal's button, the debrief
  // bar's and Fog of war's (whose lock ends with the reveal); false before it.
  function exMapFlip() {
    if (!exRevealed() || !fog.obs) return false;
    fog.trueMap = !fog.trueMap;
    fogRefresh();
    exSay(xt(fog.trueMap ? 'status.trueMap' : 'status.officialMap'));
    exRenderFac();
    return true;
  }
  // A public refusal or a branch with no room line, for the facilitator (projector-safe: ZExercise.facNote).
  // (package 14, ER-9: and what the room was given, "Issued to Health ministry: …", safe since the room sees it)
  function exFacNoteOf(act) {
    const f = exFmt(), a = ZX.actText(act, { plan: exPlan(), fmt: f });
    ex.facNote = ZX.facNote(act, { fmt: f }) || '';
    ex.issued = a ? xt('fac.issuedTo', { role: a.audience === 'all' ? xt('audience.all') : exTeam(a.audience), text: a.text }) : '';
  }
  // The session clock and the optional countdown (display only; performance.now() deltas, never in the replay).
  function exTickClock() {
    if (!ex.lock || !$('ex-clock')) return;
    const hms = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    setText($('ex-clock'), xt('fac.clock', { time: hms(exClock()) }));
    const c = ex.cd, now = performance.now();
    if (c.run) { c.left = Math.max(0, c.left - (now - c.at)); c.at = now; if (c.left <= 0) c.run = false; }
    const s = Math.ceil(c.left / 1000);
    setText($('ex-cd-v'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    exLabel($('ex-cd-go'), xt(c.run ? 'fac.cdPause' : 'fac.cdStart'));
    const th = s <= 0 ? 'fac.cdUp' : s <= 60 ? 'fac.cdOne' : s <= 300 ? 'fac.cdFive' : '';
    if (th && th !== c.said && c.left < c.total) { c.said = th; exSay(xt(th)); }
  }

  // ---- #ex-sheet (plan section 3.4): one modal frame, many modes
  const exSheetOpen = () => { const el = $('ex-sheet'); return !!el && !el.hidden; };
  const EX_TITLE = { plan: 'planner.title', record: 'record.title', brief: 'brief.title', inject: 'sheet.inject', truth: 'sheet.truth',
    runsheet: 'sheet.runsheet', recordtext: 'sheet.recordtext', reveal: 'sheet.reveal', report: 'sheet.report', compare: 'sheet.compare' };
  const EX_STAMP = { plan: 'planner.stamp', truth: 'stamp.truth', runsheet: 'stamp.facilitator', recordtext: 'stamp.facilitator', inject: 'stamp.facilitator' };
  function exOpenSheet(mode, opener) {
    const el = $('ex-sheet');
    // The planner shows the true course of the outbreak: it opens only in phase plan, never during an exercise (plan section 3.11).
    if (!el || !ex.A || (mode === 'plan' && ex.lock)) return;
    exDisarm();
    if (el.hidden) { const a = document.activeElement; ex.opener = opener || (a && a !== document.body ? a : null); }
    const fresh = el.hidden || ex.sheet !== mode;
    ex.sheet = mode;
    if (!ex.lock) { ex.on = true; ex.phase = mode === 'plan' ? 'plan' : 'none'; }
    if (playing) pause();
    exSheetRender();
    el.hidden = false;
    if (ex.pad) ex.pad();
    // Every sheet opens at its top: a hidden frame keeps the last sheet's offset (only a same-mode redraw keeps it).
    if (fresh) el.scrollTop = 0;
    bodyClass('ex-sheet-open', true);
    exMastStamp();
    // The record's fallback box takes the focus, selected, so Ctrl+C or ⌘C copies it; every other sheet its title.
    const rt = mode === 'recordtext' && $('ex-rt');
    focusEl(rt || $('ex-sheet-title'));
    if (rt) try { rt.select(); } catch (e) { /* ignore */ }
  }
  function exCloseSheet(restore) {
    const el = $('ex-sheet');
    if (!el || el.hidden) return;
    el.hidden = true;
    ex.sheet = '';
    // (package 11: outside an exercise the zombie adapter's words again)
    if (!ex.lock) { ex.on = false; ex.phase = 'none'; if (ex.Az) ex.A = ex.Az; }
    // Nothing a facilitator view showed stays in the page.
    $('ex-sheet-body').textContent = '';
    bodyClass('ex-sheet-open', false);
    exMastStamp();
    if (restore !== false) exFocusIn(focusable(ex.opener) ? ex.opener : ex.lock ? $('ex-fac-title') : $('btn-setup'));
    ex.opener = null;
  }
  // (package 14, EP-2) The sheet's close button and Esc: a plan changed since it was opened or last rehearsed, searched,
  // copied or saved asks first ("Discard this plan?", two presses) and is then gone; otherwise the plan closes and stays the
  // draft the planner opens on. (U10-12, unchanged, closes a plan by one Esc after Find a scenario.)
  function exClose() {
    const b = $('ex-sheet-close');
    if (ex.sheet !== 'plan' || !ex.pl || !ex.pl.dirty) { exCloseSheet(true); return; }
    focusEl(b);
    exTwo(b, xt('planner.discard'), () => { ex.pl = null; exCloseSheet(true); });
  }
  // Package 11 (J26): every sheet of a disease exercise carries the framing stamp (the report's own header has it), and
  // keeps it when the sheet is redrawn (the planner's form: exPlRender).
  function exSheetStamp(m) { return exPg() && m !== 'report' ? `<p class="pg-stamp-line">${esc(ZX.STAMP)}</p>` : ''; }
  // The sheet's title and facilitator stamp, in the words of the adapter's mode (package 11: the planner redraws them
  // when its scenario's mode changes, exPlRender).
  function exSheetHead(m) {
    const stamp = EX_STAMP[m];
    setText($('ex-sheet-title'), xt(EX_TITLE[m] || 'sheet.close'));
    const st = $('ex-sheet-stamp');
    setText(st, stamp ? xt(stamp) : '');
    setHidden(st, !stamp);
    $('ex-sheet').classList.toggle('ex-sheet--fac', !!stamp);
  }
  function exSheetRender(keep) {
    const m = ex.sheet, a = keep ? document.activeElement : null, top = $('ex-sheet').scrollTop;
    const sel = a && a.id ? '#' + a.id : a && a.hasAttribute('data-loo') ? `[data-loo="${a.getAttribute('data-loo')}"]` : '';
    let h = '';
    try {
      h = m === 'brief' ? exCardsHTML() : m === 'record' ? exRecordHTML() : m === 'inject' ? exInjectHTML() : m === 'truth' ? exTruthHTML()
        : m === 'runsheet' ? exRunsheetHTML() : m === 'recordtext' ? exRecordTextHTML() : m === 'reveal' ? exRevealHTML() : m === 'plan' ? exPlannerHTML()
        : m === 'report' ? exReportHTML() : m === 'compare' ? exCompareHTML() : '';
    } catch (e) { exHalt(e); return; }
    // (after the body: a planner opened afresh takes its scenario's mode there, package 11)
    exSheetHead(m);
    $('ex-sheet-body').innerHTML = exSheetStamp(m) + h;
    if (m === 'plan') exPlMarks();
    // (package 12, E20, WCAG 2.1.1: a report section holding a table scrolls sideways on a narrow screen, so it takes focus,
    // as a region named by its heading)
    for (const s of $('ex-sheet-body').querySelectorAll('.ex-aar section')) {
      const hd = s.querySelector('h3');
      if (!s.querySelector('table') || !hd) continue;
      s.tabIndex = 0;
      s.setAttribute('role', 'region');
      s.setAttribute('aria-label', hd.textContent);
    }
    if (keep) { $('ex-sheet').scrollTop = top; if (sel && $('ex-sheet-body').querySelector(sel)) focusEl($('ex-sheet-body').querySelector(sel)); else if (a && !a.isConnected) focusEl($('ex-sheet-title')); }
    if (m === 'recordtext') { const ta = $('ex-rt'); if (ta) { ta.value = exText(); try { ta.select(); } catch (e) { /* ignore */ } exSay(xt('status.selected')); } }
  }
  function exSheetClick(e) {
    const b = exBtn(e);
    if (!b) return;
    const id = b.id;
    if (id === 'ex-sheet-close') { exClose(); return; }
    if (id === 'ex-begin') exBeginWeek();
    else if (id === 'ex-paste-open') exPasteOpen();
    else if (id === 'ex-start-plan' || id === 'ex-resume-rec') {
      // Replacing an exercise that is running takes a second press.
      const go = () => { const why = id === 'ex-start-plan' ? exBegin(ex.pasted.plan) : exResume(ex.pasted); if (why) exPasteMsg(id === 'ex-start-plan' ? xt(why) : why); };
      if (ex.lock) exTwo(b, xt('fac.armed'), go); else go();
    } else if (id === 'ex-edit-plan') {
      // (package 14, C4-6: a changed draft is not replaced without asking, as closing it asks)
      const go = () => { exPlInit(ex.pasted.plan); exOpenSheet('plan', ex.opener); };
      if (ex.pl && ex.pl.dirty) exTwo(b, xt('planner.discard'), go); else go();
    }
    else if (ex.sheet === 'plan') exPlClick(b);
    else if (id === 'ex-rv-aar') exOpenAar();
    else if (ex.sheet === 'report') exReportClick(b);
    else if (id === 'ex-cmp-add') exCmpAdd();
    else if (id === 'ex-cmp-go' && !ex.aar.busy) exCmpGo();
    else if (id === 'ex-cmp-back') exOpenSheet('report');
    else if (id === 'ex-i-issue') exIssueLive();
    else if (b.hasAttribute('data-issue')) {
      const x = b.getAttribute('data-issue'), a = exAct((S) => S.issue(x));
      // the sheet is redrawn where it was; the focus goes to the next Issue, or to the sheet's title
      if (a) { exFacNoteOf(a); exSay(xt('status.issued')); exSheetRender(true); exRenderFac(); exFocusIn($('ex-sheet-body').querySelector('[data-issue]') || $('ex-sheet-title')); }
    } else if (id === 'ex-rv-map') {
      // The map is behind the sheet: the sheet closes so the room sees it ("The truth revealed" on the desk reopens it,
      // where the button then reads "Hide the true map"). The map is brought into view, and the focus goes to Play
      // beside it, in view too.
      if (!exMapFlip()) return;
      exCloseSheet(false);
      const m = $('map-wrap').getBoundingClientRect();
      if (m.top < 0 || m.bottom > window.innerHeight) try { $('map-col').scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ }
      exFocusIn($('btn-play'));
    }
  }
  function exSheetChange(e) {
    const t = e.target;
    if (t.closest && t.closest('#ex-pl')) { exPlChange(t); return; }
    if (t.id === 'ex-file' && t.files[0]) { const r = new FileReader(); r.onload = () => { $('ex-paste').value = r.result; exPasteOpen(true); }; r.readAsText(t.files[0]); return; }
    if (t.id === 'ex-i-kind') { $('ex-i-fields').innerHTML = exInjFieldsHTML(t.value); return; }
    exInjChange(t, (nm) => $('ex-i-' + nm));
  }
  function exPasteMsg(text) { const m = $('ex-paste-msg'); if (m) { setText(m, text); setHidden(m, false); } exSay(text); }

  // brief: the four cards (plan section 3.4)
  function exCardsHTML() {
    const p = exPlan(), c = p.cell, f = exFmt(), P = (s, cls) => `<p${cls ? ` class="${cls}"` : ''}>${esc(s)}</p>`;
    let who = c.kind === 'country' ? P(xt('card.country', { country: f.name(c.home) })) : P(xt('card.intl'));
    // (package 14, ER-17: a team named as its role shows the name once; compared in English, so every locale has this markup)
    who += '<ul class="ex-roles">' + c.teams.map((t) => `<li><strong>${esc(t.name)}</strong>${t.name === exRoleLabel(t.role, 'en') ? '' : ' · ' + esc(exRoleLabel(t.role))}</li>`).join('') + '</ul>';
    const s = p.scenario;
    if (p.disclose.strain) who += P(xt('card.strain', { strain: strainName(s.params), blurb: f.strainBlurb(s.params) }));
    if (p.disclose.origin) who += P(xt('card.origin', { country: f.name(s.pz) }));
    if (!p.disclose.strain && !p.disclose.origin) who += P(xt('card.unknown'));
    // (the statement says the virus is fictional: in pathogen mode disease mode's sentence follows it, use.disease)
    return exCard(xt('card.exercise'), `<p class="ex-card-title">${esc(p.title)}</p>${P(exUse(), 'ex-use')}<h4>${exT('card.see')}</h4>${P(xt('card.seeText'))}`) +
      exCard(xt('card.cell'), who) + exCard(xt('card.turn'), P(xt('card.turnText'))) +
      exCard(xt('card.rules'), `<h4>${exT('card.objectives')}</h4>${P(p.objectives || xt('card.noObjectives'), 'ex-pre')}` +
        P(xt('footer.countries')) + P(xt('card.blank')) + P(xt('card.browser'))) +
      // (package 14, ER-14: reopened from the desk after week 1 has begun, the briefing has no Begin)
      (exPh() === 'brief' ? `<div class="actions">${exP('ex-begin', 'card.begin')}</div>` : '');
  }
  // A pasted plan's or record's line (a plan: a record still in phase plan with no turn), and a record's last week.
  const exIsPlan = (r) => r.session.phase === 'plan' && !r.session.turns.length;
  const exLastWeek = (r) => { const t = r.session.turns; return t.length ? t[t.length - 1].k : 1; };
  // (package 14, rcU4-9: a saved file was opened, not pasted)
  const exPastedText = (r) => (ex.fromFile ? (exIsPlan(r) ? xt('record.openedPlan', { title: r.plan.title, n: r.plan.injects.length }) : xt('record.openedRecord', { title: r.plan.title, week: exLastWeek(r) }))
    : exIsPlan(r) ? xt('record.pastedPlan', { title: r.plan.title, n: r.plan.injects.length }) : xt('record.pastedRecord', { title: r.plan.title, week: exLastWeek(r) }));
  // The paste box of the record sheet and the comparison.
  const exPasteBox = (rows, label) => `${exFld(label || xt('record.paste'), '', ' for="ex-paste"')}<textarea id="ex-paste" class="ex-rec" rows="${rows}" spellcheck="false" autocomplete="off"></textarea>`;
  // record: paste a plan or a record; once decoded the box is cleared and masked (it may hold unplayed injects)
  function exRecordHTML() {
    const r = ex.pasted;
    if (r) {
      // (package 14, EP-16: the facilitator's stamp a banner above the result, not among its buttons)
      return (exIsPlan(r) && !ex.lock ? `<p class="ex-stamp">${exT('stamp.facilitator')}</p>` : '') + `<p class="ex-masked">${esc(exPastedText(r))}</p>` +
        '<p id="ex-paste-msg" class="ex-why" hidden></p><div class="actions">' + (exIsPlan(r)
        ? `${exP('ex-start-plan', 'record.startPlan')}${ex.lock ? '' : exB('ex-edit-plan', 'record.edit')}`
        : `${exP('ex-resume-rec', 'record.resume')}`) + '</div>';
    }
    // (package 14, EP-9: or a saved file, read here; it works offline)
    return exPasteBox(8) + exFld(xt('record.file'), '<input type="file" id="ex-file" accept=".txt,text/plain">') +
      `<p id="ex-paste-msg" class="ex-why" hidden></p><div class="actions">${exP('ex-paste-open', 'record.open')}</div>`;
  }
  function exPasteOpen(file) {
    const ta = $('ex-paste');
    if (!ta) return;
    ex.fromFile = file === true;
    const text = ta.value;
    if (!text.trim()) { exPasteMsg(xt('record.empty')); return; }
    const d = ex.lock ? ZX.decode(text, { adapter: ex.A, world }) : exDecode(text);
    // Refused or not, the pasted text leaves the screen (it may hold unplayed injects, on the projector): the reason stays
    ta.value = '';
    if (d.error) { exPasteMsg(exRefusal(text, d)); return; }
    ex.pasted = d.record;
    if (d.A) ex.A = d.A;
    exSheetRender();
    exSay(exPastedText(d.record));
    focusEl($('ex-start-plan') || $('ex-resume-rec'));
  }
  // recordtext: the record's fallback copy box (before the reveal, only after a second press, stamped)
  function exRecordTextHTML() {
    return `<p class="ex-note">${exT('recordtext.help')}</p><textarea id="ex-rt" class="ex-rec" rows="12" readonly spellcheck="false" aria-label="${exT('sheet.recordtext')}"></textarea>`;
  }
  // plan: the planner (plan sections 3.4, 3.11), stamped, in seven steps: its rehearsal and "Find a scenario" run the plain run
  // headless, so it shows the true course of the outbreak and is the facilitator's alone. ex.pl holds the form.
  function exPlInit(plan) {
    const s = plan ? plan.scenario : null, c = plan ? plan.cell : null, st = plan ? plan.start : {};
    ex.pl = { src: s ? 'code' : 'setup', code: s ? s.code : '', scen: s, kind: c ? c.kind : 'country', home: c && c.home ? c.home : '', names: {},
      title: plan ? plan.title : '', obj: plan ? plan.objectives : '', rule: st.rule || 'auto', lead: st.lead || ZX.LIMITS.leadDefault, day: st.day || 0,
      weeks: plan ? plan.weeks : 8, injects: plan ? plan.injects.map((x) => Object.assign({}, x)) : [], disclose: Object.assign({ strain: false, origin: false }, plan && plan.disclose),
      facts: null, found: null, finding: false, fk: 0, msg: '', hooks: ex.hooks || null, left: {} };
    if (c) for (const t of c.teams) ex.pl.names[t.role] = t.name;
    exPlMode();
  }
  // Package 11: the planner works in its scenario's engine mode (the setup's disease, or a P code): that mode's adapter.
  // A code that does not decode (empty, or half typed) keeps the mode the form is drawn in (else the setup's), so the
  // form changes mode only when a scenario of the other mode decodes.
  function exPlMode() {
    const sc = ex.pl ? exPlScen() : null;
    const m = sc ? (isPgParams(sc.params) ? 'pathogen' : 'zombie') : ex.pl && ex.pl.drawn ? ex.pl.drawn : setup.mode;
    ex.A = exAOf(m);
    ex.fmt = null;
  }
  // The scenario's mode is not the one the form was drawn in (R-P: by any path, a pasted code too).
  const exPlModeMoved = () => !!(ex.pl && ex.pl.drawn && ex.A && ex.pl.drawn !== ex.A.mode);
  // The scenario: the setup's (New outbreak), a pasted code, or a pasted plan's or a found seed's.
  function exPlScen() {
    const P = ex.pl, code = P.code.trim();
    if (P.src === 'setup') return { pz: setup.pz, region: setup.region, seed: setup.seed, seedCount: 5, params: setupParams() };
    if (P.scen && P.scen.code === code) return P.scen;
    const d = decodeCode(code), params = {};
    if (!d) return null;
    // (package 11: a P code's disease and levers, PATHOGEN.PARAM_META's keys)
    const pgc = isPgParams(d.params), M = pgc ? PGE.PARAM_META : ZSim.PARAM_META, D = pgc ? PGE.DEFAULT_PARAMS : ZSim.DEFAULT_PARAMS;
    for (const m of M) params[m.key] = d.params[m.key] != null ? d.params[m.key] : D[m.key];
    if (pgc) params.model = 'pathogen';
    return { pz: d.pz, region: d.region, seed: d.seed, seedCount: 5, params };
  }
  function exPlInput(day) {
    const P = ex.pl, names = {};
    for (const r of ZX.ROLES[P.kind]) if (P.names[r] && P.names[r].trim()) names[r] = P.names[r];
    return { title: P.title, objectives: P.obj, scenario: exPlScen(), cell: { kind: P.kind, home: P.kind === 'country' ? P.home : undefined, names },
      start: { rule: P.rule, lead: P.lead, day: P.rule === 'chosen' ? P.day : day }, weeks: P.weeks, disclose: P.disclose, injects: P.injects };
  }
  // The form's problems, each with its field as newPlan names them ({f, i, part}). (package 14, EP-4: every problem, not only
  // the first: the form's own checks, each failing field given a valid stand-in, then newPlan's an inject at a time, a
  // refused inject left out and the rest checked again)
  function exPlProbs() {
    const P = ex.pl, i = Object.assign(exPlInput(0), { injects: [] }), out = [], m = ZSim.DEFAULT_PARAMS.maxDays - 1, n = [];
    if (!exPlScen() || P.injects.length > ZX.LIMITS.entries) return [exPlScen() ? { m: xt('refuse.injectLimit'), f: { f: 'inject' } } : { m: xt('planner.codeBad'), f: { f: 'scenario' } }];
    if (P.rule === 'chosen' && !(P.day >= 0 && P.day <= m)) { out.push({ m: xt('refuse.startRange', { min: 0, max: m }), f: { f: 'start' } }); i.start.day = 0; }
    // (package 14, C4-5: a chosen day the rehearsal refused stays marked until the day changes)
    else if (P.rule === 'chosen' && P.dayBad && P.dayBad.day === P.day) out.push({ m: P.dayBad.m, f: { f: 'start' } });
    P.injects.forEach((x, j) => {
      const y = exPlRowWhy(x), d = exInj(x.kind);
      if (y) out.push({ m: xt('plan.inj', { i: j + 1, kind: xt(d.labelKey), week: x.week, what: xt(y.what) }), f: { f: 'inject', i: j, part: y.part }, stays: y.stays });
      else { i.injects.push(x); n.push(j); }
    });
    // (package 14, RI-G3R3-3: the blank home's stand-in names no country of the plan, so an order is never refused for aiming at it)
    const stand = () => world.countries.find((c, k) => world.inhabited[k] && !i.injects.some((x) => x.key === c.key)).key;
    for (let r, k = 0; k < 60 && (r = exPlanFrom(i)).error; k++) {
      const w = r.field || {}, j = w.f === 'inject' ? w.i : -1;
      if (j >= 0) r.msg.params.i = n[j] + 1;
      out.push({ m: ZX.say(r.msg, exFmt()), f: j < 0 ? w : Object.assign({}, w, { i: n[j] }) });
      if (j >= 0) { i.injects.splice(j, 1); n.splice(j, 1); } else if (w.f === 'weeks') i.weeks = ZX.LIMITS.weeks; else if (w.f === 'home') i.cell.home = stand(); else if (w.f === 'lead') i.start.lead = ZX.LIMITS.leadDefault; else break;
    }
    // (the plan's own fields first, then the rows in their order)
    const at = (p) => (p.f && p.f.f === 'inject' ? 1 + p.f.i : 0);
    return out.sort((a, b) => at(a) - at(b));
  }
  // (package 14) A row's problem that newPlan would not word: kept across a change of cell, flagged until changed (rcU4-5, as EP-12's
  // flag); a library item with no country (EP-11); Imported cases left bad with its Country still blank (EP-4).
  function exPlRowWhy(x) {
    const P = ex.pl, d = exInj(x.kind), L = x.kind === 'news' ? exLibOf(x) : null;
    if (d && d.cell && d.cell !== P.kind) return { part: 'kind', what: 'planner.cellOnly', stays: 1 };
    if (x.audience !== 'all' && !ZX.ROLES[P.kind].includes(x.audience)) return { part: 'aud', what: P.kind === 'country' ? 'planner.intlOnly' : 'planner.cellOnly', stays: 1 };
    if (L && L.country && !x.key) return { part: 'libkey', what: 'plan.what.key' };
    if (x.kind === 'import' && P.left[x.id + ':n'] && !(x.n >= 1 && x.n <= ZX.LIMITS.importMax)) return { part: 'n', what: 'plan.what.n' };
    return null;
  }
  // (package 14, rcU4-3) A news row's library item: the one picked, or for a plan read back the one its text is.
  const exLibOf = (x) => ZX.NEWS_LIBRARY.find((y) => (x.lib ? y.id === x.lib : !!x.text && x.text === xt(y.textKey, { country: x.key ? nameIn(world.indexOf(x.key)) : '' })));
  const exPlWhy = () => ex.pl.msg || (ex.pl.probs[0] || {}).m;
  // Rehearse: the plain run's facts (and the start under the rule) → the plan, or null with its problems (ex.pl.probs) or
  // the reason in ex.pl.msg.
  function exPlRehearse() {
    const P = ex.pl, f = exFmt();
    P.dayBad = null;
    Object.assign(P, { facts: null, shown: 1, msg: '', dirty: 0, probs: exPlProbs() });
    if (P.probs.length) return null;
    let r = exPlanFrom(exPlInput(0));
    try { P.facts = ZX.rehearse(ex.A, world, r.plan, P.hooks ? { hooks: P.hooks } : undefined); } catch (e) { P.msg = xt('refuse.scenario'); return null; }
    const F = P.facts;
    // (package 14, C4-5: a chosen start past the run's end is Start day's problem)
    if (F.refused.length) { P.msg = ZX.say(F.refused[0], f); if (P.rule === 'chosen' && F.refused[0].key === 'refuse.endsBeforeStart') P.dayBad = { day: P.day, m: P.msg }; return null; }
    if (P.rule === 'auto') r = exPlanFrom(exPlInput(F.start));
    if (r.error) { P.msg = ZX.say(r.msg, f); return null; }
    return r.plan;
  }
  const exByWeek = (a, b) => a.week - b.week;
  function exPlannerHTML() {
    if (!ex.pl) exPlInit(null);
    // (package 14, EP-2: a draft opened again takes its scenario's mode, and keeps a rehearsal or found seeds only for the
    // scenario they were made on; a search that closing the sheet stopped is over)
    else if (!$('ex-pl')) {
      const D = ex.pl;
      exPlMode();
      if (D.finding) { D.fk++; D.finding = false; if (!D.found.length) D.found = null; }
      if (D.scKey !== JSON.stringify(exPlScen())) Object.assign(D, { facts: null, found: null, msg: '', probs: exPlProbs() });
    }
    const P = ex.pl, L = ZX.LIMITS, sc = exPlScen(), ch = P.rule === 'chosen';
    P.scKey = JSON.stringify(sc);
    // (package 11: the mode this form is drawn in, its words and its stamp; a change of mode redraws it all)
    P.drawn = ex.A ? ex.A.mode : 'zombie';
    // (package 14, EP-5: the injects in week order)
    P.injects.sort(exByWeek);
    const fs = (k, body) => `<fieldset class="ex-pl-step"><legend>${exT(k)}</legend>${body}</fieldset>`;
    const rad = (nm, v, on, k) => exChk(`type="radio" name="${nm}" value="${v}"`, on, xt(k));
    const fld = exFld;
    // (package 14, EP-14: the field of the start rule not chosen is disabled)
    const num = (id, v, a, b, off) => `<input type="number" id="${id}" min="${a}" max="${b}" step="1" value="${Number.isNaN(v) ? '' : esc(String(v))}"${off ? ' disabled' : ''}>`;
    const chk = (id, on, k) => exChk(`type="checkbox" id="${id}"`, on, xt(k));
    const B = exB;
    // (package 14, EP-7: how an exercise works and its words, folded, at the top; EP-16: the code box only for a code;
    // EP-2: New outbreak, visited from step 1, returns here; EP-10: the home starts blank and says when it is the origin)
    // (package 14, C4-2: the panel stays open across redraws)
    return `<p class="ex-use">${esc(exUse())}</p><details class="ex-how"${P.how ? ' open' : ''}><summary>${exT('how.title')}</summary><p>${exT('how.text')}</p><p>${exT('how.gloss')}</p></details>` +
      '<form id="ex-pl" class="ex-form ex-pl" novalidate>' +
      fs('planner.step.scenario', rad('ex-pl-src', 'setup', P.src === 'setup', 'planner.useSetup') + `<button type="button" id="ex-pl-setup" class="link">${exT('planner.change')}</button>` +
        rad('ex-pl-src', 'code', P.src !== 'setup', 'planner.code') +
        `<input type="text" id="ex-pl-code" aria-label="${exT('planner.code')}" value="${esc(P.code)}" spellcheck="false" autocomplete="off"${P.src === 'setup' ? ' hidden' : ''}>` +
        `<p id="ex-pl-scen" class="ex-note">${esc(exPlScenText())}</p><p id="ex-pl-srcnote" class="ex-note"${P.srcSaid ? '' : ' hidden'}>${exT('planner.srcMoved')}</p>`) +
      fs('planner.step.cell', `<div role="radiogroup" aria-label="${exT('planner.cellKind')}">${rad('ex-pl-kind', 'country', P.kind === 'country', 'cell.country')}` +
        `<p class="ex-help">${exT('cell.country.help')}</p>${rad('ex-pl-kind', 'international', P.kind !== 'country', 'cell.international')}<p class="ex-help">${exT('cell.international.help')}</p></div>` +
        (P.kind === 'country' ? fld(xt('planner.home'), `<select id="ex-pl-home">${exCountryOpts(P.home, null, xt('planner.choose'))}</select>`) + `<p class="ex-help">${exT('planner.homeHelp')}</p>` +
          (sc && P.home === sc.pz ? `<p class="ex-note">${exT('planner.homeOrigin')}</p>` : '') : '')) +
      fs('planner.step.teams', fld(xt('planner.exTitle'), `<input type="text" id="ex-pl-title" maxlength="${L.title}" placeholder="${exT('planner.exTitleDefault')}" value="${esc(P.title)}">`) +
        ZX.ROLES[P.kind].map((r) => fld(xt('planner.teamName', { role: exRoleLabel(r) }), `<input type="text" data-role="${r}" maxlength="${L.name}" value="${esc(P.names[r] != null ? P.names[r] : exRoleLabel(r))}">`)).join('') +
        fld(xt('planner.objectives'), `<textarea id="ex-pl-obj" rows="3" maxlength="${L.long}">${esc(P.obj)}</textarea>`)) +
      fs('planner.step.timing', `<div role="radiogroup" aria-label="${exT('planner.startRule')}">` + rad('ex-pl-rule', 'auto', !ch, P.kind === 'country' ? 'planner.startAuto' : 'planner.startAutoIntl') +
        (P.kind === 'country' ? fld(xt('planner.lead'), num('ex-pl-lead', P.lead, L.leadMin, L.leadMax, ch)) : '') + rad('ex-pl-rule', 'chosen', ch, 'planner.startChosen') +
        fld(xt('planner.startDay'), num('ex-pl-day', P.day, 0, ZSim.DEFAULT_PARAMS.maxDays - 1, !ch)) + '</div>' + fld(xt('planner.weeks'), num('ex-pl-weeks', P.weeks, 1, L.weeks)) +
        `<div class="ex-acts">${B('ex-pl-rehearse', 'planner.rehearse')}${B('ex-pl-find', P.finding ? 'planner.findStop' : 'planner.find')}</div><p id="ex-pl-rmsg" class="ex-why" hidden></p>` +
        `<div id="ex-pl-facts">${exPlFactsHTML()}</div>`) +
      fs('planner.step.injects', `<ol id="ex-pl-injs" class="ex-list">${P.injects.map((x, j) => exPlInjHTML(x, j)).join('')}</ol><div class="ex-acts">${B('ex-pl-add', 'planner.injAdd')}</div>`) +
      fs('planner.step.disclose', chk('ex-pl-ds', P.disclose.strain, 'planner.discloseStrain') + chk('ex-pl-do', P.disclose.origin, 'planner.discloseOrigin')) +
      // (package 14, EP-8: step 7, the plan at a glance (the browser's Print prints the open sheet); EP-9: Save plan, at top level)
      fs('planner.step.review', `<div id="ex-pl-rev">${exPlRevHTML()}</div>` +
        `<p id="ex-pl-msg" class="ex-why"${P.msg ? '' : ' hidden'}>${esc(P.msg)}</p><div class="actions">${B('ex-pl-copy', 'planner.copyPlan')}` +
        `${window.self === window.top ? B('ex-pl-save', 'planner.savePlan') : ''}${exP('ex-pl-start', 'planner.start')}</div><p id="ex-pl-hint" class="ex-note" hidden></p>` +
        `<textarea id="ex-pl-rt" class="ex-rec" rows="6" readonly hidden aria-label="${exT('planner.planText')}"></textarea><p class="ex-note">${exT('planner.printHow')}</p>`) + '</form>';
  }
  // (package 14, rcU4-10, C4-3: what went only to #ex-status also stands beside the buttons, for ms if given)
  function exPlHint(text, ms) {
    const p = $('ex-pl-hint');
    if (!p) return;
    clearTimeout(ex.hintT);
    setText(p, text);
    setHidden(p, false);
    if (ms) ex.hintT = setTimeout(() => setHidden(p, true), ms);
  }
  function exPlScenText() {
    const s = exPlScen();
    return s ? xt('planner.scenario', { strain: strainName(s.params), country: nameIn(world.indexOf(s.pz)), seed: seedStr(s.seed) }) : xt('planner.codeBad');
  }
  function exPlSumText() {
    const P = ex.pl, h = P.kind === 'country' && world.indexOf(P.home) >= 0 ? P.home : null, day = P.rule === 'chosen' ? P.day : P.facts && P.facts.start >= 0 ? P.facts.start : NaN;
    // (package 14, rcU4-1: worded from the chosen cell, and no start day before there is one)
    const title = P.title || xt('planner.exTitleDefault'), cell = P.kind === 'country' && !h ? xt('planner.homeChoose') : exCellText(h);
    return Number.isNaN(day) ? xt('planner.sumPlan', { title, cell, n: P.weeks }) : xt('planner.summary', { title, cell, weeks: P.weeks, day });
  }
  // (package 14, EP-8) Step 7: the plan at a glance, each part on a line of its own (so "day 76" and "7 injects" never run
  // together), the injects by week, the rehearsal's warnings again (EP-6) and every problem as a link to its field (EP-4).
  function exPlRevHTML() {
    const P = ex.pl;
    return `<p id="ex-pl-sum">${esc(exPlSumText())}</p>` + exList([exPlScenText(), P.rule === 'chosen' || P.facts ? '' : xt('planner.sumRehearse'), P.disclose.strain && xt('planner.discloseStrain'),
      P.disclose.origin && xt('planner.discloseOrigin'), xt('planner.injCount', { n: P.injects.length })].concat(P.injects.map(exInjLine)).filter(Boolean).map((s) => `<li>${esc(s)}</li>`).join('')) +
      exWarnHTML(P.facts) + '<ul id="ex-pl-errs" class="ex-list"></ul>';
  }
  // (package 14, EP-6) The rehearsal's refusals and warnings in a block of their own, each with its fix.
  const exWarnHTML = (F, f = exFmt()) => (F && F.refused.length + F.warnings.length ? `<div class="ex-warn"><p><strong>${exT('warn.heading')}</strong></p>` +
    exList(F.refused.concat(F.warnings).map((w) => `<li>${esc(ZX.say(w, f) + (w.fix ? ' ' + ZX.say(w.fix, f) : ''))}</li>`).join('')) + '</div>' : '');
  // A week of the rehearsed exercise with its days (package 14, EP-5); a refused rehearsal has no exercise to show (C4-5).
  const exWk = (w) => xt('planner.weekDays', { week: w + 1, from: ex.pl.facts.start + 7 * w, to: ex.pl.facts.start + 7 * w + 6 });
  const exPlRun = (F) => !!F && F.start >= 0 && !F.refused.length;
  function exPlFactsHTML() {
    const P = ex.pl, F = P.facts, h = F && F.home, f = exFmt(), un = F ? [...new Set(F.unsupported.map((u) => u.reasonKey))] : [];
    // (package 14, EP-5: the rehearsal's events week by week, each week with its days; EP-6: an International cell's note
    // in a neutral style)
    const ev = exPlRun(F) ? [[F.firstReport, 'fact.firstReport'], [(F.outcome || {}).day, 'fact.outcome']].concat(h ? [[h.first, 'fact.homeFirst'], [h.detect, 'fact.homeDetect'],
      [h.announce, 'fact.homeAnnounce'], [h.fall, 'fact.homeFall']] : []).filter(([d]) => d >= F.start && d < F.start + 7 * P.weeks).sort((a, b) => a[0] - b[0]) : [];
    return (F ? exFactsHTML(F, true) + exWarnHTML(F) + un.map((k) => `<p class="ex-note">${exT(k)}</p>`).join('') +
      exList(ev.map(([d, k]) => `<li>${esc(exWk(Math.floor((d - F.start) / 7)) + ': ' + xt(k, { day: d, country: h && f.name(h.key) }))}</li>`).join('')) : '') +
      `<p id="ex-pl-findst" class="ex-note" role="status">${P.found && !P.finding && !P.found.length ? exT('planner.findNone', { n: ZX.LIMITS.findSeeds }) : ''}</p>` +
      `<ul id="ex-pl-found" class="ex-list">${exPlFoundHTML()}</ul>`;
  }
  function exPlFoundHTML() {
    const P = ex.pl;
    // (package 14, EP-13: each candidate's exercise days and its detection, besides its arrival)
    return (P.found || []).map(({ seed, facts: F }) => `<li class="ex-item"><span>${esc((F.home ? xt('planner.findResult', { seed: seedStr(seed), day: F.home.first }) : xt('planner.findResultIntl', { seed: seedStr(seed) })) +
      ' · ' + xt('fact.window', { day: F.start, end: F.end }) + (F.home && F.home.detect >= 0 ? ' · ' + xt('fact.homeDetect', { day: F.home.detect }) : ''))}</span>` +
      `<button type="button" data-seed="${seed}">${exT('planner.findPick', { seed: seedStr(seed) })}</button></li>`).join('');
  }
  // A scheduled inject's row: its week and kind, the kind's fields, audience, announced or silent, truth flag, and
  // whether it applies in the rehearsal.
  function exPlInjHTML(x, j) {
    // (package 14, rcU4-5: a kind that does not fit a changed cell stays, flagged by exPlRowWhy)
    const P = ex.pl, kinds = ZX.INJECTS.filter((d) => !d.cell || d.cell === P.kind || d.kind === x.kind), fact = P.facts && P.facts.injects.find((y) => y.id === x.id);
    const opts = (list, cur) => list.map(([v, label]) => exOpt(v, String(v) === String(cur), label)).join('');
    // (package 14, EP-5: after a rehearsal each week with its days; EP-12: an inject keeps a week past Weeks to play; RA-G3R3-6: each
    // row a named group, its Week list named by its row)
    return `<li><div class="ex-pl-inj" role="group" aria-label="${exT('planner.injRow', { i: j + 1 })}" data-id="${esc(x.id)}">` + exFld(xt('planner.injWeek'), `<select data-f="week" aria-label="${exT('planner.injWeekOf', { i: j + 1 })}">${exPlWeeks(x)}</select>`) +
      exFld(xt('planner.injKind'), '<select data-f="kind">' + opts(kinds.map((d) => [d.kind, xt(d.labelKey)]), x.kind) + '</select>') + exInjFieldsHTML(x.kind, x) + exInjMetaHTML(x, true) +
      (fact ? `<p class="ex-note">${esc(fact.ok ? xt('planner.injOk') : ZX.say({ key: fact.reasonKey, params: fact.params }, exFmt()))}</p>` : '') +
      `<button type="button" data-ex="inj-remove">${exT('planner.injRemove')}</button></div></li>`;
  }
  const exPlWeeks = (x) => Array.from({ length: Math.max(ex.pl.weeks || 1, x.week) }, (_, k) => exOpt(k + 1, k + 1 === x.week, exPlRun(ex.pl.facts) ? exWk(k) : k + 1)).join('');
  // The form → ex.pl (every input and change); a change that alters the run drops the rehearsal's facts.
  function exPlRead(t) {
    const P = ex.pl, b = $('ex-pl');
    if (!P || !b) return;
    const v = (id) => $(id) ? $(id).value : '', r = (nm) => (b.querySelector(`input[name="${nm}"]:checked`) || {}).value, int = (id) => ($(id) ? Math.round(+$(id).value) : NaN);
    P.src = r('ex-pl-src') || 'setup';
    if (t && (t.name === 'ex-pl-src' || t.id === 'ex-pl-code')) P.srcSaid = 0;
    P.code = v('ex-pl-code');
    P.kind = r('ex-pl-kind') || 'country';
    if ($('ex-pl-home')) P.home = v('ex-pl-home');
    P.title = v('ex-pl-title');
    P.obj = v('ex-pl-obj');
    b.querySelectorAll('input[data-role]').forEach((x) => { P.names[x.getAttribute('data-role')] = x.value; });
    P.rule = r('ex-pl-rule') || 'auto';
    if ($('ex-pl-lead')) P.lead = int('ex-pl-lead');
    // (package 14, rcU4-12: a blank Start day is no day, not day 0)
    P.day = v('ex-pl-day').trim() === '' ? NaN : int('ex-pl-day');
    P.weeks = int('ex-pl-weeks');
    P.disclose = { strain: $('ex-pl-ds').checked, origin: $('ex-pl-do').checked };
    P.injects = Array.from(b.querySelectorAll('.ex-pl-inj')).map((li) => {
      const q = (nm) => li.querySelector(`[data-f="${nm}"]`);
      return exInjRead(q, li, { id: li.getAttribute('data-id'), week: Math.max(1, +q('week').value || 1) });
    });
    // (package 14, EP-2: a change by the user marks the draft changed)
    if (t) P.dirty = 1;
    // (package 14, EP-5: a Week pick and a Text edit keep the rehearsal, as they did before the package; C4R-2: so do Announced or
    // Silent, the audience and a library item, which do not change the run, and a new kind runs the rehearsal again at once)
    if (t && !/^(ex-pl-title|ex-pl-obj|ex-pl-ds|ex-pl-do)$/.test(t.id) && !t.hasAttribute('data-role') && !/^(week|text|ann|aud|lib|libkey)$/.test(t.getAttribute('data-f'))) { P.reRun = t.getAttribute('data-f') === 'kind' && (P.reRun || !!P.facts); Object.assign(P, { facts: null, found: null, msg: '', dayBad: null }); if (P.finding) exPlFind(); }
    exPlMode();
  }
  // (package 14, RA-G3R4-1, rcU4-2) The focused control stays where it stood in the sheet, whatever a redraw put above it.
  function exPlHold(fn) {
    const a = document.activeElement, sh = $('ex-sheet'), y = a && a.closest && a.closest('#ex-pl') ? a.getBoundingClientRect().top : null;
    fn();
    const e = document.activeElement;
    if (y != null && e && e.closest && e.closest('#ex-pl')) sh.scrollTop += e.getBoundingClientRect().top - y;
  }
  // Redraws the planner (or only its inject list), keeping the focus, the caret and the scroll. The whole planner is
  // redrawn with the sheet's title and stamp line, in its scenario's mode (package 11).
  function exPlRender(listOnly, probs) {
    if (ex.sheet !== 'plan') return;
    ex.plWait = null;
    const a = document.activeElement, li = a && a.closest ? a.closest('.ex-pl-inj') : null, sh = $('ex-sheet'), top = sh.scrollTop, how = $('ex-sheet-body').querySelector('.ex-how');
    const sel = !a ? '' : a.id ? '#' + a.id : li && a.hasAttribute('data-f') ? `[data-id="${li.getAttribute('data-id')}"] [data-f="${a.getAttribute('data-f')}"]`
      : a.name ? `input[name="${a.name}"][value="${a.value}"]` : a.hasAttribute('data-role') ? `[data-role="${a.getAttribute('data-role')}"]` : '';
    if (how) ex.pl.how = how.open;
    let caret = null;
    try { caret = a && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null; } catch (e) { caret = null; }
    const y = a && a.closest && a.closest('#ex-pl') ? a.getBoundingClientRect().top : null;
    if (listOnly) $('ex-pl-injs').innerHTML = ex.pl.injects.sort(exByWeek).map((x, j) => exPlInjHTML(x, j)).join('');
    else {
      $('ex-sheet-body').innerHTML = exSheetStamp('plan') + exPlannerHTML();
      exSheetHead('plan');
      exMastStamp();
    }
    // (package 14, EP-4: the form as drawn, in its new order, with a new kind's fields and the home's default filled, is read
    // again, and what follows from it checked and drawn again)
    exPlRead();
    ex.pl.probs = probs || exPlProbs();
    $('ex-pl-rev').innerHTML = exPlRevHTML();
    document.querySelectorAll('.ex-pl-inj').forEach(exPlSees);
    sh.scrollTop = top;
    let el = null;
    try { el = sel ? $('ex-sheet-body').querySelector(sel) : null; } catch (e) { el = null; }
    if (el && el !== a) {
      focusEl(el);
      if (caret) try { el.setSelectionRange(caret[0], caret[1]); } catch (e) { /* not a text field */ }
    }
    exPlMarks();
    // (package 14, RA-G3R4-1, rcU4-2: see exPlHold)
    const at = document.activeElement;
    if (y != null && at && at.closest && at.closest('#ex-pl')) sh.scrollTop += at.getBoundingClientRect().top - y;
  }
  // Package 11 (R-P): the scenario now decodes to the other engine mode (a code typed, pasted or changed): the whole
  // planner, its stamp and every mode-keyed label are redrawn in that mode. True when it redrew.
  function exPlModeRedraw() {
    if (!exPlModeMoved()) return false;
    exPlRender();
    return true;
  }
  // A change: the form is read at once. In the press that ends an edit, `change` comes between the mouse-down and the
  // mouse-up, and anything that moved then would take the press's target from under it and lose the click, so what the
  // change draws waits for the press's end (exPlPress, at the end of the press and after its click).
  function exPlChange(t) {
    const li = t.closest('.ex-pl-inj'), f = t.getAttribute('data-f');
    if (li && f) exInjChange(t, (nm) => li.querySelector(`[data-f="${nm}"]`));
    exPlRead(t);
    // (package 14, EP-4, rcU4-12: a field is checked once it is left; a row's new kind starts clean)
    const P = ex.pl, r = li && li.getAttribute('data-id');
    if (f === 'kind') for (const k in P.left) if (k.startsWith(r + ':')) delete P.left[k];
    P.left[r ? `${r}:${/^(val|step|field|lever)$/.test(f) ? 'value' : f}` : { 'ex-pl-day': 'start', 'ex-pl-weeks': 'weeks', 'ex-pl-lead': 'lead', 'ex-pl-home': 'home' }[t.id] || t.id] = 1;
    if (ex.press) ex.plWait = t; else exPlDrawn(t);
  }
  const exPlPress = () => { ex.press = false; if (ex.plWait) setTimeout(() => { const t = ex.plWait; ex.plWait = null; if (t) exPlDrawn(t); }); };
  // What a change draws: the scenario, the cell or the start rule redraw the form; the weeks or an inject's kind the inject
  // list; anything else only the lines that depend on it.
  function exPlDrawn(t) {
    if (ex.sheet !== 'plan' || !$('ex-pl')) return;
    const P = ex.pl, f = t.getAttribute('data-f'), li = t.closest('.ex-pl-inj'), id = li && li.getAttribute('data-id'), at = () => P.injects.findIndex((x) => x.id === id);
    document.querySelectorAll('.ex-pl-inj').forEach(exPlSees);
    // (package 14, EP-4: the problems are checked again at every change, so a stale one clears; EP-10: the home redraws
    // step 2; EP-5: a week sorts the list)
    P.probs = exPlProbs();
    if ((t.type === 'radio' && !f) || t.id === 'ex-pl-home') return exPlRender();
    if (exPlModeRedraw()) return;
    const was = at();
    exPlHold(() => {
      // (package 14, RI-G3R4-2: Weeks changes each row's Week list in place: a list under a press stays that list)
      if (t.id === 'ex-pl-weeks') document.querySelectorAll('.ex-pl-inj').forEach((r) => { const x = P.injects.find((y) => y.id === r.getAttribute('data-id')); r.querySelector('[data-f="week"]').innerHTML = exPlWeeks(x); });
      if (f === 'kind' || f === 'week') exPlRender(true);
      // (C4R-2: a rehearsed plan whose row took a new kind is rehearsed again once the row's new fields are drawn and read, its block
      // kept and the draft still changed)
      if (P.reRun) { P.reRun = false; const d = P.dirty; if (exPlRehearse()) { $('ex-pl-facts').innerHTML = exPlFactsHTML(); exPlRender(true); } P.dirty = d; }
      setText($('ex-pl-scen'), exPlScenText());
      $('ex-pl-rev').innerHTML = exPlRevHTML();
      // (`input` came first and dropped the rehearsal: what it drew goes now, by what is drawn)
      if (!P.facts) {
        setHidden($('ex-pl-msg'), !P.msg);
        $('ex-pl-facts').innerHTML = exPlFactsHTML();
        document.querySelectorAll('.ex-pl-inj > .ex-note').forEach((n) => n.remove());
        document.querySelectorAll('.ex-pl-inj [data-f="week"] option').forEach((o) => { o.textContent = o.value; });
      }
      // (package 14, rcU4-2: a pick that moved its row says where it went)
      if (!exPlMarks() && f === 'week' && at() !== was) exSay(xt('planner.rowMoved', { week: P.injects[at()].week, i: at() + 1, n: P.injects.length }));
    });
  }
  function exPlClick(b) {
    const P = ex.pl, id = b.id;
    if (id === 'ex-pl-rehearse') {
      // (its own redraw follows: what a change put off would only collapse the block first, and move the view)
      ex.plWait = null;
      exPlRead();
      exSay(xt('planner.rehearsing'));
      setTimeout(() => { if (ex.pl !== P) return; exPlRehearse(); exPlRender(); exSay(exPlWhy() || (P.facts ? ZX.say({ key: 'fact.window', params: { day: P.facts.start, end: P.facts.end } }, exFmt()) : '')); }, 30);
    } else if (id === 'ex-pl-find') exPlFind();
    else if (id === 'ex-pl-add') {
      exPlRead();
      let k = P.injects.length + 1;
      while (P.injects.some((x) => x.id === 'i' + k)) k++;
      P.injects.push({ id: 'i' + k, week: 1, kind: 'news', audience: 'all', announced: true, truth: 'unknown' });
      Object.assign(P, { facts: null, dirty: 1 });
      exPlRender();
      exFocusIn($('ex-sheet-body').querySelector(`[data-id="i${k}"] [data-f="kind"]`));
    } else if (b.getAttribute('data-ex') === 'inj-remove') {
      // (package 14, C4-4, RA-G3R3-1: focus goes to the row that takes its place, or the one before it, in view; Add an inject when none is left)
      const row = b.closest('.ex-pl-inj'), r = row.getAttribute('data-id'), at = [...document.querySelectorAll('.ex-pl-inj')].indexOf(row);
      row.closest('li').remove();
      for (const k in P.left) if (k.startsWith(r + ':')) delete P.left[k];
      exPlRead(b);
      exPlRender();
      const rows = document.querySelectorAll('.ex-pl-inj'), nx = rows[at] || rows[at - 1];
      exFocusIn(nx ? nx.querySelector('[data-ex="inj-remove"]') : $('ex-pl-add'));
      exSay(xt('planner.injRemoved', { i: at + 1 }));   // (RA-G5R0-10: a screen reader hears that the row went)
    } else if (b.hasAttribute('data-seed')) {
      const x = (P.found || []).find((y) => String(y.seed) === b.getAttribute('data-seed'));
      if (!x) return;
      Object.assign(P, { src: 'code', scen: x.scenario, code: x.scenario.code, facts: x.facts, found: null, dirty: 1 });
      // (package 11: the found seed's scenario is the planner's, in its own mode)
      exPlMode();
      exPlRender();
      // (package 14, EP-13: the view stays on step 4, and the scenario now used is said)
      exFocusIn($('ex-pl-rehearse'));
      exSay(exPlScenText());
    } else if (b.hasAttribute('data-go')) exFocusIn(exPlEl(P.sh[+b.getAttribute('data-go')].f));
    // (package 14, rcU4-4: a plan on a pasted code or a found seed now uses New outbreak, and says so)
    else if (id === 'ex-pl-setup') { if (P.src !== 'setup') P.srcSaid = 1; P.src = 'setup'; ex.plBack = 1; exCloseSheet(false); openSetup($('btn-setup')); }
    else if (id === 'ex-pl-copy' || id === 'ex-pl-start' || id === 'ex-pl-save') {
      exPlRead();
      const sure = exArmedOn(b);
      const go = () => {
        const was = P.dirty, plan = exPlRehearse();
        exPlRender();
        if (!plan) { exSay(exPlWhy()); return; }
        if (id === 'ex-pl-start') {
          // (package 14, EP-6: the rehearsal run here warned: the block stands above Start, and Start asks, once; the press a running
          // exercise takes is this same press)
          const Wn = P.facts.warnings, c = $('ex-pl-start'), f = exFmt();
          if (!sure && (Wn.length || ex.lock)) {
            const ask = xt(Wn.length ? 'planner.startAnyway' : 'fac.armed');
            exFocusIn(c);
            exTwo(c, ask, go);
            P.dirty = was;   // (U4R-1: the question is no rehearsal the room asked for, so × still asks over a changed plan)
            if (Wn.length) exSay([xt('warn.heading') + ':'].concat(Wn.map((w) => ZX.say(w, f) + (w.fix ? ' ' + ZX.say(w.fix, f) : '')), ask).join(' '));
            return;
          }
          const why = exBegin(plan);
          if (why) { P.msg = xt(why); exPlRender(); exSay(P.msg); }
          return;
        }
        let rec, text = '';
        try { rec = ZX.newRecord(plan, ex.A, world, exMeta()); text = ZX.encode(rec, ex.A.cadence); } catch (e) { P.msg = xt('refuse.planSize'); exPlRender(); return; }
        // (package 14, EP-9: Save plan writes the copied text to a file; Copy says "Copied." on its button for a moment)
        // (rcU4-10, C4-3: the words also stand beside the buttons)
        if (id === 'ex-pl-save') { if (exSaveFile(`zed-atlas-plan-${ZX.planHash(rec)}.txt`, text, 'text/plain;charset=utf-8')) { exSay(xt('out.saveHint')); exPlHint(xt('out.saveHint'), 8000); } return; }
        exClip(text, () => { exShowText($('ex-pl-rt'), text); exPlHint(xt('status.selected')); }, exFlash($('ex-pl-copy')));
      };
      if (sure) exTwo(b, '', go); else go();
    }
  }
  // "Find a scenario" (plan section 3.11): seeds s, s+1, … of the same strain and origin, one rehearsal per task, with Stop.
  function exPlFind() {
    const P = ex.pl, n = ZX.LIMITS.findSeeds;
    if (P.finding) { P.fk++; P.finding = false; exPlRender(); return; }
    exPlRead();
    // (package 14, EP-10: an outbreak that begins in the home never reaches it: Find says so, at the home)
    const sc = exPlScen(), hm = sc && P.kind === 'country' && P.home === sc.pz && [{ m: xt('planner.homeOrigin'), f: { f: 'home' } }];
    Object.assign(P, { shown: 1, msg: '', dirty: 0, probs: hm || exPlProbs() });
    if (P.probs.length) { exPlRender(0, hm); exSay(P.probs[0].m); return; }
    // (package 14, EP-13: the current seed is left out)
    const r = exPlanFrom(exPlInput(0)), cur = sc.seed, it = ZX.findScenario(ex.A, world, r.plan, P.hooks ? { hooks: P.hooks } : undefined), tok = ++P.fk;
    let k = 0;
    Object.assign(P, { finding: true, found: [], facts: null });
    exPlRender();
    const tick = () => {
      if (tok !== P.fk || ex.pl !== P || ex.sheet !== 'plan') return;
      let x;
      try { x = it.next(); } catch (e) { x = { done: true }; }
      if (x.done) { P.finding = false; exPlRender(); exSay(P.found.length ? xt('planner.findPick', { seed: seedStr(P.found[0].seed) }) : xt('planner.findNone', { n })); return; }
      k++;
      if (x.value.ok && x.value.seed !== cur) P.found.push(x.value);
      setText($('ex-pl-findst'), xt('planner.finding', { seed: seedStr(x.value.seed), k, n }));
      if (x.value.ok) $('ex-pl-found').innerHTML = exPlFoundHTML();
      yieldTask(tick);
    };
    yieldTask(tick);
  }

  // (package 14, EP-7) Under a planned inject, what the room will see (its figures, from the run, as "…"), or for a silent
  // one what Silent does.
  function exSees(x) {
    const i = world.indexOf(x.key), k = { leak: 'inj.leak.field', silence: 'inj.silence.none', import: 'inj.import', coverup: 'inj.coverup.neutral' }[x.kind], own = String(x.text || '').trim() ? x.text : '';
    return `<p class="ex-help ex-sees">${x.announced === false ? exT('planner.silentHelp') : exT('planner.sees', { line: (k ? xt(k, { country: i < 0 ? '…' : nameIn(i), Country: i < 0 ? '…' : nameStart(i), fig: '…' }) : own || exSeesRun(x, i < 0 ? '…' : nameStart(i))) || '…' })}</p>`;
  }
  // (package 14, EP-7) An order or a world posture with no Text: the dispatch the run gives it. A posture's "raised" or "lowered" and
  // its "nothing" follow the lever's level at that point of the plan: the scenario's, then the postures before it.
  function exSeesRun(x, Country) {
    const [a, b] = String(x.value || '').split(':');
    if (x.kind === 'order') return xt(({ 'air:closed': 'sees.air.closed', 'air:open': 'sees.air.open', 'air:auto': 'sees.air.auto', 'border:closed': 'sees.border.closed', 'border:open': 'sees.border.open', 'border:auto': 'sees.border.auto' })[x.value] || '', { Country });
    const m = x.kind === 'posture' ? exMetaOf(a) : null, sc = m && exPlScen();
    if (!sc) return '';
    let was = sc.params[a];
    for (const y of ex.pl.injects) { if (y === x) break; const [c, d] = String(y.value || '').split(':'); if (y.kind === 'posture' && c === a) was = +d; }
    const v = +b, level = fmtParam(m, v);
    if (v === was) return xt('sees.same');
    if (a === 'travelPolicy') return xt('sees.policy', { level });
    if (a === 'cordons') return v ? xt('sees.cordons', { level }) : xt('sees.cordonsOff');
    if (a === 'orders') return xt('sees.orders', { level });
    return xt(v > was ? 'sees.raised' : 'sees.lowered', { lever: m.label, level });
  }
  function exPlSees(t) {
    const li = t.closest('.ex-pl-inj'), p = li && li.querySelector('.ex-sees'), x = p && ex.pl.injects.find((y) => y.id === li.getAttribute('data-id'));
    if (x) p.outerHTML = exSees(x);
  }
  // (package 14, EP-4) A problem's field in the form.
  function exPlEl(w) {
    const b = $('ex-pl'), li = w && w.f === 'inject' && b.querySelectorAll('.ex-pl-inj')[w.i], q = (n) => li.querySelector(`[data-f="${n}"]`);
    return !w ? null : li ? q(w.part === 'value' ? 'val' : w.part) || q('step') || q('kind') : b.querySelector(w.f === 'team' ? '[data-role]' : '#ex-pl-' + ({ objectives: 'obj', start: 'day', scenario: 'code', inject: 'add' }[w.f] || w.f));
  }
  // (package 14, EP-4) Each problem marked where it is (aria-invalid, its message under the field, which it describes), the
  // first beside Rehearse, every one in step 7 as a link to its field; before a first Rehearse, Copy or Start only an
  // inject outside the exercise (EP-12).
  function exPlMarks() {
    // (package 14, EP-4, rcU4-12: and a field that has been left)
    const P = ex.pl, b = $('ex-pl'), was = (P.sh || []).map((p) => p.m), left = (w) => w && P.left[w.f === 'inject' ? `${(P.injects[w.i] || {}).id}:${w.part}` : w.f];
    const sh = (P.sh = (P.probs || []).filter((p) => P.shown || p.stays || (p.f && p.f.part === 'week') || left(p.f))), r = $('ex-pl-rmsg');
    if (!b) return false;
    // (a fixed field keeps no old message in its description; a field's own description stays, its messages added)
    const ds = (e, id) => { const v = (e.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && !x.startsWith('ex-err')).concat(id || []); if (v.length) e.setAttribute('aria-describedby', v.join(' ')); else e.removeAttribute('aria-describedby'); };
    b.querySelectorAll('[aria-invalid], [aria-describedby*="ex-err"], .ex-err').forEach((e) => (e.className === 'ex-err' ? e.remove() : (e.removeAttribute('aria-invalid'), ds(e))));
    sh.forEach((p, k) => {
      const e = exPlEl(p.f);
      if (e) { e.setAttribute('aria-invalid', 'true'); ds(e, 'ex-err' + k); (e.closest('.ex-field') || e).insertAdjacentHTML('afterend', `<p id="ex-err${k}" class="ex-err">${esc(p.m)}</p>`); }
    });
    // a problem that a change brings is said (Rehearse, Copy and Start then say their own words; a press that armed its button has,
    // and what it held back is said after, RI-G3R5-1)
    const held = P.held || [], nw = sh.map((p) => p.m).filter((m) => !was.includes(m) || held.includes(m));
    if (ex.armed) P.held = nw;
    else { P.held = []; if (nw.length) exSay(held.length ? nw.join(' ') : nw[0]); }
    setText(r, sh.length ? sh[0].m : '');
    r.hidden = !sh.length;
    $('ex-pl-errs').innerHTML = sh.map((p, k) => `<li><button type="button" class="link" data-go="${k}">${esc(p.m)}</button></li>`).join('');
    return nw.length > 0;
  }

  // inject: a live inject (D10); its truth flag folded under "Facilitator details", unknown by default
  function exInjectHTML() {
    const kinds = ZX.INJECTS.filter((d) => !d.cell || d.cell === exCell().kind);
    return '<form id="ex-i-form" class="ex-form" novalidate>' + exFld(xt('planner.injKind'), '<select id="ex-i-kind">' +
      kinds.map((d) => exOpt(d.kind, false, xt(d.labelKey))).join('') + '</select>') +
      `<div id="ex-i-fields">${exInjFieldsHTML(kinds[0].kind)}</div>${exInjMetaHTML({}, false)}` +
      `<p id="ex-i-why" class="ex-why" hidden></p><div class="actions">${exP('ex-i-issue', 'sheet.issue')}</div></form>`;
  }
  // An inject's audience, announced or silent, and truth flag: the live form's (ids, the flag folded) or a planner row's.
  function exInjMetaHTML(x, row) {
    const A = (nm) => (row ? `data-f="${nm}"` : `id="ex-i-${nm}"`), P = ex.pl, roles = row ? ZX.ROLES[P.kind] : exRoles();
    const truth = exFld(xt('planner.injTruth'), `<select ${A('truth')}>` +
      ['unknown', 'true', 'false'].map((v) => { const k = 'truth.' + v; return exOpt(v, v === (x.truth || 'unknown'), xt(k)); }).join('') + '</select>');
    // (package 14, rcU4-5: a row keeps an audience of the other cell, flagged by exPlRowWhy)
    const kept = row && x.audience && x.audience !== 'all' && !roles.includes(x.audience) ? exOpt(x.audience, true, P.names[x.audience] || exRoleLabel(x.audience)) : '';
    return exFld(xt('planner.injAudience'), `<select ${A('aud')}>${exOpt('all', false, xt('audience.all'))}` +
      roles.map((r) => exOpt(r, x.audience === r, row ? P.names[r] || exRoleLabel(r) : exTeam(r))).join('') + kept + '</select>') + '<div class="ex-radios">' +
      [['1', 'planner.injAnnounced'], ['0', 'planner.injSilent']].map(([v, k]) => exChk(`type="radio" name="${row ? 'ex-pl-ann-' + x.id : 'ex-i-ann'}" data-f="ann" value="${v}"`,
        (x.announced === false) === (v === '0'), xt(k))).join('') + '</div>' +
      // (package 14, EP-7: a planned inject's truth flag only where it applies, then what the room will see)
      (row ? (/^(import|posture)$/.test(x.kind) ? '' : truth) + exSees(x) : `<details class="ex-details"><summary>${exT('fac.details')}</summary>${truth}</details>`);
  }
  function exStepOpts(key, cur) {
    const m = exMetaOf(key);
    if (cur === undefined) cur = sim ? sim.params[key] : null;
    return m ? m.steps.map((v) => exOpt(v, v === cur, fmtParam(m, v))).join('') : '';
  }
  // The fields of an inject kind: the live form's (ids ex-i-*) or, given a planner row x, that row's (data-f, its values).
  function exInjFieldsHTML(kind, x) {
    const d = exInj(kind), row = !!x, home = row ? (ex.pl.kind === 'country' ? ex.pl.home : null) : exHome(), A = (nm) => (row ? `data-f="${nm}"` : `id="ex-i-${nm}"`);
    const F = (key, inner) => exFld(xt(key), inner), sel = (nm, inner) => `<select ${A(nm)}>${inner}</select>`;
    x = x || {};
    if (!d) return '';
    let h = `<p class="ex-help">${exT(d.helpKey)}</p>`;
    if (kind === 'news') {
      // (package 14, rcU4-3: a row's library item survives a redraw, and its Country list shows only with an item that names a country;
      // a key the row holds without one is kept. EP-11: that list starts empty, and an item waiting for a country takes the home)
      const L = row ? exLibOf(x) : null, on = !!L && L.country, k = x.key || home || '';
      if (on && !x.key && !x.text && k) x.text = xt(L.textKey, { country: nameIn(world.indexOf(k)) });
      h += F('planner.injLibrary', sel('lib', `<option value=""></option>${ZX.NEWS_LIBRARY.map((y) => exOpt(y.id, y === L, xt(y.textKey, { country: '…' }))).join('')}`));
      h += exFld(xt('planner.injTarget'), sel('libkey', exCountryOpts(k, null, row ? xt('planner.choose') : undefined)), ` ${A('libkey-row')}${on ? '' : ' hidden'}${x.key && !on ? ` data-keep="${esc(x.key)}"` : ''}`);
      return h + F('planner.injText', `<textarea ${A('text')} rows="3" maxlength="${ZX.LIMITS.text}">${esc(x.text || '')}</textarea>`);
    }
    // (package 14, EP-11: "Choose a country" first, and checked; Imported cases and Silence spotlight start at the home)
    if (kind !== 'posture') h += F('planner.injTarget', sel('key', exCountryOpts(x.key || (/^(import|silence)$/.test(kind) && home) || '', kind === 'order' ? home : null, xt('planner.choose'))));
    const [p, q] = String(x.value || '').split(':');
    if (kind === 'order') {
      h += F('planner.injField', sel('field', [['air', 'field.air'], ['border', 'field.border']].map(([v, k]) => exOpt(v, v === p, xt(k))).join('')));
      h += F('planner.injValue', sel('val', ['closed', 'open', 'auto'].map((v) => { const k = 'val.' + v; return exOpt(v, v === q, xt(k)); }).join('')));
    } else if (kind === 'posture') {
      // (package 14, EP-3: a value left by another kind names no lever: the first lever, its setting filled at once with the
      // scenario's level, under a label of its own)
      const ok = ex.A.responseKeys.includes(p), lv = ok ? p : ex.A.responseKeys[0], sc = row && exPlScen();
      h += F('planner.injLever', sel('lever', ex.A.responseKeys.map((k) => exOpt(k, k === lv, exMetaOf(k) ? exMetaOf(k).label : k)).join(''))) +
        F('planner.injSetting', sel('step', exStepOpts(lv, ok && q ? +q : sc ? sc.params[lv] : undefined)));
    } else if (kind === 'import') {
      // (package 14, EP-4: 0 or blank stays as typed, to be marked and refused; 20 only for a new row)
      h += F('planner.injPeople', `<input ${A('n')} type="number" min="1" max="${ZX.LIMITS.importMax}" step="1" value="${x.n == null ? 20 : esc(String(x.n))}">`);
      h += F('planner.injSource', sel('src', exCountryOpts(x.src || '', null, true)));
    }
    // An order or a world posture may carry the room's line (the engine's dispatch shows either way).
    if (kind === 'order' || kind === 'posture') h += F('planner.injText', `<textarea ${A('text')} rows="2" maxlength="${ZX.LIMITS.text}">${esc(x.text || '')}</textarea>`) + `<p class="ex-help">${exT('planner.textHelp')}</p>`;
    return h;
  }
  // The news library fills the text (and its truth flag); a lever's settings follow the lever.
  function exInjChange(t, q) {
    const nm = t.id ? t.id.slice(5) : t.getAttribute('data-f');
    if (nm === 'lib' || nm === 'libkey') {
      const L = ZX.NEWS_LIBRARY.find((y) => y.id === q('lib').value), k = q('libkey').value;
      if (nm === 'lib') setHidden(q('libkey-row'), !(L && L.country));
      // (package 14, EP-11: an item that names a country waits for one)
      if (L) { q('text').value = L.country && !k ? '' : xt(L.textKey, { country: k ? nameIn(world.indexOf(k)) : '' }); if (nm === 'lib') q('truth').value = L.truth; }
      return true;
    }
    if (nm === 'lever') { const sc = !t.id && exPlScen(); q('step').innerHTML = exStepOpts(t.value, sc ? sc.params[t.value] : undefined); return true; }
    return false;
  }
  // An inject from a form: q(name) finds its fields, `scope` its announced radios.
  function exInjRead(q, scope, x) {
    const v = (nm) => (q(nm) ? q(nm).value : undefined), kind = (x.kind = v('kind'));
    Object.assign(x, { audience: v('aud') || 'all', announced: (scope.querySelector('input[data-f="ann"]:checked') || {}).value !== '0', truth: v('truth') || 'unknown' });
    if (q('text')) x.text = v('text');
    if (kind === 'news') {
      const kr = q('libkey-row'), keep = kr && kr.getAttribute('data-keep');
      if (kr && !kr.hidden && v('libkey')) x.key = v('libkey'); else if (kr && kr.hidden && keep) x.key = keep;
      // (package 14, rcU4-3: a planner row remembers its library item; newPlan takes no such field, so no plan holds it)
      if (x.id && v('lib')) x.lib = v('lib');
    } else if (kind !== 'posture') x.key = v('key');
    if (kind === 'order') x.value = v('field') + ':' + v('val');
    else if (kind === 'posture') x.value = v('lever') + ':' + v('step');
    else if (kind === 'import') { if (q('n')) x.n = x.id && v('n') === '' ? '' : Math.round(+v('n')); if (v('src')) x.src = v('src'); }
    return x;
  }
  function exIssueLive() {
    if (!ex.S || !exAt()) return;
    const spec = exInjRead((nm) => $('ex-i-' + nm), $('ex-i-form'), {});
    let a = null;
    try { a = ex.S.issueLive(spec); } catch (e) { exHalt(e); return; }
    if (a && a.error) { const w = xt(a.error.reasonKey); setText($('ex-i-why'), w); setHidden($('ex-i-why'), false); exSay(w); return; }
    ex.notice = '';
    exSave();
    exFacNoteOf(a);
    exCloseSheet(true);
    exRefresh();
    exSay(xt('status.issued'));
  }

  // truth: Truth now (two presses, stamped): the home, its neighbours and partners, who denies, the scheduled injects
  function exTruthHTML() {
    const A = ex.A, S = ex.S, home = exHome(), f = exFmt();
    const line = (key) => {
      // (package 14, ER-17: each country once, its fields labelled: "First infection: not yet")
      const t = A.truth(S.sim, S.obs, key);
      return `<li><strong>${esc(nameOf(world.indexOf(key)))}</strong> <span data-ex-fmt>${esc([xt('tn.status', { status: exFmt().status(t.status) }), xt('tn.active', { n: fmtCount(t.act) }),
        xt('tn.victims', { n: fmtCount(t.victims) }), xt('tn.dead', { n: fmtCount(t.dead) }), t.firstDay >= 0 ? xt('tn.first', { day: t.firstDay }) : xt('tn.firstNot'),
        t.detectDay >= 0 ? xt('tn.detect', { day: t.detectDay }) : xt('tn.detectNot'), t.denying ? xt('tn.plannedDay', { day: t.plannedDay }) : xt('tn.notDenying')].join(' · '))}</span></li>`;
    };
    let h = '';
    if (home) {
      h += exCard(xt('tn.home'), exList(line(home))) + exCard(xt('tn.neighbours'), exList([...new Set(A.partners(world, home).map((p) => p.key))].filter((k) => k !== home).slice(0, 12).map(line).join('')));
    }
    const den = A.denying(S.sim);
    h += exCard(xt('tn.denying'), `<p>${esc(den.length ? den.map((k) => nameOf(world.indexOf(k))).join(', ') : xt('tn.none'))}</p>`);
    const issued = exIssued(), left = exPlan().injects.filter((x) => !issued.has(x.id));
    h += exCard(xt('tn.injects'), exList(left.length ? left.map((x) => {
      const c = A.check(S.sim, S.obs, x, { cell: exCell() });
      return `<li>${esc(exInjLine(x))}: ${esc(c.ok ? xt('tn.ok') : ZX.say({ key: c.reasonKey, params: { key: x.key } }, f))}</li>`;
    }).join('') : `<li>${exT('tn.none')}</li>`));
    return h;
  }
  // A scheduled inject's line for the facilitator's views: week, kind, target and text.
  function exInjLine(x) {
    const d = exInj(x.kind), parts = [xt('inj.scheduled', { week: x.week }), d ? xt(d.labelKey) : x.kind];
    if (x.key) parts.push(nameOf(world.indexOf(x.key)));
    if (x.kind === 'order' && x.value) {
      const [fl, v] = String(x.value).split(':'), a = 'field.' + fl, b = 'val.' + v, Cn = x.key ? nameStart(world.indexOf(x.key)) : '';
      parts.push(v === 'closed' ? xt(fl === 'air' ? 'inj.order.closedAir' : 'inj.order.closedBorder', { Country: Cn }) : xt(a) + ': ' + xt(b));
    }
    if (x.kind === 'posture' && x.value) { const [k, v] = String(x.value).split(':'), m = exMetaOf(k); parts.push(m ? `${m.label} ${fmtParam(m, +v)}` : x.value); }
    if (x.kind === 'import') parts.push((x.n === '' ? '…' : fmtCount(x.n)) + (x.src ? ' · ' + nameOf(world.indexOf(x.src)) : ''));
    if (x.text) parts.push(x.text);
    return parts.join(' · ');
  }
  // The ids of the scheduled injects issued so far.
  function exIssued() { const o = new Set(); for (const tn of ex.rec.session.turns) for (const a of tn.acts) if (a.t === 'inject' && a.id) o.add(a.id); return o; }
  // runsheet: the plan, the rehearsal facts and every scheduled inject, this week's first, each with Issue
  function exRunsheetHTML() {
    const p = exPlan(), S = ex.S, at = exAt(), due = S.due(), dueIds = new Set(due.map((d) => d.id)), issued = exIssued();
    if (!ex.facts) { try { ex.facts = ZX.rehearse(ex.A, world, p); } catch (e) { ex.facts = null; } }
    const item = (x, btn) => `<li class="ex-item"><span>${esc(exInjLine(x))}</span><span class="ex-note">${esc([x.audience === 'all' ? xt('audience.all') : exTeam(x.audience),
      xt(x.announced ? 'planner.injAnnounced' : 'planner.injSilent'), xt('runsheet.truthNote', { flag: exTruthLabel(x.truth) })].join(' · '))}</span>` +
      (btn ? `<button type="button" data-issue="${esc(x.id)}">${exT('sheet.issue')}</button>` : '') + '</li>';
    const now = p.injects.filter((x) => dueIds.has(x.id)), later = p.injects.filter((x) => !dueIds.has(x.id) && !issued.has(x.id));
    return `<p>${exT('planner.summary', { title: p.title, cell: exCellText(exHome()), weeks: p.weeks, day: p.start.day })}</p>` +
      exCard(xt('runsheet.facts'), exFactsHTML(ex.facts)) +
      exCard(xt('runsheet.due'), exList(now.length ? now.map((x) => item(x, at)).join('') : `<li>${exT('fac.injNone')}</li>`)) +
      exCard(xt('runsheet.later'), exList(later.length ? later.map((x) => item(x, false)).join('') : `<li>${exT('tn.none')}</li>`)) +
      `<p class="ex-note">${exT('card.blank')} ${exT('card.browser')}</p>`;
  }
  function exTruthLabel(v) { const k = 'truth.' + (v || 'unknown'); return xt(k); }
  // The rehearsal's facts (plan section 3.11), as the run sheet and the planner show them.
  function exFactsHTML(F, noW) {
    if (!F) return '';
    const f = exFmt(), L = [];
    if (F.start >= 0 && !F.refused.length) L.push(xt('fact.window', { day: F.start, end: F.end }));
    L.push(F.firstReport >= 0 ? xt('fact.firstReport', { day: F.firstReport }) : xt('fact.noReport', { day: F.lastDay }));
    const h = F.home;
    if (h) {
      if (h.first >= 0) L.push(xt('fact.homeFirst', { country: f.name(h.key), day: h.first }));
      else L.push(xt('fact.homeNever', { Country: f.nameStart(h.key), day: F.lastDay }));
      if (h.detect >= 0) L.push(xt('fact.homeDetect', { day: h.detect }));
      if (h.announce >= 0) L.push(xt('fact.homeAnnounce', { day: h.announce }));
      if (h.fall >= 0) L.push(xt('fact.homeFall', { day: h.fall }));
    }
    L.push(F.outcome ? xt('fact.outcome', { day: F.outcome.day }) : xt('fact.noOutcome', { day: F.lastDay }));
    if (!noW) for (const w of F.refused.concat(F.warnings)) L.push(ZX.say(w, f));
    return `<ul class="ex-list">${L.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  }
  // reveal: the truth beside what the room saw, on the end day (obs.reveal)
  function exRevealHTML() {
    const r = fogCall((o) => ex.A.reveal(ex.S.sim, o), null), p = exPlan(), f = exFmt(), c = (x) => fmtCount(Math.round(x)); // (the adapter's: in disease mode its figures leave the facilitator's imports out)
    if (!r) return '';
    const li = (s) => `<li>${esc(s)}</li>`, sec = (h, body) => exCard(h, exList(body)), big = (h, line, body) => exCard(h, `<ul class="ex-list ex-rv-big">${li(line)}</ul>${exList(body)}`);
    // (package 11: no country falls in pathogen mode, so no line on fallen countries)
    // (package 14, ER-8: the actions first, then the large reported-against-true pair of the world and the home, rcU5-1: each
    // line first in its card, under the card's head, the cards side by side where the sheet has room; ER-17: "1 true victim")
    const home = exHome(), o = home && ex.A.official(ex.S.sim, ex.S.obs, home, r.day), t = home && ex.A.truth(ex.S.sim, ex.S.obs, home), one = t && Math.round(t.victims) === 1;
    let h = `<div class="actions">${exB('ex-rv-map', fog.trueMap ? 'rv.hideMap' : 'rv.trueMap')}${exP('ex-rv-aar', 'rv.openAar')}</div><div class="ex-rv-pair">` +
      big(xt('rv.world'), xt('rv.cases', { rep: c(r.world.cases[0]), tru: c(r.world.cases[1]) }), li(xt('rv.dead', { rep: c(r.world.deaths[0]), tru: c(r.world.deaths[1]) })) + (exPg() ? '' : li(xt('rv.fallen', { rep: c(r.world.fallen[0]), tru: c(r.world.fallen[1]) }))));
    if (home) h += big(xt('rv.home', { Country: f.nameStart(home) }), o.asOf >= 0 ? xt(one ? 'rv.homeCases1' : 'rv.homeCases', { rep: c(o.cases), day: o.asOf, tru: c(t.victims) }) : xt(one ? 'rv.homeCasesNone1' : 'rv.homeCasesNone', { tru: c(t.victims) }),
      li(xt('rv.homeActive', { rep: c(o.active), tru: c(t.act) })) + li(xt('rv.homeStatus', { rep: f.ostatus(o.status), tru: f.status(t.status) })));
    h += '</div>';
    if (r.gaps.length) h += sec(xt('rv.gaps'), r.gaps.map((g) => li(xt('rv.gap', { Country: f.nameStart(g.key), rep: c(g.cases), tru: c(g.victims) }))).join(''));
    if (r.coverups.length) h += sec(xt('rv.coverups'), r.coverups.slice(0, 5).map((g) => li(xt('rv.coverup', { Country: f.nameStart(g.key), n: g.days }))).join(''));
    h += sec(xt('rv.silent', { n: r.silent.count, v: c(r.silent.victims) }), (exPg() ? '' : li(xt('rv.frozen', { n: r.frozen.count }))) +
      li(xt('rv.strain', { strain: strainName(p.scenario.params) })) + li(xt('rv.origin', { country: f.name(p.scenario.pz) })));
    return h;
  }

  // ---- the after-action report (plan section 3.12): ZExercise.aar on the record, the exercise run and its replays. The baseline
  // (none of the decisions, the injects kept) starts at the reveal; leave-one-out, the continuation and the comparison run
  // on demand, one at a time; every replay is stepped in slices (runSliced's pattern, no worker).
  let exAarN = 0;
  function exAarStart() {
    ex.aar = { tok: ++exAarN, base: null, loo: new Map(), next: null, cmp: null, recs: [], busy: '', msg: '' };
    exRun(ZX.replayer(ex.A, world, ex.rec, { skip: ZX.SKIP_BASELINE }), 'base', (r) => { ex.aar.base = r.result(); });
  }
  // r.step(days) → done; then done(r), and the open report (or comparison) is drawn again. Leaving stops it.
  function exRun(r, what, done) {
    const A = ex.aar, tok = A.tok;
    A.busy = what;
    const tick = () => {
      if (!ex.aar || ex.aar.tok !== tok) return;
      if (!exSlice(r)) { yieldTask(tick); return; }
      A.busy = '';
      done(r);
      if (ex.sheet === 'report' || ex.sheet === 'compare') exSheetRender(true);
      if (ex.sheet === 'report' && focusLost()) exAarFocus(what);
      // (package 14, C5-4: the button's gone and the focus on the sheet's title, so the answer is said)
      if (ex.sheet === 'report' && what === 'loo') { const w = exLooText(); if (w) exSay(w); }
    };
    yieldTask(tick);
  }
  // After an on-demand run the button that started it is disabled or gone: its result takes the focus, brought into view
  // (a leave-one-out's line under its decision; the continuation's section heading).
  function exAarFocus(what) {
    const body = $('ex-sheet-body'), want = what === 'loo' && (exLooText() || null);
    // (package 14, ER-12: the continuation and the comparison come in from their section's top, so their content shows)
    const el = what === 'loo' ? [...body.querySelectorAll('.ex-aar-decisions p')].find((p) => p.textContent === want) : body.querySelector(`.ex-aar-${what} h3`);
    if (!el) return;
    el.tabIndex = -1;
    focusEl(el);
    try { (want ? el : el.parentNode).scrollIntoView({ block: want ? 'nearest' : 'start' }); } catch (e) { /* ignore */ }
  }
  function exLooText() {
    const home = exHome(), f = exFmt(), d = exAarReport().decisions.find((x) => x.seq === ex.aar.looSeq);
    const q = d && d.loo ? { country: home ? f.name(home) : '', v: f.count(d.loo.v), day: d.loo.day, w: f.count(d.loo.w) } : null;
    return q ? (home ? xt('aar.dec.loo', q) : xt('aar.dec.looWorld', q)) : '';
  }
  function exAarReport() {
    const A = ex.aar;
    return ZX.aar({ adapter: ex.A, world, record: ex.rec, exercise: ex.S.result(), baseline: A.base, loo: [...A.loo].map(([seq, result]) => ({ seq, result })),
      next: A.next, compare: A.cmp, checkFailed: ex.check && !ex.check.ok ? ex.check.week : null });
  }
  function exOpenAar(opener) {
    if (!ex.S || !exRevealed()) return;
    if (exPh() === 'reveal') { ex.S.setPhase('review'); exSave(); exRender(); }
    if (!ex.aar) exAarStart();
    exOpenSheet('report', opener);
  }
  // report: Copy, Save (top-level pages only) and the print hint; the on-demand sections; the report; Leave
  function exReportHTML() {
    if (!ex.aar) exAarStart();
    const A = ex.aar, rep = exAarReport(), f = exFmt(), top = window.self === window.top, dis = A.busy ? ' disabled' : '', B = exB;
    const loo = rep.decisions.filter((d) => d.effect === 'engine' && !A.loo.has(d.seq));
    // (package 12, G-top: at top level also "Print / Save as PDF" beside the print hint, and after a Save the hint that a
    // blocked download leaves no file, K20; neither is in the viewer, where Save is hidden and print() does nothing)
    return `<div class="ex-aar-ctl"><div class="actions">${B('ex-aar-copy', 'out.copyReport')}${B('ex-aar-rec', 'out.copyRecord')}` +
      (top ? B('ex-aar-save', 'out.saveReport') + B('ex-aar-saverec', 'out.saveRecord') + B('ex-aar-print', 'out.print') + '</div>' : `</div><p class="ex-note">${exT('status.saveBlocked')}</p>`) +
      `<p class="ex-note">${exT('out.printHint')}</p>` + (top ? `<p id="ex-save-hint" class="ex-note"${A.saveHint ? '' : ' hidden'}>${exT('out.saveHint')}</p>` : '') +
      `<textarea id="ex-aar-rt" class="ex-rec" rows="6" readonly hidden aria-label="${exT('sheet.report')}"></textarea>` +
      `<div class="actions">${A.next ? '' : B('ex-aar-next', 'aar.next.button', dis)}${B('ex-aar-cmp', 'sheet.compare', dis)}</div></div>` +
      // (package 14, ER-12: each leave-one-out button at the end of the decision it examines, whose first line carries its
      // data-seq; its answer then shows there)
      loo.reduce((h, d) => {
        const i = h.indexOf(`<p data-seq="${d.seq}"`), j = i + 9 + h.slice(i + 9).search(/<p data-seq|<\/section/);
        return i < 0 ? h : h.slice(0, i + 2) + ` id="ex-seq${d.seq}"` + h.slice(i + 2, j) + `<button type="button" data-loo="${d.seq}" aria-describedby="ex-seq${d.seq}"${dis}>${exT('aar.dec.looRun')}</button>` + h.slice(j);
      }, ZX.aarHTML(rep, f)) + `<div class="actions">${B('ex-aar-leave', 'fac.leave')}</div>`;
  }
  // compare: up to 6 other cells' records of the same plan, each verified here by a replay (plan section 3.13, D24)
  function exCompareHTML() {
    const A = ex.aar;
    return `<ol class="ex-list">${A.recs.map((r) => `<li class="ex-masked">${exT('record.pastedRecord', { title: r.plan.title, week: exLastWeek(r) })}</li>`).join('')}</ol>` +
      // (package 14, ER-13: a field for another cell's record and "Add record")
      (A.recs.length < 6 ? exPasteBox(6, xt('aar.cmp.paste')) +
        `<div class="actions">${exB('ex-cmp-add', 'aar.cmp.add')}</div>` : '') +
      // (package 14, rcU5-6: why Compare waits, said beside it)
      `<p id="ex-paste-msg" class="ex-why"${A.msg ? '' : ' hidden'}>${esc(A.msg)}</p>${A.recs.length ? '' : `<p id="ex-cmp-first" class="ex-note">${exT('aar.cmp.first')}</p>`}` +
      `<div class="actions">${exP('ex-cmp-go', 'sheet.compare', (A.recs.length ? '' : ' aria-describedby="ex-cmp-first"') + (A.recs.length && !A.busy ? '' : ' disabled'))}${exB('ex-cmp-back', 'sheet.report')}</div>`;
  }
  function exCmpAdd() {
    const A = ex.aar, ta = $('ex-paste'), none = !ta || !ta.value.trim(), d = none ? { error: { key: 'record.empty' } } : ZX.decode(ta.value, { adapter: ex.A, world });
    // (package 14: ER-13, a plan is refused as one; C5-6, this sheet's own line for nothing pasted; C5-5, a record already
    // here, this session's own included, adds nothing but a second column)
    const again = !d.error && [ex.rec].concat(A.recs).some((x) => ZX.encode(x) === ZX.encode(d.record));
    A.msg = none ? xt('aar.cmp.empty') : d.error ? exRefusal(ta ? ta.value : '', d) : again ? xt('aar.cmp.again') : exIsPlan(d.record) ? xt('aar.cmp.plan') : ZX.planHash(d.record) !== ZX.planHash(ex.rec) ? xt('aar.cmp.otherPlan') : !d.record.session.summary ? xt('aar.cmp.notEnded') : '';
    if (!A.msg) A.recs.push(d.record);
    exSheetRender(true);
    exSay(A.msg || xt('record.pastedRecord', { title: d.record.plan.title, week: d.record.session.turns.length }));
    focusEl($('ex-paste') || $('ex-cmp-go'));
  }
  function exCmpGo() {
    const A = ex.aar, recs = A.recs.slice(), ok = [];
    const next = () => {
      if (ok.length < recs.length) { exRun(ZX.replayer(ex.A, world, recs[ok.length], {}), 'cmp', (r) => { ok.push(!r.result().divergence); next(); }); return; }
      A.cmp = ZX.compare([ex.rec].concat(recs), { verified: [!(ex.check && !ex.check.ok)].concat(ok), browser: exBrowser() });
      exOpenSheet('report');
      yieldTask(() => exAarFocus('compare'));
      exSay(xt('aar.s.compare'));
    };
    next();
  }
  function exReportClick(b) {
    const A = ex.aar, id = b.id, f = exFmt(), ph = ZX.planHash(ex.rec);
    const show = (text) => () => exShowText($('ex-aar-rt'), text);
    if (id === 'ex-aar-copy') { const t = ZX.aarText(exAarReport(), f); exClip(t, show(t), exFlash(b)); }
    else if (id === 'ex-aar-rec') { const t = exText(); exClip(t, show(t), exFlash(b)); }
    // (package 12: the saved report carries its Content-Security-Policy, plan §3.6; after a Save, the hint, K20)
    else if (id === 'ex-aar-save') { if (exSaveFile(`zed-atlas-report-${ph}.html`, ZX.aarHTML(exAarReport(), f, { standalone: true, csp: true }), 'text/html;charset=utf-8')) exSaveHint(); }
    else if (id === 'ex-aar-saverec') { if (exSaveFile(`zed-atlas-record-${ph}.txt`, exText(), 'text/plain;charset=utf-8')) exSaveHint(); }
    else if (id === 'ex-aar-print') exPrint();
    else if (A.busy) return;
    else if (b.hasAttribute('data-loo')) { const seq = +b.getAttribute('data-loo'); A.looSeq = seq; exRun(ZX.replayer(ex.A, world, ex.rec, { skip: ZX.skipOne(seq) }), 'loo', (r) => A.loo.set(seq, r.result())); exSheetRender(true); }
    else if (id === 'ex-aar-next') {
      const c = ZX.continuation(ex.A, ex.S.result()), X = ex.A;
      exRun({ step(k) { for (; k > 0 && !X.now(c.sim).outcome; k--) X.step(c.sim, c.obs); return !!X.now(c.sim).outcome; } }, 'next', () => { A.next = c; });
      exSheetRender(true);
    } else if (id === 'ex-aar-cmp') { A.msg = ''; exOpenSheet('compare'); }
    else if (id === 'ex-aar-leave') exTwo(b, xt('fac.leaveConfirm'), exLeave);
  }
  // Save (D16): only on a click, only in a page that is not framed (the artifact viewer blocks downloads). Package 12:
  // true once the download was handed to the browser (which may still block it silently: exSaveHint).
  function exSaveFile(name, text, type) {
    if (window.self !== window.top) { exSay(xt('status.saveBlocked')); return false; }
    try {
      const u = URL.createObjectURL(new Blob([text], { type })), a = hel('a', { href: u, download: name, hidden: true }, null, document.body);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
    } catch (e) { exSay(xt('status.saveBlocked')); return false; }
    return true;
  }
  // Package 12 (K20): after each Save in a top-level page, a line in the report sheet, also said through #ex-status,
  // because a policy (DownloadRestrictions) blocks downloads without a word. It stays for this report.
  function exSaveHint() {
    if (ex.aar) ex.aar.saveHint = true;
    setHidden($('ex-save-hint'), false);
    exSay(xt('out.saveHint'));
  }
  // Package 12 (G-top): "Print / Save as PDF", at top level only (in the viewer print() does nothing); package 10's
  // print stylesheet prints the open sheet alone.
  function exPrint() {
    if (window.self !== window.top) return;
    try { window.print(); } catch (e) { /* no print in this browser */ }
  }
  // After the reveal "Show the true map" names a country an import seeded "Seeded by the facilitator on day b" (D23); its
  // `outbreak` dispatch is one on an applied import's day (never the run's first, patient zero's).
  function exImport(key, day) {
    return !!(ex.lock && ex.rec && exRevealed()) && ex.rec.session.turns.some((tn) => (day == null || tn.day === day) &&
      tn.acts.some((a) => a.t === 'inject' && a.kind === 'import' && a.key === key && a.out && a.out.applied));
  }
  function exSeeded(i) { return !!run && i !== run.pzIdx && exImport(keyOf(i)); }

  // ---- ZedDebug.exercise (automated tests): the same functions the controls call
  // (package 11: outside an exercise an input's scenario picks its mode's adapter, as the planner does)
  function exApiMode(input) { if (!ex.lock && ex.Az) ex.A = exAOf(input && input.scenario && isPgParams(input.scenario.params) ? 'pathogen' : 'zombie'); }
  const exApi = {
    get state() {
      const S = ex.S;
      return { avail: !!(ZX && ex.A), on: ex.on, lock: ex.lock, halted: ex.halted, phase: exPh(), sheet: ex.sheet, week: S ? S.week() : 0,
        day: sim ? sim.day : -1, until: ex.until, staged: S ? ex.rec.session.staged.length : 0, store: ex.store, check: ex.check ? Object.assign({}, ex.check) : null,
        role: ex.role, notice: ex.notice };
    },
    plan(input) { if (!ex.A) return { error: 'unavailable' }; exApiMode(input); return exPlanFrom(input); },
    start(input) {
      if (!ex.A) return { error: 'unavailable' };
      exApiMode(input);
      const p = exPlanFrom(input);
      if (p.error) return p;
      const why = exBegin(p.plan);
      return why ? { error: why } : { ok: true };
    },
    rehearse(input) { exApiMode(input); const p = exPlanFrom(input); if (p.error) return p; try { return { facts: ZX.rehearse(ex.A, world, p.plan) }; } catch (e) { return { error: String(e.message || e) }; } },
    find(input, max) {
      exApiMode(input);
      const p = exPlanFrom(input);
      if (p.error) return p;
      const out = [];
      for (const r of ZX.findScenario(ex.A, world, p.plan)) { out.push({ seed: r.seed, ok: r.ok }); if (out.length >= (max || 40)) break; }
      return { seeds: out };
    },
    record() { return ex.S ? exText() : null; },
    get recordObj() { return ex.rec ? JSON.parse(JSON.stringify(ex.rec)) : null; },
    begin() { exBeginWeek(); return exPh(); },
    stage(dec) { if (!ex.S) return null; const r = ex.S.stage(dec); if (r.ok) { exSaveSoon(); exRenderDesk(); } return r; },
    commit() { if (!ex.S || exPh() !== 'decide') return null; const r = exAct((S) => S.commit()); return r; },
    play(weeks) { if (weeks) ex.weeks = weeks; exPlay(); return exApi.state; },
    issue(id) { const a = exAct((S) => S.issue(id)); if (a) exFacNoteOf(a); return a; },
    issueLive(spec) { if (!ex.S) return null; const a = exAct((S) => S.issueLive(spec)); if (a && !a.error) exFacNoteOf(a); return a; },
    answer(seq, reply) { return exAct((S) => S.answer(seq, reply)); },
    reopen() { exReopen(); return exPh(); },
    end() { if (exAt()) exEnd('facilitator'); return exPh(); },
    leave() { exLeave(); return exApi.state; },
    sheet(mode) { exOpenSheet(mode); return ex.sheet; },
    // the planner's rehearsal with responses, denial or governments' own figures off (U10-1's warnings)
    hooks(h) { ex.hooks = h || null; if (ex.pl) ex.pl.hooks = ex.hooks; return ex.hooks; },
    fmt() { return exFmt(); },
    // the report as the page builds it (U10-8), and its on-demand state
    aar() {
      if (!ex.S || !ex.aar || !exRevealed()) return null;
      const r = exAarReport(), A = ex.aar;
      return { text: ZX.aarText(r, exFmt()), html: ZX.aarHTML(r, exFmt()), busy: A.busy, base: !!A.base, loo: [...A.loo.keys()], next: !!A.next, cmp: !!A.cmp, recs: A.recs.length };
    },
    // pseudo-locale and other locales for the strings check (U10-13)
    locale(l) { ex.locale = l || 'en'; ex.fmt = null; if (ex.lock) { exDeskBuild(); exFacBuild(); exRender(); } return ex.locale; },
  };

  /* ================
   * 28. Init (SPEC §6)
   * ================ */
  // Package 12 (K14, plan §3.7): the offline file's slow-engine notice. In the offline file only (the fragment has no
  // probe), the time ZSim.createWorld takes at boot, work the page does anyway, is compared with SLOW_MS once. Calibrated
  // at G2 on the reference machine: about 30 ms with the JIT, about 88 ms with --js-flags=--jitless (code that runs once
  // is interpreted either way, so a JIT-less boot is about 3 times slower, not the 20 times of the futures' hot loops);
  // the threshold sits between the two. window.ZedSlowOverride (true or false), set before the page's scripts, decides
  // instead (tests: U12-10 shows the notice, tools/en-identity.mjs holds it off). The futures already say their progress
  // ("Running future 2 of 10…"), so no per-future progress is added.
  const SLOW_MS = 60;
  const slow = { ms: null, threshold: SLOW_MS, slow: false, forced: null, shown: false };
  function slowCheck(ms) {
    if (!OFFLINE) return;
    slow.ms = Math.round(ms * 10) / 10;
    const o = window.ZedSlowOverride;
    slow.forced = o === true || o === false ? o : null;
    slow.slow = slow.forced === null ? ms > SLOW_MS : slow.forced;
    if (slow.slow) slowNotice();
  }
  // A role=status panel at the top of the rail, its words keyed in ZExercise's STRINGS.en (K14) and written a beat after
  // the region is in the page, so they are announced; its dismiss button removes it.
  function slowNotice() {
    const rail = $('rail');
    if (!OFFLINE || !ZX || !rail || $('slow-note')) return;
    const box = hel('div', { id: 'slow-note', class: 'panel', role: 'status' });
    const p = hel('p', null, null, box);
    const b = hel('button', { type: 'button', id: 'slow-dismiss' }, xt('slow.dismiss'), hel('div', { class: 'actions' }, null, box));
    rail.insertBefore(box, rail.firstChild);
    slow.shown = true;
    // (in the words of the mode on screen: disease mode calls the futures replays)
    setTimeout(() => { p.textContent = ZX.t('slow.text', null, ex.locale, MODE); }, 80);
    b.addEventListener('click', () => { const had = document.activeElement === b; box.remove(); if (had) focusEl($('btn-play')); });
  }

  function init() {
    // (package 12, K14: timed in the offline file only)
    const t0 = OFFLINE ? performance.now() : 0;
    world = ZSim.createWorld(ZDATA);
    const tWorld = OFFLINE ? performance.now() - t0 : 0;
    N = world.n;
    // Package 4: sub-national regions, when the engine and the data have them (0 on the v5 engine).
    NR = world.nR > 0 && world.rFirst && world.split && world.rName ? world.nR : 0;
    pop0 = Float64Array.from(world.countries, (c, i) => (world.inhabited[i] ? +c.pop || 0 : 0));
    pointCount = 0;
    for (let i = 0; i < N; i++) if (world.inhabited[i] && isPoint(i)) pointCount++;
    // Counts written into the page (SPEC §5.6): the standfirst and the help's airport count.
    setText($('standfirst-n'), String(world.inhabitedCount));
    setText($('about-airports'), String(world.airports.length));
    gunsMax = Math.max(1, ...world.countries.map((c, i) => (world.inhabited[i] ? +c.gunsPer100 || 0 : 0)));
    // Routes per country (air: in + out; land and sea links are symmetric): an order to ground
    // flights or seal borders where there are none would change nothing.
    airDeg = new Int32Array(N);
    sealDeg = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      airDeg[i] += world.airFrom[i + 1] - world.airFrom[i];
      for (let e = world.airFrom[i]; e < world.airFrom[i + 1]; e++) airDeg[world.airTo[e]]++;
      sealDeg[i] = world.landFrom[i + 1] - world.landFrom[i] + (world.seaFrom ? world.seaFrom[i + 1] - world.seaFrom[i] : 0);
    }

    applyTheme(store.get('zed.theme') || 'system', false);
    const sp = parseInt(store.get('zed.speed'), 10);
    speed = sp >= 1 && sp <= 3 ? sp : (reduced() ? 1 : 2);

    tip.el = $('tooltip');
    initMap();
    initFx();
    initLegend();
    initTimeline();
    initStrip();
    initFeed();
    initBoard();
    initTable();
    initPanel();
    initResponse();
    initSetup();
    initEndcard();
    initOdds();
    initTransport();
    initHelp();
    initFocusLeave();
    initGuide();
    initMapTools();
    initFog();
    initExercise();
    document.addEventListener('keydown', onKey);
    // (package 12, E8 and E12)
    padDrawer();
    padSticky($('guide'), document.querySelector('#guide .guide-head'), null);
    padSticky($('country'), document.querySelector('#country > .panel-head'), null, isPhone);
    // (G3 review round 2: the Table's sticky column heads pad its region's scroller, so a row header that takes focus going
    // backwards (Shift+Tab) is scrolled clear of them, not to the region's top edge under them)
    padSticky($('table-wrap'), $('country-table').tHead, null);
    syncSheetRoles();
    onMQ(MQ.phone, syncSheetRoles);
    oddsPh();
    setSpeed(speed, false);
    layoutMap(true);
    layoutTimeline(true);
    initResize();
    exposeDebug();

    // (package 14, ER-1: with a saved exercise, before or after its reveal, the reload cover is up: no demo, and the URL's
    // scenario code waits for Discard)
    if (!ex.resume) { if (loadFromHash()) rdyLinkSettled(); else startDemo(); }
    readTokens();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layoutTimeline(true); scheduleLayout(); positionCallout(); });
    // Package 12: the offline file's own lines in the help (K20) and its slow-engine check (K14)
    if (OFFLINE) { setHidden($('help-offline'), false); slowCheck(tWorld); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
// Package 12 (plan §3.7, N-3): the page's end marker, the last statement of its last script. The offline file's ZBOOT
// checks it at load: unset, the file was cut short or a later script was blocked, and #z-damaged shows.
window.ZEND = true;
