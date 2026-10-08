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

  /* ================================================================
   * 0. Boot guards
   * ================================================================ */
  const ZSim = window.ZSim;
  const ZDATA = window.ZDATA;
  const d3 = window.d3;
  const topojson = window.topojson;
  if (!d3 || !topojson || !ZSim || !ZDATA) {
    // No libraries, no atlas: the controls and empty widgets are hidden (they would do nothing), and
    // one notice says what happened, with a Reload button.
    const msg = 'The atlas could not load its map libraries. Check the connection and reload.';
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

  /* ================================================================
   * 1. Helpers
   * ================================================================ */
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
  const fmtDelta = (x) => (x < 0 ? MINUS : '+') + fmtCount(Math.abs(x));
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

  // Sandboxed storage: every access may throw.
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* sandboxed */ } },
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

  /* ================================================================
   * 2. Constants
   * ================================================================ */
  const ST = ZSim.STATUS;
  const FLAG = ZSim.FLAG;
  const STATUS_KEYS = ['clean', 'hidden', 'detected', 'lockdown', 'collapsed', 'fallen', 'cleared', 'uninhabited'];
  const STATUS_LABEL = ZSim.STATUS_LABEL;
  const VIA = ZSim.VIA || ['none', 'origin', 'air', 'land', 'link'];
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
    oceania: [[110, -48], [180, 0]],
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
    // Realism package 2 (SPEC §10.9): fear, hiding and learning.
    fear: (n) => `Streets empty in ${n} countries`,
    hideout: (n) => `Survivors hold out in hiding in ${n} fallen countries`,
    reemerged: (n) => `Survivors come out of hiding in ${n} countries`,
    learned: (n) => `Fighters in ${n} countries have learned how to put the dead down`,
  };
  // A zombie flight whose zombies were all held on the tarmac (fewer than half a zombie got past).
  const zfHeld = (e) => !!(e.data && (+e.data.zombies || 0) - (+e.data.contained || 0) < 0.5);
  // The group a dispatch folds into: its type, with held zombie flights apart from those that got through, and
  // arrivals or detections that carry a same-day zombie flight apart from plain ones.
  const groupType = (e) => {
    if (e.type === 'zombieFlight') return zfHeld(e) ? 'zombieFlightHeld' : 'zombieFlight';
    if ((e.type === 'arrival' || e.type === 'detected') && zfHost(e)) return e.type + 'Z';
    return e.type;
  };
  const groupable = (e) => !!(e.key && prio(e) < 60 && GROUP_TEXT[groupType(e)]);
  const POLICY_HELP = [
    'Lax: countries close only when their government collapses.',
    'Measured: flights close once cases are confirmed, borders when a neighbour confirms.',
    'Aggressive: also closes when a top air partner confirms cases, with tighter airport screening.',
    'Fortress: every country closes everything after the global alert.',
  ];
  // Internal cordons: when the selected level acts, after the lever's own help text (SPEC §10.3.7).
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
  };
  const glyph = (k) => `<svg class="glyph glyph-${k}" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">${GLYPH[k]}</svg>`;

  /* ================================================================
   * 3. App state
   * ================================================================ */
  let world = null;        // ZSim world
  let sim = null;          // live simulation
  let run = null;          // {pz, pzIdx, params0, seed, seedCount, demo}
  let N = 0;               // country count
  let pop0 = null;         // Float64Array, 0 for uninhabited
  let airDeg = null, landDeg = null;   // Int32Array: air routes in + out, land/sea links
  let scrubDay = null;     // null = live
  let playing = false;
  let speed = 2;
  let acc = 0;             // accumulated fractional days
  let demoMode = false;
  let selIdx = -1, hoverIdx = -1, boardHoverIdx = -1;
  let metricHumans = false;
  let tableOn = false;
  let region = 'world';
  let ghosts = [];         // [{label, fromDay, humans, endDay}]
  let evCursor = 0;        // sim.events already handled
  let fxDay = 0;           // last sim day whose flights were harvested
  let endShownFor = null;  // the sim whose end card was shown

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
  // The article alone ("the " / "The " / ""), for a sentence that links the bare name.
  function articleOf(i, cap) {
    const full = zName(i, cap ? { cap: true } : null), bare = nameOf(i);
    return full.length > bare.length && full.endsWith(bare) ? full.slice(0, full.length - bare.length) : '';
  }

  // Per-country arrays for the view day (live day included), cached per render.
  let vcache = { sim: null, day: -1, simDay: -1, v: null };
  function viewData() {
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
  // Survivors in hiding (realism package 2, SPEC §10.9): R per country on the view day, 0 on an engine without it.
  // Hiders are humans everywhere: the map's humans metric, tooltips, the panel, the leaderboard and the table.
  const hiddenOf = (i, v) => (v.R ? +v.R[i] || 0 : 0);
  const humansOf = (i, v) => v.S[i] + v.E[i] + hiddenOf(i, v);

  /* ================================================================
   * 4. Theme and canvas tokens
   * ================================================================ */
  const THEMES = ['system', 'light', 'dark'];
  let theme = 'system';
  const tok = { zombie: '', surface: '', ink: '', ink2: '', muted: '', zflight: '', held: '' };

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
  }
  function applyTheme(t, persist) {
    theme = THEMES.indexOf(t) >= 0 ? t : 'system';
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    const btn = $('btn-theme');
    if (btn) {
      btn.setAttribute('aria-label', 'Colour theme: ' + theme);
      btn.title = 'Colour theme: ' + theme + ' (T)';
      btn.innerHTML = ICON[theme];
    }
    if (persist) store.set('zed.theme', theme);
    onThemeChange();
  }
  function cycleTheme() { applyTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length], true); }
  function onThemeChange() {
    readTokens();
    if (fx.ctx) fxRender(performance.now());
  }

  /* ================================================================
   * 5. Map (SVG)
   * ================================================================ */
  const map = {
    wrap: null, svg: null, w: 0, h: 0, proj: null, path: null,
    features: null, fitFC: null, meshGeom: null, gratGeom: null,
    paths: [], cls: [], dstr: [], cxy: [],
    ocean: null, clipRect: null, grat: null, gCountries: null, mesh: null,
    ovCollapsed: null, ovFallen: null, ovBorder: null, ovBorderHalo: null, ovSig: ['', '', ''],
    gAirports: null, apts: [], aptSig: '', aptK: 1, worldScale: 1,
    gPz: null, tween: null,
  };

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

    // A flat rectangular chart: the ocean fills the whole plate and the graticule is clipped to it.
    const clip = sv('clipPath', { id: 'map-clip' }, defs);
    map.clipRect = sv('rect', { x: 0, y: 0, width: 1, height: 1 }, clip);
    const gs = sv('g', { class: 'sphere-layer' }, svg);
    map.ocean = sv('rect', { class: 'ocean', x: 0, y: 0, width: 1, height: 1 }, gs);
    map.grat = sv('path', { class: 'graticule', 'clip-path': 'url(#map-clip)' }, gs);

    map.gCountries = sv('g', { class: 'countries' }, svg);
    for (let i = 0; i < N; i++) {
      const c = world.countries[i];
      if (c.key === '010') { map.paths.push(null); map.cls.push(''); continue; }   // Antarctica is not drawn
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
    map.ovBorderHalo = sv('path', { class: 'overlay-border-halo' }, go);
    map.ovBorder = sv('path', { class: 'overlay-border' }, go);

    // Top 60 real airports by passengers.
    map.gAirports = sv('g', { class: 'airports', 'pointer-events': 'none' }, svg);
    world.airports
      .map((a, k) => ({ a, k }))
      .filter((o) => !o.a.virtual)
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

    map.gCountries.addEventListener('click', onMapClick);
    map.gCountries.addEventListener('pointermove', onMapMove);
    map.gCountries.addEventListener('pointerleave', () => setHover(-1));
    map.ocean.addEventListener('click', () => { if (selIdx >= 0 && !isPhone()) closePanel(); });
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
    // Airport glyphs scale with the plate (and a little with the zoom), so a phone map is not a carpet
    // of rings; phones draw only the 25 busiest airports.
    const zoom = map.worldScale ? map.proj.scale() / map.worldScale : 1;
    map.aptK = clamp(map.w / 1000 * Math.sqrt(zoom), 0.45, 1.15);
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
    map.ovSig = ['', '', ''];
    if (sim) updateOverlays();
    positionPz();
    positionCallout();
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
  // Share of the starting population still human (S+E, plus anyone in hiding). Per-day history stores S as
  // Float32, so big untouched countries read 1 − 1e-8: snap that noise to exactly 1.
  function leftFrac(i, v) {
    if (!pop0[i]) return 0;
    if (v.status[i] === ST.CLEAN) return 1;
    const f = humansOf(i, v) / pop0[i];
    return f > 1 - 1e-7 ? 1 : clamp01(f);
  }
  // hum-5 = 80%+ still human … hum-1 = under 20%; hum-0 = uninhabited (see styles.css header).
  function humClass(i, v) {
    if (!world.inhabited[i] || !pop0[i]) return 'hum-0';
    const f = leftFrac(i, v);
    return f >= 0.8 ? 'hum-5' : f >= 0.6 ? 'hum-4' : f >= 0.4 ? 'hum-3' : f >= 0.2 ? 'hum-2' : 'hum-1';
  }

  // Batched class updates: compute everything, then write only what changed.
  function updateMapClasses() {
    if (!sim) return;
    const v = viewData();
    const pend = [];
    for (let i = 0; i < N; i++) {
      const el = map.paths[i];
      if (!el) continue;
      const st = v.status[i];
      let c = 'country ' + (metricHumans ? humClass(i, v) : stageClass(i, v));
      if (st === ST.HIDDEN) c += ' is-hidden';
      else if (st === ST.COLLAPSED) c += ' is-collapsed';
      if (i === selIdx) c += ' selected';
      if (i === hoverIdx || i === boardHoverIdx) c += ' is-hover';
      if (c !== map.cls[i]) { map.cls[i] = c; pend.push(i); }
    }
    for (const i of pend) map.paths[i].setAttribute('class', map.cls[i]);
  }

  // Bring a path to the top so its outline is not hidden by neighbours.
  function raise(i) {
    const el = i >= 0 ? map.paths[i] : null;
    if (el && el.nextSibling) map.gCountries.appendChild(el);
  }

  function updateOverlays() {
    const v = viewData();
    let a = '', b = '', c = '';
    for (let i = 0; i < N; i++) {
      if (!map.paths[i] || !world.inhabited[i]) continue;
      const st = v.status[i];
      if (st === ST.COLLAPSED) a += i + ',';
      else if (st === ST.FALLEN) b += i + ',';
      if ((v.flags[i] & FLAG.BORDER_CLOSED) && landDeg[i]) c += i + ',';   // islands have nothing to seal
    }
    ovSet(0, a, map.ovCollapsed);
    ovSet(1, b, map.ovFallen);
    if (ovSet(2, c, map.ovBorder)) map.ovBorderHalo.setAttribute('d', map.ovBorder.getAttribute('d') || '');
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
      a.el.setAttribute('class', closed ? 'airport closed' : 'airport');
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

  function positionPz() {
    const xy = run ? map.cxy[run.pzIdx] : null;
    if (!xy) { setHidden(map.gPz, true); return; }
    map.gPz.setAttribute('transform', `translate(${r2(xy[0])},${r2(xy[1])})`);
    map.svg.appendChild(map.gPz);
    setHidden(map.gPz, false);
  }

  function onMapClick(e) {
    const p = e.target.closest ? e.target.closest('path.country') : null;
    if (!p) return;
    selectCountry(keyOf(p._i), { trigger: null });
  }
  function onMapMove(e) {
    if (e.pointerType === 'touch') return;
    const p = e.target.closest ? e.target.closest('path.country') : null;
    const i = p ? p._i : -1;
    if (i !== hoverIdx) setHover(i);
    if (i >= 0) tipMove(e);
  }
  function setHover(i) {
    if (i === hoverIdx) return;
    hoverIdx = i;
    if (i >= 0) { raise(i); if (selIdx >= 0 && selIdx !== i) raise(selIdx); }
    updateMapClasses();
    tipShow(i);
  }

  function updateMapAria() {
    if (!sim) return;
    const d = sim.day, H = sim.history;
    const inf = H.infected[d];
    setAttr(map.svg, 'aria-label', `Day ${d}: ${inf} ${inf === 1 ? 'country' : 'countries'} infected, ${H.fallen[d]} fallen`);
  }

  /* ================================================================
   * 6. Legend
   * ================================================================ */
  const legend = { el: null, toggle: null, rows: [], open: false };

  function initLegend() {
    const L = legend.el = $('legend');
    L.textContent = '';
    legend.toggle = hel('button', { type: 'button', class: 'legend-toggle', 'aria-expanded': 'false', 'aria-controls': 'legend-row-1 legend-row-2' }, 'Key', L);
    legend.rows = [hel('div', { class: 'legend-row', id: 'legend-row-1' }, null, L), hel('div', { class: 'legend-row', id: 'legend-row-2' }, null, L)];
    legend.toggle.addEventListener('click', () => {
      legend.open = !legend.open;
      legend.toggle.setAttribute('aria-expanded', String(legend.open));
      L.classList.toggle('is-open', legend.open);
    });
    fillLegendStages();
    fillLegendMarks();
  }
  function legendItem(row, label, title, build) {
    const it = hel('div', { class: 'legend-item', title }, null, row);
    const s = sv('svg', { class: 'swatch', viewBox: '0 0 16 10', width: 16, height: 10, 'aria-hidden': 'true' }, it);
    build(s);
    hel('span', null, label, it);
  }
  const SW_RECT = { x: 0.5, y: 0.5, width: 15, height: 9 };
  // Both hatches (collapsed government, fallen country) are drawn in either colouring, so both
  // are always keyed; the swatch fill underneath follows the active metric.
  const SW_PATH = 'M0.5 0.5h15v9h-15z';
  function fillLegendStages() {
    const row = legend.rows[0];
    row.textContent = '';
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
    if (metricHumans) {
      [['hum-5', '80%+'], ['hum-4', '60–80%'], ['hum-3', '40–60%'], ['hum-2', '20–40%'], ['hum-1', 'Under 20%']].forEach(([c, l]) =>
        legendItem(row, l, 'Share of the starting population still human', (s) => sv('rect', Object.assign({ class: c }, SW_RECT), s)));
      hatchItems('hum-3', 'hum-1');
      return;
    }
    [['st-1', 'Trace', 'Under 1 in a million people infected'],
      ['st-2', 'Spreading', '1 in a million to 1 in 10,000'],
      ['st-3', 'Epidemic', '1 in 10,000 to 1 in 100'],
      ['st-4', 'Overrun', 'Over 1 in 100']].forEach(([c, l, t]) =>
      legendItem(row, l, t, (s) => sv('rect', Object.assign({ class: c }, SW_RECT), s)));
    hatchItems('st-4', 'st-5');
    legendItem(row, 'Cleared', 'Infection gone after it arrived', (s) => sv('rect', Object.assign({ class: 'cleared' }, SW_RECT), s));
  }
  function fillLegendMarks() {
    const row = legend.rows[1];
    row.textContent = '';
    legendItem(row, 'Borders sealed', 'Dashed outline: the country has sealed its land borders',
      (s) => sv('path', { class: 'overlay-border', d: 'M1.5 1.5h13v7h-13z' }, s));
    legendItem(row, 'Flights grounded', 'Slashed ring: airports closed',
      (s) => { sv('circle', { class: 'airport closed', cx: 8, cy: 5, r: 3.6 }, s); sv('line', { class: 'airport-slash', x1: 4.4, y1: 8.6, x2: 11.6, y2: 1.4 }, s); });
    legendItem(row, 'Undetected', 'Dotted outline: infected but not yet noticed',
      (s) => sv('rect', Object.assign({ class: 'is-hidden' }, SW_RECT), s));
    legendItem(row, 'Infected flight', 'Arc: bitten travellers in the air',
      (s) => { sv('path', { class: 'arc', d: 'M1 9 Q7 -2 14 5', fill: 'none' }, s); sv('circle', { class: 'arc-head', cx: 14, cy: 5, r: 1.8 }, s); });
    legendItem(row, 'Zombies walk off', 'Hollow square: passengers turned in flight and walked off as zombies',
      (s) => { sv('path', { class: 'arc arc-z', d: 'M1 9 Q7 -2 13 4.5', fill: 'none' }, s); sv('rect', { class: 'arc-zhead', x: 11.2, y: 2.7, width: 3.6, height: 3.6 }, s); });
    legendItem(row, 'Held on landing', '\u00d7: airport crews held the zombies aboard; the arc fades when nobody infected got off',
      (s) => { sv('path', { class: 'arc arc-held', d: 'M1 9 Q6 -1 11 4', fill: 'none' }, s); sv('path', { class: 'held-x', d: 'M10.6 2.1l4 4m0-4l-4 4' }, s); });
  }

  /* ================================================================
   * 7. Tooltip
   * ================================================================ */
  const tip = { el: null, idx: -1 };

  function tipShow(i) {
    tip.idx = i;
    if (i < 0 || !sim) { setHidden(tip.el, true); return; }
    renderTip();
    setHidden(tip.el, false);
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
  function renderTip() {
    const i = tip.idx;
    if (i < 0 || !sim || tip.el.hidden && tip.idx < 0) return;
    const c = world.countries[i], v = viewData(), st = v.status[i];
    let html = `<div class="tt-name">${esc(c.name)}</div><span class="chip chip--${STATUS_KEYS[st]}">${esc(STATUS_LABEL[st])}</span>`;
    if (!world.inhabited[i]) {
      html += ttRow('Population', 'None');
      setHTML(tip.el, html);
      return;
    }
    const H = humansOf(i, v), R = hiddenOf(i, v);
    html += ttRow('Humans left', `${fmtCount(H)} · ${fmtPct(leftFrac(i, v), 0)}`);
    if (R >= 0.5) html += ttRow('In hiding', fmtCount(R));
    html += ttRow('Zombies', fmtCount(v.Z[i]));
    html += ttRow('First case', firstCaseText(i, viewDay()));
    const f = v.flags[i];
    // A country with no land borders or sea links has nothing to seal (and none to fly, none to ground).
    html += ttRow('Borders', !landDeg[i] ? 'None' : f & FLAG.BORDER_CLOSED ? 'Sealed' : 'Open');
    html += ttRow('Flights', !airDeg[i] ? 'None' : f & FLAG.AIR_CLOSED ? 'Grounded' : 'Flying');
    html += sparkSVG(i);
    setHTML(tip.el, html);
  }

  function sparkSVG(i) {
    const d = viewDay(), W = 200, Hh = 44;
    const A = countryArrays(i, d);
    const xm = Math.max(d, 10);
    const P = stackPaths(A, (t) => t / xm * W, (f) => Hh * (1 - f), 0, W);
    return `<svg class="tt-spark" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" aria-hidden="true">` +
      `<path class="area-humans" d="${P.hum}"/>${P.hid ? `<path class="area-hidden" d="${P.hid}"/>` : ''}` +
      `<path class="area-bitten" d="${P.bit}"/><path class="area-bitten-hatch" d="${P.bit}"/>` +
      `<path class="area-zombies" d="${P.zom}"/><path class="area-dead" d="${P.dead}"/></svg>`;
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
  // Every day the live run takes goes through here, so no first arrival is missed (sim.flights holds one day).
  function stepLive(s) {
    const ok = s.step(1);
    noteArrivals(s);
    return ok;
  }
  // 1: everyone infectious who got off had turned; 2: zombies and still-bitten passengers both got off.
  const ARRIVED_AS = ['', 'arrived as zombies', 'arrived as zombies and bitten'];
  function aptCode(k) {
    const a = world.airports[k];
    return a ? (a.iata || a.city || '') : '';
  }
  function firstCaseText(i, d) {
    const L = lineage(i);
    if (L.first < 0 || L.first > d) return 'None yet';
    const day = `Day ${L.first}`;
    switch (L.via) {
      case 1: return `${day}, patient zero`;
      case 2: return (L.fa >= 0 && L.ta >= 0 ? `${day}, flight ${aptCode(L.fa)}→${aptCode(L.ta)}` : `${day}, by air from ${nameIn(L.src)}`) +
        (L.zf ? ' · ' + ARRIVED_AS[L.zf] : '');
      case 3: return `${day}, across the border from ${nameIn(L.src)}`;
      case 4: return `${day}, by sea or tunnel from ${nameIn(L.src)}`;
      default: return day;
    }
  }

  /* ================================================================
   * 8. Stacked-share charts (timeline, country chart, sparkline)
   * ================================================================ */
  // Per-country absolute series 0..upto from the per-day history.
  // The humans series includes anyone in hiding (hist.S is S alone); r is the hidden part of it, or null.
  function countryArrays(i, upto) {
    const h = sim.hist, len = Math.max(1, upto + 1);
    const s = new Float64Array(len), e = new Float64Array(len), z = new Float64Array(len), dd = new Float64Array(len);
    const r = h && h.R ? new Float64Array(len) : null;
    if (h) {
      for (let d = 0; d < len; d++) {
        const k = d * N + i;
        s[d] = h.S[k]; e[d] = h.E[k]; z[d] = h.Z[k]; dd[d] = h.D[k];
        if (r) { r[d] = h.R[k]; s[d] += r[d]; }
      }
    }
    return { len, s, e, z, dd, r };
  }
  // Four band paths (bottom→top: humans, bitten, zombies, dead) as shares of `total` (or of each day's sum).
  // With A.r, `hid` is the hidden overlay: the top slice of the humans band (never stacked on top of it),
  // from humans − hidden up to humans; null when nobody hides on any plotted day.
  function stackPaths(A, X, Y, total, maxPts) {
    const idx = sampleIdx(A.len, Math.max(8, maxPts || 2000));
    const n = idx.length;
    const xs = new Float64Array(n), c1 = new Float64Array(n), c2 = new Float64Array(n), c3 = new Float64Array(n);
    const ch = A.r ? new Float64Array(n) : null;
    let anyHid = false;
    for (let k = 0; k < n; k++) {
      const d = idx[k], s = A.s[d], e = A.e[d], z = A.z[d];
      const t = total || (s + e + z + A.dd[d]) || 1;
      xs[k] = X(d);
      c1[k] = Y(clamp01(s / t));
      c2[k] = Y(clamp01((s + e) / t));
      c3[k] = Y(clamp01((s + e + z) / t));
      if (ch) { const r = Math.min(s, A.r[d]); ch[k] = Y(clamp01((s - r) / t)); if (r > 0) anyHid = true; }
    }
    const y0 = Y(0), y1 = Y(1);
    return { hum: bandStr(xs, null, c1, y0, y1), bit: bandStr(xs, c1, c2, y0, y1), zom: bandStr(xs, c2, c3, y0, y1), dead: bandStr(xs, c3, null, y0, y1),
      hid: anyHid ? bandStr(xs, ch, c1, y0, y1) : null };
  }
  function bandStr(xs, lo, hi, y0, y1) {
    const n = xs.length;
    if (!n) return '';
    let s = 'M' + f1(xs[0]) + ',' + f1(hi ? hi[0] : y1);
    for (let k = 1; k < n; k++) s += 'L' + f1(xs[k]) + ',' + f1(hi ? hi[k] : y1);
    for (let k = n - 1; k >= 0; k--) s += 'L' + f1(xs[k]) + ',' + f1(lo ? lo[k] : y0);
    return s + 'Z';
  }

  /* ================================================================
   * 9. Canvas overlay (#fx): arcs, chevrons, pulses
   * ================================================================ */
  const fx = {
    canvas: null, ctx: null, dpr: 1, w: 0, h: 0, path: null,
    arcs: [], chev: [], pulses: [], rings: [],
    staticList: null, staticKey: '',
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

  // What a flight carried on landing (realism package 1: bitten passengers can turn in flight).
  // 0: bitten travellers only; 1: zombies aboard who got past the airport crews; 2: zombies aboard, all held.
  function flightKind(f) {
    const z = +f.zombies || 0;
    if (!(z >= 0.5)) return 0;
    return z - (+f.contained || 0) >= 0.5 ? 1 : 2;
  }
  // A held flight (kind 2) on which nobody infectious got off: no bitten passenger landed and it seeded nothing.
  // Only such a flight fades; one that also landed bitten passengers (or infected the country) is drawn in full.
  const quietHeld = (f) => flightKind(f) === 2 && !f.seeded && (+f.count || 0) - (+f.zombies || 0) < 0.5;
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
  function fxAddFlights(list, initial) {
    if (!list || !list.length || reduced() || scrubbing()) return;
    const now = performance.now(), dayMs = 1000 / SPEED_DPS[speed], cap = arcCap();
    const air = [];
    for (const f of list) {
      if (f.mode === 'air') {
        if (f.fromAirport >= 0 && f.toAirport >= 0 && (initial || speed < 3 || f.seeded)) air.push(f);
      } else if (f.seeded) {
        fx.chev.push({ from: f.from, to: f.to, start: initial ? now - Math.random() * 700 : now + Math.random() * dayMs * 0.6 });
      }
    }
    // Seeding flights first, then flights with zombies aboard, then the busiest.
    const rank = (f) => (f.seeded ? 4 : 0) + (flightKind(f) === 1 ? 2 : flightKind(f) === 2 ? 1 : 0);
    air.sort((a, b) => (rank(b) - rank(a)) || (b.count - a.count));
    for (const f of air.slice(0, cap)) {
      const A = world.airports[f.fromAirport], B = world.airports[f.toAirport];
      if (!A || !B) continue;
      const a = [A.lon, A.lat], b = [B.lon, B.lat];
      const km = +f.km > 0 ? +f.km : d3.geoDistance(a, b) * 6371;
      const dur = Math.min(1800, 600 + 0.08 * km) / speed;
      const start = initial ? now - dur * (0.1 + 0.8 * Math.random()) : now + Math.random() * dayMs * 0.85;
      const kind = flightKind(f);
      fx.arcs.push({ ip: d3.geoInterpolate(a, b), start, dur, seeded: !!f.seeded, kind, quiet: quietHeld(f), turn: kind ? turnPoint(km) : 2 });
    }
    while (fx.arcs.length > cap) {
      const k = fx.arcs.findIndex((x) => !x.seeded);
      fx.arcs.splice(k < 0 ? 0 : k, 1);
    }
    if (fx.chev.length > 30) fx.chev.splice(0, fx.chev.length - 30);
    kick();
  }
  // Arrival → expanding pulse (motion) and a thin static ring for 7 sim days.
  function fxArrival(i, day, animate) {
    if (i < 0) return;
    fx.rings.push({ i, day });
    if (fx.rings.length > 120) fx.rings.splice(0, fx.rings.length - 120);
    if (animate && !reduced() && !scrubbing()) {
      fx.pulses.push({ i, start: performance.now() });
      if (fx.pulses.length > 30) fx.pulses.splice(0, fx.pulses.length - 30);
      kick();
    }
  }
  function fxClearMotion() { fx.arcs.length = 0; fx.chev.length = 0; fx.pulses.length = 0; }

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
    let live = drawArcs(now);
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
      const p = map.cxy[r.i];
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 6, 0, 2 * Math.PI);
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
  function drawChevrons(now) {
    const ctx = fx.ctx, list = fx.chev;
    let any = false;
    for (let k = list.length - 1; k >= 0; k--) {
      const c = list[k], age = now - c.start;
      if (age > 1500) { list.splice(k, 1); continue; }
      any = true;
      if (age < 0) continue;
      const A = map.cxy[c.from], B = map.cxy[c.to];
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
      const xy = map.cxy[p.i];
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
  // a hollow square at its airport; a held one ends in an × (fainter when nobody infectious got off).
  function drawStaticArcs() {
    const key = sim.day + ':' + speed + ':' + (isPhone() ? 1 : 0);
    if (fx.staticKey !== key || !fx.staticList) {
      fx.staticKey = key;
      const list = sim.flightsSince(sim.day - 3).filter((f) => f.mode === 'air' && f.fromAirport >= 0 && f.toAirport >= 0);
      list.sort((a, b) => (b.day - a.day) || (b.seeded - a.seeded) || (flightKind(b) === 1) - (flightKind(a) === 1) || (b.count - a.count));
      fx.staticList = list.slice(0, arcCap()).map((f) => {
        const A = world.airports[f.fromAirport], B = world.airports[f.toAirport];
        const ip = d3.geoInterpolate([A.lon, A.lat], [B.lon, B.lat]);
        const coords = [];
        for (let k = 0; k <= 24; k++) coords.push(ip(k / 24));
        return { day: f.day, kind: flightKind(f), quiet: quietHeld(f), end: [B.lon, B.lat], line: { type: 'LineString', coordinates: coords } };
      });
    }
    const ctx = fx.ctx;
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

  /* ================================================================
   * 10. Stat tiles and fallen strip
   * ================================================================ */
  const strip = { svg: null, cells: [], count: -1 };
  // The world falls when this many countries have fallen (or fewer than 10% of people are left).
  const worldFallCount = () => Math.ceil(((ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_COUNTRIES) || 0.5) * world.inhabitedCount);
  const worldFallHumans = () => (ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_HUMANS) || 0.1;

  function initStrip() {
    const svg = strip.svg = $('fallen-strip');
    const n = world.inhabitedCount;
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
    const id = ZSim.strainOf(params);
    return ZSim.PRESETS[id] ? ZSim.PRESETS[id].label : 'Custom';
  }

  function renderTiles() {
    const d = viewDay(), H = sim.history, W0 = world.W0;
    setText($('tv-day'), String(d));
    setText($('ts-day'), `Began in ${nameIn(run.pzIdx)} · ${strainName(run.params0)}`);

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

    const fallen = H.fallen[d];
    setText($('tv-fallen'), `${fallen} / ${world.inhabitedCount}`);
    setText($('ts-fallen'), `${H.reached[d]} reached · world falls at ${worldFallCount()}`);
    renderStrip(fallen);
  }

  function renderDayLabel() {
    const d = viewDay();
    setText($('day-label'), `Day ${d} · ${MONTHS[sim.monthOf(d)] || ''}`);
  }

  /* ================================================================
   * 11. Timeline and scrubber
   * ================================================================ */
  const tl = {
    svg: null, w: 0, h: 0, m: { l: 36, r: 70, t: 22, b: 18 }, xMax: 365, tween: null, logMax: 10,
    gAxis: null, pHum: null, pBit: null, pBitH: null, pZom: null, pDead: null, labels: [],
    pLogBHalo: null, pLogB: null, pLogZHalo: null, pLogZ: null, logLabels: [],
    gGhost: null, gInt: null, scrub: null, today: null, handle: null,
    bar: null, tip: null, markers: [], focusIdx: 0, storySig: '', tipDay: null, tipKind: null,
    ints: [], intHover: false,
    storyKey: '', axisKey: '', hScale: null, hOff: 0, pxScale: 1, logTicks: [],
    endItems: [], ghostItems: [],   // right-end labels, laid out together by placeEndLabels()
  };
  const tx = (d) => tl.m.l + (tl.w - tl.m.l - tl.m.r) * d / tl.xMax;
  const ty = (f) => tl.m.t + (tl.h - tl.m.t - tl.m.b) * (1 - f);
  // Secondary (right) axis: log10 of a head count, 1 at the bottom and the world's population at the top.
  const tyLog = (v) => ty(Math.min(1, log10p(v) / tl.logMax));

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
    tl.logLabels = [['log-label log-label--zombies', 'Zombies (log)'], ['log-label log-label--bitten', 'Bitten (log)']].map(([c, t]) => {
      const e = sv('text', { class: c, dy: '0.35em' }, svg);
      e.textContent = t;
      return e;
    });
    tl.hidLabel = sv('text', { class: 'band-label band-label--hidden', dy: '0.35em' }, svg);
    tl.hidLabel.textContent = 'In hiding';
    setHidden(tl.hidLabel, true);
    tl.gGhost = sv('g', { class: 'ghosts' }, svg);
    tl.gInt = sv('g', { class: 'interventions' }, svg);
    tl.scrub = sv('line', { class: 'scrub-rule' }, svg);
    tl.today = sv('line', { class: 'today-rule' }, svg);
    setHidden(tl.scrub, true);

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
      if (d >= 0) showIntTip(d); else syncIntTip();
    });
    sc.addEventListener('pointerleave', () => { tl.intHover = false; syncIntTip(); });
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
    bar.addEventListener('pointerover', (e) => { const b = markerOf(e.target); if (b) showStoryTip(b); });
    bar.addEventListener('pointerout', (e) => {
      const b = markerOf(e.target);
      if (b && !b.contains(e.relatedTarget) && document.activeElement !== b) hideStoryTip();
    });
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
  function hideStoryTip() { tl.tipDay = null; tl.tipKind = null; setHidden(tl.tip, true); }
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
    if (tl.tipKind === 'int' && !tl.intHover) hideStoryTip();
  }

  function layoutTimeline(force) {
    const box = tl.svg.parentNode;
    const w = Math.round(box.clientWidth || 0);
    const h = Math.round(tl.svg.getBoundingClientRect().height) || (isPhone() ? 120 : 200);
    if (w < 60) return;
    if (!force && w === tl.w && h === tl.h) return;
    tl.w = w; tl.h = h;
    tl.m.t = isPhone() ? 20 : 22;
    tl.m.r = w < 480 ? 62 : 70;
    tl.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    tl.svg.setAttribute('width', w);
    tl.svg.setAttribute('height', h);
    tl.pxScale = (tl.svg.getBoundingClientRect().width || w) / w;
    tl.axisKey = ''; tl.storyKey = ''; tl.storySig = '';
    tl.labels.concat(tl.logLabels, [tl.hidLabel]).forEach((el) => { el._len = 0; });
    tl.hScale = null;
    // A finished run's fitted domain leaves room for the labels at this width.
    if (sim && sim.outcome && !tl.tween) tl.xMax = domainWant();
    drawTimelineAll();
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
    const key = tl.w + ':' + tl.h + ':' + f1(tl.xMax);
    if (key === tl.axisKey) return;
    tl.axisKey = key;
    const g = tl.gAxis;
    g.textContent = '';
    const x0 = tl.m.l, x1 = tl.w - tl.m.r, yb = tl.h - tl.m.b;
    [0, 0.5, 1].forEach((f) => {
      const y = f1(ty(f));
      sv('line', { x1: x0, x2: x1, y1: y, y2: y }, g);
      sv('text', { x: x0 - 6, y, dy: '0.32em', 'text-anchor': 'end' }, g).textContent = Math.round(f * 100) + '%';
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
      sv('line', { class: 'log-tickmark', x1: x1, x2: x1 + 3, y1: f1(y), y2: f1(y) }, g);
      const el = sv('text', { class: 'log-tick', x: x1 + 5, y: f1(y), dy: '0.32em' }, g);
      el.textContent = lab;
      tl.logTicks.push({ el, x: x1 + 5, y, len: 0 });
    }
  }

  // history.humans includes the hiders, so the humans band does too; r is its hidden part.
  function worldArrays(upto) {
    const H = sim.history, len = upto + 1;
    const A = { len, s: new Float64Array(len), e: new Float64Array(len), z: new Float64Array(len), dd: new Float64Array(len), r: H.hidden ? H.hidden : null };
    for (let d = 0; d < len; d++) {
      A.s[d] = Math.max(0, H.humans[d] - H.bitten[d]);
      A.e[d] = H.bitten[d]; A.z[d] = H.zombies[d]; A.dd[d] = H.dead[d];
    }
    return A;
  }

  // Direct labels at the chart's right end: the band labels, the two log-line labels and the ghost
  // labels share one collision pass. Each label takes, in priority order, the free spot nearest to
  // the point it names, never on another label, a right-axis tick label, the scrub handle or an
  // order diamond, and always inside the plot. A label with no free spot is hidden, never overlapped.
  const LABEL_GAP = 3;
  function textLen(el, fallback) {
    if (!el._len) { try { el._len = el.getComputedTextLength(); } catch (e) { el._len = 0; } }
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

    const items = (tl.endItems || []).concat(tl.ghostItems || []);
    items.sort((a, b) => a.prio - b.prio);
    const xMin = tl.m.l + 2, xMax = tl.w - 1, xAxis = tl.w - tl.m.r;
    for (const it of items) {
      const len = textLen(it.el, it.est || 40), hh = it.hh;
      let best = null;
      for (const c of it.cands) {
        const x = clamp(c.x, xMin, Math.max(xMin, xMax - len));
        // A label in the right axis's column reads as one of its ticks: only when nothing else fits.
        const pen = (c.pen || 0) + (x + len > xAxis + 2 ? 50 : 0);
        const forb = [];
        for (const b of boxes) if (b.x0 < x + len && b.x1 > x) forb.push([b.y0 - hh - LABEL_GAP, b.y1 + hh + LABEL_GAP]);
        const want = c.y != null ? c.y : it.y;
        const y = nearestFree(want, Math.max(it.lo, top + hh), Math.min(it.hi, bot - hh), forb);
        if (y == null) continue;
        const cost = Math.abs(y - want) * (it.wy || 1) + pen;
        if (!best || cost < best.cost) best = { x, y, cost };
      }
      if (!best) { setHidden(it.el, true); if (it.el._bg) setHidden(it.el._bg, true); continue; }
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
  const endCands = (xd, len) => [{ x: xd + 5 }, { x: xd + 13, pen: 6 }, { x: xd - 6 - len, pen: 40 }];

  function drawAreas() {
    const last = sim.day, H = sim.history;
    const A = worldArrays(last);
    const maxPts = Math.max(60, tl.w);
    const P = stackPaths(A, tx, ty, world.W0, maxPts);
    tl.pHum.setAttribute('d', P.hum);
    tl.pHid.setAttribute('d', P.hid || '');
    tl.pBit.setAttribute('d', P.bit);
    tl.pBitH.setAttribute('d', P.bit);
    tl.pZom.setAttribute('d', P.zom);
    tl.pDead.setAttribute('d', P.dead);
    const zd = logPath(H.zombies, last + 1, tx, tyLog, maxPts), bd = logPath(H.bitten, last + 1, tx, tyLog, maxPts);
    tl.pLogZ.setAttribute('d', zd); tl.pLogZHalo.setAttribute('d', zd);
    tl.pLogB.setAttribute('d', bd); tl.pLogBHalo.setAttribute('d', bd);
    // Right-end labels for the bands (each stays inside its own band) and the two log lines (near
    // their last point); placeEndLabels() lays them out with the ghost labels.
    const W0 = world.W0, s = A.s[last] / W0, e = A.e[last] / W0, z = A.z[last] / W0;
    const bands = [[0, s], [s, s + e], [s + e, s + e + z], [s + e + z, 1]];
    const xd = tx(last), items = [];
    [[H.zombies[last], 0], [H.bitten[last], 1]].forEach(([v, k]) => {
      const el = tl.logLabels[k];
      if (v < 1) { setHidden(el, true); return; }
      const y = tyLog(v);
      items.push({ el, prio: k, y, lo: y - 40, hi: y + 40, hh: 6.5, wy: 2, est: 62, cands: endCands(xd, textLen(el, 62)) });
    });
    bands.forEach(([lo, hi], k) => {
      const el = tl.labels[k], yLo = ty(lo), yHi = ty(hi), thick = yLo - yHi;
      if (thick < 9) { setHidden(el, true); return; }
      // Thinner bands first: thicker ones have more room to give way.
      items.push({ el, prio: 10 + thick / 1000, y: (yLo + yHi) / 2, lo: yHi + 2, hi: yLo - 2, hh: 4.5, est: 40, cands: endCands(xd, textLen(el, 40)) });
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

  function drawGhosts() {
    const g = tl.gGhost;
    g.textContent = '';
    tl.ghostItems = [];
    if (!sim || !ghosts.length) return;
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
      el.textContent = gh.label;
      el._bg = bg;
      const est = gh.label.length * 5.6, len = textLen(el, est);
      const xe = tx(end), ye = ty(gh.humans[end] / W0);
      const cands = [];
      if (xe + 6 + len <= tl.w - 2) cands.push({ x: xe + 6, y: ye });
      cands.push({ x: xe - 8 - len, y: ye + 10, pen: 8 }, { x: xe - 8 - len, y: ye - 10, pen: 12 });
      // Newer ghosts first (the older one is about to be dropped).
      tl.ghostItems.push({ el, prio: 20 + (ghosts.length - k) / 10, y: ye, lo: ye - 60, hi: ye + 60, hh: 7, est, cands });
    });
  }

  // Story markers sit at their true day. Where two would be closer than 18 px, the higher-priority
  // event keeps its marker (ties: the earlier day); at most 12. Hidden ones stay in the dispatches.
  const STORY_GAP = 18;
  function pickStories() {
    const cand = [];
    sim.events.forEach((e, k) => { const p = prio(e); if (p >= 60) cand.push({ e, k, p }); });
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
    const key = sim.events.length + ':' + tl.w + ':' + f1(tl.xMax);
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
    setAttr(sc, 'aria-valuetext', `Day ${d}: ${fmtPop(H.humans[d])} humans, ${fmtPop(H.zombies[d])} zombies` + (orders ? `. Orders: ${orders}` : ''));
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
    for (const el of tl.labels.concat(tl.logLabels)) lab = Math.max(lab, el._len || 62);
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

  /* ================================================================
   * 12. Headline, callout, live region
   * ================================================================ */
  const headline = { ev: null, at: 0, seen: new Set() };

  // One landing, one line. On the day zombies walk off a plane into a country the engine reports up to three
  // things: the arrival (first cases), the zombieFlight notice and the detection it caused (data.flight). The
  // feed, headline, callout, story markers and announcements read them as one: the air arrival hosts the notice
  // (and the detection), or, with no arrival that day, the detection hosts the notice. A flight whose zombies were
  // all held stays its own line: that is different news. Display only; sim.events is untouched.
  const zfMerge = { sim: null, scanned: 0, day: -1, by: null, host: new WeakMap(), absorbed: new WeakSet() };
  function zfIndex() {
    if (!sim) return zfMerge;
    const m = zfMerge, evs = sim.events;
    if (m.sim !== sim || m.scanned > evs.length) {
      m.sim = sim; m.scanned = 0; m.day = -1; m.by = null; m.host = new WeakMap(); m.absorbed = new WeakSet();
    }
    for (let k = m.scanned; k < evs.length; k++) {
      const e = evs[k];
      if (e.day !== m.day) { m.day = e.day; m.by = new Map(); }
      if (!e.key) continue;
      let slot;
      if (e.type === 'arrival' && e.data && e.data.via === 'air') slot = 'arr';
      else if (e.type === 'zombieFlight' && !zfHeld(e)) slot = 'zf';
      else if (e.type === 'detected' && e.data && e.data.flight) slot = 'det';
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

  // The outcome event reads the same as the end card's title everywhere it appears.
  function evText(e) {
    if (e.type === 'outcome' && sim && sim.outcome) return endTitle(sim.outcome);
    const h = e.key ? zfHost(e) : null;
    if (h) {
      const i = world.indexOf(e.key), from = flightFrom(h.zf);
      return e.type === 'arrival' && !h.det
        ? `Infection lands in ${nameIn(i)} as zombies walk off a flight from ${from}`
        : `${nameStart(i)} confirms its first cases as zombies walk off a flight from ${from}`;
    }
    // Zombies walking off a plane gave the outbreak away the day it landed ("0 days after arrival" says it badly).
    if (e.type === 'detected' && e.key && e.data && e.data.flight && !e.data.lagDays) {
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
  function setHeadline(e) {
    headline.ev = e;
    headline.at = performance.now();
    setText($('headline'), e ? evText(e) : 'Patient zero confirmed');
    positionCallout();
  }
  // Load and scrub: the highest-priority event of the 10 days up to the view day (latest wins ties).
  function headlineForView() {
    const d = viewDay(), evs = sim.events;
    let best = null;
    for (let k = evs.length - 1; k >= 0; k--) {
      const e = evs[k];
      if (e.day > d) continue;
      if (e.day <= d - 10) break;
      if (prio(e) < 0) continue;   // folded into another line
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
      if (p < 0) continue;   // folded into another line
      if (!cur || p >= prio(cur) || (now - headline.at >= 3000 && p >= 30)) setHeadline(e);
    }
  }

  // (i) => text; nameStart/nameIn add "the" where the name needs it.
  const CALLOUT = {
    outbreak: (i) => `Patient zero: ${nameIn(i)}`,
    arrival: (i, e) => (zfHost(e) ? `Zombies fly into ${nameIn(i)}` : `${nameStart(i)}: first cases`),
    detected: (i, e) => (zfHost(e) ? `Zombies fly into ${nameIn(i)}` : `${nameStart(i)} confirms cases`),
    airClosed: (i) => `${nameStart(i)} grounds flights`, borderClosed: (i) => `${nameStart(i)} seals borders`, lockdown: (i) => `Martial law in ${nameIn(i)}`,
    collapse: (i) => `${nameStart(i)}: government lost`, rebuilt: (i) => `${nameStart(i)} restores order`, fallen: (i) => `${nameStart(i)} falls`,
    cleared: (i) => `${nameStart(i)} is zombie-free`, fizzled: (i) => `${nameStart(i)}: outbreak burns out`, reinfected: (i) => `${nameStart(i)}: infection returns`,
    intervention: (i) => `${nameStart(i)}: order issued`,
    zombieFlight: (i, e) => (zfHeld(e) ? `${nameStart(i)}: zombies held at the airport` : `Zombies fly into ${nameIn(i)}`),
    fear: (i) => `${nameStart(i)}: streets empty`, hideout: (i) => `${nameStart(i)}: survivors in hiding`,
    reemerged: (i) => `${nameStart(i)}: survivors come out`, learned: (i) => `${nameStart(i)}: fighters learn`,
  };
  function positionCallout() {
    const el = $('callout');
    if (!el) return;
    const e = headline.ev;
    const i = e && e.key ? world.indexOf(e.key) : -1;
    const xy = i >= 0 ? map.cxy[i] : null;
    if (!sim || !xy || !isDesktop() || scrubbing() || tableOn) { setHidden(el, true); return; }
    const fn = CALLOUT[e.type];
    setText(el, fn ? fn(i, e) : nameOf(i));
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

  const live = { last: -1e9, pending: null, timer: 0 };
  function announce(text) { live.pending = text; flushLive(); }
  // A new run drops anything queued from the old one and says what just started.
  function resetLive(text) {
    if (live.timer) { clearTimeout(live.timer); live.timer = 0; }
    live.pending = null;
    live.last = -1e9;
    if (text) announce(text);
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

  /* ================================================================
   * 13. Dispatch feed
   * ================================================================ */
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
      if (b) selectCountry(b.getAttribute('data-key'), { trigger: b });
    });
  }

  // Zombie-flight dispatches carry the map's marks beside their day stamp: a hollow square (zombies
  // walked off the plane) or an × (airport crews held them all).
  const zfClass = (gt) => (gt === 'zombieFlight' || gt === 'arrivalZ' || gt === 'detectedZ' ? ' is-zflight' : gt === 'zombieFlightHeld' ? ' is-zheld' : '');

  // Feed items, newest first: single events, or one line per (day, type) for low-priority
  // events that share both ("7 countries seal their borders: …").
  function feedItems(fromDay, toDay, max) {
    const evs = sim.events, items = [], groups = new Map();
    for (let k = evs.length - 1; k >= 0; k--) {
      const e = evs[k];
      if (e.day > toDay) continue;
      if (e.day < fromDay) break;
      if (items.length >= max && e.day < items[items.length - 1].day) break;
      if (zfAbsorbed(e)) continue;   // its host line tells it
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
    const e = it.evs[0];
    if (it.evs.length === 1) {
      const li = hel('li', { class: 'dispatch' + (prio(e) >= 60 ? ' pri-high' : '') + zfClass(groupType(e)), 'data-id': it.id });
      li._day = it.day;
      hel('time', { class: 'stamp' }, `Day ${e.day}`, li);
      if (e.key) hel('button', { type: 'button', class: 'dispatch-text link', 'data-key': e.key }, evText(e), li);
      else hel('span', { class: 'dispatch-text' }, evText(e), li);
      return li;
    }
    const li = hel('li', { class: 'dispatch is-group' + zfClass(it.type), 'data-id': it.id, 'data-gk': it.gk });
    li._day = it.day;
    hel('time', { class: 'stamp' }, `Day ${it.day}`, li);
    fillGroup(hel('p', { class: 'dispatch-text' }, null, li), it);
    return li;
  }
  function fillGroup(p, it) {
    const n = it.evs.length, open = feed.open.has(it.gk), shown = open ? n : Math.min(3, n);
    p.textContent = GROUP_TEXT[it.type](n) + ': ';
    for (let k = 0; k < shown; k++) {
      if (k > 0) p.appendChild(document.createTextNode(k === n - 1 ? ' and ' : ', '));
      const i = world.indexOf(it.evs[k].key);
      // "…: the Republic of the Congo, the Gambia, Bhutan and 1 more" (the link is the bare name). The article
      // and its name share a no-wrap span, so "the" is never left at the end of a line before a long name.
      const art = articleOf(i);
      const host = art ? hel('span', { class: 'nw' }, art, p) : p;
      hel('button', { type: 'button', class: 'link', 'data-key': it.evs[k].key, title: evText(it.evs[k]) }, nameOf(i), host);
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

  /* ================================================================
   * 14. Leaderboard
   * ================================================================ */
  const board = { tab: 'hit', list: null, foot: null, items: new Map() };

  function initBoard() {
    board.list = $('board-list');
    board.foot = $('board-foot');
    const tabs = [$('board-tab-hit'), $('board-tab-hold')];
    const select = (k, focus) => {
      board.tab = k === 0 ? 'hit' : 'hold';
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === k)); t.tabIndex = j === k ? 0 : -1; });
      board.list.setAttribute('aria-labelledby', tabs[k].id);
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
    board.list.setAttribute('aria-labelledby', 'board-tab-hit');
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
    hel('span', { class: 'name' }, nameOf(i), b);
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
    let untouched = 0, reached = 0;
    for (let i = 0; i < N; i++) {
      if (!world.inhabited[i]) continue;
      if (v.status[i] === ST.CLEAN) { untouched++; continue; }
      reached++;
      const left = leftFrac(i, v);
      rows.push({ i, left, lost: 1 - left, z: v.Z[i] });
    }
    const hit = board.tab === 'hit';
    if (hit) rows.sort((a, b) => (b.lost - a.lost) || (b.z - a.z) || (a.i - b.i));
    else rows.sort((a, b) => (b.left - a.left) || (a.z - b.z) || (a.i - b.i));
    const top = rows.slice(0, 8);

    const animate = !reduced() && !scrubbing() && board.list.offsetParent !== null && !!board.list.animate;
    const before = new Map();
    if (animate) for (const [k, li] of board.items) before.set(k, li.getBoundingClientRect().top);
    const keep = new Set(top.map((r) => r.i));
    for (const [k, li] of board.items) if (!keep.has(k)) { li.remove(); board.items.delete(k); }
    top.forEach((r, rank) => {
      let li = board.items.get(r.i);
      if (!li) { li = makeBoardRow(r.i); board.items.set(r.i, li); }
      const val = hit ? r.lost : r.left;
      const txt = fmtPct(val, 0);
      setText(li._rank, String(rank + 1));
      setText(li._val, `${txt} ${hit ? 'lost' : 'left'}`);
      setAttr(li._fill, 'width', f1(64 * val));
      setAttr(li._btn, 'aria-label', `${rank + 1}. ${nameOf(r.i)}: ${txt} of humans ${hit ? 'lost' : 'left'}`);
      if (board.list.children[rank] !== li) board.list.insertBefore(li, board.list.children[rank] || null);
    });
    if (animate) {
      for (const [k, li] of board.items) {
        const b = before.get(k);
        if (b == null) continue;
        const dy = b - li.getBoundingClientRect().top;
        if (Math.abs(dy) > 0.5) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], { duration: 300, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
    }
    setText(board.foot, hit
      ? (reached ? `${reached} ${reached === 1 ? 'country' : 'countries'} reached` : 'No countries reached yet')
      : `${untouched} ${untouched === 1 ? 'country' : 'countries'} untouched`);
  }

  /* ================================================================
   * 15. Table view
   * ================================================================ */
  const table = { sort: 'humans', dir: 1, built: false, rows: new Map(), hold: 0 };   // hold: time of a press on a row
  const TABLE_COLS = [
    { id: 'name', label: 'Country' }, { id: 'status', label: 'Status' }, { id: 'humans', label: 'Humans left %' },
    { id: 'zombies', label: 'Zombies' }, { id: 'first', label: 'First case' },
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
      else { table.sort = col; table.dir = col === 'name' || col === 'humans' || col === 'first' ? 1 : -1; }
      buildTableHead();
      renderTable();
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
    buildTableHead();
  }
  function buildTableHead() {
    const thead = $('country-table').tHead;
    thead.innerHTML = '<tr>' + TABLE_COLS.map((c) => {
      const sort = table.sort === c.id ? ` aria-sort="${table.dir > 0 ? 'ascending' : 'descending'}"` : '';
      return `<th scope="col"${sort}><button type="button" data-col="${c.id}">${esc(c.label)}</button></th>`;
    }).join('') + '</tr>';
  }
  function renderTable() {
    if (!tableOn || !sim) return;
    const v = viewData(), d = viewDay(), s = sim.state, rows = [];
    for (let i = 0; i < N; i++) {
      if (!world.inhabited[i]) continue;
      const fd = s.firstDay[i];
      rows.push({ i, name: nameOf(i), st: v.status[i], left: leftFrac(i, v), z: v.Z[i], first: fd >= 0 && fd <= d ? fd : Infinity });
    }
    const dir = table.dir;
    const cmp = {
      name: (a, b) => a.name.localeCompare(b.name),
      status: (a, b) => STATUS_RANK[a.st] - STATUS_RANK[b.st],
      humans: (a, b) => a.left - b.left,
      zombies: (a, b) => a.z - b.z,
      first: (a, b) => (a.first === b.first ? 0 : a.first < b.first ? -1 : 1),
    }[table.sort];
    rows.sort((a, b) => dir * cmp(a, b) || a.name.localeCompare(b.name));
    // Keyed rows, updated in place: the row buttons survive every tick, so keyboard focus and a
    // click in progress are never thrown away while the run plays (rows move only when the order changes).
    const tb = $('country-table').tBodies[0];
    const act = document.activeElement, hadFocus = !!(act && act !== document.body && tb.contains(act));
    // A press lasts well under 2 s; an older hold is a release the window never saw.
    const hold = table.hold > 0 && performance.now() - table.hold < 2000;
    rows.forEach((r, k) => {
      let tr = table.rows.get(r.i);
      if (!tr) { tr = makeTableRow(r.i); table.rows.set(r.i, tr); }
      const c = tr._c, sel = r.i === selIdx;
      setClass(tr, sel ? 'selected' : '');
      if (sel) setAttr(tr, 'aria-selected', 'true'); else if (tr.hasAttribute('aria-selected')) tr.removeAttribute('aria-selected');
      setClass(c.chip, 'chip chip--' + STATUS_KEYS[r.st]);
      setText(c.chip, STATUS_LABEL[r.st]);
      setText(c.left, fmtPct(r.left, 1));
      setText(c.z, fmtCount(r.z));
      setText(c.first, r.first === Infinity ? '—' : 'Day ' + r.first);
      if (hold && tr.parentNode === tb) return;
      const at = tb.children[k];
      if (at !== tr) tb.insertBefore(tr, at || null);
    });
    // Moving a row that holds focus blurs it: put focus back without scrolling.
    if (hadFocus && document.activeElement !== act && act.isConnected) focusEl(act);
  }
  function makeTableRow(i) {
    const tr = hel('tr', { 'data-key': keyOf(i) });
    const btn = hel('button', { type: 'button', class: 'link' }, nameOf(i), hel('td', null, null, tr));
    const chip = hel('span', { class: 'chip' }, '', hel('td', null, null, tr));
    tr._c = { btn, chip, left: hel('td', null, '', tr), z: hel('td', null, '', tr), first: hel('td', null, '', tr) };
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

  /* ================================================================
   * 16. Country panel
   * ================================================================ */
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
    cpc.rule = sv('line', { class: 'scrub-rule' }, svg);
    cpc.today = sv('line', { class: 'today-rule' }, svg);

    $('cp-close').addEventListener('click', () => closePanel());
    $('cp-name').setAttribute('tabindex', '-1');
    $('cp-origin').addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button[data-key]') : null;
      if (!b) return;
      selectCountry(b.getAttribute('data-key'));
      // The line was re-rendered for the new country: focus its own source link (so Enter keeps
      // walking up the chain), or its name at patient zero.
      focusEl($('cp-origin').querySelector('button[data-key]') || $('cp-name'));
    });
    $('cp-air').addEventListener('click', () => toggleOverride('air'));
    $('cp-border').addEventListener('click', () => toggleOverride('border'));
    $('cp-start').addEventListener('click', () => {
      if (selIdx < 0 || !world.inhabited[selIdx]) return;
      const key = keyOf(selIdx);
      setup.pz = key;
      keepFocus(() => {
        if (isPhone()) closePanel(false);
        // During the demo, "here" means the outbreak the visitor just watched: the demo's strain.
        // The new run then becomes the setup form's starting point (adoptRunSetup).
        startRun({ pz: key, params: Object.assign(setupParams(), quickStrain()), seed: setup.seed, autoplay: true });
      });
    });
    $('country').addEventListener('keydown', trapSheetTab);
    $('endcard').addEventListener('keydown', trapSheetTab);
    $('cp-strain').addEventListener('click', () => {
      if (selIdx < 0) return;
      setup.pz = keyOf(selIdx);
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
    const btn = $('cp-start'), lead = $('cp-lead');
    const id = ZSim.strainOf(Object.assign({}, setup.strain, quickStrain()));
    const label = ZSim.PRESETS[id] ? ZSim.PRESETS[id].label : 'custom-strain';
    setText(btn, `Start a ${label} outbreak here`);
    setDisabled(btn, !world.inhabited[i]);
    // In the demo the start button leads the panel (it is the point of clicking a country);
    // in a run of your own it sits with the other orders at the bottom.
    if (demoMode && btn.parentNode !== lead) lead.insertBefore(btn, lead.firstChild);
    else if (!demoMode && btn.parentNode === lead) $('country').querySelector('.actions').appendChild(btn);
    setHidden(lead, !demoMode);
  }

  // A control that can take focus right now (connected, enabled, rendered).
  const focusable = (t) => !!(t && t.isConnected && !t.disabled && !t.closest('[hidden]') && t.getClientRects().length > 0);
  // Focus is nowhere useful: on the body element, or on an element that was just removed or hidden.
  function focusLost() {
    const a = document.activeElement;
    return !a || a === document.body || !focusable(a);
  }
  // Runs a start/replay action; if it hid or moved the control that had focus, focus lands on Play.
  function keepFocus(fn) {
    const a = document.activeElement, had = !!(a && a !== document.body);
    const r = fn();
    if (had && focusLost()) focusEl($('btn-play'));
    return r;
  }

  // Sheet focus management. Every viewport remembers what opened the panel or end card; on phone
  // (bottom sheets) focus also moves in. On close, focus goes back to that trigger, or to Play when
  // the trigger is gone; on desktop only when the closed panel held focus (never yanked otherwise).
  function sheetOpened(el, trigger) {
    const a = document.activeElement;
    sheetReturn.set(el, trigger || (a && a !== document.body && !el.contains(a) ? a : null));
    if (!isPhone()) return;
    const close = el.querySelector('#cp-close, #ec-close');
    setTimeout(() => { if (!el.hidden) focusEl(close); }, 0);
  }
  function sheetClosed(el, restore, hadFocus) {
    const t = sheetReturn.get(el);
    sheetReturn.delete(el);
    if (restore === false || !(hadFocus || isPhone())) return;
    focusEl(focusable(t) ? t : $('btn-play'));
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
  function selectCountry(key, opts) {
    const i = world.indexOf(key);
    if (i < 0) return;
    opts = opts || {};
    selIdx = i;
    raise(i);
    updateMapClasses();
    const panel = $('country');
    const wasHidden = panel.hidden;
    if (isPhone() && !$('endcard').hidden) { closeEndcard(false); endDisplaced = true; }
    panel.hidden = false;
    renderPanel(true);
    if (tableOn) renderTable();
    if (wasHidden) sheetOpened(panel, opts.trigger);
    if (!isPhone() && !isDesktop()) {
      try { panel.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ }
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
    p.hidden = true;
    selIdx = -1;
    updateMapClasses();
    if (tableOn) renderTable();
    if (back) { sheetReturn.delete(p); showEndcard(trigger); }
    else sheetClosed(p, restore, hadFocus);
  }

  function renderPanel(full) {
    const panel = $('country');
    if (!sim || panel.hidden || selIdx < 0) return;
    const i = selIdx, c = world.countries[i], v = viewData(), d = viewDay(), st = v.status[i], inh = !!world.inhabited[i];
    setText($('cp-name'), c.name);
    const chip = $('cp-status');
    setClass(chip, 'chip chip--' + STATUS_KEYS[st]);
    setText(chip, STATUS_LABEL[st]);
    const R = inh ? hiddenOf(i, v) : 0;
    if (inh) {
      setText($('cp-humans'), `${fmtCount(humansOf(i, v))} · ${fmtPct(leftFrac(i, v), 0)}`);
      setText($('cp-zombies'), fmtCount(v.Z[i]));
      setText($('cp-bitten'), fmtCount(v.E[i]));
      setText($('cp-dead'), fmtCount(v.D[i]));
    } else {
      ['cp-humans', 'cp-zombies', 'cp-bitten', 'cp-dead'].forEach((id) => setText($(id), '—'));
    }
    // In hiding (part of "Humans left"), with its share of the country's people, while anyone hides.
    const hidRow = $('cp-hidden-row');
    if (hidRow) {
      setHidden(hidRow, !(R > 0));
      if (R > 0) setText($('cp-hidden'), `${fmtCount(R)} · ${fmtPct(R / pop0[i], 1)}`);
    }
    setHTML($('cp-origin'), originHTML(i, d));
    drawCountryChart(i);
    renderCpTimeline(i, d);
    let x = null;
    if (inh) { try { x = sim.explain(keyOf(i)); } catch (e) { x = null; } }
    renderWhy(i, x);
    if (full || !$('cp-bars')._for || $('cp-bars')._for !== i) renderBullets(i);
    renderBehaviour(i, x);
    renderLevers(i);
    renderStart(i);
  }

  function originHTML(i, d) {
    if (!world.inhabited[i]) return 'Uninhabited. There is nobody here to infect.';
    const L = lineage(i);
    if (L.first < 0) return 'Not reached';
    if (L.first > d) return `Not reached by day ${d}`;
    if (L.via === 1) return `Patient zero · Day ${L.first}`;
    const src = L.src >= 0
      ? `${esc(articleOf(L.src))}<button type="button" class="link" data-key="${keyOf(L.src)}">${esc(nameOf(L.src))}</button>`
      : 'an unknown source';
    let how = '';
    if (L.via === 2) {
      how = L.fa >= 0 && L.ta >= 0 ? `flight ${esc(aptCode(L.fa))}→${esc(aptCode(L.ta))}` : 'flight';
      if (L.zf) how += ` · <span class="zf-note">${esc(ARRIVED_AS[L.zf])}</span>`;
    }
    else if (L.via === 3) how = 'land border';
    else if (L.via === 4) how = 'by sea or tunnel';
    return `Infected via ${src}${how ? ' · ' + how : ''} · Day ${L.first}`;
  }

  function drawCountryChart(i) {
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
    const paths = [cpc.pHum, cpc.pHid, cpc.pBit, cpc.pBitH, cpc.pZom, cpc.pDead, cpc.pLogZ, cpc.pLogZHalo, cpc.pLogB, cpc.pLogBHalo];
    if (!world.inhabited[i]) {
      paths.forEach((p) => p.setAttribute('d', ''));
      setHidden(cpc.rule, true);
      setHidden(cpc.today, true);
      return;
    }
    const A = countryArrays(i, D);
    const P = stackPaths(A, X, Y, 0, w);
    cpc.pHum.setAttribute('d', P.hum);
    cpc.pHid.setAttribute('d', P.hid || '');
    cpc.pBit.setAttribute('d', P.bit);
    cpc.pBitH.setAttribute('d', P.bit);
    cpc.pZom.setAttribute('d', P.zom);
    cpc.pDead.setAttribute('d', P.dead);
    const zd = logPath(A.z, A.len, X, YL, w), bd = logPath(A.e, A.len, X, YL, w);
    cpc.pLogZ.setAttribute('d', zd); cpc.pLogZHalo.setAttribute('d', zd);
    cpc.pLogB.setAttribute('d', bd); cpc.pLogBHalo.setAttribute('d', bd);
    const xs = f1(X(viewDay()));
    cpc.rule.setAttribute('x1', xs); cpc.rule.setAttribute('x2', xs);
    cpc.rule.setAttribute('y1', m.t); cpc.rule.setAttribute('y2', h - m.b);
    setHidden(cpc.rule, !scrubbing());
    const xt = f1(X(D));
    cpc.today.setAttribute('x1', xt); cpc.today.setAttribute('x2', xt);
    cpc.today.setAttribute('y1', m.t); cpc.today.setAttribute('y2', h - m.b);
    setHidden(cpc.today, D === 0);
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
    add('Detected', s.detectDay[i], 'chip chip--detected');
    if (airDeg[i]) add('Flights grounded', s.airDay[i], 'chip');
    if (landDeg[i]) add('Borders sealed', s.borderDay[i], 'chip');
    add('Martial law', s.lockDay[i], 'chip chip--lockdown');
    add('Collapsed', s.collapseDay[i], 'chip chip--collapsed');
    add('Fallen', s.fallDay[i], 'chip chip--fallen');
    // "Cleared" only while the country is cleared on the viewed day; an earlier episode that
    // burned out and came back reads as such, in a neutral chip.
    const ch = clearHistory(i, d), clearedNow = viewData().status[i] === ST.CLEARED;
    if (ch.first >= 0 && (!clearedNow || ch.back >= 0)) {
      add('Burned out', ch.first, 'chip');
      add('Returned', ch.back, 'chip');
    }
    if (clearedNow) add('Cleared', ch.last, 'chip chip--cleared');
    items.sort((a, b) => a.day - b.day);
    setHTML($('cp-timeline'), items.map((it) => `<li class="${it.cls}">${esc(it.label)} <span class="chip-day">Day ${it.day}</span></li>`).join(''));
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
    if (!x) { setText(el, ''); return; }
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
    if (scrubbing()) txt += ` (Rates as of day ${sim.day}.)`;
    setText(title, head);
    setText(el, txt);
  }

  let gunsMax = 100;
  function renderBullets(i) {
    const box = $('cp-bars');
    box._for = i;
    if (!world.inhabited[i]) { setHTML(box, ''); return; }
    const c = world.countries[i], med = world.medians || {};
    const defs = [
      ['Health system', 'healthIndex', 1, (v) => v.toFixed(2)],
      ['Military', 'milIndex', 1, (v) => v.toFixed(2)],
      ['State capacity', 'govIndex', 1, (v) => v.toFixed(2)],
      ['Guns per 100', 'gunsPer100', gunsMax, (v) => v.toFixed(v < 10 ? 1 : 0)],
    ];
    setHTML(box, defs.map(([label, k, max, fmt]) => {
      const val = +c[k] || 0, m = +med[k] || 0;
      const w = (clamp01(val / max) * 100).toFixed(1), ml = (clamp01(m / max) * 100).toFixed(1);
      return `<div class="bullet"><span class="bullet-label">${esc(label)}</span>` +
        `<span class="bullet-track"><span class="bullet-fill" style="width:${w}%"></span>` +
        `<span class="bullet-median" style="left:${ml}%" title="World median ${esc(fmt(m))}"></span></span>` +
        `<span class="bullet-value">${esc(fmt(val))}</span></div>`;
    }).join(''));
  }

  // Behaviour meters (realism package 2, SPEC §10.9): fear, fighters' experience and cordons, read from explain()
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
      html += meterRow('meter-fear', 'Fear', 'How frightened people are of the dead (0 to 1), from the attacks of the last few weeks. Fear keeps people apart.',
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
    const inh = !!world.inhabited[i];
    const ov = (sim.overrides && sim.overrides.get(keyOf(i))) || {};
    const dis = !inh || demoMode || !!sim.outcome || scrubbing();
    const air = $('cp-air'), bor = $('cp-border');
    // An order with nothing to act on (no air routes, no land borders or sea links) is not offered.
    const noAir = inh && !airDeg[i], noLand = inh && !landDeg[i];
    setAttr(air, 'aria-pressed', ov.air === 'closed');
    setAttr(bor, 'aria-pressed', ov.border === 'closed');
    setDisabled(air, dis || noAir);
    setDisabled(bor, dis || noLand);
    const why = !inh ? 'Nobody lives here' : demoMode ? 'Start your own outbreak to give orders' : sim.outcome ? 'The run has ended' : scrubbing() ? 'Return to live to give orders' : '';
    air.title = why || (noAir ? 'No air routes: there are no flights to ground' : 'Order this country to ground all flights');
    bor.title = why || (noLand ? 'No land borders or sea links to seal' : 'Order this country to seal its land borders');
    // The reasons are visible text too (a title never shows on touch).
    const notes = [];
    if (inh) {
      if (why) notes.push(why + '.');
      if (noAir) notes.push(`${nameStart(i)} has no air routes, so there are no flights to ground.`);
      if (noLand) notes.push(`${nameStart(i)} has no land borders or sea links to seal.`);
      // The button shows the order; say so when the country already did it without one.
      if (!why) {
        const f = sim.state.flags[i];
        const a = !noAir && !!(f & FLAG.AIR_CLOSED) && ov.air !== 'closed', b = !noLand && !!(f & FLAG.BORDER_CLOSED) && ov.border !== 'closed';
        if (a && b) notes.push('It has already grounded its flights and sealed its borders on its own.');
        else if (a) notes.push('It has already grounded its flights on its own.');
        else if (b) notes.push('It has already sealed its borders on its own.');
      }
    }
    const note = $('cp-note');
    setText(note, notes.join(' '));
    setHidden(note, !notes.length);
  }

  function toggleOverride(kind) {
    if (selIdx < 0 || !sim || sim.outcome || demoMode || !world.inhabited[selIdx]) return;
    // Possessive: plural names take a bare apostrophe ("the United States' flight ban").
    const key = keyOf(selIdx), base = nameIn(selIdx);
    const nm = /s$/.test(base) && /^the /.test(base) ? base + "'" : base + "'s";
    const ov = (sim.overrides && sim.overrides.get(key)) || {};
    const next = ov[kind] === 'closed' ? 'auto' : 'closed';
    const what = kind === 'air' ? 'flight ban' : 'sealed borders';
    const label = next === 'closed' ? `${nm} ${what}` : `lifting ${nm} ${what}`;
    intervene(label, () => sim.setOverride(key, { [kind]: next }));
    renderPanel(false);
  }

  /* ================================================================
   * 17. Sliders (shared) and world response
   * ================================================================ */
  function stepIndex(meta, value) {
    let best = 0, bd = Infinity;
    meta.steps.forEach((s, k) => { const d = Math.abs(s - value); if (d < bd) { bd = d; best = k; } });
    return best;
  }
  function fmtParam(meta, v, long) {
    const idx = stepIndex(meta, v);
    // Cordons (SPEC §10.9): the value text names the lever ("Internal cordons: Nationwide").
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
    if (meta.key === 'cordons') return `${meta.help} ${CORDON_HELP[stepIndex(meta, v)] || ''}`.trim();
    return meta.key === 'travelPolicy' ? (POLICY_HELP[stepIndex(meta, v)] || meta.help) + ' Closures already in force stay; pending ones are re-checked under the new policy.' : meta.help;
  }
  function sliderRow(meta, value, onInput, onChange) {
    const idx = stepIndex(meta, value);
    const row = hel('div', { class: 'slider-row', 'data-param': meta.key });
    hel('label', { for: 'p-' + meta.key }, meta.label, row);
    const out = hel('output', { id: 'o-' + meta.key, for: 'p-' + meta.key }, fmtParam(meta, meta.steps[idx]), row);
    const inp = hel('input', {
      type: 'range', id: 'p-' + meta.key, min: 0, max: meta.steps.length - 1, step: 1, value: idx,
      'aria-valuetext': fmtParam(meta, meta.steps[idx], true), 'aria-describedby': meta.help ? 'h-' + meta.key : null,
    }, null, row);
    if (meta.help) hel('p', { class: 'help', id: 'h-' + meta.key }, sliderHelp(meta, meta.steps[idx]), row);
    inp.addEventListener('input', () => {
      const v = meta.steps[+inp.value];
      out.textContent = fmtParam(meta, v);
      inp.setAttribute('aria-valuetext', fmtParam(meta, v, true));
      if (meta.help) setText($('h-' + meta.key), sliderHelp(meta, v));
      if (onInput) onInput(meta, v);
    });
    if (onChange) {
      // Each arrow-key step fires "change": settle keyboard steps for a moment, so stepping
      // Measured → Fortress is one intervention (one ghost line), not two.
      let kbd = false, timer = 0;
      inp.addEventListener('keydown', () => { kbd = true; });
      inp.addEventListener('pointerdown', () => { kbd = false; });
      inp.addEventListener('change', () => {
        clearTimeout(timer);
        if (kbd) timer = setTimeout(() => onChange(meta, meta.steps[+inp.value]), 700);
        else onChange(meta, meta.steps[+inp.value]);
      });
    }
    return row;
  }
  function setSlider(key, value) {
    const inp = $('p-' + key), meta = META_BY_KEY[key];
    if (!inp || !meta) return;
    const idx = stepIndex(meta, value);
    if (+inp.value !== idx) inp.value = String(idx);
    setText($('o-' + key), fmtParam(meta, meta.steps[idx]));
    setAttr(inp, 'aria-valuetext', fmtParam(meta, meta.steps[idx], true));
    if (meta.help) setText($('h-' + key), sliderHelp(meta, meta.steps[idx]));
  }

  function initResponse() {
    const box = $('response-sliders');
    box.textContent = '';
    RESPONSE_META.forEach((m) => box.appendChild(sliderRow(m, ZSim.DEFAULT_PARAMS[m.key], null, onResponseChange)));
  }
  function syncResponseSliders() {
    if (!sim) return;
    RESPONSE_META.forEach((m) => setSlider(m.key, sim.params[m.key]));
  }
  // A finished run is read-only: the response sliders are disabled and say so.
  const RESP_NOTE = 'Changes apply immediately. The old future stays as a dashed ghost line on the timeline.';
  function syncResponseState() {
    const over = !!(sim && sim.outcome);
    RESPONSE_META.forEach((m) => setDisabled($('p-' + m.key), over));
    setText($('resp-note'), over ? 'This run has ended. Replay it or start a new outbreak to try other responses.' : RESP_NOTE);
  }
  function onResponseChange(meta, v) {
    if (!sim || sim.outcome) return;
    setup.resp[meta.key] = v;
    updateCode();
    const old = sim.params[meta.key];
    if (old === v) return;
    intervene(changePhrase(meta, v), () => sim.setParams({ [meta.key]: v }), keptPhrase(meta, old));
  }
  // What a response change is called in "Without …" (the ghost label) and in the result sentence.
  function changePhrase(meta, v) {
    if (meta.key === 'travelPolicy') return `${fmtParam(meta, v)} travel policy`;
    if (meta.key === 'cordons') return ['lifting the cordons', 'hot-zone cordons', 'nationwide cordons'][stepIndex(meta, v)] || 'cordons';
    return `${meta.label.toLowerCase()} ${fmtParam(meta, v)}`;
  }
  // The ghost keeps the old setting. "Without hot-zone cordons" would read as "no cordons" when the step was down from
  // Nationwide, so a cordons change made while cordons were already on names the setting the ghost kept instead:
  // "With nationwide cordons kept: 86% left". Null for every other change (the "Without …" label).
  function keptPhrase(meta, old) {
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
  // Steps each sim to its end, slice by slice; stops quietly once alive() is false.
  function runSliced(sims, alive, onDone) {
    const tick = () => {
      if (!alive()) return;
      const t0 = performance.now(), budget = sliceBudget();
      for (const s of sims) {
        while (!simDone(s)) {
          if (!s.step(1)) break;
          if (performance.now() - t0 >= budget) { yieldTask(tick); return; }
        }
      }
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
  const endLeft = (s) => s.history.humans[s.day] / world.W0;
  let ghostTok = 0;
  // kept: optional phrase for the ghost's old setting ("with nationwide cordons kept"); without it the ghost is
  // "Without {what}".
  function intervene(what, apply, kept) {
    if (!sim) return;
    if (scrubbing()) setViewDay(sim.day);
    let g = null;
    if (sim.day > 0 && !sim.outcome) { try { g = lightClone(sim); } catch (e) { g = null; } }
    try { apply(); } catch (e) { if (window.console) console.warn('Zed Atlas:', e); return; }
    if (demoMode) leaveDemo();
    // Odds computed under the old settings no longer describe this run.
    resetOdds();
    handleFresh(takeEvents());
    drawStory(true);
    renderView();
    if (!g) return;
    const owner = sim, fromDay = sim.day, tok = ++ghostTok;
    let now = null;
    try { now = lightClone(sim); } catch (e) { now = null; }
    const alive = () => tok === ghostTok && sim === owner;
    setTimeout(() => {
      if (!alive()) return;
      runSliced(now ? [g, now] : [g], alive, () => {
        const was = endLeft(g);
        const label = kept ? `${cap1(kept)}: ${fmtPct(was, 0)} left` : `Without ${what}: ${fmtPct(was, 0)} left`;
        if (now) {
          const is = endLeft(now), pts = Math.round((is - was) * 100);
          const diff = pts === 0 ? 'no change' : `${pts > 0 ? '+' : MINUS}${Math.abs(pts)} ${Math.abs(pts) === 1 ? 'point' : 'points'}`;
          const sentence = `${cap1(what)}: ${fmtPct(is, 0)} of humans left by day ${now.day}, against ${fmtPct(was, 0)} ${kept || 'without it'} (${diff}).`;
          const res = $('resp-result');
          setText(res, sentence);
          setHidden(res, false);
          announce(sentence);
        }
        ghosts.push({ label, fromDay, humans: Float64Array.from(g.history.humans.subarray(0, g.day + 1)), endDay: g.day });
        while (ghosts.length > 2) ghosts.shift();
        drawGhosts();
        placeEndLabels();
        checkDomain(true);   // an ended run's fitted chart widens to show a ghost that ran longer
      });
    }, 250);
  }

  /* ================================================================
   * 18. Setup drawer
   * ================================================================ */
  const setup = { pz: '076', strain: {}, month: 3, seed: 1, resp: {} };
  let setupReturn = null;

  function setupParams() { return Object.assign({}, setup.strain, { startMonth: setup.month }, setup.resp); }

  function initSetup() {
    STRAIN_META.forEach((m) => { setup.strain[m.key] = ZSim.PRESETS.shambler.params[m.key]; });
    RESPONSE_META.forEach((m) => { setup.resp[m.key] = ZSim.DEFAULT_PARAMS[m.key]; });
    setup.month = ZSim.DEFAULT_PARAMS.startMonth || 3;
    setup.seed = randSeed();
    setup.pz = '076';

    const sel = $('pz-select');
    const opts = world.countries.map((c, i) => ({ c, i })).filter((o) => world.inhabited[o.i])
      .sort((a, b) => a.c.name.localeCompare(b.c.name));
    sel.innerHTML = opts.map((o) => `<option value="${o.c.key}">${esc(o.c.name)}</option>`).join('');
    sel.addEventListener('change', () => { setup.pz = sel.value; updateCode(); });
    $('pz-random').addEventListener('click', () => {
      let total = 0;
      const w = opts.map((o) => { const v = Math.max(0, +o.c.airPaxM || 0); total += v; return v; });
      let r = Math.random() * total, pick = opts[0];
      for (let k = 0; k < opts.length; k++) { r -= w[k]; if (r <= 0) { pick = opts[k]; break; } }
      setup.pz = pick.c.key;
      sel.value = setup.pz;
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
    const lab = hel('label', { class: 'preset' }, null, po);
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
    si.addEventListener('input', () => {
      const s = parseSeed(si.value);
      if (s == null) { si.setAttribute('aria-invalid', 'true'); return; }
      si.removeAttribute('aria-invalid');
      setup.seed = s;
      updateCode();
    });
    si.addEventListener('blur', () => { si.value = seedStr(setup.seed); si.removeAttribute('aria-invalid'); });
    $('seed-reroll').addEventListener('click', () => { setup.seed = randSeed(); si.value = seedStr(setup.seed); si.removeAttribute('aria-invalid'); updateCode(); });

    $('code-copy').addEventListener('click', copyCode);
    $('code-load').addEventListener('click', () => {
      const inp = $('code-input');
      const dec = decodeCode(inp.value);
      if (!dec) {
        inp.setAttribute('aria-invalid', 'true');
        flashButton($('code-load'), 'Invalid');
        codeStatus('That scenario code is not valid.');
        return;
      }
      loadIntoSetup(dec);
      // Show the loaded scenario in today's form (a Z1 code comes back as Z2), even while the field has focus, as it
      // does after Enter: updateCode() leaves a focused field alone, so Copy would hand out the old form.
      inp.value = encodeCode(setup.pz, setup.seed, setupParams()) || inp.value;
      flashButton($('code-load'), 'Loaded');
      codeStatus(`Scenario loaded: ${nameOfKey(dec.pz)}, ${strainName(setup.strain)} strain, seed ${seedStr(dec.seed)}.`);
    });
    $('code-input').addEventListener('input', () => { $('code-input').removeAttribute('aria-invalid'); codeStatus(''); });
    $('code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('code-load').click(); } });

    $('btn-start').addEventListener('click', () => keepFocus(() => {
      closeSetup(false);
      startRun({ pz: setup.pz, params: setupParams(), seed: setup.seed, autoplay: true });
    }));
    $('setup-close').addEventListener('click', () => closeSetup(true));
    $('btn-setup').addEventListener('click', () => ($('setup').hidden ? openSetup($('btn-setup')) : closeSetup(true)));
    syncSetupForm();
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

  function syncSetupForm() {
    const sel = $('pz-select');
    if (sel.value !== setup.pz) sel.value = setup.pz;
    STRAIN_META.forEach((m) => setSlider(m.key, setup.strain[m.key]));
    syncPresetRadio();
    renderStrainCard();
    $('month-select').value = String(setup.month);
    const si = $('seed-input');
    if (document.activeElement !== si) si.value = seedStr(setup.seed);
    updateCode();
  }

  function encodeCode(pz, seed, params) {
    try { return ZSim.encode({ patientZero: pz, seed: seed >>> 0, params }); } catch (e) { return ''; }
  }
  function updateCode() {
    const inp = $('code-input');
    if (!inp) return;
    const code = encodeCode(setup.pz, setup.seed, setupParams());
    if (document.activeElement !== inp) inp.value = code;
    inp.removeAttribute('aria-invalid');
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
    if (!d) return null;
    const key = toKey(d.patientZero);
    if (!key || !world.inhabited[world.indexOf(key)]) return null;
    return { pz: key, seed: d.seed >>> 0, params: d.params || {} };
  }
  function loadIntoSetup(dec) {
    setup.pz = dec.pz;
    setup.seed = dec.seed;
    STRAIN_META.forEach((m) => { if (dec.params[m.key] != null) setup.strain[m.key] = dec.params[m.key]; });
    RESPONSE_META.forEach((m) => { if (dec.params[m.key] != null) setup.resp[m.key] = dec.params[m.key]; });
    if (dec.params.startMonth != null) setup.month = dec.params.startMonth;
    syncSetupForm();
  }
  function copyCode() {
    const inp = $('code-input'), text = inp.value, btn = $('code-copy');
    const fallback = () => { try { inp.focus(); inp.select(); } catch (e) { /* ignore */ } flashButton(btn, 'Selected'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => flashButton(btn, 'Copied'), fallback);
      } else fallback();
    } catch (e) { fallback(); }
  }
  // The scenario-code row's own status line (role=status): cleared first, then written a beat
  // later, so a repeated message is announced again. Dispatches keep #live to themselves.
  function codeStatus(text) {
    const el = $('code-status');
    if (!el) return;
    clearTimeout(el._t);
    el.textContent = '';
    if (text) el._t = setTimeout(() => { el.textContent = text; }, 80);
  }
  function flashButton(btn, text) {
    if (!btn._label) btn._label = btn.textContent;
    btn.textContent = text;
    clearTimeout(btn._flash);
    btn._flash = setTimeout(() => { btn.textContent = btn._label; }, 1600);
  }

  function openSetup(trigger) {
    const el = $('setup');
    if (!el.hidden) return;
    syncSetupForm();
    el.hidden = false;
    $('btn-setup').setAttribute('aria-expanded', 'true');
    setupReturn = trigger || (document.activeElement !== document.body ? document.activeElement : null);
    setTimeout(() => focusEl($('pz-select')), 0);
  }
  function closeSetup(restore) {
    const el = $('setup');
    if (el.hidden) return;
    el.hidden = true;
    $('btn-setup').setAttribute('aria-expanded', 'false');
    if (restore && setupReturn && document.contains(setupReturn)) focusEl(setupReturn);
    setupReturn = null;
  }

  /* ================================================================
   * 19. End card
   * ================================================================ */
  function initEndcard() {
    $('ec-replay').addEventListener('click', () => keepFocus(replay));
    $('ec-replay').title = 'Replay from day 0 with the same seed and starting settings (mid-run changes are not kept)';
    $('ec-new').addEventListener('click', () => {
      if (run && run.demo) { closeEndcard(false); openSetup($('btn-setup')); }
      else keepFocus(newSeed);
    });
    $('ec-odds').addEventListener('click', () => {
      if (isPhone()) closeEndcard(false);
      runOdds();
      try { $('odds').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ }
    });
    $('ec-close').addEventListener('click', () => closeEndcard(true));
    $('ec-title').setAttribute('tabindex', '-1');
    $('final-pill').addEventListener('click', () => {
      const ec = $('endcard');
      setHidden($('final-pill'), true);
      try { ec.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ }
      focusEl($('ec-title'));
    });
    // The pill goes away once the end card has been scrolled into view.
    window.addEventListener('scroll', () => { if (!$('final-pill').hidden) showFinalPill(); }, { passive: true });
  }
  function onOutcome() {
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
    if (o.type === 'fell') return `The world fell. Day ${o.day}.`;
    if (o.type === 'contained') return s.humansLeftFrac > 0.99 ? `Contained. Day ${o.day}.` : `The dead are gone. Day ${o.day}.`;
    return `The long night. Day ${o.day}.`;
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
  function showEndcard(trigger) {
    const o = sim && sim.outcome;
    if (!o) return;
    const s = o.summary || {};
    const pzKey = s.patientZero || run.pz, pzI = world.indexOf(pzKey);
    const hold = holdoutOf(s, pzKey), holdI = hold ? world.indexOf(hold.key) : -1;
    const inhab = s.inhabited || world.inhabitedCount, fallen = s.countriesFallen || 0;
    const title = endTitle(o);
    let sub;
    if (o.type === 'fell') {
      // Say which rule ended it: half the nations gone, or fewer than one person in ten left.
      const standing = Math.max(0, inhab - fallen);
      if ((s.humansLeftFrac || 0) < worldFallHumans()) {
        sub = `Fewer than one in ten people are left: ${fmtPop(s.humansLeft)} still hold out.`;
      } else {
        // "In N countries" counts the people of the countries still standing only: since realism package 2 a fallen
        // country keeps its survivors in hiding, which the world total (s.humansLeft) includes.
        sub = `Half the world's nations (${fallen} of ${inhab}) are gone. ${cap1(fmtPop(standingHumans(s)))} people still hold out in ${standing} ${standing === 1 ? 'country' : 'countries'}.`;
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
      ['Countries fallen', `${fallen} of ${inhab}`],
      ['Fastest fall', ffI >= 0 ? `${nameStart(ffI)}: ${ff.days} ${ff.days === 1 ? 'day' : 'days'} from first case` : 'No country fell'],
      lastRow,
    );
    setHTML($('ec-stats'), rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join(''));
    const chain = s.chain || [];
    const lastI = chain.length ? world.indexOf(chain[chain.length - 1].key) : -1;
    setText($('ec-chain-title'), chain.length > 1 && lastI >= 0 ? `How it reached ${nameIn(lastI)}` : chain.length ? 'Where it began' : '');
    setHTML($('ec-chain'), chain.map((c, k) => {
      const via = typeof c.via === 'number' ? VIA[c.via] : (c.via || (k === 0 ? 'origin' : 'air'));
      const g = via === 'origin' || k === 0 ? 'origin' : via === 'land' ? 'land' : via === 'link' ? 'link' : 'air';
      const how = g === 'origin' ? 'Patient zero' : g === 'air' ? 'by air' : g === 'land' ? 'over land' : 'by sea or tunnel';
      return `<li class="chain-step">${glyph(g)}<span><span class="sr-only">${how}: </span>${esc(nameOfKey(c.key))} · D${c.day}</span></li>`;
    }).join(''));
    setText($('ec-new'), run && run.demo ? 'Start your own' : 'New seed');
    const ec = $('endcard');
    const wasHidden = ec.hidden;
    if (isPhone() && !$('country').hidden) closePanel(false);
    ec.hidden = false;
    if (wasHidden) sheetOpened(ec, trigger || null);
    showFinalPill();
  }
  // Tablet (and short or scrolled desktops): the end card can open off screen. A pill points to it
  // instead of yanking the page: over the map while the map's top is on screen, otherwise floating
  // at the bottom of the window; its arrow says which way the card is.
  function showFinalPill() {
    const pill = $('final-pill'), ec = $('endcard');
    if (!pill) return;
    let dir = 0;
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
    const float = dir < 0 || mt < 0 || mt > window.innerHeight - 80;
    // The map's containers use size containment (a containing block even for position: fixed),
    // so the floating pill moves to the document body, and back into the map when it docks there again.
    const home = float ? document.body : map.wrap;
    if (pill.parentNode !== home) {
      home.appendChild(pill);
      if (hadFocus) focusEl(pill);
    }
    pill.classList.toggle('is-floating', float);
    setText(pill.querySelector('.pill-arrow') || pill, dir > 0 ? '↓' : '↑');
  }
  function closeEndcard(restore) {
    const ec = $('endcard');
    setHidden($('final-pill'), true);
    if (ec.hidden) return;
    const hadFocus = ec.contains(document.activeElement);
    ec.hidden = true;
    sheetClosed(ec, restore, hadFocus);
  }

  /* ================================================================
   * 20. Odds ("Was it luck?")
   * ================================================================ */
  let oddsTok = 0;

  function initOdds() {
    $('odds-run').addEventListener('click', runOdds);
    labelOdds();
  }
  // 20 futures on wider screens, 8 on phone; the buttons say which.
  const oddsTotal = () => (isPhone() ? 8 : 20);
  function labelOdds() {
    const n = oddsTotal(), t = `Run ${n} futures`;
    setText($('odds-run'), t);
    setText($('ec-odds'), t);
    setText($('odds-blurb'), `Replay this outbreak ${n} times from day 0, with the same settings and different luck.`);
    if ($('odds-figure').classList.contains('is-empty')) setOddsFigure(null);
  }
  // The panel's big figure: "20 futures" (outlined) before a run, then the share of futures that
  // ended the way this run did (or, mid-run, the commonest ending). Decorative: #odds-text says it all.
  const ODDS_END = { fell: ['fell', 'is-fell'], survived: ['reached the long night', 'is-night'], contained: ['were contained', 'is-contained'] };
  let oddsLast = null;
  function setOddsFigure(r) {
    const fig = $('odds-figure');
    oddsLast = r;
    if (!r) {
      setClass(fig, 'odds-figure is-empty');
      setText($('odds-num'), String(oddsTotal()));
      setText($('odds-unit'), 'futures');
      return;
    }
    const mine = sim && sim.outcome && ODDS_END[sim.outcome.type] ? sim.outcome.type : null;
    const key = mine || ['fell', 'survived', 'contained'].reduce((a, b) => (r.n[b] > r.n[a] ? b : a));
    const [verb, cls] = ODDS_END[key];
    setClass(fig, 'odds-figure ' + cls);
    setText($('odds-num'), Math.round(100 * r.n[key] / r.total) + '%');
    setText($('odds-unit'), `of futures ${verb}${mine ? ', like this one' : ''}`);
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
  }
  function runOdds() {
    if (!sim || !run) return;
    const token = ++oddsTok;
    const total = isPhone() ? 8 : 20;
    const params = Object.assign({}, sim.params);
    const pz = run.pz, base = run.seed >>> 0, sc = run.seedCount || 5;
    const res = [];
    const btn = $('odds-run'), txt = $('odds-text');
    setDisabled(btn, true);
    txt.setAttribute('aria-busy', 'true');
    setHTML($('odds-bar'), '');
    setOddsFigure(null);
    setText(txt, `Running future 1 of ${total}…`);
    // Each future is a headless run (as ZSim.runHeadless makes it), stepped in short slices so the
    // page keeps playing and answering input while the futures run.
    let cur = null;
    const begin = () => {
      try {
        cur = ZSim.createSim(world, Object.assign({}, params), (base + res.length + 1) >>> 0, { history: false });
        cur.seedOutbreak(pz, sc);
      } catch (e) { cur = null; }
    };
    const slice = () => {
      if (token !== oddsTok) return;
      const t0 = performance.now(), budget = sliceBudget();
      while (performance.now() - t0 < budget) {
        if (!cur) begin();
        if (cur && !simDone(cur) && cur.step(1)) continue;
        const o = cur && cur.outcome;
        res.push(o ? { outcome: o.type, humansLeftFrac: o.summary.humansLeftFrac } : null);
        cur = null;
        if (res.length >= total) { finishOdds(res, total); return; }
        setText(txt, `Running future ${res.length + 1} of ${total}…`);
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
    const type = (r) => (!r ? null : typeof r.outcome === 'string' ? r.outcome : r.outcome && r.outcome.type);
    const n = { fell: 0, survived: 0, contained: 0 };
    const left = [];
    for (const r of res) {
      const t = type(r);
      if (t && n[t] != null) n[t]++;
      if (r && isFinite(r.humansLeftFrac)) left.push(r.humansLeftFrac);
    }
    left.sort((a, b) => a - b);
    const med = left.length ? (left.length % 2 ? left[(left.length - 1) / 2] : (left[left.length / 2 - 1] + left[left.length / 2]) / 2) : 0;
    const pct = (k) => Math.round(100 * k / total);
    const seg = (cls, label, k) => (k > 0 ? `<span class="seg ${cls}" style="width:${(100 * k / total).toFixed(2)}%"><span class="seg-label">${label} ${pct(k)}%</span></span>` : '');
    setHTML($('odds-bar'), seg('seg-fell', 'Fell', n.fell) + seg('seg-night', 'Long night', n.survived) + seg('seg-contained', 'Contained', n.contained));
    fitSegLabels();
    const txt = $('odds-text');
    txt.removeAttribute('aria-busy');
    setText(txt, `In ${total} futures: fell ${pct(n.fell)}%, long night ${pct(n.survived)}%, contained ${pct(n.contained)}%. Median humans left ${Math.round(med * 100)}%.`);
    setOddsFigure({ n, total });
    setDisabled($('odds-run'), false);
  }

  /* ================================================================
   * 21. Playback loop and transport
   * ================================================================ */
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
          acc -= 1;
          n++;
          if (!stepLive(sim) || sim.outcome) { acc = 0; break; }
        }
        if (acc > 1) acc = 1;
        if (n) onAdvance();
      }
      moving = fxRender(t);
    } finally {
      rafId = !document.hidden && ((playing && sim && !sim.outcome) || moving) ? requestAnimationFrame(frame) : 0;
    }
  }

  function play() {
    if (!sim || sim.outcome) return;
    if (scrubbing()) setViewDay(sim.day);
    if (playing) return;
    playing = true;
    acc = 0.6;
    bodyClass('is-playing', true);
    updateTransport();
    kick();
  }
  function pause() {
    if (playing) { playing = false; bodyClass('is-playing', false); }
    updateTransport();
  }
  function togglePlay() { if (playing) pause(); else play(); }
  function stepOnce() {
    if (!sim || sim.outcome) return;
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
    else status = `Paused · day ${sim.day}`;
    setText($('transport-status'), status);
  }

  function initTransport() {
    const play_ = $('btn-play'), step = $('btn-step');
    play_.innerHTML = ICON.play;
    play_._state = 'play';
    step.innerHTML = ICON.step;
    play_.addEventListener('click', () => { if (play_.getAttribute('aria-disabled') !== 'true') togglePlay(); });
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
    $('btn-live').addEventListener('click', () => { setViewDay(sim ? sim.day : 0); focusEl($('btn-play')); });
    initTransportDock();
  }

  // Phone: the transport stays in the page flow (nothing on the first screen hides under it), and
  // docks to the bottom of the screen once it has scrolled up out of view, so Play stays in reach
  // while reading the timeline and the panels below.
  function initTransportDock() {
    const slot = $('transport-slot'), tr = $('transport');
    if (!slot) return;
    let docked = false, raf = 0;
    const set = (on) => {
      if (on === docked) return;
      if (on) slot.style.minHeight = tr.offsetHeight + 'px';
      docked = on;
      bodyClass('transport-docked', on);
      if (!on) slot.style.minHeight = '';
    };
    // Scrolled past (the slot is above the viewport): dock. Below or in view: in the flow.
    const evalDock = () => { raf = 0; set(isPhone() && slot.getBoundingClientRect().bottom <= 0); };
    const queue = () => { if (!raf) raf = requestAnimationFrame(evalDock); };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    onMQ(MQ.phone, queue);
  }

  /* ================================================================
   * 22. Render pipeline and scrubbing
   * ================================================================ */
  const boardT = throttle(renderBoard, 500);
  const tableT = throttle(renderTable, 500);
  const panelT = throttle(() => renderPanel(false), 250);
  const tipT = throttle(renderTip, 250);

  function renderView() {
    if (!sim) return;
    updateMapClasses();
    updateOverlays();
    updateAirports();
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
    if (!evs.length) return;
    let best = null;
    for (const e of evs) {
      if (prio(e) >= 60 && (!best || prio(e) >= prio(best))) best = e;
      if ((e.type === 'arrival' || e.type === 'reinfected' || e.type === 'outbreak') && e.key) fxArrival(world.indexOf(e.key), e.day, evs.length < 40);
    }
    if (!scrubbing()) {
      feedUpdate(evs);
      considerHeadline(evs);
      if (best) announce(evText(best));
    }
  }

  // Called after the live sim advanced by one or more days.
  function onAdvance() {
    if (!sim) return;
    const fl = sim.flightsSince(fxDay);
    fxDay = sim.day;
    fxAddFlights(fl, false);
    handleFresh(takeEvents());
    renderView();
    checkDomain(true);
    if (!tl.tween) { drawAreas(); drawStory(false); drawRules(); }
    if (sim.day % 10 === 0) updateMapAria();
    if (sim.outcome) onOutcome();
  }

  function setViewDay(d) {
    if (!sim) return;
    d = clamp(Math.round(+d || 0), 0, sim.day);
    const next = d === sim.day ? null : d;
    if (next === scrubDay) return;
    const was = scrubDay != null;
    if (next != null && playing) pause();
    scrubDay = next;
    const now = scrubDay != null;
    if (now !== was) {
      bodyClass('is-scrubbing', now);
      setHidden($('btn-live'), !now);
      fxClearMotion();
    }
    rebuildFeed();
    headlineForView();
    renderView();
    drawRules();
    panelT(true);
    if (tip.idx >= 0) tipT(true);
    if (!now) boardT(true);
    fxRender(performance.now());
  }

  /* ================================================================
   * 23. Runs: start, replay, demo, hash
   * ================================================================ */
  function startRun(cfg) {
    cancelOdds();
    pause();
    if (tl.tween) { tl.tween.stop(); tl.tween = null; }
    ghosts = [];
    let s;
    try {
      s = ZSim.createSim(world, cfg.params, cfg.seed >>> 0, { history: true });
      s.seedOutbreak(cfg.pz, cfg.seedCount || 5);
      while (s.day < (cfg.preDays || 0) && !s.outcome) { if (!stepLive(s)) break; }
    } catch (e) {
      if (window.console) console.error('Zed Atlas: could not start the run', e);
      return false;
    }
    sim = s;
    run = { pz: cfg.pz, pzIdx: world.indexOf(cfg.pz), params0: Object.assign({}, sim.params), seed: sim.seed, seedCount: cfg.seedCount || 5, demo: !!cfg.demo };
    feed.open.clear();
    headline.seen.clear();
    setHidden($('resp-result'), true);
    demoMode = run.demo;
    bodyClass('is-demo', demoMode);
    setHidden($('demo-banner'), !demoMode || store.get('zed.demoDismissed') === '1');
    scrubDay = null;
    bodyClass('is-scrubbing', false);
    setHidden($('btn-live'), true);
    bodyClass('is-ended', false);
    endShownFor = null;
    closeEndcard(false);
    vcache.sim = null;
    evCursor = sim.events.length;
    fxDay = sim.day;
    fxClearMotion();
    fx.rings = [];
    fx.staticList = null;
    fx.staticKey = '';
    for (const e of sim.events) {
      if ((e.type === 'arrival' || e.type === 'outbreak') && e.key && sim.day - e.day < 7) fxArrival(world.indexOf(e.key), e.day, false);
    }
    tl.xMax = domainWant();
    tl.axisKey = ''; tl.storyKey = '';
    tl.ints = []; tl.intHover = false;
    hideStoryTip();
    endDisplaced = false;
    resetOdds();
    syncResponseSliders();
    syncResponseState();
    RESPONSE_META.forEach((m) => { setup.resp[m.key] = sim.params[m.key]; });
    rebuildFeed();
    headlineForView();
    positionPz();
    renderView();
    boardT(true);
    panelT(true);
    drawTimelineAll();
    updateMapAria();
    if (!run.demo) {
      const code = encodeCode(run.pz, run.seed, run.params0);
      if (code) { try { history.replaceState(null, '', '#' + code); } catch (e) { /* sandboxed */ } }
      setup.seed = run.seed;
      adoptRunSetup();
    }
    const willPlay = !!(cfg.autoplay && !reduced());
    // The live region forgets the old run and says what just started.
    resetLive(`${run.demo ? 'Demo outbreak' : 'New outbreak'}: ${strainName(run.params0)} strain, patient zero in ${nameIn(run.pzIdx)}. ` +
      (willPlay || (run.demo && !reduced()) ? 'Playing.' : `Paused at day ${sim.day}.`));
    if (willPlay) play();
    else updateTransport();
    fxRender(performance.now());
    return true;
  }

  function replay() {
    if (!run) return;
    startRun({ pz: run.pz, params: run.params0, seed: run.seed, seedCount: run.seedCount, demo: run.demo, autoplay: true });
  }
  function newSeed() {
    if (!run) return;
    startRun({ pz: run.pz, params: run.params0, seed: randSeed(), seedCount: run.seedCount, demo: false, autoplay: true });
  }
  // A run of the visitor's own becomes the setup form's starting point: its patient zero, strain
  // and start month (so the panel's "Start a {Strain} outbreak here" names the strain on screen,
  // not the form's default, after a quick start from the demo).
  function adoptRunSetup() {
    if (!run) return;
    setup.pz = run.pz;
    STRAIN_META.forEach((m) => { if (run.params0[m.key] != null) setup.strain[m.key] = run.params0[m.key]; });
    if (run.params0.startMonth != null) setup.month = run.params0.startMonth;
    updateCode();
    if (selIdx >= 0) renderStart(selIdx);
  }
  function leaveDemo() {
    if (!demoMode) return;
    demoMode = false;
    if (run) { run.demo = false; adoptRunSetup(); }
    bodyClass('is-demo', false);
    setHidden($('demo-banner'), true);
    if (selIdx >= 0) { renderLevers(selIdx); renderStart(selIdx); }
    if (!$('endcard').hidden) setText($('ec-new'), 'New seed');
  }

  function startDemo() {
    const D = ZSim.DEMO;
    const params = Object.assign({}, ZSim.DEFAULT_PARAMS, ZSim.PRESETS[D.preset].params);
    const ok = startRun({ pz: D.patientZero, params, seed: D.seed, seedCount: D.seedCount, demo: true, preDays: D.startDay, autoplay: false });
    if (!ok) return;
    // First frame: the last 3 days of infected flights, already in the air.
    fxAddFlights(sim.flightsSince(D.startDay - 3), true);
    fxRender(performance.now());
    if (!reduced()) play();
    else {
      focusEl($('btn-play'));
      // Focus never lands off-screen: bring Play into view (no smooth scroll under reduced motion).
      try { $('btn-play').scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ }
    }
  }

  function loadFromHash() {
    let h = '';
    try { h = decodeURIComponent(String(window.location.hash || '').replace(/^#/, '')); } catch (e) { h = ''; }
    if (!h) return false;
    const dec = decodeCode(h);
    if (!dec) return false;
    loadIntoSetup(dec);
    return startRun({ pz: dec.pz, params: Object.assign({}, ZSim.DEFAULT_PARAMS, dec.params), seed: dec.seed, autoplay: false });
  }

  /* ================================================================
   * 24. Keyboard shortcuts and help
   * ================================================================ */
  const SHORTCUTS = [
    [['Space'], 'Play or pause'], [['.'], 'Step one day'], [['←', '→'], 'View day −1 / +1 (Shift: ±10)'],
    [['1', '2', '3'], 'Speed'], [['R'], 'Replay (same seed)'], [['N'], 'New seed'], [['/'], 'Find a country'],
    [['S'], 'Open setup'], [['T'], 'Cycle theme: system, light, dark'], [['Esc'], 'Close sheet, drawer or popover'], [['?'], 'Shortcuts and data sources'],
  ];
  function initHelp() {
    $('help-list').innerHTML = SHORTCUTS.map(([keys, what]) =>
      `<div><dt>${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join(' ')}</dt><dd>${esc(what)}</dd></div>`).join('');
    $('help').setAttribute('tabindex', '-1');
    $('btn-help').addEventListener('click', () => toggleHelp());
    document.addEventListener('pointerdown', (e) => {
      if ($('help').hidden) return;
      if (e.target.closest && e.target.closest('#help, #btn-help')) return;
      closeHelp(false);
    });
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

  function handleEscape() {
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
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || t.isContentEditable) return;
    // Inside the setup drawer or the help popover, only Esc and "?" act: R, N, Space and the arrows
    // would otherwise replay, reseed or scrub the run behind the dialog.
    if (t.closest && t.closest('#setup, #help')) { if (e.key === '?') toggleHelp(); return; }
    const role = t.getAttribute ? t.getAttribute('role') : null;
    switch (e.key) {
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
        break;
      case '1': case '2': case '3': setSpeed(+e.key, true); break;
      case 'r': case 'R': keepFocus(replay); break;
      case 'n': case 'N': keepFocus(newSeed); break;
      case '/': e.preventDefault(); if (tableOn) setTable(false); focusEl($('country-search')); break;
      case 's': case 'S': openSetup(document.activeElement); break;
      case 't': case 'T': cycleTheme(); break;
      case '?': toggleHelp(); break;
      default: break;
    }
  }

  /* ================================================================
   * 25. Map tools, search, banner, resize
   * ================================================================ */
  function initMapTools() {
    document.querySelectorAll('#region-chips button').forEach((b) => b.addEventListener('click', () => setRegion(b.dataset.region, true)));
    $('btn-metric').addEventListener('click', () => {
      metricHumans = !metricHumans;
      bodyClass('metric-humans', metricHumans);
      setAttr($('btn-metric'), 'aria-pressed', metricHumans);
      fillLegendStages();
      updateMapClasses();
    });
    $('btn-table').addEventListener('click', () => setTable(!tableOn));
    $('btn-theme').addEventListener('click', cycleTheme);

    const dl = $('country-options');
    const names = world.countries.filter((c) => c.key !== '010').map((c) => c.name).sort((a, b) => a.localeCompare(b));
    dl.innerHTML = names.map((n) => `<option value="${esc(n)}"></option>`).join('');
    const inp = $('country-search');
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
      if (!c) { if (fuzzy) inp.setAttribute('aria-invalid', 'true'); return; }
      inp.removeAttribute('aria-invalid');
      if (selIdx === world.indexOf(c.key) && !$('country').hidden) return;
      selectCountry(c.key, { trigger: inp });
    };
    inp.addEventListener('change', () => go(false));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(true); } });
    inp.addEventListener('input', (e) => {
      inp.removeAttribute('aria-invalid');
      if (e.inputType === 'insertReplacementText') go(false);   // picked from the list
    });

    if (mq('(pointer: coarse)').matches) setText($('demo-verb'), 'Tap');
    $('demo-dismiss').addEventListener('click', () => {
      setHidden($('demo-banner'), true);
      store.set('zed.demoDismissed', '1');
      focusEl($('btn-play'));
    });
  }

  let layoutRaf = 0;
  function scheduleLayout() {
    if (layoutRaf) return;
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
    onMQ(MQ.desktop, positionCallout);
    onMQ(MQ.reduced, () => { fxClearMotion(); fx.staticList = null; fxRender(performance.now()); });
    onMQ(MQ.dark, onThemeChange);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (rafId > 0) { cancelAnimationFrame(rafId); rafId = 0; } }
      else kick();
    });
    window.addEventListener('hashchange', () => {
      let h = '';
      try { h = decodeURIComponent(String(window.location.hash || '').replace(/^#/, '')); } catch (e) { h = ''; }
      const dec = decodeCode(h);
      if (!dec) return;
      const cur = run && !run.demo ? encodeCode(run.pz, run.seed, run.params0) : '';
      if (encodeCode(dec.pz, dec.seed, dec.params) === cur) return;
      loadIntoSetup(dec);
      startRun({ pz: dec.pz, params: Object.assign({}, ZSim.DEFAULT_PARAMS, dec.params), seed: dec.seed, autoplay: false });
    });
  }

  /* ================================================================
   * 26. Debug hook (automated tests)
   * ================================================================ */
  function exposeDebug() {
    window.ZedDebug = {
      get sim() { return sim; },
      get viewDay() { return viewDay(); },
      get world() { return world; },
      get timelineMax() { return tl.xMax; },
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
      // Arcs on the canvas by kind (0 bitten, 1 zombies aboard, 2 held) and the first-arrival notes.
      fxStats() {
        const kinds = [0, 0, 0], still = [0, 0, 0];
        fx.arcs.forEach((a) => { kinds[a.kind]++; });
        (fx.staticList || []).forEach((a) => { still[a.kind]++; });
        const n = arrivedAs.get(sim);
        return { arcs: fx.arcs.length, kinds, still, arrivedAsZombies: n ? Array.from(n).filter((x) => x > 0).length : 0 };
      },
    };
  }

  /* ================================================================
   * 27. Init (SPEC §6)
   * ================================================================ */
  function init() {
    world = ZSim.createWorld(ZDATA);
    N = world.n;
    pop0 = Float64Array.from(world.countries, (c, i) => (world.inhabited[i] ? +c.pop || 0 : 0));
    gunsMax = Math.max(1, ...world.countries.map((c, i) => (world.inhabited[i] ? +c.gunsPer100 || 0 : 0)));
    // Routes per country (air: in + out; land and sea links are symmetric): an order to ground
    // flights or seal borders where there are none would change nothing.
    airDeg = new Int32Array(N);
    landDeg = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      airDeg[i] += world.airFrom[i + 1] - world.airFrom[i];
      for (let e = world.airFrom[i]; e < world.airFrom[i + 1]; e++) airDeg[world.airTo[e]]++;
      landDeg[i] = world.landFrom[i + 1] - world.landFrom[i];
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
    initMapTools();
    document.addEventListener('keydown', onKey);
    setSpeed(speed, false);
    layoutMap(true);
    layoutTimeline(true);
    initResize();
    exposeDebug();

    if (!loadFromHash()) startDemo();
    readTokens();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layoutTimeline(true); scheduleLayout(); positionCallout(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
