// Vendor tests (package 12, plan §2.2–§2.3 and §8; builder V): the vendored files against their manifest and their
// published hashes (V-1), the licences and d3's notices (V-2), the SBOM (V-3), the 14-day rule (V-4), and the build's
// escape count with vendor-verify --offline on a scratch offline build (V-5). No network. Under 5 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFile, cp, mkdtemp, mkdir, readFile, readdir, rm, writeFile, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, OFFLINE_FILES } from '../build.mjs';
import { verifyVendor, verifyOffline, loadManifest, pageEntries, fontEntries } from '../tools/vendor-verify.mjs';
import { sbomFor, SBOM_SPEC } from '../tools/sbom.mjs';
import { noticesText } from '../tools/vendor-fetch.mjs';
import * as VF from '../tools/vendor-fetch.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const m = loadManifest(ROOT);
const shipped = m.files.filter((f) => f.role === 'page' || f.role === 'font');
const hash = (alg, buf, enc) => createHash(alg).update(buf).digest(enc);
const SERVICES = new Set(['npm', 'jsdelivr', 'cdnjs']);
// The pinned set (plan §2.2): what must be vendored, and the scanner.
const PINNED = [
  ['d3', '7.9.0', 'd3.min.js', 'page'], ['topojson-client', '3.1.0', 'topojson-client.min.js', 'page'],
  ['@fontsource-variable/archivo', '5.3.0', 'archivo-latin-wdth-normal.woff2', 'font'],
  ['@fontsource/newsreader', '5.2.8', 'newsreader-latin-400-normal.woff2', 'font'], ['@fontsource/newsreader', '5.2.8', 'newsreader-latin-600-normal.woff2', 'font'],
  ['@fontsource/newsreader', '5.2.8', 'newsreader-latin-700-normal.woff2', 'font'], ['@fontsource/newsreader', '5.2.8', 'newsreader-latin-400-italic.woff2', 'font'],
  ['axe-core', '4.13.0', 'axe.min.js', 'tool'],
];
// d3 7.9.0's dependencies, as the verified tarball's package.json lists them (the bundle read compares each one's LICENSE).
const D3_DEPENDENCIES = ['d3-array', 'd3-axis', 'd3-brush', 'd3-chord', 'd3-color', 'd3-contour', 'd3-delaunay', 'd3-dispatch', 'd3-drag', 'd3-dsv', 'd3-ease',
  'd3-fetch', 'd3-force', 'd3-format', 'd3-geo', 'd3-hierarchy', 'd3-interpolate', 'd3-path', 'd3-polygon', 'd3-quadtree', 'd3-random', 'd3-scale',
  'd3-scale-chromatic', 'd3-selection', 'd3-shape', 'd3-time', 'd3-time-format', 'd3-timer', 'd3-transition', 'd3-zoom'];
// Review round 3: d3-array's Adder is a port of CPython's math.fsum (dist/d3.js names its source above `class Adder`).
const PSF_MODULE = 'd3-array (CPython fsum)';
const PSF_COPYRIGHT = 'Copyright (c) 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 Python Software Foundation; All Rights Reserved';
const CPYTHON_COMMENT = '// https://github.com/python/cpython/blob/a74eea238f5baba15797e2e8b570d153bc8690a7/Modules/mathmodule.c#L1423';

