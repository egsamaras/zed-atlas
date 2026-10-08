#!/usr/bin/env node
// Zed Atlas build (SPEC §4.2 + artifact overrides).
//
//   node build.mjs            -> dist/index.html   (artifact FRAGMENT, no doctype/html/head/body)
//                                dist/preview.html (host skeleton + fragment, standards mode)
//
// build({root, outFile}) is exported for test/build.test.mjs; the file only runs
// the build itself when invoked directly.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const MAX_BYTES = 2 * 1024 * 1024;
export const TITLE = '<title>Zed Atlas</title>';
export const PLACEHOLDERS = Object.freeze(['STYLES', 'ZDATA', 'SIM', 'APP']);
export const CDN_SCRIPTS = Object.freeze([
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"></script>',
]);

// The artifact host wraps the fragment in this skeleton; preview.html reproduces it locally.
export const PREVIEW_HEAD =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,-apple-system,sans-serif;background:#fafafa}img{max-width:100%}[hidden]{display:none!important}</style></head><body>';
export const PREVIEW_TAIL = '</body></html>';

export function wrapPreview(fragment) {
  return PREVIEW_HEAD + fragment + PREVIEW_TAIL;
}

// Inlined JavaScript: `</` can never close the <script> element, and `<!--` can never
// start the "script data escaped" state. Both rewrites are no-ops in JS strings,
// templates and comments (`\/` === `/`, `\!` === `!`).
export function escapeScript(src) {
  return String(src).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
}

