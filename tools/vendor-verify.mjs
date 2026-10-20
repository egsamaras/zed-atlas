#!/usr/bin/env node
// tools/vendor-verify.mjs (package 12, plan §2.3): no network. Recomputes every vendored file's, licence's and notice's
// hashes and size against vendor/manifest.json, and finds no file in vendor/ that the manifest does not list.
//
//   node tools/vendor-verify.mjs                     checks vendor/ (build.mjs runs the same check before assembling)
//   node tools/vendor-verify.mjs --offline <file>    also checks a built offline file: each vendored script (the two inline
//                                                    scripts right before window.ZDATA, in the manifest's order) and each
//                                                    font (its @font-face rule's data: source) must be the vendored bytes,
//                                                    after reversing exactly the build's `escapeRewrites` (0 for both
//                                                    scripts at package 12). An auditor's check that the file carries
//                                                    exactly the published bytes.
// It prints pass, or each problem, and exits non-zero on any.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MANIFEST = 'vendor/manifest.json';

const h = (alg, buf, enc) => createHash(alg).update(buf).digest(enc);
export function loadManifest(root = ROOT) {
  return JSON.parse(readFileSync(path.join(root, MANIFEST), 'utf8'));
}
// The entries that ship in the offline file: page scripts in document order, then fonts.
export const pageEntries = (m) => m.files.filter((f) => f.role === 'page');
export const fontEntries = (m) => m.files.filter((f) => f.role === 'font');

function walk(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p, base));
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}

/** Checks vendor/ against its manifest. @returns {{ok: boolean, problems: string[], files: number, licences: number}} */
export function verifyVendor({ root = ROOT } = {}) {
  const problems = [];
  let m;
  try { m = loadManifest(root); } catch (e) { return { ok: false, problems: [`${MANIFEST}: ${e.code === 'ENOENT' ? 'missing (run tools/vendor-fetch.mjs)' : e.message}`], files: 0, licences: 0 }; }
  const vdir = path.join(root, 'vendor');
  const listed = new Set(['manifest.json']);
  const read = (rel, what) => { try { return readFileSync(path.join(vdir, rel)); } catch (e) { problems.push(`vendor/${rel} (${what}) is missing`); return null; } };
  let files = 0, licences = 0;
  const licSeen = new Set();
  for (const f of m.files) {
    if (f.role === 'tool') continue;
    listed.add(f.path);
    const b = read(f.path, f.name);
    if (b) {
      files++;
      if (b.length !== f.size) problems.push(`vendor/${f.path}: ${b.length} bytes, the manifest says ${f.size}`);
      if (h('sha256', b, 'hex') !== f.sha256) problems.push(`vendor/${f.path}: sha256 differs from the manifest`);
      if (h('sha384', b, 'base64') !== f.sha384) problems.push(`vendor/${f.path}: sha384 differs from the manifest`);
      if (h('sha512', b, 'base64') !== f.sha512) problems.push(`vendor/${f.path}: sha512 differs from the manifest`);
    }
    for (const [rel, sum, what] of [[f.licenceFile, f.licenceSha256, 'licence'], [f.noticesFile, f.noticesSha256, 'notices']]) {
      if (!rel) { if (what === 'licence') problems.push(`${f.name}: no licence file in the manifest`); continue; }
      listed.add(rel);
      if (licSeen.has(rel)) continue;
      licSeen.add(rel);
      const l = read(rel, what);
      if (l) { licences++; if (h('sha256', l, 'hex') !== sum) problems.push(`vendor/${rel}: sha256 differs from the manifest`); }
    }
  }
  let present = [];
  try { present = walk(vdir); } catch (e) { problems.push('vendor/ is missing'); }
  for (const rel of present) if (!listed.has(rel) && !/(^|\/)\.DS_Store$/.test(rel)) problems.push(`vendor/${rel} is not in the manifest`);
  return { ok: problems.length === 0, problems, files, licences };
}

// Reverses escapeScript's two rewrites (build.mjs): `<\/` back to `</` and `<\!--` back to `<!--`.
const unescape = (s) => s.replace(/<\\\//g, '</').replace(/<\\!--/g, '<!--');

/** Checks a built offline file against the manifest. @returns {{ok: boolean, problems: string[], scripts: number, fonts: number}} */
export function verifyOffline(html, { root = ROOT, manifest } = {}) {
  const m = manifest || loadManifest(root);
  const problems = [];
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const z = scripts.findIndex((s) => s[1].startsWith('window.ZDATA='));
  const pages = pageEntries(m);
  let nScripts = 0, nFonts = 0;
  if (z < pages.length) problems.push('the offline file has no window.ZDATA script with the vendored scripts before it');
  else {
    pages.forEach((f, k) => {
      const body = scripts[z - pages.length + k][1];
      const back = (f.escapeRewrites || 0) > 0 ? unescape(body) : body;
      const rewrites = body.length - back.length;
      if (rewrites !== (f.escapeRewrites || 0)) problems.push(`${f.name}: ${rewrites} escape rewrites reversed, the manifest says ${f.escapeRewrites || 0}`);
      if (h('sha256', Buffer.from(back, 'utf8'), 'hex') !== f.sha256) problems.push(`${f.name}: the inlined script is not the vendored file (sha256 differs)`);
      else nScripts++;
    });
  }
  const faces = [...html.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((x) => x[1]);
  for (const f of fontEntries(m)) {
    const ff = f.fontFace || {};
    const hits = faces.filter((r) => new RegExp(`font-family:\\s*${ff.family}\\s*;`).test(r) && new RegExp(`font-style:\\s*${ff.style}\\s*;`).test(r) &&
      new RegExp(`font-weight:\\s*${String(ff.weight).replace(/ /g, '\\s+')}\\s*;`).test(r));
    if (hits.length !== 1) { problems.push(`${f.name}: ${hits.length} @font-face rules for ${ff.family} ${ff.style} ${ff.weight}`); continue; }
    const src = /url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/.exec(hits[0]);
    if (!src) { problems.push(`${f.name}: its @font-face rule has no data: source`); continue; }
    if (h('sha256', Buffer.from(src[1], 'base64'), 'hex') !== f.sha256) problems.push(`${f.name}: the inlined font is not the vendored file (sha256 differs)`);
    else nFonts++;
  }
  if (faces.length !== fontEntries(m).length) problems.push(`${faces.length} @font-face rules, the manifest lists ${fontEntries(m).length} fonts`);
  return { ok: problems.length === 0, problems, scripts: nScripts, fonts: nFonts };
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const a = process.argv.slice(2);
  if (!(a.length === 0 || (a.length === 2 && a[0] === '--offline'))) { console.error('usage: node tools/vendor-verify.mjs [--offline <offline html file>]'); process.exit(2); }
  const v = verifyVendor();
  for (const p of v.problems) console.log('FAIL  ' + p);
  console.log(`vendor-verify: ${v.ok ? 'pass' : 'FAIL'} (${v.files} files, ${v.licences} licence and notice files)`);
  let ok = v.ok;
  if (a[0] === '--offline') {
    const o = verifyOffline(readFileSync(path.resolve(a[1]), 'utf8'));
    for (const p of o.problems) console.log('FAIL  ' + p);
    console.log(`vendor-verify --offline: ${o.ok ? 'pass' : 'FAIL'} (${o.scripts} scripts, ${o.fonts} fonts are the vendored bytes)`);
    ok = ok && o.ok;
  }
  process.exit(ok ? 0 : 1);
}
