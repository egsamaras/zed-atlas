// Vendor tests (package 12, plan §2.2–§2.3 and §8; builder V): the vendored files against their manifest and their
// published hashes (V-1), the licences and d3's notices (V-2), the SBOM (V-3), the 14-day rule (V-4), and the build's
// escape count with vendor-verify --offline on a scratch offline build (V-5). No network. Under 5 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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

  assert.deepEqual(d3.notices.map((n) => [n.module, n.licence]),
    [['d3-ease', 'BSD-3-Clause'], ['d3-geo (GeographicLib)', 'MIT'], ['internmap', 'ISC'], ['delaunator', 'ISC'], ['robust-predicates', 'Unlicense'],
      ['quickselect', 'ISC'], ['d3-scale-chromatic (ColorBrewer)', 'Apache-2.0']], 'the notices, in order');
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
    for (const l of c.licenses) assert.match(l.license.id, /^(ISC|MIT|BSD-3-Clause|Unlicense|OFL-1\.1|Apache-2\.0)$/);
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
  assert.equal(s.components[0].components.length, 7, "d3's bundled modules");
  assert.deepEqual(s.components[0].components.map((c) => c.name), m.files[0].notices.map((n) => n.module));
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