// Inlined JSON: `<\/` is a valid JSON escape; `<!--` becomes `<\u0021--`;
// U+2028/U+2029 are escaped for older parsers.
const LS = new RegExp(String.fromCharCode(0x2028), 'g');
const PS = new RegExp(String.fromCharCode(0x2029), 'g');
export function serializeData(obj) {
  return JSON.stringify(obj)
    .replace(/<\//g, '<\\/')
    .replace(/<!--/g, '<\\u0021--')
    .replace(LS, '\\u2028')
    .replace(PS, '\\u2029');
}

const FRAGMENT_FORBIDDEN = /<(!doctype|html|head|body)\b/i;

function countOf(haystack, needle) {
  return haystack.split(needle).length - 1;
}

function kb(n) {
  return (n / 1024).toFixed(1).padStart(7) + ' KB';
}

async function loadZData(root, quiet) {
  const { buildZData } = await import('./tools/zdata.mjs');
  if (typeof buildZData !== 'function') throw new Error('tools/zdata.mjs does not export buildZData');
  return buildZData({ root, quiet });
}

/**
 * Assemble the fragment.
 * @param {object} o
 * @param {string} [o.root]        project root (reads src/* and, via buildZData, data/*)
 * @param {string} [o.outFile]     fragment path (default <root>/dist/index.html)
 * @param {string} [o.previewFile] wrapped page (default preview.html next to outFile)
 * @param {object} [o.zdata]       pre-built ZDATA (skips buildZData; used by tests)
 * @param {number} [o.maxBytes]    size limit for the fragment (default 2 MB)
 * @param {boolean} [o.quiet]      suppress the size report
 */
export async function build({
  root = HERE,
  outFile,
  previewFile,
  zdata,
  maxBytes = MAX_BYTES,
  quiet = false,
} = {}) {
  root = path.resolve(root);
  outFile = path.resolve(outFile ?? path.join(root, 'dist', 'index.html'));
  previewFile = path.resolve(previewFile ?? path.join(path.dirname(outFile), 'preview.html'));

  const data = zdata ?? (await loadZData(root, quiet));
  const read = (rel) => readFile(path.join(root, rel), 'utf8');
  const [template, css, sim, app] = await Promise.all([
    read('src/index.html'),
    read('src/styles.css'),
    read('src/sim.js'),
    read('src/app.js'),
  ]);

  // ---- template checks -------------------------------------------------------
  for (const name of PLACEHOLDERS) {
    const n = countOf(template, `<!--@${name}-->`);
    if (n !== 1) throw new Error(`src/index.html: placeholder <!--@${name}--> must appear exactly once (found ${n})`);
  }
  const unknown = [...template.matchAll(/<!--@([A-Za-z0-9_]*)-->/g)].map((m) => m[1]).filter((n) => !PLACEHOLDERS.includes(n));
  if (unknown.length) throw new Error(`src/index.html: unknown placeholder(s) ${unknown.join(', ')}`);
  if (!template.trimStart().startsWith(TITLE)) throw new Error(`src/index.html must start with ${TITLE}`);
  const tag = template.match(FRAGMENT_FORBIDDEN);
  if (tag) throw new Error(`src/index.html is a fragment and must not contain <${tag[1]}>`);
  for (const s of CDN_SCRIPTS) {
    if (!template.includes(s)) throw new Error(`src/index.html is missing pinned CDN script: ${s}`);
  }
  if (template.indexOf(CDN_SCRIPTS[1]) > template.indexOf('<!--@ZDATA-->')) {
    throw new Error('src/index.html: CDN scripts must come before <!--@ZDATA-->');
  }
  if (/<\/style/i.test(css)) throw new Error('src/styles.css must not contain "</style"');

  // ---- assemble (single pass, so inserted code is never re-scanned) -----------
  const parts = {
    STYLES: '<style>' + css + '</style>',
    ZDATA: '<script>window.ZDATA=' + serializeData(data) + ';</script>',
    SIM: '<script>' + escapeScript(sim) + '</script>',
    APP: '<script>' + escapeScript(app) + '</script>',
  };
  const fragment = template
    .trimStart()
    .replace(/<!--@(STYLES|ZDATA|SIM|APP)-->/g, (_, name) => parts[name]);

  if (/<!--@[A-Za-z0-9_]*-->/.test(fragment.replace(/<script>[\s\S]*?<\/script>/g, ''))) {
    throw new Error('placeholder left in output');
  }
  // Exactly one `</script` per real script element: 2 CDN + ZDATA + SIM + APP.
  const closes = (fragment.match(/<\/script/gi) || []).length;
  if (closes !== CDN_SCRIPTS.length + 3) {
    throw new Error(`expected ${CDN_SCRIPTS.length + 3} </script> tags in output, found ${closes}`);
  }

  const bytes = Buffer.byteLength(fragment, 'utf8');
  if (bytes > maxBytes) {
    throw new Error(`output is ${(bytes / 1048576).toFixed(2)} MB, over the ${(maxBytes / 1048576).toFixed(2)} MB limit`);
  }

  const preview = wrapPreview(fragment);
  await mkdir(path.dirname(outFile), { recursive: true });
  await mkdir(path.dirname(previewFile), { recursive: true });
  await Promise.all([writeFile(outFile, fragment), writeFile(previewFile, preview)]);

  const sizes = {
    zdata: Buffer.byteLength(parts.ZDATA),
    css: Buffer.byteLength(parts.STYLES),
    sim: Buffer.byteLength(parts.SIM),
    app: Buffer.byteLength(parts.APP),
  };
  const previewBytes = Buffer.byteLength(preview, 'utf8');
  if (!quiet) {
    const rel = (p) => path.relative(process.cwd(), p) || p;
    console.log(`${rel(outFile).padEnd(22)}${kb(bytes)}  (limit ${kb(maxBytes).trim()})`);
    for (const [k, v] of Object.entries(sizes)) console.log(`  ${k.padEnd(20)}${kb(v)}`);
    console.log(`${rel(previewFile).padEnd(22)}${kb(previewBytes)}`);
  }
  return { outFile, previewFile, bytes, previewBytes, sizes };
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  build().catch((err) => {
    console.error('build failed: ' + (err && err.message ? err.message : err));
    process.exit(1);
  });
}
