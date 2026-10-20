#!/usr/bin/env node
// tools/sbom.mjs (package 12, plan §2.3): the offline file's software bill of materials, a CycloneDX 1.5 JSON document,
// made from vendor/manifest.json alone (no new dependency, no clock, no random serial number, so a rebuild gives the same
// bytes). One component per vendored file (its purl, SHA-256 and SHA-512, SPDX licence and download URL); d3's entry
// carries the bundled modules of its notices as sub-components. The scanner (role "tool") is not in the offline file and
// is left out. build.mjs writes it as dist/zed-atlas-offline.cdx.json; B12-6 and V-3 check it.
//
//   node tools/sbom.mjs      prints the SBOM for vendor/manifest.json

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadManifest } from './vendor-verify.mjs';

export const SBOM_SPEC = '1.5';
const hex = (b64) => Buffer.from(b64, 'base64').toString('hex');
// pkg:npm/<namespace>/<name>@<version>, with the scope's "@" percent-encoded (purl spec), and a subpath for a file of a
// package that ships several.
export function purlOf(pkg, version, subpath) {
  const [ns, name] = pkg.startsWith('@') ? [pkg.slice(0, pkg.indexOf('/')), pkg.slice(pkg.indexOf('/') + 1)] : [null, pkg];
  return `pkg:npm/${ns ? encodeURIComponent(ns) + '/' : ''}${name}@${version}${subpath ? '#' + subpath : ''}`;
}
// The bundled modules that are npm packages of their own get a purl (no version: the bundle records none). The others are
// code inside a d3 module, not a package d3 depends on: d3-geo's GeographicLib code, d3-array's quickselect (copied from
// mourner/quickselect) and d3-scale-chromatic's ColorBrewer schemes; their notices name them (review round 1). Review
// round 2 added d3-delaunay. Review round 3 added d3-array's Adder, a port of CPython's math.fsum (PSF-2.0): code inside
// d3-array, not a package, so its sub-component has no purl.
const NPM_OF = { 'd3-ease': 'd3-ease', internmap: 'internmap', 'd3-delaunay': 'd3-delaunay', delaunator: 'delaunator', 'robust-predicates': 'robust-predicates' };

/** The CycloneDX 1.5 document for a manifest (an object; serialise with JSON.stringify(x, null, 2) + "\n"). */
export function sbomFor(manifest) {
  const shipped = manifest.files.filter((f) => f.role === 'page' || f.role === 'font');
  const perPackage = (f) => shipped.filter((g) => g.package === f.package).length;
  const components = shipped.map((f) => {
    const purl = purlOf(f.package, f.version, perPackage(f) > 1 ? f.source[0].split('#package/')[1] : null);
    const c = {
      type: f.role === 'font' ? 'file' : 'library',
      'bom-ref': purl,
      name: f.role === 'font' ? `${f.package}/${f.source[0].split('#package/')[1]}` : f.package,
      version: f.version,
      description: `${f.name}, vendored as vendor/${f.path} (${f.size} bytes); inlined in zed-atlas-offline.html`,
      hashes: [{ alg: 'SHA-256', content: f.sha256 }, { alg: 'SHA-512', content: hex(f.sha512) }],
      licenses: [{ license: { id: f.licence } }],
      purl,
      externalReferences: [{ type: 'distribution', url: f.source[0].split('#')[0] }],
    };
    if (f.notices) {
      c.components = f.notices.map((n) => {
        const npm = NPM_OF[n.module];
        const s = { type: 'library', 'bom-ref': `${purl}?bundled=${encodeURIComponent(n.module)}`, name: n.module, description: `${n.what}; ${n.version}`, licenses: [{ license: { id: n.licence } }] };
        if (npm) s.purl = `pkg:npm/${npm}`;
        return s;
      });
    }
    return c;
  });
  return {
    bomFormat: 'CycloneDX',
    specVersion: SBOM_SPEC,
    version: 1,
    metadata: {
      tools: { components: [{ type: 'application', name: 'tools/sbom.mjs', description: 'Zed Atlas: writes this SBOM from vendor/manifest.json' }] },
      component: { type: 'application', 'bom-ref': 'zed-atlas-offline', name: 'zed-atlas-offline.html', description: 'Zed Atlas, the offline file (package 12): one standalone HTML document with every library and font inline' },
    },
    components,
    dependencies: [{ ref: 'zed-atlas-offline', dependsOn: components.map((c) => c['bom-ref']) }],
  };
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  if (process.argv.length > 2) { console.error('usage: node tools/sbom.mjs'); process.exit(2); }
  process.stdout.write(JSON.stringify(sbomFor(loadManifest()), null, 2) + '\n');
}
