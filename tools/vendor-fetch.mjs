#!/usr/bin/env node
// tools/vendor-fetch.mjs (package 12, plan §2.2 and §2.3): the package's only network step, run once by builder V.
//
//   node tools/vendor-fetch.mjs --dir <new empty scratch directory> [--modules <directory>]
//       downloads the pinned set (below) into that directory and nowhere else: the npm registry's signing keys, each
//       package's registry document, its tarball and jsDelivr's per-file hashes, and cdnjs's d3.min.js with cdnjs's SRI and
//       licence metadata. Then it verifies and writes vendor/ (the same as --from).
//   node tools/vendor-fetch.mjs --from <that directory> [--modules <directory>]
//       no network: verifies the downloads saved there and writes vendor/** and vendor/manifest.json. Nothing is written
//       into vendor/ unless every file verifies.
//   --modules: a directory of the d3 bundle's modules, <name>.json (the registry document) and <name>-<version>.tgz, for the
//       bundle read's licence comparison (review round 2; the rule above D3_NOT_BUNDLED), made by --modules-from-cache.
//       Only their LICENSE and package.json are read, after the integrity and signature checks. Without it, the module
//       records of the current vendor/manifest.json are carried forward for the same d3 tarball, marked as not re-read
//       (`moduleLicencesCarried`), their holders compared again with the notices (review round 3).
//   node tools/vendor-fetch.mjs --modules-from-cache <new empty directory> [--cache <npm cache _cacache directory>]
//       no network: copies, read only from the local npm cache (default ~/.npm/_cacache), the registry document and the
//       tarball of each module version that the bundle read needs (D3_MODULE_VERSIONS), each checked against its cache
//       index integrity; a missing one is reported, for every module at once, before anything is written (review round 3).
//   node tools/vendor-fetch.mjs --check-install
//       no network: after `npm install` of the scanner by registry version (plan §2.3), checks that package.json pins it
//       exactly, that the lockfile's `resolved` is the registry URL and its `integrity` the verified one, and that
//       node_modules' axe.min.js has the manifest's sha256.
//
// Per package: the tarball's sha512 must equal the registry's `dist.integrity`; the registry's ECDSA signature
// (`dist.signatures`, over "<name>@<version>:<integrity>") must verify against a key from the registry's key list that was
// valid when the version was published (npm's own `expires` rule); a present signature that does not verify, or names an
// unknown key, stops the run (never recorded as "unsigned"). The version must be at least 14 days old at the fetch date.
// Only the named files are taken from the tarball (an in-memory tar reader: nothing is unpacked to disk and nothing in it
// is run). Each file's sha256, sha384 and sha512 are compared with every published hash: at least two separately operated
// services (the npm registry, through the tarball's integrity; jsDelivr; cdnjs) must agree with the bytes, or the file is
// not vendored. The plan's own transcriptions are compared too, for information only. It prints file names, sizes and
// match results only.

import { createHash, createPublicKey, verify as cryptoVerify } from 'node:crypto';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR = path.join(ROOT, 'vendor');
const KEYS_URL = 'https://registry.npmjs.org/-/npm/v1/keys';
const MIN_AGE_DAYS = 14;
const DAY = 86400000;