// An npm-style tarball made in memory (ustar, gzip): {path: text}.
function tarGz(files) {
  const blocks = [];
  for (const [name, body] of Object.entries(files)) {
    const b = Buffer.from(body), h = Buffer.alloc(512);
    h.write(name, 0, 'utf8');
    h.write('0000644\0', 100); h.write('0000000\0', 108); h.write('0000000\0', 116);
    h.write(b.length.toString(8).padStart(11, '0') + '\0', 124); h.write('00000000000\0', 136);
    h.write('        ', 148); h[156] = 0x30; h.write('ustar\0', 257); h.write('00', 263);
    let sum = 0;
    for (const x of h) sum += x;
    h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
    blocks.push(h, b, Buffer.alloc((512 - (b.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(blocks));
}
// One entry added to a synthetic npm cache in cacache's layout: the content under content-v2 by its sha512, the index line
// ("<sha1 of the entry>\t<entry>") in the bucket that the key's sha256 names.
async function cacheAdd(cache, key, body, { time = Date.now(), accept = 'application/json' } = {}) {
  const hex = hash('sha512', body, 'hex'), integrity = 'sha512-' + hash('sha512', body, 'base64');
  const content = path.join(cache, 'content-v2', 'sha512', hex.slice(0, 2), hex.slice(2, 4), hex.slice(4));
  await mkdir(path.dirname(content), { recursive: true });
  await writeFile(content, body);
  const kh = hash('sha256', Buffer.from(key), 'hex');
  const bucket = path.join(cache, 'index-v5', kh.slice(0, 2), kh.slice(2, 4), kh.slice(4));
  await mkdir(path.dirname(bucket), { recursive: true });
  const entry = JSON.stringify({ key, integrity, time, size: body.length, metadata: { url: key.replace(/^make-fetch-happen:request-cache:/, ''), reqHeaders: { accept } } });
  await appendFile(bucket, `\n${hash('sha1', Buffer.from(entry), 'hex')}\t${entry}`);
  return { integrity, content };
}
const CACHE_KEY = 'make-fetch-happen:request-cache:';

// A small fixture root (the real template and stylesheet, stub scripts) built with the real vendor/: fast.
async function scratchBuild(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-vendor-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'src'), { recursive: true });
  for (const f of ['index.html', 'styles.css']) await copyFile(path.join(ROOT, 'src', f), path.join(dir, 'src', f));
  for (const [f, v] of [['sim.js', 'ZSim'], ['official.js', 'ZOfficial'], ['terms.js', 'ZTerms'], ['exercise.js', 'ZExercise'], ['app.js', 'APP']]) {
    await writeFile(path.join(dir, 'src', f), `self.${v}={VERSION:"1"};`);
  }
  const outFile = path.join(dir, 'dist', 'index.html');
  const res = await build({ root: dir, outFile, zdata: { builtAt: 'x' }, quiet: true, vendorRoot: ROOT });
  return { dir, res, outDir: path.dirname(outFile) };
}

test('V-1: every vendored file equals the manifest, and each has two matching published hashes from separate services', async () => {
  assert.deepEqual(m.files.map((f) => [f.package, f.version, f.name, f.role]), PINNED, 'the pinned set, in order');
  const v = verifyVendor({ root: ROOT });
  assert.deepEqual(v.problems, [], 'tools/vendor-verify.mjs on vendor/');
  assert.equal(v.files, shipped.length);
  for (const f of shipped) {
    const b = await readFile(path.join(ROOT, 'vendor', f.path));
    assert.equal(b.length, f.size, `${f.name} size`);
    assert.equal(hash('sha256', b, 'hex'), f.sha256, `${f.name} sha256`);
    assert.equal(hash('sha384', b, 'base64'), f.sha384, `${f.name} sha384`);
    assert.equal(hash('sha512', b, 'base64'), f.sha512, `${f.name} sha512`);
  }
  for (const f of m.files) {
    const ok = new Set(f.published.filter((p) => p.match && SERVICES.has(p.service)).map((p) => p.service));
    assert.ok(ok.size >= 2, `${f.name}: ${[...ok].join(', ')} agree (two separate services needed)`);
    assert.ok(f.published.every((p) => p.service !== 'plan' || p.match), `${f.name}: every plan transcription matched (information)`);
    assert.match(f.npmIntegrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
    assert.equal(f.signature.status, 'signed', `${f.name}: the registry signature verified`);
    assert.ok(m.registryKeys.some((k) => k.keyid === f.signature.keyid && k.expires === f.signature.keyExpires), `${f.name}: its key is recorded`);
    if (f.signature.keyExpires) assert.ok(Date.parse(f.publishedAt) < Date.parse(f.signature.keyExpires), `${f.name}: published before its key expired`);
  }
  const d3 = m.files[0];
  assert.equal(d3.cdnjsEqualsNpm, true, "cdnjs's d3.min.js is npm's (K7)");
  // A changed byte is found.
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-vendor-tamper-'));
  try {
    await cp(path.join(ROOT, 'vendor'), path.join(dir, 'vendor'), { recursive: true });
    const f = path.join(dir, 'vendor', d3.path), b = await readFile(f);
    b[1000] ^= 1;
    await writeFile(f, b);
    await writeFile(path.join(dir, 'vendor', 'stray.txt'), 'x');
    const bad = verifyVendor({ root: dir });
    assert.equal(bad.ok, false);
    assert.ok(bad.problems.some((p) => p.includes('d3.min.js: sha256 differs')) && bad.problems.some((p) => p.includes('stray.txt is not in the manifest')), bad.problems.join('; '));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  // The scanner: installed by registry version, exactly as verified (plan §2.3).
  const axe = m.files.find((f) => f.role === 'tool');
  const pkg = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.devDependencies['axe-core'], '4.13.0');
  assert.equal(pkg.dependencies, undefined, 'no runtime dependency');
  const lock = JSON.parse(await readFile(path.join(ROOT, 'package-lock.json'), 'utf8')).packages['node_modules/axe-core'];
  assert.deepEqual([lock.version, lock.resolved, lock.integrity, lock.dev], ['4.13.0', 'https://registry.npmjs.org/axe-core/-/axe-core-4.13.0.tgz', axe.npmIntegrity, true]);
  assert.equal(hash('sha256', await readFile(path.join(ROOT, axe.installedAt)), 'hex'), axe.sha256, 'node_modules/axe-core/axe.min.js');
});

test('V-2: every licence file is present and hashed; d3\'s notices list every bundled module', async (t) => {
  const SPDX = { page: ['ISC'], font: ['OFL-1.1'], tool: ['MPL-2.0'] };
  for (const f of m.files) {
    assert.ok(SPDX[f.role].includes(f.licence), `${f.name}: ${f.licence}`);
    assert.match(f.licenceSha256, /^[0-9a-f]{64}$/);
    const where = f.licenceFile ? path.join(ROOT, 'vendor', f.licenceFile) : path.join(ROOT, f.licenceInstalledAt);
    const t = await readFile(where);
    assert.equal(hash('sha256', t, 'hex'), f.licenceSha256, `${f.name}: licence file`);
    if (f.role === 'font') assert.match(t.toString('utf8'), /SIL Open Font License, Version 1\.1/);
    if (f.role === 'page') assert.match(t.toString('utf8'), /Permission to use, copy, modify, and\/or distribute this software/);
  }
  assert.ok(shipped.filter((f) => f.role === 'font').every((f) => /OFL\.txt$/.test(f.licenceFile)), 'the fonts\' licences are OFL.txt');
  const d3 = m.files[0];
  assert.match(d3.licenceDiscrepancy, /cdnjs's metadata says BSD-3-Clause; the tarball's LICENSE is ISC/, 'the discrepancy is recorded');
  const text = await readFile(path.join(ROOT, 'vendor', d3.noticesFile), 'utf8');
  assert.equal(text, noticesText(d3.version, d3.notices), 'THIRD-PARTY-NOTICES.txt is the notices\' text');
  assert.equal(hash('sha256', Buffer.from(text), 'hex'), d3.noticesSha256);
  for (const w of ['Robert Penner', 'Charles Karney', 'Mapbox', 'public domain']) assert.ok(text.includes(w), w);
  assert.ok(m.files.every((f) => !f.notices || f.package === 'd3'), 'only d3 carries notices');
  const min = await readFile(path.join(ROOT, 'vendor', d3.path), 'utf8');
  const notes = async () => { const { outDir } = await scratchBuild(t); const off = await readFile(path.join(outDir, OFFLINE_FILES.html), 'utf8'); return off.slice(off.lastIndexOf('<!-- Third-party notices')); };

  // Review round 1, each finding on its own:
  await t.test('V-2: the ColorBrewer schemes (Apache-2.0, through d3-scale-chromatic) are in the bundle, so their notice and the full Apache License 2.0 text are in the notices', async () => {
    for (const token of ['schemeBrBG', 'schemeObservable10']) assert.ok(min.includes(token), `d3.min.js holds ${token}`);
    const n = d3.notices.find((x) => x.module === 'd3-scale-chromatic (ColorBrewer)');
    assert.ok(n, 'the notices hold d3-scale-chromatic (ColorBrewer)');
    assert.equal(n.licence, 'Apache-2.0');
    assert.ok(text.includes('Copyright 2002 Cynthia Brewer, Mark Harrower, and The Pennsylvania State University'));
    // Apache-2.0 asks for a copy of the licence itself: the standard text, byte for byte (sha256 of the Apache Software
    // Foundation's LICENSE-2.0.txt, 11,357 bytes).
    assert.equal(typeof VF.APACHE_2_0, 'string', 'tools/vendor-fetch.mjs exports the Apache License 2.0 text');
    assert.equal(hash('sha256', Buffer.from(VF.APACHE_2_0), 'hex'), 'c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4');
    assert.ok(text.includes(VF.APACHE_2_0), 'the full Apache License 2.0 text is in THIRD-PARTY-NOTICES.txt');
    assert.ok((await notes()).includes(VF.APACHE_2_0.trimEnd()), 'and in the offline file\'s notices comment');
  });

  await t.test('V-2: d3-array\'s quickselect (ISC, Vladimir Agafonkin) is in the bundle, so its notice is in the notices; every attribution comment of the unminified bundle is covered', () => {
    assert.ok(min.includes('quickselect'), 'd3.min.js holds quickselect');
    const n = d3.notices.find((x) => x.module === 'quickselect');
    assert.ok(n, 'the notices hold quickselect');
    assert.equal(n.licence, 'ISC');
    assert.ok(text.includes('Copyright 2018 Vladimir Agafonkin'));
    // The G1 read of the bundle: every attribution comment in the verified tarball's unminified dist/d3.js, each covered by a
    // notice or by a licence that ships (d3's own, topojson-client's), as tools/vendor-fetch.mjs recorded it.
    const covers = new Set([...d3.notices.map((x) => x.module), 'd3', 'topojson-client']);
    assert.ok(Array.isArray(d3.attributions), 'the manifest records the attribution comments of dist/d3.js');
    assert.deepEqual(d3.attributions.map((a) => [a.comment, a.coveredBy]), [
      ['// https://d3js.org v7.9.0 Copyright 2010-2023 Mike Bostock', 'd3'],
      [CPYTHON_COMMENT, PSF_MODULE],
      ['// Based on https://github.com/mourner/quickselect', 'quickselect'],
      ['// ISC license, Copyright 2018 Vladimir Agafonkin.', 'quickselect'],
      ['// Based on https://github.com/mbostock/shapefile/blob/v0.6.2/shp/polygon.js', 'd3'],
      ['// Based on https://github.com/topojson/topojson-client/blob/v3.0.0/src/stitch.js', 'topojson-client'],
    ]);
    assert.ok(d3.attributions.every((a) => covers.has(a.coveredBy) && Number.isInteger(a.line)));
    assert.ok(d3.notices.every((x) => x.evidence && x.evidence.found === true), 'each notice\'s module was found in the bundle');
  });

  await t.test('V-2: each font\'s own copyright notice (its name table, name ID 0) is in the manifest and in the offline file\'s notices', async () => {
    // OFL 1.1 condition 2: each copy carries the copyright notice; Newsreader's OFL.txt names only "Google Inc.".
    assert.equal(typeof VF.woff2Copyright, 'function', 'tools/vendor-fetch.mjs exports woff2Copyright');
    const fonts = m.files.filter((f) => f.role === 'font');
    for (const f of fonts) {
      const own = VF.woff2Copyright(await readFile(path.join(ROOT, 'vendor', f.path)));
      assert.match(own, /^Copyright 2020 The (Archivo|Newsreader) Project Authors \(/, f.name);
      assert.equal(f.copyright, own, `${f.name}: the manifest's copyright is the file's own`);
    }
    assert.equal(VF.woff2Copyright(await readFile(path.join(ROOT, 'vendor', fonts.find((f) => f.name === 'newsreader-latin-400-normal.woff2').path))),
      'Copyright 2020 The Newsreader Project Authors (http://github.com/productiontype/Newsreader)');
    const nOfl = await readFile(path.join(ROOT, 'vendor', fonts.find((f) => f.package === '@fontsource/newsreader').licenceFile), 'utf8');
    assert.ok(!nOfl.includes('Newsreader Project Authors'), 'the shipped OFL.txt does not carry it (so the notices must)');
    const c = await notes();
    for (const x of new Set(fonts.map((f) => f.copyright))) assert.ok(c.includes(x), `the offline file's notices carry ${x}`);
  });

  // Review round 2:
  await t.test('V-2: d3-delaunay (ISC; Observable, Inc. and Mapbox) is in the bundle, so its LICENSE is in the notices; every bundled module\'s own LICENSE was compared with d3\'s', async () => {
    for (const token of ['Delaunay', 'Voronoi', 'cellPolygon']) assert.ok(min.includes(token), `d3.min.js holds ${token}`);
    const n = d3.notices.find((x) => x.module === 'd3-delaunay');
    assert.ok(n, 'the notices hold d3-delaunay');
    assert.equal(n.licence, 'ISC');
    // d3-delaunay 6.0.4's LICENSE verbatim (757 bytes; the newest 6.x when d3 7.9.0 was published)
    assert.equal(typeof VF.D3_DELAUNAY_LICENSE, 'string', 'tools/vendor-fetch.mjs exports d3-delaunay\'s LICENSE');
    assert.equal(hash('sha256', Buffer.from(VF.D3_DELAUNAY_LICENSE), 'hex'), '582c3022bd01942336095f92b58a90b1be624dc547d987555c6c956512dd24c1');
    assert.ok(text.includes(VF.D3_DELAUNAY_LICENSE.trimEnd()), 'd3-delaunay\'s LICENSE is in THIRD-PARTY-NOTICES.txt');
    const c = await notes();
    for (const l of ['Copyright 2018-2021 Observable, Inc.', 'Copyright 2021 Mapbox']) assert.ok(c.includes(l), `the offline file's notices carry ${l}`);
    // The bundle read's module licences: every package of d3's dependency closure (its 30 dependencies, the three packages
    // they bring into the bundle), each LICENSE read from a registry-signed tarball and compared with d3's own LICENSE
    const ml = d3.moduleLicences;
    assert.ok(Array.isArray(ml), 'the manifest records each bundled module\'s own LICENSE');
    assert.deepEqual(ml.map((x) => x.module).sort(), [...D3_DEPENDENCIES, 'internmap', 'delaunator', 'robust-predicates'].sort());
    assert.deepEqual(VF.copyrightHolders(await readFile(path.join(ROOT, 'vendor', d3.licenceFile), 'utf8')), ['Mike Bostock'], "d3's LICENSE names one holder");
    for (const x of ml) {
      assert.equal(x.signature.status, 'signed', `${x.module}@${x.version}: its registry signature verified`);
      assert.ok(m.registryKeys.some((k) => k.keyid === x.signature.keyid), `${x.module}: its key is recorded`);
      assert.match(x.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
      assert.match(x.licenceSha256, /^[0-9a-f]{64}$/);
      assert.deepEqual(x.holders, VF.copyrightHolders(x.copyright.join('\n')));
      assert.deepEqual(x.missing, [], `${x.module}: every holder that d3's LICENSE does not name has a notice of its own`);
      for (const h of x.foreign) assert.ok(text.includes(h), `${x.module}: THIRD-PARTY-NOTICES.txt names ${h}`);
      if (x.exact) for (const l of x.copyright.filter((l) => x.foreign.some((h) => VF.copyrightHolders(l).includes(h)))) assert.ok(text.includes(l), `${x.module}: ${l}, verbatim`);
    }
    const del = ml.find((x) => x.module === 'd3-delaunay');
    assert.deepEqual([del.version, del.exact, del.licenceSha256, del.foreign, del.coveredBy],
      ['6.0.4', true, '582c3022bd01942336095f92b58a90b1be624dc547d987555c6c956512dd24c1', ['Observable, Inc.', 'Mapbox'], ['d3-delaunay']]);
    assert.deepEqual(ml.filter((x) => x.foreign.length).map((x) => x.module).sort(), ['d3-delaunay', 'd3-ease', 'd3-geo', 'd3-scale-chromatic', 'delaunator'],
      'the modules whose LICENSE names a holder besides d3\'s');
    assert.deepEqual(d3.notBundled.map((x) => [x.module, x.via]), [['commander', 'd3-dsv'], ['iconv-lite', 'd3-dsv'], ['rw', 'd3-dsv']], "d3-dsv's command-line tools' dependencies, not in the bundle");
    // The comparison finds the gap that review round 2 found: without a d3-delaunay notice, its two holders are uncovered.
    const rec = { module: 'd3-delaunay', copyright: ['Copyright 2018-2021 Observable, Inc.', 'Copyright 2021 Mapbox'], exact: true };
    assert.deepEqual(VF.licenceCoverage(rec, VF.D3_NOTICES.filter((x) => x.module !== 'd3-delaunay'), ['Mike Bostock']).missing, ['Observable, Inc.', 'Mapbox']);
    assert.deepEqual(VF.licenceCoverage(rec, VF.D3_NOTICES, ['Mike Bostock']).missing, []);
    // and an exact version's copyright line must be in its notice verbatim, years included
    assert.deepEqual(VF.licenceCoverage({ ...rec, copyright: ['Copyright 2018-2022 Observable, Inc.'] }, VF.D3_NOTICES, ['Mike Bostock']).missing, ['Observable, Inc.']);
    assert.deepEqual(VF.licenceCoverage({ ...rec, copyright: ['Copyright 2018-2022 Observable, Inc.'], exact: false }, VF.D3_NOTICES, ['Mike Bostock']).missing, []);
  });

  // Review round 3:
  await t.test('V-2: d3-array\'s Adder (a port of CPython\'s math.fsum, under the PSF License) is in the bundle, so the PSF License Agreement and PSF\'s copyright notice are in the notices; a comment that points at another project\'s source file is an attribution comment', async () => {
    // the Adder, behind fsum, fcumsum and d3-geo's area, bounds, centroid, length and polygonContains (geoContains, which the page uses)
    for (const token of ['_partials=new Float64Array(32)', 'fsum']) assert.ok(min.includes(token), `d3.min.js holds ${token}`);
    const n = d3.notices.find((x) => x.module === PSF_MODULE);
    assert.ok(n, `the notices hold ${PSF_MODULE}`);
    assert.equal(n.licence, 'PSF-2.0');
    assert.deepEqual([n.evidence.token, n.evidence.found], ['class Adder', true]);
    // the PSF License Agreement, verbatim as Python 3.9.6's LICENSE holds it (2,484 bytes, its "PYTHON SOFTWARE FOUNDATION
    // LICENSE VERSION 2" section)
    assert.equal(typeof VF.PSF_2_0, 'string', 'tools/vendor-fetch.mjs exports the PSF License Agreement');
    assert.equal(Buffer.byteLength(VF.PSF_2_0), 2484);
    assert.equal(hash('sha256', Buffer.from(VF.PSF_2_0), 'hex'), '83b042fc7d6aca0f10d68e45efa56b9bc0a1496608e7e7728fe09d1a534a054a');
    assert.ok(text.includes(VF.PSF_2_0.trimEnd()), 'the PSF License Agreement is in THIRD-PARTY-NOTICES.txt');
    assert.ok(text.split('\n').includes(PSF_COPYRIGHT), 'and PSF\'s notice of copyright, as its clause 2 quotes it, on a line of its own');
    const c = await notes();
    assert.ok(c.includes(VF.PSF_2_0.trimEnd()) && c.includes(PSF_COPYRIGHT), 'both are in the offline file\'s notices comment');
    // the comment rule: a URL to another project's source file is an attribution comment, whatever the words around it
    assert.deepEqual(VF.attributionComments(`x();\n${CPYTHON_COMMENT}\nclass Adder {}`).map((a) => [a.line, a.comment]), [[2, CPYTHON_COMMENT]]);
    assert.equal(VF.attributionCover(CPYTHON_COMMENT), PSF_MODULE);
    for (const own of ['// https://github.com/d3/d3-array/issues/123', '// https://github.com/mbostock/shapefile/blob/v0.6.2/shp/polygon.js',
      '// https://github.com/topojson/topojson-client/blob/v3.0.0/src/stitch.js', '// https://en.wikipedia.org/wiki/Linear_congruential_generator',
      '// https://observablehq.com/@mbostock/lab-and-rgb', 'const ns = "http://www.w3.org/2000/svg";']) {
      assert.deepEqual(VF.attributionComments(own).filter((a) => !/based on/i.test(a.comment)), [], `not an attribution by its URL: ${own}`);
    }
    for (const other of ['// https://github.com/someone/lib/blob/main/src/x.js', '/* see https://gitlab.com/someone/lib/-/blob/main/x.js */',
      '// https://raw.githubusercontent.com/someone/lib/main/x.js', '// https://gist.github.com/someone/abc', '// https://observablehq.com/@someone/notebook']) {
      assert.equal(VF.attributionComments(other).length, 1, `an attribution: ${other}`);
      assert.equal(VF.attributionCover(VF.attributionComments(other)[0].comment), null, `and an uncovered one stops the run: ${other}`);
    }
    // the manifest's record of the bundle read holds it, covered by the new notice
    const a = d3.attributions.find((x) => x.comment === CPYTHON_COMMENT);
    assert.ok(a, 'the manifest records the CPython comment of dist/d3.js');
    assert.deepEqual([a.line, a.coveredBy], [340, PSF_MODULE]);
  });

  await t.test('V-2: a registry signature by a key that expires is a stop when the version\'s publication time is missing or unreadable, and the module read stops on a registry document without that time', async () => {
    assert.equal(typeof VF.registrySignature, 'function', 'tools/vendor-fetch.mjs exports registrySignature');
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const keys = (expires) => [{ keyid: 'SHA256:test', expires, key: publicKey.export({ type: 'spki', format: 'der' }).toString('base64') }];
    const signed = (name, version, integrity) => ({ integrity, tarball: `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`,
      signatures: [{ keyid: 'SHA256:test', sig: sign('sha256', Buffer.from(`${name}@${version}:${integrity}`), privateKey).toString('base64') }] });
    const EXP = '2025-01-29T00:00:00.000Z';
    const dist = signed('d3', '7.9.0', 'sha512-' + hash('sha512', Buffer.from('a tarball'), 'base64'));
    assert.deepEqual(VF.registrySignature('d3', '7.9.0', dist, '2024-03-12T21:06:50.000Z', keys(EXP)), { signature: { status: 'signed', keyid: 'SHA256:test', keyExpires: EXP } });
    assert.match(String(VF.registrySignature('d3', '7.9.0', dist, '2026-01-01T00:00:00Z', keys(EXP)).stop), /key expired .* before the version was published/);
    for (const when of [undefined, null, '', 'not a date']) {
      const r = VF.registrySignature('d3', '7.9.0', dist, when, keys(EXP));
      assert.equal(r.signature, undefined, `publishedAt ${JSON.stringify(when)}: not accepted`);
      assert.match(String(r.stop), /no readable publication time/, `publishedAt ${JSON.stringify(when)}`);
    }
    assert.match(String(VF.registrySignature('d3', '7.9.0', dist, '2024-03-12T21:06:50.000Z', keys('soon')).stop), /expiry .* cannot be read/);
    assert.equal(VF.registrySignature('d3', '7.9.0', dist, undefined, keys(null)).signature.status, 'signed', 'a key with no expiry needs no publication time');

    // The module read on a registry-signed module whose document lacks the version's time (an abbreviated "corgi" document
    // from the npm cache carries no `time`): a stop, never a record that says no version was published before d3.
    assert.equal(typeof VF.readModuleLicences, 'function', 'tools/vendor-fetch.mjs exports readModuleLicences');
    const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-modules-'));
    try {
      const tgz = tarGz({ 'package/package.json': JSON.stringify({ name: 'd3-array', version: '3.2.4', license: 'ISC', dependencies: {} }),
        'package/LICENSE': 'Copyright 2010-2023 Mike Bostock\n\nPermission to use, copy, modify, and/or distribute this software.\n' });
      await writeFile(path.join(dir, 'd3-array-3.2.4.tgz'), tgz);
      const full = { name: 'd3-array', versions: { '3.2.4': { dist: signed('d3-array', '3.2.4', 'sha512-' + hash('sha512', tgz, 'base64')) } },
        time: { '3.2.4': '2023-05-30T21:53:24.048Z' } };
      const run = async (doc, d3PublishedAt = '2024-03-12T21:06:50.000Z') => {
        await writeFile(path.join(dir, 'd3-array.json'), JSON.stringify(doc));
        const stops = [];
        const r = await VF.readModuleLicences({ modulesDir: dir, d3Pkg: { dependencies: { 'd3-array': '3' } }, d3Version: '7.9.0', d3PublishedAt,
          d3Licence: 'Copyright 2010-2023 Mike Bostock\n', d3Js: '', keys: keys(EXP), keysUsed: new Map(), stops, pins: { 'd3-array': '3.2.4' } });
        return { records: (r && r.records) || [], stops };
      };
      let x = await run(full);
      assert.deepEqual(x.stops, [], 'a full document: no stop');
      assert.deepEqual(x.records.map((r) => [r.module, r.version, r.exact, r.signature.status]), [['d3-array', '3.2.4', true, 'signed']]);
      const { time, ...corgi } = full;
      for (const [what, doc, when] of [['no time field', corgi, undefined], ['no time for 3.2.4', { ...full, time: { '3.2.3': '2023-01-01T00:00:00.000Z' } }, undefined],
        ['an unreadable time', { ...full, time: { '3.2.4': 'yesterday' } }, undefined], ['no publication time for d3', full, null]]) {
        x = await run(doc, when);
        assert.deepEqual(x.records, [], `${what}: no record`);
        assert.ok(x.stops.some((s) => /publication time/.test(s)), `${what}: a stop names the publication time (${x.stops.join('; ')})`);
        assert.ok(!x.stops.some((s) => /was published before d3/.test(s)) && !x.records.some((r) => /was published before d3/.test(r.note || '')));
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  await t.test('V-2: the bundle read\'s module directory is made by tools/vendor-fetch.mjs from the local npm cache (no download), every module version it needs named, a missing one reported before anything is written; without one the manifest\'s records are carried forward, marked', async () => {
    assert.equal(typeof VF.copyModulesFromCache, 'function', 'tools/vendor-fetch.mjs exports copyModulesFromCache');
    // the list names exactly the versions the read used, and the committed records came from a read, not a carry
    assert.ok(VF.D3_MODULE_VERSIONS && typeof VF.D3_MODULE_VERSIONS === 'object', 'tools/vendor-fetch.mjs exports D3_MODULE_VERSIONS');
    assert.deepEqual(Object.entries(VF.D3_MODULE_VERSIONS).sort(), d3.moduleLicences.map((x) => [x.module, x.version]).sort());
    assert.equal(d3.moduleLicencesCarried, undefined, 'the committed manifest\'s module licences were read, not carried forward');
    assert.match(d3.moduleLicencesSource, /--modules-from-cache/);
    // a synthetic npm cache: two modules, each with a full registry document and, cached later, an abbreviated one
    const cache = await mkdtemp(path.join(os.tmpdir(), 'zed-cache-'));
    const outs = [];
    const out = async () => { const d = await mkdtemp(path.join(os.tmpdir(), 'zed-modout-')); outs.push(d); return d; };
    try {
      const want = { 'd3-ease': '3.0.1', internmap: '2.0.3' };
      const made = {};
      for (const [name, version] of Object.entries(want)) {
        const tgz = tarGz({ 'package/package.json': JSON.stringify({ name, version }), 'package/LICENSE': `Copyright 2021 Mike Bostock\n` });
        const url = `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`;
        const t = await cacheAdd(cache, CACHE_KEY + url, tgz, { time: Date.parse('2026-10-02T15:46:36Z') });
        const fullDoc = Buffer.from(JSON.stringify({ name, versions: { [version]: { dist: { integrity: t.integrity, tarball: url } } }, time: { [version]: '2021-06-05T18:33:15.216Z' } }));
        await cacheAdd(cache, CACHE_KEY + `https://registry.npmjs.org/${name}`, fullDoc, { time: Date.parse('2026-10-02T16:51:07Z') });
        await cacheAdd(cache, CACHE_KEY + `https://registry.npmjs.org/${name}`, Buffer.from(JSON.stringify({ name, versions: { [version]: { dist: { integrity: t.integrity, tarball: url } } } })),
          { time: Date.parse('2026-10-03T20:09:07Z'), accept: 'application/vnd.npm.install-v1+json; q=1.0, application/json; q=0.8, */*' });
        made[name] = { tgz, fullDoc, tarContent: t.content };
      }
      const o1 = await out();
      const r1 = await VF.copyModulesFromCache({ cacheDir: cache, outDir: o1, want, quiet: true });
      assert.equal(r1.code, 0, JSON.stringify(r1.problems));
      assert.deepEqual((await readdir(o1)).filter((f) => f !== 'cache-index.json').sort(), ['d3-ease-3.0.1.tgz', 'd3-ease.json', 'internmap-2.0.3.tgz', 'internmap.json']);
      for (const [name, version] of Object.entries(want)) {
        assert.ok((await readFile(path.join(o1, `${name}-${version}.tgz`))).equals(made[name].tgz), `${name}: the cached tarball, byte for byte`);
        assert.ok((await readFile(path.join(o1, `${name}.json`))).equals(made[name].fullDoc), `${name}: the full registry document (with publication times), not the later abbreviated one`);
      }
      // a module missing from the cache: every missing one is named before anything is written
      const o2 = await out();
      const r2 = await VF.copyModulesFromCache({ cacheDir: cache, outDir: o2, want: { ...want, 'robust-predicates': '3.0.3', delaunator: '5.1.0' }, quiet: true });
      assert.equal(r2.code, 1);
      assert.deepEqual(r2.problems.map((p) => p.split(':')[0]).sort(), ['delaunator@5.1.0', 'robust-predicates@3.0.3']);
      assert.deepEqual(await readdir(o2), [], 'nothing written');
      // a cached file that does not match its index integrity
      await writeFile(made.internmap.tarContent, Buffer.from('changed'));
      const o3 = await out();
      const r3 = await VF.copyModulesFromCache({ cacheDir: cache, outDir: o3, want, quiet: true });
      assert.equal(r3.code, 1);
      assert.ok(r3.problems.some((p) => /^internmap@2\.0\.3: .*does not match its index integrity/.test(p)), r3.problems.join('; '));
      assert.deepEqual(await readdir(o3), [], 'nothing written');
      // the output directory must be new and empty
      await assert.rejects(VF.copyModulesFromCache({ cacheDir: cache, outDir: o1, want, quiet: true }), /not empty/);
      // the command line: the pinned list against this cache, every missing version named up front, nothing written
      const o4 = await out();
      const cli = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'vendor-fetch.mjs'), '--modules-from-cache', o4, '--cache', cache], { cwd: ROOT, encoding: 'utf8' });
      assert.equal(cli.status, 1, cli.stdout + cli.stderr);
      for (const [name, version] of Object.entries(VF.D3_MODULE_VERSIONS)) if (!want[name]) assert.ok(cli.stdout.includes(`${name}@${version}:`), `${name}@${version} named`);
      assert.deepEqual(await readdir(o4), []);
    } finally {
      for (const d of [cache, ...outs]) await rm(d, { recursive: true, force: true });
    }
    // Without --modules, `--from` carries the manifest's records forward for the same d3 tarball, marked as not re-read, with
    // each record's holders compared again with the current notices and its key checked against the downloaded keys.
    assert.equal(typeof VF.carryModuleLicences, 'function', 'tools/vendor-fetch.mjs exports carryModuleLicences');
    const keys = m.registryKeys.map((k) => ({ keyid: k.keyid, expires: k.expires }));
    const d3Holders = ['Mike Bostock'];
    let c = VF.carryModuleLicences(d3, { version: d3.version, npmIntegrity: d3.npmIntegrity, keys, d3Holders, notices: VF.D3_NOTICES });
    assert.deepEqual(c.stops, []);
    assert.deepEqual(c.records, d3.moduleLicences);
    assert.deepEqual(c.notBundled, d3.notBundled);
    assert.match(c.carried, /not re-read/);
    c = VF.carryModuleLicences(d3, { version: d3.version, npmIntegrity: 'sha512-' + 'A'.repeat(86) + '==', keys, d3Holders, notices: VF.D3_NOTICES });
    assert.ok(c.stops.some((s) => /not for the same d3 tarball/.test(s)), c.stops.join('; '));
    c = VF.carryModuleLicences(d3, { version: d3.version, npmIntegrity: d3.npmIntegrity, keys, d3Holders, notices: VF.D3_NOTICES.filter((x) => x.module !== 'd3-delaunay') });
    assert.ok(c.stops.some((s) => /d3-delaunay.*Observable, Inc\./.test(s)), c.stops.join('; '));
    c = VF.carryModuleLicences(d3, { version: d3.version, npmIntegrity: d3.npmIntegrity, keys: keys.filter((k) => k.expires === null), d3Holders, notices: VF.D3_NOTICES });
    assert.ok(c.stops.some((s) => /unknown key/.test(s)), c.stops.join('; '));
    assert.ok(VF.carryModuleLicences(null, { version: d3.version, npmIntegrity: d3.npmIntegrity, keys, d3Holders, notices: VF.D3_NOTICES }).stops.some((s) => /--modules-from-cache/.test(s)));
  });

  assert.deepEqual(d3.notices.map((n) => [n.module, n.licence]),
    [['d3-ease', 'BSD-3-Clause'], ['d3-geo (GeographicLib)', 'MIT'], ['internmap', 'ISC'], ['d3-delaunay', 'ISC'], ['delaunator', 'ISC'], ['robust-predicates', 'Unlicense'],
      ['quickselect', 'ISC'], ['d3-scale-chromatic (ColorBrewer)', 'Apache-2.0'], [PSF_MODULE, 'PSF-2.0']], 'the notices, in order');
});

test('V-3: tools/sbom.mjs gives the built SBOM, a valid CycloneDX 1.5 document', async (t) => {
  const { outDir } = await scratchBuild(t);
  const want = JSON.stringify(sbomFor(m), null, 2) + '\n';
  assert.equal(await readFile(path.join(outDir, OFFLINE_FILES.sbom), 'utf8'), want, 'the build writes tools/sbom.mjs\'s output');
  const tracked = path.join(ROOT, 'dist', OFFLINE_FILES.sbom);
  if (existsSync(tracked)) assert.equal(await readFile(tracked, 'utf8'), want, 'dist/zed-atlas-offline.cdx.json is current');
  assert.equal(execFileSync(process.execPath, [path.join(ROOT, 'tools', 'sbom.mjs')], { cwd: ROOT, encoding: 'utf8' }), want, 'the CLI prints the same');
  // The schema subset, by hand.
  const s = JSON.parse(want);
  assert.equal(s.bomFormat, 'CycloneDX');
  assert.equal(s.specVersion, SBOM_SPEC);
  assert.equal(SBOM_SPEC, '1.5');
  assert.ok(Number.isInteger(s.version) && s.version >= 1);
  assert.equal(s.serialNumber, undefined, 'no random serial number');
  assert.equal(s.metadata.timestamp, undefined, 'no clock');
  assert.equal(s.metadata.component.type, 'application');
  const TYPES = new Set(['application', 'framework', 'library', 'container', 'platform', 'operating-system', 'device', 'device-driver', 'firmware', 'file', 'machine-learning-model', 'data']);
  const refs = new Set([s.metadata.component['bom-ref']]);
  const HEX = { 'SHA-256': 64, 'SHA-512': 128 };
  const walk = (c, top) => {
    assert.ok(TYPES.has(c.type), c.type);
    assert.equal(typeof c.name, 'string');
    assert.ok(!refs.has(c['bom-ref']), `unique bom-ref ${c['bom-ref']}`);
    refs.add(c['bom-ref']);
    for (const l of c.licenses) assert.match(l.license.id, /^(ISC|MIT|BSD-3-Clause|Unlicense|OFL-1\.1|Apache-2\.0|PSF-2\.0)$/);
    if (c.purl) assert.match(c.purl, /^pkg:npm\/(%40[a-z-]+\/)?[a-z0-9.-]+(@[0-9.]+)?(#[\w./-]+)?$/);
    if (top) {
      assert.deepEqual(c.hashes.map((h) => h.alg), ['SHA-256', 'SHA-512']);
      for (const h of c.hashes) assert.match(h.content, new RegExp(`^[0-9a-f]{${HEX[h.alg]}}$`));
      assert.equal(c.externalReferences[0].type, 'distribution');
    }
    for (const sub of c.components || []) walk(sub, false);
  };
  for (const c of s.components) walk(c, true);
  assert.equal(s.components.length, shipped.length, 'one component per vendored file, the scanner left out');
  assert.deepEqual(s.components.map((c) => c.hashes[0].content), shipped.map((f) => f.sha256));
  assert.equal(s.components[0].purl, 'pkg:npm/d3@7.9.0');
  assert.equal(s.components[0].components.length, 9, "d3's bundled modules (review round 3 added d3-array's CPython fsum)");
  assert.deepEqual(s.components[0].components.at(-1).licenses, [{ license: { id: 'PSF-2.0' } }]);
  assert.equal(s.components[0].components.at(-1).purl, undefined, 'code inside d3-array, not a package of its own: no purl');
  assert.deepEqual(s.components[0].components.map((c) => c.name), m.files[0].notices.map((n) => n.module));
  assert.deepEqual(s.components[0].components.filter((c) => c.purl).map((c) => c.purl),
    ['pkg:npm/d3-ease', 'pkg:npm/internmap', 'pkg:npm/d3-delaunay', 'pkg:npm/delaunator', 'pkg:npm/robust-predicates'], 'the bundled modules that are npm packages carry a purl');
  assert.deepEqual(s.dependencies, [{ ref: 'zed-atlas-offline', dependsOn: s.components.map((c) => c['bom-ref']) }]);
});

test('V-4: no vendored version was under 14 days old when it was fetched', () => {
  assert.equal(m.minAgeDays, 14);
  assert.match(m.fetchedAt, /^\d{4}-\d{2}-\d{2}$/);
  for (const f of m.files) {
    assert.equal(f.fetchedAt, m.fetchedAt);
    const days = (Date.parse(f.fetchedAt + 'T23:59:59Z') - Date.parse(f.publishedAt)) / 86400000;
    assert.ok(Number.isFinite(days) && Math.floor(days) >= 14 && f.ageDaysAtFetch >= 14, `${f.package}@${f.version}: ${f.ageDaysAtFetch} days`);
  }
});

test('V-5: escapeRewrites equals the build\'s count, and vendor-verify --offline passes on a scratch offline build', async (t) => {
  const { res, outDir } = await scratchBuild(t);
  assert.deepEqual(res.offline.escapeRewrites, Object.fromEntries(pageEntries(m).map((f) => [f.name, f.escapeRewrites])));
  assert.ok(pageEntries(m).every((f) => Number.isInteger(f.escapeRewrites)), 'recorded for each script');
  const file = path.join(outDir, OFFLINE_FILES.html);
  const o = verifyOffline(await readFile(file, 'utf8'), { root: ROOT });
  assert.deepEqual(o.problems, []);
  assert.deepEqual([o.scripts, o.fonts], [pageEntries(m).length, fontEntries(m).length]);
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'vendor-verify.mjs'), '--offline', file], { cwd: ROOT, encoding: 'utf8' });
  assert.match(out, /vendor-verify --offline: pass \(2 scripts, 5 fonts are the vendored bytes\)/);
  // One changed font byte in the built file is found.
  const html = await readFile(file, 'utf8'), at = html.indexOf('base64,') + 200;
  const bad = verifyOffline(html.slice(0, at) + (html[at] === 'A' ? 'B' : 'A') + html.slice(at + 1), { root: ROOT });
  assert.equal(bad.ok, false);
});