// The pinned set (plan §2.2). `planned`: the plan's transcriptions, compared for information only.
export const PINS = Object.freeze([
  {
    package: 'd3', version: '7.9.0', role: 'page', licence: 'ISC',
    files: [{ from: 'dist/d3.min.js', to: 'd3/7.9.0/d3.min.js', size: 279706 }],
    licenceFrom: 'LICENSE', licenceTo: 'd3/7.9.0/LICENSE',
    notices: 'd3/7.9.0/THIRD-PARTY-NOTICES.txt',
    cdnjs: { file: 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js', sri: 'https://api.cdnjs.com/libraries/d3/7.9.0?fields=sri', lib: 'https://api.cdnjs.com/libraries/d3?fields=license', key: 'd3.min.js' },
    planned: {
      npmIntegrity: 'sha512-e1U46jVP+w7Iut8Jt8ri1YsPOvFpg46k+K8TpCb0P+zjCkjkPnV7WzfDJzMHy1LnA+wj5pLT1wjO901gLXeEhA==',
      'dist/d3.min.js': ['sha256-8glLv2FBs1lyLE/kVOtsSw8OQswQzHr5IfwVj864ZTk=', 'sha512-vc58qvvBdrDR4etbxMdlTt4GBQk1qjvyORR2nrsPsFPyrs+/u5c3+1Ct6upOgdZoIl7eq6k3a1UPDSNAQi/32A=='],
    },
  },
  {
    package: 'topojson-client', version: '3.1.0', role: 'page', licence: 'ISC',
    files: [{ from: 'dist/topojson-client.min.js', to: 'topojson-client/3.1.0/topojson-client.min.js', size: 7169 }],
    licenceFrom: 'LICENSE', licenceTo: 'topojson-client/3.1.0/LICENSE',
    planned: {
      npmIntegrity: 'sha512-605uxS6bcYxGXw9qi62XyrV6Q3xwbndjachmNxu8HWTtVPxZfEJN9fd/SZS1Q54Sn2y0TMyMxFj/cJINqGHrKw==',
      'dist/topojson-client.min.js': ['sha256-Jc0CrkhsxQY+AhWk5M+xXeg3AMh6xIusTVfcaq8+u4k=', 'sha384-Ukv1p/xTma6P4/2bY5KzWBw+ydSpXmhCMtyciIQVDJ1RmOxtCYNMF1uXT9T63H67'],
    },
    localCopy: 'node_modules/topojson-client/dist/topojson-client.min.js',
  },
  {
    package: '@fontsource-variable/archivo', version: '5.3.0', role: 'font', licence: 'OFL-1.1',
    files: [{ from: 'files/archivo-latin-wdth-normal.woff2', to: 'fonts/archivo/5.3.0/archivo-latin-wdth-normal.woff2', size: 90104,
      face: { family: 'Archivo', style: 'normal', weight: '400 800', stretch: '62% 125%', css: 'wdth.css' } }],
    licenceFrom: 'LICENSE', licenceTo: 'fonts/archivo/5.3.0/OFL.txt',
  },
  {
    package: '@fontsource/newsreader', version: '5.2.8', role: 'font', licence: 'OFL-1.1',
    files: [
      { from: 'files/newsreader-latin-400-normal.woff2', to: 'fonts/newsreader/5.2.8/newsreader-latin-400-normal.woff2', size: 22480, face: { family: 'Newsreader', style: 'normal', weight: '400', css: '400.css' } },
      { from: 'files/newsreader-latin-600-normal.woff2', to: 'fonts/newsreader/5.2.8/newsreader-latin-600-normal.woff2', size: 23876, face: { family: 'Newsreader', style: 'normal', weight: '600', css: '600.css' } },
      { from: 'files/newsreader-latin-700-normal.woff2', to: 'fonts/newsreader/5.2.8/newsreader-latin-700-normal.woff2', size: 23796, face: { family: 'Newsreader', style: 'normal', weight: '700', css: '700.css' } },
      { from: 'files/newsreader-latin-400-italic.woff2', to: 'fonts/newsreader/5.2.8/newsreader-latin-400-italic.woff2', size: 24340, face: { family: 'Newsreader', style: 'italic', weight: '400', css: '400-italic.css' } },
    ],
    licenceFrom: 'LICENSE', licenceTo: 'fonts/newsreader/5.2.8/OFL.txt',
  },
  {
    // tools only: never vendored, never inlined; installed by registry version after this check (plan §2.3, §2.6)
    package: 'axe-core', version: '4.13.0', role: 'tool', licence: 'MPL-2.0',
    files: [{ from: 'axe.min.js', to: null, installedAt: 'node_modules/axe-core/axe.min.js' }],
    licenceFrom: 'LICENSE', licenceTo: null, licenceInstalledAt: 'node_modules/axe-core/LICENSE',
  },
]);

// d3's bundle carries code from modules whose notices its own LICENSE does not hold (plan §2.2). The texts: d3-geo's
// GeographicLib notice and internmap's licence as the local node_modules copies hold them (d3-geo 3.1.1, internmap 2.0.3);
// d3-ease, delaunator and robust-predicates as their projects publish them (the standard texts with their holders; their
// own files are not among the pinned downloads; review round 2's module read found d3-ease's equal to d3-ease 3.0.1's
// LICENSE and robust-predicates' to 3.0.3's, and delaunator's holder, Mapbox, in delaunator 5.1.0's, a later version than
// the bundle's). Review round 2 added d3-delaunay (its LICENSE verbatim, below). Review round 1 added two: d3-array's
// quickselect (ISC; the holder as the verified tarball's unminified dist/d3.js names it, with the standard ISC text of d3's
// own LICENSE) and the ColorBrewer schemes of d3-scale-chromatic (Apache-2.0; d3-scale-chromatic 3.1.0's LICENSE verbatim,
// followed by the full Apache License 2.0, both from registry-signed tarballs, below). Review round 3 added d3-array's
// Adder, a port of CPython's math.fsum (PSF's notice of copyright and the PSF License Agreement, PSF_2_0 below). Each entry
// names a token (`evidence`) that must be in dist/d3.js, so a notice is kept only for a module the bundle holds.
const ISC_BODY = `Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.`;
// The Apache License, Version 2.0, byte for byte the standard text (11,357 bytes, sha256 c71d239d…0ab4, the Apache Software
// Foundation's LICENSE-2.0.txt): taken from chromium-bidi 0.11.0's LICENSE (a devDependency's dependency, through
// puppeteer-core), whose tarball, read from the local npm cache with no download, has the sha512 that both the registry's
// document and package-lock.json give, and whose registry signature verifies (key SHA256:jl3bwswu80PjjokCgh0o2w5c2U4LhQAE57gj9cz1kzA).
// Apache-2.0 asks that a copy of the licence go with every redistribution, and the offline file travels alone.
export const APACHE_2_0 = `                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
`;
// d3-scale-chromatic 3.1.0's LICENSE, verbatim (1,423 bytes, sha256 0986d939…19fe): its own ISC licence and the ColorBrewer
// notice. Read from the local npm cache's copy of its tarball (no download): the tarball's sha512 is the registry document's
// integrity and the registry signature verifies (key SHA256:jl3bwswu80PjjokCgh0o2w5c2U4LhQAE57gj9cz1kzA, valid when 3.1.0 was
// published, 2024-03-12). 3.1.0 is the newest 3.x, published 75 minutes before d3 7.9.0; the bundle holds its
// schemeObservable10.
export const D3_SCALE_CHROMATIC_LICENSE = `Copyright 2010-2024 Mike Bostock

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

Apache-Style Software License for ColorBrewer software and ColorBrewer Color Schemes

Copyright 2002 Cynthia Brewer, Mark Harrower, and The Pennsylvania State University

Licensed under the Apache License, Version 2.0 (the "License"); you may not use
this file except in compliance with the License. You may obtain a copy of the
License at

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed
under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR
CONDITIONS OF ANY KIND, either express or implied. See the License for the
specific language governing permissions and limitations under the License.
`;
// d3-delaunay 6.0.4's LICENSE, verbatim (757 bytes, sha256 582c3022…24c1): ISC, with two holders that d3's own LICENSE does
// not name (review round 2). Read from the local npm cache's copy of its tarball (no download): the tarball's sha512 is the
// registry document's integrity and the registry signature verifies (key SHA256:jl3bwswu80PjjokCgh0o2w5c2U4LhQAE57gj9cz1kzA,
// valid when 6.0.4 was published, 2023-04-01). 6.0.4 is the newest 6.x, the range d3 7.9.0 asks for, when d3 7.9.0 was
// published (2024-03-12); the bundle holds its Delaunay, Voronoi and cellPolygon.
export const D3_DELAUNAY_LICENSE = `Copyright 2018-2021 Observable, Inc.
Copyright 2021 Mapbox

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
`;
// The PSF License Agreement for Python (review round 3), verbatim (2,484 bytes, sha256 83b042fc…054a): the "PYTHON SOFTWARE
// FOUNDATION LICENSE VERSION 2" section of Python 3.9.6's LICENSE, from its heading to the end of clause 8, read from the
// local copy in Apple's Command Line Tools (no download; lib/python3.9/LICENSE.txt of
// /Library/Developer/CommandLineTools/Library/Frameworks/Python3.framework/Versions/3.9, 13,925 bytes, sha256
// 599826df…5a70, lines 73-120; that file is sealed by the framework's code signature, Apple's "Software Signing", which
// `codesign --verify --strict` accepts, and its CodeResources hash2 is the file's sha256). The section reads the same in
// Python 3.12.11's and 3.13.7's LICENSE except the years of PSF's copyright notice in clause 2. d3-array's Adder is a port of
// CPython's math.fsum (dist/d3.js names Modules/mathmodule.c at commit a74eea23 above `class Adder`); clause 2 asks that
// "PSF's License Agreement and PSF's notice of copyright" be retained in any derivative version.
export const PSF_2_0 = `PYTHON SOFTWARE FOUNDATION LICENSE VERSION 2
--------------------------------------------

1. This LICENSE AGREEMENT is between the Python Software Foundation
("PSF"), and the Individual or Organization ("Licensee") accessing and
otherwise using this software ("Python") in source or binary form and
its associated documentation.

2. Subject to the terms and conditions of this License Agreement, PSF hereby
grants Licensee a nonexclusive, royalty-free, world-wide license to reproduce,
analyze, test, perform and/or display publicly, prepare derivative works,
distribute, and otherwise use Python alone or in any derivative version,
provided, however, that PSF's License Agreement and PSF's notice of copyright,
i.e., "Copyright (c) 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010,
2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 Python Software Foundation;
All Rights Reserved" are retained in Python alone or in any derivative version
prepared by Licensee.

3. In the event Licensee prepares a derivative work that is based on
or incorporates Python or any part thereof, and wants to make
the derivative work available to others as provided herein, then
Licensee hereby agrees to include in any such work a brief summary of
the changes made to Python.

4. PSF is making Python available to Licensee on an "AS IS"
basis.  PSF MAKES NO REPRESENTATIONS OR WARRANTIES, EXPRESS OR
IMPLIED.  BY WAY OF EXAMPLE, BUT NOT LIMITATION, PSF MAKES NO AND
DISCLAIMS ANY REPRESENTATION OR WARRANTY OF MERCHANTABILITY OR FITNESS
FOR ANY PARTICULAR PURPOSE OR THAT THE USE OF PYTHON WILL NOT
INFRINGE ANY THIRD PARTY RIGHTS.

5. PSF SHALL NOT BE LIABLE TO LICENSEE OR ANY OTHER USERS OF PYTHON
FOR ANY INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES OR LOSS AS
A RESULT OF MODIFYING, DISTRIBUTING, OR OTHERWISE USING PYTHON,
OR ANY DERIVATIVE THEREOF, EVEN IF ADVISED OF THE POSSIBILITY THEREOF.

6. This License Agreement will automatically terminate upon a material
breach of its terms and conditions.

7. Nothing in this License Agreement shall be deemed to create any
relationship of agency, partnership, or joint venture between PSF and
Licensee.  This License Agreement does not grant permission to use PSF
trademarks or trade name in a trademark sense to endorse or promote
products or services of Licensee, or any third party.

8. By copying, installing or otherwise using Python, Licensee
agrees to be bound by the terms and conditions of this License
Agreement.
`;
// PSF's notice of copyright, as clause 2 of that text quotes it, on a line of its own.
export const PSF_COPYRIGHT = 'Copyright (c) 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021 Python Software Foundation; All Rights Reserved';
export const D3_NOTICES = Object.freeze([
  { module: 'd3-ease', range: 'd3-ease', licence: 'BSD-3-Clause', what: "the easing functions, including Robert Penner's easing equations", evidence: 'function elasticInOut',
    text: `Copyright 2010-2021 Mike Bostock
Copyright 2001 Robert Penner
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of the author nor the names of contributors may be used to
  endorse or promote products derived from this software without specific prior
  written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.` },
  { module: 'd3-geo (GeographicLib)', range: 'd3-geo', licence: 'MIT', what: "d3-geo's geodesic code, from GeographicLib", evidence: 'exports.geoEqualEarth',
    text: `This license applies to GeographicLib, versions 1.12 and later.

Copyright 2008-2012 Charles Karney

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.  IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.` },
  { module: 'internmap', range: 'd3-array > internmap', licence: 'ISC', what: 'InternMap and InternSet (through d3-array)', evidence: 'class InternMap',
    text: `Copyright 2021 Mike Bostock\n\n${ISC_BODY}` },
  { module: 'd3-delaunay', range: 'd3-delaunay', licence: 'ISC', evidence: 'class Voronoi',
    what: "d3-delaunay's Delaunay triangulation and Voronoi diagram (Delaunay, Voronoi, cellPolygon)",
    how: "the notice is d3-delaunay 6.0.4's LICENSE verbatim (the newest 6.x when d3 7.9.0 was published)",
    text: D3_DELAUNAY_LICENSE.trimEnd() },
  { module: 'delaunator', range: 'd3-delaunay > delaunator', licence: 'ISC', what: 'the Delaunay triangulation (through d3-delaunay)', evidence: 'class Delaunator',
    text: `ISC License

Copyright (c) 2021, Mapbox

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND ISC DISCLAIMS ALL WARRANTIES WITH REGARD TO
THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS.
IN NO EVENT SHALL ISC BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR
CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA
OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.` },
  { module: 'robust-predicates', range: 'd3-delaunay > delaunator > robust-predicates', licence: 'Unlicense', what: 'the robust geometric predicates (through delaunator)', evidence: 'function orient2d',
    text: `This is free and unencumbered software released into the public domain.

Anyone is free to copy, modify, publish, use, compile, sell, or
distribute this software, either in source code form or as a compiled
binary, for any purpose, commercial or non-commercial, and by any
means.

In jurisdictions that recognize copyright laws, the author or authors
of this software dedicate any and all copyright interest in the
software to the public domain. We make this dedication for the benefit
of the public at large and to the detriment of our heirs and
successors. We intend this dedication to be an overt act of
relinquishment in perpetuity of all present and future rights to this
software under copyright law.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR
OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.

For more information, please refer to <http://unlicense.org>` },
  { module: 'quickselect', range: 'd3-array', licence: 'ISC', evidence: 'function quickselect',
    what: "d3-array's quickselect (behind quantile, median and quickselect), based on mourner/quickselect",
    how: "copied into d3-array's source; dist/d3.js says \"Based on https://github.com/mourner/quickselect\" and \"ISC license, Copyright 2018 Vladimir Agafonkin.\"",
    text: `Copyright 2018 Vladimir Agafonkin\n\n${ISC_BODY}` },
  { module: 'd3-scale-chromatic (ColorBrewer)', range: 'd3-scale-chromatic', licence: 'Apache-2.0', evidence: 'schemeBrBG',
    what: "the ColorBrewer colour schemes of d3-scale-chromatic (its categorical, diverging and sequential schemes)",
    how: "the notice is d3-scale-chromatic 3.1.0's LICENSE (the newest 3.x, published the day of d3 7.9.0; the bundle holds its schemeObservable10)",
    text: `${D3_SCALE_CHROMATIC_LICENSE}\nThe Apache License, Version 2.0, that the ColorBrewer notice above refers to:\n\n${APACHE_2_0}`.trimEnd() },
  { module: 'd3-array (CPython fsum)', range: 'd3-array', licence: 'PSF-2.0', evidence: 'class Adder',
    what: "d3-array's Adder (exact floating-point summation, behind fsum and fcumsum and d3-geo's area, bounds, centroid, length and polygon containment, which geoContains uses), a port of CPython's math.fsum",
    how: "ported into d3-array's source; dist/d3.js names its source above class Adder, CPython's Modules/mathmodule.c at commit a74eea238f5baba15797e2e8b570d153bc8690a7 (math.fsum). The notice is PSF's notice of copyright and the PSF License Agreement, verbatim as Python 3.9.6's LICENSE holds it (whether a port of this size is a derivative version is a legal judgement; the notice is kept as the conservative reading)",
    text: `${PSF_COPYRIGHT}\n\n${PSF_2_0}`.trimEnd() },
]);

// The G1 read of the bundle (review round 1): every attribution comment of the verified tarball's unminified dist/d3.js (a
// comment that names a licence or a copyright, or says the code is based on, adapted or ported from another project's) must
// be covered by a notice above or by a licence that ships in the offline file, or the run stops. Review round 3 widened the
// rule: a comment whose URL points at another project's source (a file or tree on GitHub, GitLab or Bitbucket, a raw file or
// gist, or an Observable notebook), whatever its words, is an attribution comment too, unless the project is d3's own or Mike
// Bostock's (owners d3, mbostock and topojson; @d3 and @mbostock on Observable), whose code d3's LICENSE and
// topojson-client's cover. Issue threads and formula sources (Wikipedia, MathWorld, USGS) are not source files. The
// reviewed comments:
export const D3_ATTRIBUTIONS = Object.freeze([
  [/^\/\/ https:\/\/d3js\.org v\d+\.\d+\.\d+ Copyright [\d-]+ Mike Bostock$/, 'd3', "d3's own banner: its LICENSE"],
  [/^\/\/ https:\/\/github\.com\/python\/cpython\/blob\/a74eea238f5baba15797e2e8b570d153bc8690a7\/Modules\/mathmodule\.c#L1423$/, 'd3-array (CPython fsum)', 'the PSF notice'],
  [/^\/\/ Based on https:\/\/github\.com\/mourner\/quickselect$/, 'quickselect', 'the quickselect notice'],
  [/^\/\/ ISC license, Copyright 2018 Vladimir Agafonkin\.$/, 'quickselect', 'the quickselect notice'],
  [/^\/\/ Based on https:\/\/github\.com\/mbostock\//, 'd3', "Mike Bostock's own code, under d3's LICENSE"],
  [/^\/\/ Based on https:\/\/github\.com\/topojson\/topojson-client\//, 'topojson-client', "Mike Bostock's topojson-client, whose LICENSE ships beside it"],
]);
const ATTRIBUTION = /licen[cs]e|copyright|\(c\)|\u00a9|\bbased on https?:|\badapted from\b|\bported from\b/i;
// A URL to a project's source: [whole match, owner] for each code host's form.
const SOURCE_URLS = [
  /\bhttps?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/[\w.-]+\/(?:blob|tree|raw|blame)\//gi,
  /\bhttps?:\/\/raw\.githubusercontent\.com\/([\w.-]+)\//gi,
  /\bhttps?:\/\/gist\.github(?:usercontent)?\.com\/([\w.-]+)/gi,
  /\bhttps?:\/\/(?:www\.)?gitlab\.com\/([\w.-]+)\/[\w./-]*?-\/(?:blob|tree|raw)\//gi,
  /\bhttps?:\/\/(?:www\.)?bitbucket\.org\/([\w.-]+)\/[\w.-]+\/(?:src|raw)\//gi,
  /\bhttps?:\/\/(?:www\.)?observablehq\.com\/@([\w.-]+)/gi,
];
const OWN_SOURCE_OWNERS = new Set(['d3', 'mbostock', 'topojson']);
/** The owners of the other projects' source files that a comment's URLs point at (d3's own and Mike Bostock's left out). */
export function foreignSourceOwners(comment) {
  const out = [];
  for (const re of SOURCE_URLS) for (const m of String(comment).matchAll(re)) if (!OWN_SOURCE_OWNERS.has(m[1].toLowerCase()) && !out.includes(m[1])) out.push(m[1]);
  return out;
}
const isAttribution = (comment) => ATTRIBUTION.test(comment) || foreignSourceOwners(comment).length > 0;
/** The attribution comments of a script: [{line, comment}] (line comments and block comments, the first line of a block). */
export function attributionComments(js) {
  const out = [];
  js.split('\n').forEach((l, k) => {
    const m = /(^|[^:"'])(\/\/.*)$/.exec(l);
    if (m && isAttribution(m[2])) out.push({ line: k + 1, comment: m[2].trim() });
  });
  for (const b of js.matchAll(/\/\*[\s\S]*?\*\//g)) {
    if (isAttribution(b[0])) out.push({ line: js.slice(0, b.index).split('\n').length, comment: b[0].replace(/\s+/g, ' ').slice(0, 200) });
  }
  return out.sort((a, b) => a.line - b.line);
}
export const attributionCover = (comment) => { const r = D3_ATTRIBUTIONS.find(([re]) => re.test(comment)); return r ? r[1] : null; };

// ---- the bundled modules' own licences (review round 2) ---------------------------------------------------------------
// d3's LICENSE names one holder, but a module the bundle carries may name others in its own LICENSE, whose notice must
// travel with the bundle too (ISC and MIT ask for the copyright notice in all copies; review round 2 found d3-delaunay's
// Observable, Inc. and Mapbox). The comments of dist/d3.js cannot show a module-level holder that no comment names, so the
// G1 read also compares the LICENSE of every package in d3's dependency closure (its package.json's dependencies, then
// theirs) with d3's own. They are read from `--modules <dir>`: registry documents (<name>.json) and tarballs
// (<name>-<version>.tgz) copied from the local npm cache, with no download. Each tarball's sha512 must be its document's
// integrity, its registry signature must verify by the pinned set's rule (with the keys of the verified download), and
// its version must satisfy the range its dependent asks for. The version read is the newest in range when d3 was
// published (the bundle records no versions), or, when that one is not in the directory, the newest in range that is:
// then only the holders' names are compared, not the years (`exact` false, with a note). A holder that d3's LICENSE does
// not name must be named, in a Copyright line, by a notice whose range ends at that module (for an exact version, the
// LICENSE's own Copyright line, verbatim); otherwise the run stops.
// The module directory is made by this script's own --modules-from-cache mode (review round 3), and the versions the read
// needs are named here (D3_MODULE_VERSIONS): a missing one is reported up front, the read stops when its choice differs from
// the list or its closure reaches a module the list does not name (or misses one it names), and a version's publication
// time must be readable (an abbreviated registry document has none).
// Not bundled: the dependencies of d3-dsv's command-line tools (d3-dsv's package.json `bin`), checked by their absence
// from dist/d3.js, which has no require( and does not name them.
const DSV_BIN = "a dependency of d3-dsv's command-line tools (d3-dsv's package.json bin), not of its browser code; dist/d3.js has no require( and does not name it";
export const D3_NOT_BUNDLED = Object.freeze({ commander: { via: 'd3-dsv', reason: DSV_BIN }, 'iconv-lite': { via: 'd3-dsv', reason: DSV_BIN }, rw: { via: 'd3-dsv', reason: DSV_BIN } });
// The exact module versions the read of d3 7.9.0's bundle needs: for each module of d3's dependency closure, the newest in
// its range when d3 7.9.0 was published (2024-03-12), except three that the local npm cache holds only at a later version in
// range, where the read compares the holders' names and not the years (`exact` false in the manifest): d3-format 3.1.2 (for
// 3.1.0), delaunator 5.1.0 (for 5.0.1) and robust-predicates 3.0.3 (for 3.0.2).
export const D3_MODULE_VERSIONS = Object.freeze({
  'd3-array': '3.2.4', 'd3-axis': '3.0.0', 'd3-brush': '3.0.0', 'd3-chord': '3.0.1', 'd3-color': '3.1.0', 'd3-contour': '4.0.2', 'd3-delaunay': '6.0.4',
  'd3-dispatch': '3.0.1', 'd3-drag': '3.0.0', 'd3-dsv': '3.0.1', 'd3-ease': '3.0.1', 'd3-fetch': '3.0.1', 'd3-force': '3.0.0', 'd3-format': '3.1.2',
  'd3-geo': '3.1.1', 'd3-hierarchy': '3.1.2', 'd3-interpolate': '3.0.1', 'd3-path': '3.1.0', 'd3-polygon': '3.0.1', 'd3-quadtree': '3.0.1',
  'd3-random': '3.0.1', 'd3-scale': '4.0.2', 'd3-scale-chromatic': '3.1.0', 'd3-selection': '3.0.0', 'd3-shape': '3.2.0', 'd3-time': '3.1.0',
  'd3-time-format': '4.1.0', 'd3-timer': '3.0.1', 'd3-transition': '3.0.1', 'd3-zoom': '3.0.0', internmap: '2.0.3', delaunator: '5.1.0',
  'robust-predicates': '3.0.3',
});
const COPYRIGHT_LINE = /^\s*copyright\s+(?:\(c\)\s*|©\s*)?\d{4}/i;
/** A licence text's Copyright lines (a line that starts "Copyright <year>" or "Copyright (c) <year>"), trimmed. */
export const copyrightLines = (text) => String(text).split('\n').filter((l) => COPYRIGHT_LINE.test(l)).map((l) => l.trim());
/** The holders that a licence text's Copyright lines name (the years and "(c)" removed), in order, each once. */
export function copyrightHolders(text) {
  const out = [];
  for (const l of copyrightLines(text)) {
    const h = l.replace(/^copyright\s+/i, '').replace(/\(c\)|©/gi, '').replace(/\b\d{4}(?:\s*[-–]\s*\d{4})?\b/g, '')
      .replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s+/g, ' ');
    if (h && !out.includes(h)) out.push(h);
  }
  return out;
}
/** One module's LICENSE ({module, copyright: its Copyright lines, exact}) against d3's holders and the notices. */
export function licenceCoverage(rec, notices, d3Holders) {
  const holders = copyrightHolders(rec.copyright.join('\n'));
  const foreign = holders.filter((h) => !d3Holders.includes(h));
  const own = notices.filter((n) => n.range.split(' > ').pop() === rec.module);
  const coveredBy = [], missing = [];
  for (const h of foreign) {
    const lines = rec.copyright.filter((l) => copyrightHolders(l).includes(h));
    const n = own.find((x) => copyrightHolders(x.text).includes(h) && (!rec.exact || lines.every((l) => copyrightLines(x.text).includes(l))));
    if (!n) missing.push(h);
    else if (!coveredBy.includes(n.module)) coveredBy.push(n.module);
  }
  return { holders, foreign, coveredBy, missing };
}
const vnum = (v) => v.split('.').map(Number);
const vcmp = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
/** Whether a version satisfies a range of the forms d3's dependency closure uses: "3", "1 - 3", "2.5.0 - 3", "^3.1.0". */
export function inRange(v, range) {
  const P = (s) => { const m = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(s.trim()); return m ? m.slice(1).filter((x) => x != null).map(Number) : null; };
  const low = (p) => [p[0], p[1] || 0, p[2] || 0].join('.');
  const atMost = (p) => (p.length === 3 ? vcmp(v, low(p)) <= 0 : vcmp(v, p.length === 1 ? `${p[0] + 1}.0.0` : `${p[0]}.${p[1] + 1}.0`) < 0);
  const r = String(range).trim();
  let m;
  if ((m = /^\^(\d+)\.(\d+)\.(\d+)$/.exec(r)) && Number(m[1]) > 0) return vcmp(v, `${m[1]}.${m[2]}.${m[3]}`) >= 0 && vnum(v)[0] === Number(m[1]);
  if ((m = /^(\S+) - (\S+)$/.exec(r)) && P(m[1]) && P(m[2])) return vcmp(v, low(P(m[1]))) >= 0 && atMost(P(m[2]));
  if (P(r)) return vcmp(v, low(P(r))) >= 0 && atMost(P(r));
  throw new Error(`a version range this script does not read: "${range}"`);
}

// ---- the fonts' own copyright notices (review round 1; OFL 1.1 condition 2) --------------------------------------------
// A WOFF2 file's name table, with no dependency: the table directory is read, the one compressed stream is decompressed with
// zlib's Brotli, and the name table (never transformed in WOFF2) is located by the tables' lengths, which follow each other
// in the stream with no padding.
const WOFF2_TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
  'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR',
  'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx',
  'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];
const utf16be = (b) => { const c = Buffer.alloc(b.length - (b.length % 2)); for (let i = 0; i + 1 < b.length; i += 2) { c[i] = b[i + 1]; c[i + 1] = b[i]; } return c.toString('utf16le'); };
/** The name records of a WOFF2 font: [{platform, encoding, language, nameId, text}] (text null for an encoding not read). */
export function woff2Names(buf) {
  if (buf.length < 48 || buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('not a WOFF2 file');
  if (buf.readUInt32BE(4) === 0x74746366) throw new Error('a WOFF2 font collection is not read here');
  const numTables = buf.readUInt16BE(12), compressed = buf.readUInt32BE(20);
  let off = 48;
  const base128 = () => {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const b = buf[off++];
      if (i === 0 && b === 0x80) throw new Error('UIntBase128 with a leading zero');
      v = v * 128 + (b & 0x7f);
      if (!(b & 0x80)) return v;
    }
    throw new Error('UIntBase128 longer than five bytes');
  };
  const tables = [];
  for (let k = 0; k < numTables; k++) {
    const flags = buf[off++];
    let tag = WOFF2_TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 0x3f) { tag = buf.toString('latin1', off, off + 4); off += 4; }
    const version = flags >> 6, orig = base128();
    const transformed = tag === 'glyf' || tag === 'loca' ? version !== 3 : version !== 0;
    tables.push({ tag, length: transformed ? base128() : orig });
  }
  const data = brotliDecompressSync(buf.subarray(off, off + compressed));
  let at = 0, name = null;
  for (const t of tables) { if (t.tag === 'name') name = data.subarray(at, at + t.length); at += t.length; }
  if (at !== data.length) throw new Error(`the tables' lengths (${at}) are not the stream's (${data.length})`);
  if (!name) throw new Error('no name table');
  const count = name.readUInt16BE(2), strings = name.readUInt16BE(4), out = [];
  for (let i = 0; i < count; i++) {
    const r = 6 + 12 * i;
    const [platform, encoding, language, nameId, length, offset] = [0, 2, 4, 6, 8, 10].map((d) => name.readUInt16BE(r + d));
    const raw = name.subarray(strings + offset, strings + offset + length);
    const text = platform === 3 || platform === 0 ? utf16be(raw) : platform === 1 && encoding === 0 && raw.every((b) => b < 0x80) ? raw.toString('latin1') : null;
    out.push({ platform, encoding, language, nameId, text });
  }
  return out;
}
/** A WOFF2 font's copyright notice (name ID 0): the Windows English record, else any Windows or Unicode one, else the Macintosh. */
export function woff2Copyright(buf) {
  const n = woff2Names(buf).filter((x) => x.nameId === 0 && x.text);
  const pick = n.find((x) => x.platform === 3 && x.encoding === 1 && x.language === 0x409) || n.find((x) => x.platform === 3 || x.platform === 0) || n[0];
  return pick ? pick.text.trim() : null;
}

// ---- small helpers ------------------------------------------------------------------------------------------------
const digest = (alg, buf) => createHash(alg).update(buf).digest();
export function hashes(buf) {
  return { sha256: digest('sha256', buf).toString('hex'), sha384: digest('sha384', buf).toString('base64'), sha512: digest('sha512', buf).toString('base64'), size: buf.length };
}
const regUrl = (name) => `https://registry.npmjs.org/${name.replace('/', '%2f')}`;
const jsdUrl = (name, version) => `https://data.jsdelivr.com/v1/packages/npm/${name}@${version}?structure=flat`;
const fileOf = (url) => url.replace(/^https:\/\//, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 180);

// An npm tarball read in memory: regular files only, by name (ustar, with pax and GNU long names); checksums checked.
export function untar(gz) {
  const buf = gunzipSync(gz), out = new Map();
  let off = 0, long = null, pax = null;
  const str = (h, a, b) => h.subarray(a, b).toString('utf8').replace(/\0[\s\S]*$/, '');
  while (off + 512 <= buf.length) {
    const h = buf.subarray(off, off + 512);
    if (h.every((b) => b === 0)) break;
    let sum = 0;
    for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : h[i];
    if (sum !== parseInt(str(h, 148, 156).trim(), 8)) throw new Error(`tar: a header checksum fails at offset ${off}`);
    const size = parseInt(str(h, 124, 136).trim() || '0', 8), type = h[156] ? String.fromCharCode(h[156]) : '0';
    let name = str(h, 0, 100);
    const prefix = str(h, 345, 500);
    if (h.subarray(257, 262).toString('latin1') === 'ustar' && prefix) name = prefix + '/' + name;
    const body = buf.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
    if (type === 'x') { const m = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(body.toString('utf8')); pax = m ? m[1] : null; continue; }
    if (type === 'g') continue;
    if (type === 'L') { long = body.toString('utf8').replace(/\0[\s\S]*$/, ''); continue; }
    const full = pax || long || name;
    pax = long = null;
    if (type === '0' || type === '7') out.set(full, Buffer.from(body));
  }
  return out;
}
// A file of the tarball by its path below the package's top directory (npm's is `package/`).
function member(files, rel) {
  const hits = [...files.keys()].filter((k) => k.split('/').slice(1).join('/') === rel);
  if (hits.length !== 1) throw new Error(`the tarball holds ${hits.length} copies of ${rel}`);
  return files.get(hits[0]);
}
// The unicode-range of the latin subset's rule in a Fontsource CSS file that names this file.
function latinRange(css, file) {
  for (const rule of css.split('@font-face').slice(1)) {
    if (!rule.includes(path.basename(file))) continue;
    const m = /unicode-range:\s*([^;]+);/.exec(rule);
    if (m) return m[1].trim().replace(/\s+/g, '');
  }
  throw new Error(`no @font-face rule names ${path.basename(file)}`);
}
// Its weight and stretch descriptors, for the record (the build uses the plan's, K3).
function faceDescriptors(css, file) {
  for (const rule of css.split('@font-face').slice(1)) {
    if (!rule.includes(path.basename(file))) continue;
    const get = (k) => { const m = new RegExp(`${k}:\\s*([^;]+);`).exec(rule); return m ? m[1].trim() : null; };
    return { family: get('font-family'), style: get('font-style'), weight: get('font-weight'), stretch: get('font-stretch') };
  }
  return null;
}

// ---- the download phase (the network) -----------------------------------------------------------------------------
async function download(dir) {
  await mkdir(dir, { recursive: true });
  if ((await readdir(dir)).length) throw new Error(`${dir} is not empty: downloads go to a new empty directory`);
  const urls = [KEYS_URL];
  for (const p of PINS) {
    urls.push(regUrl(p.package), `https://registry.npmjs.org/${p.package}/-/${p.package.split('/').pop()}-${p.version}.tgz`, jsdUrl(p.package, p.version));
    if (p.cdnjs) urls.push(p.cdnjs.file, p.cdnjs.sri, p.cdnjs.lib);
  }
  const index = {};
  for (const url of urls) {
    const res = await fetch(url, { headers: { accept: url.endsWith('.tgz') || url.endsWith('.js') ? '*/*' : 'application/json' }, redirect: 'follow' });
    if (!res.ok) throw new Error(`download refused or failed: ${url} -> HTTP ${res.status}`);
    const body = Buffer.from(await res.arrayBuffer());
    const f = fileOf(url);
    await writeFile(path.join(dir, f), body);
    index[url] = { file: f, bytes: body.length, status: res.status, finalUrl: res.url };
    console.log(`fetched ${url} (${body.length.toLocaleString('en-US')} bytes)`);
  }
  await writeFile(path.join(dir, 'index.json'), JSON.stringify({ at: new Date().toISOString(), index }, null, 2) + '\n');
}

// ---- the bundle read's module directory, from the local npm cache (review round 3; no network) ---------------------
// npm's cache (cacache) keeps each response's index entry in index-v5/<sha256 of its key, split 2/2/rest>, one line per
// entry, "<sha1 of the entry's JSON>\t<the entry's JSON>" (later lines are newer; an entry with no integrity removes the
// key), and its bytes in content-v2/<algorithm>/<hex of the integrity, split 2/2/rest>. make-fetch-happen's keys are
// "make-fetch-happen:request-cache:<url>". Read only: nothing in the cache is written, moved or removed.
const CACHE_PREFIX = 'make-fetch-happen:request-cache:';
/** The npm cache's content-addressed store: $npm_config_cache/_cacache, else ~/.npm/_cacache. */
export const defaultNpmCache = () => path.join(process.env.npm_config_cache || path.join(os.homedir(), '.npm'), '_cacache');
const iso = (t) => { const d = new Date(t); return Number.isFinite(d.getTime()) ? d.toISOString() : String(t); };
// A key's live index entries, newest first (a torn or altered line is skipped, as cacache skips it).
async function cacheEntries(cacheDir, key) {
  const h = digest('sha256', Buffer.from(key)).toString('hex');
  let text;
  try { text = await readFile(path.join(cacheDir, 'index-v5', h.slice(0, 2), h.slice(2, 4), h.slice(4)), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  const all = [];
  for (const line of text.split('\n')) {
    const tab = line.indexOf('\t');
    if (tab < 0) continue;
    const json = line.slice(tab + 1);
    if (digest('sha1', Buffer.from(json)).toString('hex') !== line.slice(0, tab)) continue;
    let e;
    try { e = JSON.parse(json); } catch (err) { continue; }
    if (e && e.key === key) all.push(e);
  }
  const removed = all.map((e) => !e.integrity).lastIndexOf(true);
  return all.slice(removed + 1).reverse();
}
// An entry's bytes, checked against its index integrity: {bytes} or {missing} or {bad}.
async function cacheContent(cacheDir, integrity) {
  const m = /^(sha512|sha384|sha256|sha1)-([A-Za-z0-9+/]+={0,2})$/.exec(String(integrity).trim().split(/\s+/)[0]);
  if (!m) return { bad: true };
  const hex = Buffer.from(m[2], 'base64').toString('hex');
  let b;
  try { b = await readFile(path.join(cacheDir, 'content-v2', m[1], hex.slice(0, 2), hex.slice(2, 4), hex.slice(4))); } catch (e) { if (e.code === 'ENOENT') return { missing: true }; throw e; }
  return digest(m[1], b).toString('base64') === m[2] ? { bytes: b } : { bad: true };
}
/**
 * Copies, from the local npm cache, each named module's newest full registry document (one with the version's publication
 * time; an abbreviated document has none) and its cached tarball into a new empty directory, as <name>.json and
 * <name>-<version>.tgz, with cache-index.json recording each file's cache key, cache time and integrity. Every module is
 * checked first: a missing or altered file, or a tarball whose sha512 is not its document's integrity, is reported for every
 * module at once and nothing is written. {code, problems, copied}.
 */
export async function copyModulesFromCache({ cacheDir = defaultNpmCache(), outDir, want = D3_MODULE_VERSIONS, quiet = false } = {}) {
  const log = quiet ? () => {} : (s) => console.log(s);
  await mkdir(outDir, { recursive: true });
  if ((await readdir(outDir)).length) throw new Error(`${outDir} is not empty: the module directory goes in a new empty directory`);
  const problems = [], picked = [];
  for (const [name, version] of Object.entries(want)) {
    const tag = `${name}@${version}`;
    if (name.includes('/')) { problems.push(`${tag}: a scoped package is not read here`); continue; }
    const docUrl = regUrl(name), tgzUrl = `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`;
    const tgzEntries = await cacheEntries(cacheDir, CACHE_PREFIX + tgzUrl), docEntries = await cacheEntries(cacheDir, CACHE_PREFIX + docUrl);
    const miss = [];
    if (!tgzEntries.length) miss.push(`no cached tarball (${tgzUrl})`);
    if (!docEntries.length) miss.push(`no cached registry document (${docUrl})`);
    if (miss.length) { problems.push(`${tag}: ${miss.join(' and ')}`); continue; }
    const t = await cacheContent(cacheDir, tgzEntries[0].integrity);
    if (!t.bytes) { problems.push(`${tag}: the cached tarball ${t.missing ? 'has no content file' : 'does not match its index integrity'}`); continue; }
    let pick = null, bad = false;
    const why = [];
    for (const e of docEntries) {
      const c = await cacheContent(cacheDir, e.integrity);
      if (c.bad) { bad = true; break; }
      if (c.missing) { why.push(`the one cached ${iso(e.time)} has no content file`); continue; }
      let j;
      try { j = JSON.parse(c.bytes.toString('utf8')); } catch (err) { why.push(`the one cached ${iso(e.time)} is not JSON`); continue; }
      const dist = j.versions && j.versions[version] && j.versions[version].dist;
      if (!dist || !timeOf(j, version)) { why.push(`the one cached ${iso(e.time)} has no ${dist ? 'publication time' : 'entry'} for ${version}`); continue; }
      pick = { entry: e, bytes: c.bytes, dist };
      break;
    }
    if (bad) { problems.push(`${tag}: a cached registry document does not match its index integrity`); continue; }
    if (!pick) { problems.push(`${tag}: no cached full registry document (${why.join('; ')})`); continue; }
    if (pick.dist.integrity !== 'sha512-' + digest('sha512', t.bytes).toString('base64')) { problems.push(`${tag}: the cached tarball's sha512 is not its registry document's integrity`); continue; }
    picked.push({ name, version, doc: pick.bytes, docEntry: pick.entry, tgz: t.bytes, tgzEntry: tgzEntries[0] });
  }
  if (problems.length) {
    for (const p of problems) log(`MISSING OR BAD ${p}`);
    log(`modules-from-cache: nothing written (${problems.length} of ${Object.keys(want).length} module${problems.length === 1 ? '' : 's'} missing or bad)`);
    return { code: 1, problems, copied: [] };
  }
  const copied = [];
  for (const x of picked) {
    await writeFile(path.join(outDir, `${x.name}.json`), x.doc);
    await writeFile(path.join(outDir, `${x.name}-${x.version}.tgz`), x.tgz);
    copied.push({ module: x.name, version: x.version,
      document: { file: `${x.name}.json`, key: x.docEntry.key, cachedAt: iso(x.docEntry.time), integrity: x.docEntry.integrity, bytes: x.doc.length },
      tarball: { file: `${x.name}-${x.version}.tgz`, key: x.tgzEntry.key, cachedAt: iso(x.tgzEntry.time), integrity: x.tgzEntry.integrity, bytes: x.tgz.length } });
    log(`${x.name}@${x.version}: registry document ${x.doc.length.toLocaleString('en-US')} bytes (cached ${iso(x.docEntry.time)}), tarball ${x.tgz.length.toLocaleString('en-US')} bytes (cached ${iso(x.tgzEntry.time)})`);
  }
  await writeFile(path.join(outDir, 'cache-index.json'), JSON.stringify({ about: 'tools/vendor-fetch.mjs --modules-from-cache: each file, copied from the npm cache with no download, and its cache index entry', modules: copied }, null, 2) + '\n');
  const times = copied.flatMap((c) => [c.document.cachedAt, c.tarball.cachedAt]).sort();
  log(`modules-from-cache: wrote ${copied.length} registry documents and ${copied.length} tarballs (cached ${times[0].slice(0, 10)} to ${times[times.length - 1].slice(0, 10)}; each checked against its index integrity)`);
  return { code: 0, problems: [], copied };
}

// ---- the verify-and-write phase (no network) ----------------------------------------------------------------------
// A version's registry signature by npm's rule (a key is valid for versions published before its expiry): {signature} or
// {stop}. A present signature that does not verify, or names an unknown key, is a stop, never "unsigned". A key with an
// expiry can be judged only against a readable publication time (review round 3: an abbreviated registry document has no
// `time`, and Date.parse(undefined) is NaN, which no comparison rejects), so a missing or unreadable time, or an unreadable
// expiry, is a stop too.
export function registrySignature(name, version, dist, publishedAt, keys) {
  const sigs = dist.signatures || [];
  if (!sigs.length) return { signature: { status: 'unsigned' } };
  const published = typeof publishedAt === 'string' ? Date.parse(publishedAt) : NaN;
  const results = sigs.map((s) => {
    const k = keys.find((x) => x.keyid === s.keyid);
    if (!k) return { keyid: s.keyid, ok: false, why: 'unknown key id' };
    if (k.expires != null) {
      const expires = typeof k.expires === 'string' ? Date.parse(k.expires) : NaN;
      if (!Number.isFinite(expires)) return { keyid: s.keyid, ok: false, why: `the key's expiry ${JSON.stringify(k.expires)} cannot be read` };
      if (!Number.isFinite(published)) return { keyid: s.keyid, ok: false, why: `no readable publication time (${JSON.stringify(publishedAt ?? null)}) to check the key's expiry (${k.expires}) against` };
      if (published >= expires) return { keyid: s.keyid, ok: false, why: `key expired ${k.expires} before the version was published` };
    }
    const ok = cryptoVerify('sha256', Buffer.from(`${name}@${version}:${dist.integrity}`), createPublicKey({ key: Buffer.from(k.key, 'base64'), format: 'der', type: 'spki' }), Buffer.from(s.sig, 'base64'));
    return { keyid: s.keyid, expires: k.expires || null, ok, why: ok ? '' : 'the signature does not verify' };
  });
  const good = results.find((r) => r.ok);
  if (!good || results.some((r) => !r.ok)) return { stop: `${name}@${version}: registry signature: ${results.map((r) => `${r.keyid} ${r.ok ? 'verifies' : r.why}`).join('; ')}` };
  return { signature: { status: 'signed', keyid: good.keyid, keyExpires: good.expires } };
}

// The bundle read's module licences (review round 2; the rule above D3_NOT_BUNDLED): {records, notBundled}, or stops.
// `pins`: the versions the read needs (D3_MODULE_VERSIONS; a test passes its own).
const timeOf = (doc, version) => { const t = doc && doc.time && doc.time[version]; return typeof t === 'string' && Number.isFinite(Date.parse(t)) ? t : null; };
export async function readModuleLicences({ modulesDir, d3Pkg, d3Version, d3PublishedAt, d3Licence, d3Js, keys, keysUsed, stops, pins = D3_MODULE_VERSIONS }) {
  if (!modulesDir) { stops.push('d3 bundle read: give --modules <dir>, the registry documents and tarballs of the bundled modules (made by --modules-from-cache <new empty dir>)'); return null; }
  if (typeof d3PublishedAt !== 'string' || !Number.isFinite(Date.parse(d3PublishedAt))) { stops.push(`d3 bundle read: no readable publication time for d3 ${d3Version}, so no module version can be chosen by it`); return null; }
  const files = new Set(await readdir(modulesDir));
  // every version the read needs, up front
  const absent = Object.entries(pins).flatMap(([n, v]) => [`${n}.json`, `${n}-${v}.tgz`].filter((f) => !files.has(f)));
  if (absent.length) { for (const f of absent) stops.push(`d3 bundle read: the module directory has no ${f} (make it with --modules-from-cache <new empty dir>)`); return null; }
  const d3Holders = copyrightHolders(d3Licence);
  const queue = Object.entries(d3Pkg.dependencies || {}).map(([name, range]) => ({ name, range, via: 'd3' }));
  const records = [], notBundled = [], seen = new Set(), pkgs = new Map();
  while (queue.length) {
    const { name, range, via } = queue.shift();
    if (seen.has(name)) continue;
    seen.add(name);
    const nb = D3_NOT_BUNDLED[name];
    if (nb) {
      const parent = pkgs.get(nb.via);
      const named = [`"${name}"`, `'${name}'`, `require("${name}`, `require('${name}`].filter((q) => d3Js.includes(q));
      if (via !== nb.via || !parent || !parent.bin || /\brequire\(/.test(d3Js) || named.length) {
        stops.push(`d3 bundle read: ${name} (through ${via}) is listed as not bundled, but ${via !== nb.via ? `it comes through ${via}, not ${nb.via}` : !parent || !parent.bin ? `${nb.via} has no bin` : 'dist/d3.js has a require( or names it'}`);
      }
      notBundled.push({ module: name, range, via, reason: nb.reason });
      continue;
    }
    if (!pins[name]) { stops.push(`d3 bundle read: the closure reaches ${name} (${range}, through ${via}), which D3_MODULE_VERSIONS does not name`); continue; }
    const docFile = `${name}.json`;
    if (!files.has(docFile)) { stops.push(`d3 bundle read: no registry document for ${name} (${range}, through ${via}) in the module directory`); continue; }
    const doc = JSON.parse(await readFile(path.join(modulesDir, docFile), 'utf8'));
    let inR;
    try { inR = Object.keys(doc.versions || {}).filter((x) => /^\d+\.\d+\.\d+$/.test(x) && inRange(x, range)).sort(vcmp); } catch (e) { stops.push(`d3 bundle read: ${name}: ${e.message}`); continue; }
    // the version is chosen by publication time, so every version in range must have a readable one (review round 3)
    const untimed = inR.filter((x) => !timeOf(doc, x));
    if (untimed.length) { stops.push(`d3 bundle read: ${name}'s registry document has no readable publication time for ${untimed.join(', ')} (an abbreviated document?), so the version published before d3 ${d3Version} cannot be chosen`); continue; }
    const before = inR.filter((x) => Date.parse(timeOf(doc, x)) < Date.parse(d3PublishedAt));
    const want = before.length ? before[before.length - 1] : null;
    const have = inR.filter((x) => files.has(`${name}-${x}.tgz`));
    const version = want && have.includes(want) ? want : have[have.length - 1];
    if (!version) { stops.push(`d3 bundle read: ${name} ${range} (through ${via}): no tarball in range in the module directory`); continue; }
    if (version !== pins[name]) { stops.push(`d3 bundle read: ${name} ${range}: the read chose ${version}, but D3_MODULE_VERSIONS names ${pins[name]}`); continue; }
    const exact = version === want;
    const dist = doc.versions[version].dist || {};
    const tgzUrl = `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`;
    if (dist.tarball !== tgzUrl) { stops.push(`d3 bundle read: ${name}@${version}: the document's tarball URL is ${dist.tarball}`); continue; }
    const tgz = await readFile(path.join(modulesDir, `${name}-${version}.tgz`));
    const integrity = 'sha512-' + digest('sha512', tgz).toString('base64');
    if (integrity !== dist.integrity) { stops.push(`d3 bundle read: ${name}@${version}: the tarball's sha512 is not the registry document's integrity`); continue; }
    const publishedAt = timeOf(doc, version);
    const sg = registrySignature(name, version, dist, publishedAt, keys);
    if (sg.stop) { stops.push('d3 bundle read: ' + sg.stop); continue; }
    if (sg.signature.status === 'signed') keysUsed.set(sg.signature.keyid, sg.signature.keyExpires);
    const tar = untar(tgz);
    const pkg = JSON.parse(member(tar, 'package.json').toString('utf8'));
    if (pkg.name !== name || pkg.version !== version) { stops.push(`d3 bundle read: ${name}@${version}: its package.json names ${pkg.name}@${pkg.version}`); continue; }
    pkgs.set(name, pkg);
    const top = [...tar.keys()].map((k) => k.split('/').slice(1).join('/'));
    const licenceFile = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'COPYING'].find((n) => top.includes(n));
    if (!licenceFile) { stops.push(`d3 bundle read: ${name}@${version} has no LICENSE`); continue; }
    const lic = member(tar, licenceFile);
    const copyright = copyrightLines(lic.toString('utf8'));
    const cov = licenceCoverage({ module: name, copyright, exact }, D3_NOTICES, d3Holders);
    const rec = { module: name, range, via, version, publishedAt, exact, integrity, signature: sg.signature, licence: pkg.license || null, licenceFile,
      licenceSha256: hashes(lic).sha256, licenceSize: lic.length, copyright, ...cov };
    if (!exact) rec.note = want ? `${want}, the newest ${name} ${range} when d3 ${d3Version} was published, is not in the module directory; ${version}'s LICENSE was read, so its holders' names are compared, not its years`
      : `no ${name} ${range} was published before d3 ${d3Version}; ${version}'s LICENSE was read, so its holders' names are compared, not its years`;
    for (const h of cov.missing) stops.push(`d3 bundle read: ${name}@${version}'s LICENSE names ${h}, whom d3's LICENSE does not name and no notice for ${name} names${exact ? ' in its own Copyright line' : ''}: add its notice to D3_NOTICES`);
    records.push(rec);
    for (const [n, r] of Object.entries(pkg.dependencies || {})) queue.push({ name: n, range: r, via: via === 'd3' ? name : `${via} > ${name}` });
  }
  for (const n of Object.keys(pins)) if (!seen.has(n)) stops.push(`d3 bundle read: D3_MODULE_VERSIONS names ${n}, which d3's dependency closure does not reach`);
  return { records, notBundled, d3Holders };
}

// Without --modules (review round 3): the previous manifest's module records, carried forward for the same d3 tarball and
// marked as not re-read. Each record's holders are compared again with the current notices, and its key must be among the
// downloaded keys and valid when the module was published. {records, notBundled, carried, stops}.
export function carryModuleLicences(prev, { version, npmIntegrity, keys, d3Holders, notices = D3_NOTICES }) {
  const stops = [];
  const how = 'make a module directory with --modules-from-cache <new empty dir> and give it as --modules <dir>';
  if (!prev || !Array.isArray(prev.moduleLicences) || !prev.moduleLicences.length) return { stops: [`d3 bundle read: no --modules, and vendor/manifest.json has no module records to carry forward: ${how}`] };
  if (prev.version !== version || prev.npmIntegrity !== npmIntegrity) return { stops: [`d3 bundle read: no --modules, and vendor/manifest.json's module records are not for the same d3 tarball (${prev.version}): ${how}`] };
  const records = prev.moduleLicences.map((r) => {
    const cov = licenceCoverage({ module: r.module, copyright: r.copyright, exact: r.exact }, notices, d3Holders);
    for (const h of cov.missing) stops.push(`d3 bundle read (carried forward): ${r.module}@${r.version}'s LICENSE names ${h}, whom d3's LICENSE does not name and no notice for ${r.module} names: add its notice to D3_NOTICES`);
    if (r.signature && r.signature.status === 'signed') {
      const k = keys.find((x) => x.keyid === r.signature.keyid);
      if (!k) stops.push(`d3 bundle read (carried forward): ${r.module}@${r.version} was signed with ${r.signature.keyid}, an unknown key id`);
      else if (k.expires != null && !(Date.parse(r.publishedAt) < Date.parse(k.expires))) stops.push(`d3 bundle read (carried forward): ${r.module}@${r.version}: its key ${k.keyid} was not valid when it was published`);
    } else stops.push(`d3 bundle read (carried forward): ${r.module}@${r.version} has no verified signature`);
    return { ...r, ...cov };
  });
  return { records, notBundled: prev.notBundled || [], stops,
    carried: `not re-read: this run had no --modules, so the ${records.length} records are the previous vendor/manifest.json's for the same d3 tarball (${npmIntegrity.slice(0, 20)}…), their holders compared again with the current notices and their keys with the downloaded ones; their LICENSE files and tarballs were not read again` };
}

async function verifyAndWrite(dir, { modulesDir = null } = {}) {
  const { index, at } = JSON.parse(await readFile(path.join(dir, 'index.json'), 'utf8'));
  const got = async (url) => { if (!index[url]) throw new Error(`not downloaded: ${url}`); return readFile(path.join(dir, index[url].file)); };
  const json = async (url) => JSON.parse((await got(url)).toString('utf8'));
  const fetchedAt = at.slice(0, 10), fetchedMs = Date.parse(at);
  const keys = (await json(KEYS_URL)).keys || [];
  const { escapeScript, countEscapes } = await import('../build.mjs');
  const stops = [], files = [], writes = [], keysUsed = new Map();
  let d3Extra = null;

  for (const p of PINS) {
    const doc = await json(regUrl(p.package));
    const v = doc.versions && doc.versions[p.version];
    if (!v || !v.dist) { stops.push(`${p.package}@${p.version}: not in the registry document`); continue; }
    const tgzUrl = `https://registry.npmjs.org/${p.package}/-/${p.package.split('/').pop()}-${p.version}.tgz`;
    if (v.dist.tarball !== tgzUrl) { stops.push(`${p.package}: the registry's tarball URL is ${v.dist.tarball}`); continue; }
    const tgz = await got(tgzUrl);
    const integrity = 'sha512-' + digest('sha512', tgz).toString('base64');
    const intOk = integrity === v.dist.integrity;
    // freshness (plan §2.2)
    const publishedAt = doc.time && doc.time[p.version];
    const ageDays = publishedAt ? Math.floor((fetchedMs - Date.parse(publishedAt)) / DAY) : null;
    if (ageDays == null || ageDays < MIN_AGE_DAYS) {
      const ok = Object.entries(doc.time || {}).filter(([k, t]) => /^\d+\.\d+\.\d+$/.test(k) && fetchedMs - Date.parse(t) >= MIN_AGE_DAYS * DAY).sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]));
      stops.push(`${p.package}@${p.version}: published ${publishedAt || 'at an unknown time'}, under ${MIN_AGE_DAYS} days old; the newest that passes is ${ok.length ? ok[0][0] : 'none'}`);
      continue;
    }
    // the registry signature (npm's rule: a key is valid for versions published before its expiry)
    const sg = registrySignature(p.package, p.version, v.dist, publishedAt, keys);
    if (sg.stop) { stops.push(sg.stop); continue; }
    const signature = sg.signature;
    if (signature.status === 'signed') keysUsed.set(signature.keyid, signature.keyExpires);
    if (!intOk) { stops.push(`${p.package}@${p.version}: the tarball's sha512 is not the registry's integrity`); continue; }
    const tar = untar(tgz);
    const jsd = await json(jsdUrl(p.package, p.version));
    const jsdHash = (rel) => { const f = (jsd.files || []).find((x) => x.name === '/' + rel); return f ? f.hash : null; };
    let sri = null, cdnjsBytes = null, cdnjsLicence = null;
    if (p.cdnjs) {
      sri = ((await json(p.cdnjs.sri)).sri || {})[p.cdnjs.key] || null;
      cdnjsBytes = await got(p.cdnjs.file);
      cdnjsLicence = (await json(p.cdnjs.lib)).license || null;
    }
    const lic = member(tar, p.licenceFrom);
    const licH = hashes(lic);
    for (const f of p.files) {
      const bytes = member(tar, f.from);
      const h = hashes(bytes);
      const published = [
        { service: 'npm', source: `registry.npmjs.org dist.integrity of ${path.basename(tgzUrl)} (the file is taken from that tarball)`, hash: v.dist.integrity, match: intOk },
      ];
      const jh = jsdHash(f.from);
      published.push({ service: 'jsdelivr', source: `data.jsdelivr.com ${p.package}@${p.version} /${f.from}`, hash: jh ? 'sha256-' + jh : null, match: !!jh && jh === digest('sha256', bytes).toString('base64') });
      let cdnjsEqual = null;
      if (p.cdnjs) {
        cdnjsEqual = Buffer.compare(cdnjsBytes, bytes) === 0;
        published.push({ service: 'cdnjs', source: `api.cdnjs.com sri of d3/${p.version}/${p.cdnjs.key}`, hash: sri, match: !!sri && sri === 'sha512-' + h.sha512 });
      }
      for (const t of (p.planned && p.planned[f.from]) || []) {
        const [alg, val] = [t.slice(0, 6), t.slice(7)];
        published.push({ service: 'plan', source: 'the plan\'s transcription (information only)', hash: t, match: val === digest(alg, bytes).toString('base64') });
      }
      if (p.planned && p.planned.npmIntegrity) published.push({ service: 'plan', source: 'the plan\'s transcription of the npm integrity (information only)', hash: p.planned.npmIntegrity, match: p.planned.npmIntegrity === v.dist.integrity });
      const services = new Set(published.filter((x) => x.match && x.service !== 'plan').map((x) => x.service));
      const line = `${p.package}@${p.version} ${f.from}: ${h.size.toLocaleString('en-US')} bytes; ` + published.map((x) => `${x.service} ${x.match ? 'match' : 'NO MATCH'}`).join(', ') + `; ${signature.status}`;
      console.log(line);
      if (services.size < 2) { stops.push(`${p.package} ${f.from}: only ${services.size} published hash${services.size === 1 ? '' : 'es'} from separate services agree`); continue; }
      if (f.size && f.size !== h.size) console.log(`  note: size ${h.size} differs from the plan's ${f.size}`);
      const entry = {
        name: path.basename(f.from), path: f.to, installedAt: f.installedAt || undefined, package: p.package, version: p.version, role: p.role,
        source: [`${tgzUrl}#package/${f.from}`].concat(p.cdnjs ? [p.cdnjs.file] : []),
        npmIntegrity: v.dist.integrity, sha256: h.sha256, sha384: h.sha384, sha512: h.sha512, size: h.size,
        published, signature, publishedAt, ageDaysAtFetch: ageDays,
        licence: p.licence, licenceFile: p.licenceTo, licenceInstalledAt: p.licenceInstalledAt, licenceSha256: licH.sha256, licenceSize: licH.size,
        fetchedAt,
      };
      if (p.role === 'page') {
        entry.escapeRewrites = countEscapes(bytes.toString('utf8'));
        if (escapeScript(bytes.toString('utf8')).length - bytes.toString('utf8').length !== entry.escapeRewrites) throw new Error('countEscapes and escapeScript disagree');
      }
      if (p.cdnjs) { entry.cdnjsEqualsNpm = cdnjsEqual; entry.cdnjsLicence = cdnjsLicence; entry.licenceDiscrepancy = cdnjsLicence && cdnjsLicence !== p.licence ? `cdnjs's metadata says ${cdnjsLicence}; the tarball's LICENSE is ${p.licence}` : undefined; }
      if (p.localCopy) {
        try { entry.localCopyMatches = (await readFile(path.join(ROOT, p.localCopy))).equals(bytes); } catch (e) { entry.localCopyMatches = null; }
      }
      if (f.face) {
        const css = member(tar, f.face.css).toString('utf8');
        entry.fontFace = { family: f.face.family, style: f.face.style, weight: f.face.weight, stretch: f.face.stretch, unicodeRange: latinRange(css, f.from),
          upstream: faceDescriptors(css, f.from) };
        for (const k of Object.keys(entry.fontFace)) if (entry.fontFace[k] === undefined) delete entry.fontFace[k];
        // the file's own copyright notice (name ID 0), which the offline file's notices carry beside the OFL text (review
        // round 1: OFL 1.1 condition 2; Newsreader's OFL.txt names only "Google Inc.")
        let own = null;
        try { own = woff2Copyright(bytes); } catch (e) { stops.push(`${p.package} ${f.from}: its name table cannot be read (${e.message})`); continue; }
        if (!own) { stops.push(`${p.package} ${f.from}: no copyright notice (name ID 0) in its name table`); continue; }
        if (/<!--|-->|--!>/.test(own)) { stops.push(`${p.package} ${f.from}: its copyright notice cannot go in an HTML comment`); continue; }
        entry.copyright = own;
      }
      if (p.package === 'd3') {
        const pkgJson = JSON.parse(member(tar, 'package.json').toString('utf8'));
        const deps = pkgJson.dependencies || {};
        // the G1 read of the bundle (review round 1): the unminified dist/d3.js of the same verified tarball keeps the
        // comments that d3.min.js drops; each notice's module must be in it, and each attribution comment must be covered
        const full = member(tar, 'dist/d3.js').toString('utf8');
        entry.notices = D3_NOTICES.map((n) => {
          const top = n.range.split(' > ')[0];
          const at = full.indexOf(n.evidence);
          if (at < 0) stops.push(`d3 notices: ${n.module}'s evidence "${n.evidence}" is not in dist/d3.js (is the module still bundled?)`);
          return { module: n.module, licence: n.licence, what: n.what,
            version: (n.how ? `${n.how}; ` : n.range.includes(' > ') ? `bundled through ${n.range.split(' > ').slice(0, -1).join(' > ')}; ` : '') +
              `d3's package.json asks for ${top} ${deps[top] || '(not listed)'}; the bundle records no module versions`,
            evidence: { file: 'dist/d3.js', token: n.evidence, found: at >= 0, line: at >= 0 ? full.slice(0, at).split('\n').length : null } };
        });
        entry.attributions = attributionComments(full).map((a) => ({ ...a, coveredBy: attributionCover(a.comment) }));
        const bare = entry.attributions.filter((a) => !a.coveredBy || !(a.coveredBy === 'd3' || a.coveredBy === 'topojson-client' || D3_NOTICES.some((n) => n.module === a.coveredBy)));
        for (const a of bare) stops.push(`d3 dist/d3.js line ${a.line}: an attribution comment that no notice covers: ${a.comment.slice(0, 120)}`);
        console.log(`  dist/d3.js: ${entry.attributions.length} attribution comments, ${entry.attributions.length - bare.length} covered; ` +
          `${entry.notices.filter((n) => n.evidence.found).length} of ${entry.notices.length} notices' modules found in the bundle`);
        // and each bundled module's own LICENSE against d3's (review round 2); without --modules, the previous manifest's
        // records carried forward, marked (review round 3)
        let ml = null;
        if (modulesDir) {
          ml = await readModuleLicences({ modulesDir, d3Pkg: pkgJson, d3Version: p.version, d3PublishedAt: publishedAt, d3Licence: lic.toString('utf8'), d3Js: full, keys, keysUsed, stops });
          if (ml) entry.moduleLicencesSource = 'each bundled module\'s registry document and tarball, copied from the local npm cache by `node tools/vendor-fetch.mjs --modules-from-cache <dir>` with no download (each cached file checked against its cache index integrity; the versions named by D3_MODULE_VERSIONS); the tarball\'s sha512 is the document\'s integrity and its registry signature verifies (keys from the verified download) against a key valid at the version\'s publication time; the version is the newest in range when d3 was published unless `exact` is false';
        } else {
          let prev = null;
          try { prev = JSON.parse(await readFile(path.join(VENDOR, 'manifest.json'), 'utf8')).files.find((x) => x.package === 'd3') || null; } catch (e) { prev = null; }
          const c = carryModuleLicences(prev, { version: p.version, npmIntegrity: v.dist.integrity, keys, d3Holders: copyrightHolders(lic.toString('utf8')) });
          stops.push(...c.stops);
          if (c.records) {
            ml = { records: c.records, notBundled: c.notBundled, d3Holders: copyrightHolders(lic.toString('utf8')) };
            entry.moduleLicencesSource = prev.moduleLicencesSource;
            entry.moduleLicencesCarried = c.carried;
            for (const r of c.records) if (r.signature && r.signature.keyid) keysUsed.set(r.signature.keyid, r.signature.keyExpires);
            console.log(`  bundled modules: NOT RE-READ (no --modules): ${c.records.length} records carried forward from vendor/manifest.json, marked`);
          }
        }
        if (ml) {
          entry.moduleLicences = ml.records;
          entry.notBundled = ml.notBundled;
          const other = ml.records.filter((r) => r.foreign.length);
          console.log(`  bundled modules: ${ml.records.length} ${entry.moduleLicencesCarried ? 'carried records' : 'LICENSE files'} compared with d3's (holder ${ml.d3Holders.join(', ')}); ${other.length} name other holders: ` +
            other.map((r) => `${r.module}@${r.version} (${r.foreign.join('; ')}: ${r.missing.length ? 'NO NOTICE' : 'notice ' + r.coveredBy.join(', ')})`).join(', ') +
            `; ${ml.records.filter((r) => !r.exact).length} read at a later version (holders only); not bundled: ${ml.notBundled.map((x) => x.module).join(', ') || 'none'}`);
        }
        const text = noticesText(p.version, entry.notices);
        if (/<!--|-->|--!>/.test(text)) stops.push('d3 notices: the text cannot go in an HTML comment');
        const nh = hashes(Buffer.from(text));
        entry.noticesFile = p.notices; entry.noticesSha256 = nh.sha256; entry.noticesSize = nh.size;
        writes.push([p.notices, Buffer.from(text)]);
        d3Extra = { bundleMentions: ['Penner', 'Karney', 'Mapbox', 'internmap', 'robust', 'quickselect', 'schemeBrBG'].filter((w) => bytes.toString('utf8').includes(w)) };
      }
      for (const k of Object.keys(entry)) if (entry[k] === undefined) delete entry[k];
      files.push(entry);
      if (f.to) writes.push([f.to, bytes]);
    }
    if (p.licenceTo) writes.push([p.licenceTo, lic]);
  }
  if (d3Extra) console.log(`d3.min.js mentions: ${d3Extra.bundleMentions.join(', ') || 'none of the notices\' holders'}`);
  if (stops.length) {
    for (const s of stops) console.log('STOP ' + s);
    console.log('vendor-fetch: nothing written to vendor/');
    return 1;
  }
  const manifest = {
    about: 'Package 12 (plan §2.2–§2.3): the vendored files and the scanner, as tools/vendor-fetch.mjs verified them. sha256 hex; sha384 and sha512 base64 (for SRI). Checked by tools/vendor-verify.mjs and test/vendor.test.mjs.',
    fetchedAt,
    minAgeDays: MIN_AGE_DAYS,
    registryKeys: [...keysUsed].map(([keyid, expires]) => ({ keyid, expires })),
    independence: 'jsDelivr and cdnjs serve the same npm publication, so their agreement guards against tampering in transport or at a mirror, not against a malicious publish; the registry signature and the 14-day rule are the only guards against that.',
    files,
  };
  for (const [rel, bytes] of writes) {
    const to = path.join(VENDOR, rel);
    await mkdir(path.dirname(to), { recursive: true });
    await writeFile(to, bytes);
  }
  await writeFile(path.join(VENDOR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`vendor-fetch: wrote ${writes.length} files and vendor/manifest.json (${files.length} entries; keys ${manifest.registryKeys.map((k) => k.keyid).join(', ') || 'none'})`);
  return 0;
}

export function noticesText(version, notices) {
  const head = `Third-party notices for d3 ${version} (vendor/d3/${version}/d3.min.js)\n\n` +
    `d3 itself is under the ISC licence (LICENSE beside this file). Its bundle also carries code from the modules below,\n` +
    `whose notices d3's LICENSE does not hold. Their licence texts follow: d3-geo's GeographicLib notice and internmap's\n` +
    `licence as those packages' own LICENSE files hold them (d3-geo 3.1.1, internmap 2.0.3); d3-delaunay 6.0.4's LICENSE\n` +
    `verbatim (its holders Observable, Inc. and Mapbox); d3-ease's and robust-predicates' as their own LICENSE files hold\n` +
    `them (d3-ease 3.0.1, robust-predicates 3.0.3); delaunator's as the standard ISC text with the holder its project names\n` +
    `(Mapbox); quickselect's as the standard ISC text with the holder that d3's unminified bundle names;\n` +
    `d3-scale-chromatic 3.1.0's LICENSE verbatim (its ISC licence and the ColorBrewer notice), followed by the full text of\n` +
    `the Apache License, Version 2.0, that the ColorBrewer notice refers to; and, for d3-array's Adder, a port of CPython's\n` +
    `math.fsum, PSF's notice of copyright and the PSF License Agreement, verbatim as Python 3.9.6's LICENSE holds them.\n` +
    `Every other module the bundle carries names only d3's own holder in its LICENSE (each one compared:\n` +
    `vendor/manifest.json, moduleLicences).\n`;
  return head + notices.map((n) => {
    const t = D3_NOTICES.find((x) => x.module === n.module);
    return `\n==== ${n.module}: ${n.what}\nLicence: ${n.licence}\nVersion: ${n.version}\n\n${t.text}\n`;
  }).join('');
}

// ---- after `npm install` of the scanner (plan §2.3) ---------------------------------------------------------------
async function checkInstall() {
  const manifest = JSON.parse(await readFile(path.join(VENDOR, 'manifest.json'), 'utf8'));
  const e = manifest.files.find((f) => f.role === 'tool' && f.package === 'axe-core');
  const bad = [];
  if (!e) bad.push('no axe-core entry in vendor/manifest.json');
  else {
    const pkg = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'));
    if ((pkg.devDependencies || {})['axe-core'] !== e.version) bad.push(`package.json names axe-core ${JSON.stringify((pkg.devDependencies || {})['axe-core'])}, not "${e.version}"`);
    const lock = JSON.parse(await readFile(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const l = (lock.packages || {})['node_modules/axe-core'] || {};
    if (l.version !== e.version) bad.push(`the lockfile's axe-core is ${l.version}`);
    if (l.resolved !== `https://registry.npmjs.org/axe-core/-/axe-core-${e.version}.tgz`) bad.push(`the lockfile's resolved is ${l.resolved}`);
    if (l.integrity !== e.npmIntegrity) bad.push('the lockfile\'s integrity is not the verified sha512');
    if (!l.dev) bad.push('the lockfile does not mark axe-core as a dev dependency');
    const js = await readFile(path.join(ROOT, e.installedAt)).catch(() => null);
    if (!js) bad.push(`${e.installedAt} is missing`);
    else if (hashes(js).sha256 !== e.sha256) bad.push(`${e.installedAt}'s sha256 is not the manifest's`);
    const lic = await readFile(path.join(ROOT, e.licenceInstalledAt)).catch(() => null);
    if (!lic || hashes(lic).sha256 !== e.licenceSha256) bad.push(`${e.licenceInstalledAt} is missing or not the tarball's`);
  }
  console.log(bad.length ? 'check-install: FAIL\n' + bad.map((b) => '  ' + b).join('\n') : 'check-install: pass (package.json, the lockfile\'s resolved and integrity, axe.min.js and its licence)');
  return bad.length ? 1 : 0;
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const a = process.argv.slice(2);
  const usage = 'usage: node tools/vendor-fetch.mjs --dir <new empty directory> [--modules <directory>]\n' +
    '       node tools/vendor-fetch.mjs --from <download directory> [--modules <directory>]\n' +
    '       node tools/vendor-fetch.mjs --modules-from-cache <new empty directory> [--cache <npm cache _cacache directory>]\n' +
    '       node tools/vendor-fetch.mjs --check-install';
  const o = {};
  let bad = false;
  for (let k = 0; k < a.length; k++) {
    const n = a[k];
    if (['--dir', '--from', '--modules', '--modules-from-cache', '--cache'].includes(n) && !(n in o) && a[k + 1] && !a[k + 1].startsWith('--')) o[n] = path.resolve(a[++k]);
    else if (n === '--check-install' && !(n in o)) o[n] = true;
    else bad = true;
  }
  const modes = ['--dir', '--from', '--modules-from-cache', '--check-install'].filter((m) => m in o);
  if (modes.length !== 1 || ('--modules' in o && !['--dir', '--from'].includes(modes[0])) || ('--cache' in o && modes[0] !== '--modules-from-cache')) bad = true;
  let code = 2;
  try {
    if (bad) console.error(usage);
    else if (o['--dir']) { await download(o['--dir']); code = await verifyAndWrite(o['--dir'], { modulesDir: o['--modules'] || null }); }
    else if (o['--from']) code = await verifyAndWrite(o['--from'], { modulesDir: o['--modules'] || null });
    else if (o['--modules-from-cache']) code = (await copyModulesFromCache({ cacheDir: o['--cache'] || defaultNpmCache(), outDir: o['--modules-from-cache'] })).code;
    else code = await checkInstall();
  } catch (e) {
    console.error('vendor-fetch: ' + (e && e.message ? e.message : e));
    code = 1;
  }
  process.exit(code);
}
