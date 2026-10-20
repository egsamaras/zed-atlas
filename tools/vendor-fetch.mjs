#!/usr/bin/env node
// tools/vendor-fetch.mjs (package 12, plan §2.2 and §2.3): the package's only network step, run once by builder V.
//
//   node tools/vendor-fetch.mjs --dir <new empty scratch directory>
//       downloads the pinned set (below) into that directory and nowhere else: the npm registry's signing keys, each
//       package's registry document, its tarball and jsDelivr's per-file hashes, and cdnjs's d3.min.js with cdnjs's SRI and
//       licence metadata. Then it verifies and writes vendor/ (the same as --from).
//   node tools/vendor-fetch.mjs --from <that directory>
//       no network: verifies the downloads saved there and writes vendor/** and vendor/manifest.json. Nothing is written
//       into vendor/ unless every file verifies.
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
// own files are not among the pinned downloads). Review round 1 added two: d3-array's quickselect (ISC; the holder as the
// verified tarball's unminified dist/d3.js names it, with the standard ISC text of d3's own LICENSE) and the ColorBrewer
// schemes of d3-scale-chromatic (Apache-2.0; d3-scale-chromatic 3.1.0's LICENSE verbatim, followed by the full Apache
// License 2.0, both from registry-signed tarballs, below). Each entry names a token (`evidence`) that must be in dist/d3.js,
// so a notice is kept only for a module the bundle holds.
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
]);

// The G1 read of the bundle (review round 1): every attribution comment of the verified tarball's unminified dist/d3.js (a
// comment that names a licence or a copyright, or says the code is based on, adapted or ported from another project's) must
// be covered by a notice above or by a licence that ships in the offline file, or the run stops. The reviewed comments:
export const D3_ATTRIBUTIONS = Object.freeze([
  [/^\/\/ https:\/\/d3js\.org v\d+\.\d+\.\d+ Copyright [\d-]+ Mike Bostock$/, 'd3', "d3's own banner: its LICENSE"],
  [/^\/\/ Based on https:\/\/github\.com\/mourner\/quickselect$/, 'quickselect', 'the quickselect notice'],
  [/^\/\/ ISC license, Copyright 2018 Vladimir Agafonkin\.$/, 'quickselect', 'the quickselect notice'],
  [/^\/\/ Based on https:\/\/github\.com\/mbostock\//, 'd3', "Mike Bostock's own code, under d3's LICENSE"],
  [/^\/\/ Based on https:\/\/github\.com\/topojson\/topojson-client\//, 'topojson-client', "Mike Bostock's topojson-client, whose LICENSE ships beside it"],
]);
const ATTRIBUTION = /licen[cs]e|copyright|\(c\)|\u00a9|\bbased on https?:|\badapted from\b|\bported from\b/i;
/** The attribution comments of a script: [{line, comment}] (line comments and block comments, the first line of a block). */
export function attributionComments(js) {
  const out = [];
  js.split('\n').forEach((l, k) => {
    const m = /(^|[^:"'])(\/\/.*)$/.exec(l);
    if (m && ATTRIBUTION.test(m[2])) out.push({ line: k + 1, comment: m[2].trim() });
  });
  for (const b of js.matchAll(/\/\*[\s\S]*?\*\//g)) {
    if (ATTRIBUTION.test(b[0])) out.push({ line: js.slice(0, b.index).split('\n').length, comment: b[0].replace(/\s+/g, ' ').slice(0, 200) });
  }
  return out.sort((a, b) => a.line - b.line);
}
export const attributionCover = (comment) => { const r = D3_ATTRIBUTIONS.find(([re]) => re.test(comment)); return r ? r[1] : null; };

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

// ---- the verify-and-write phase (no network) ----------------------------------------------------------------------
async function verifyAndWrite(dir) {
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
    const sigs = v.dist.signatures || [];
    let signature;
    if (!sigs.length) signature = { status: 'unsigned' };
    else {
      const results = sigs.map((s) => {
        const k = keys.find((x) => x.keyid === s.keyid);
        if (!k) return { keyid: s.keyid, ok: false, why: 'unknown key id' };
        if (k.expires && Date.parse(publishedAt) >= Date.parse(k.expires)) return { keyid: s.keyid, ok: false, why: `key expired ${k.expires} before the version was published` };
        const ok = cryptoVerify('sha256', Buffer.from(`${p.package}@${p.version}:${v.dist.integrity}`), createPublicKey({ key: Buffer.from(k.key, 'base64'), format: 'der', type: 'spki' }), Buffer.from(s.sig, 'base64'));
        return { keyid: s.keyid, expires: k.expires || null, ok, why: ok ? '' : 'the signature does not verify' };
      });
      const good = results.find((r) => r.ok);
      if (!good || results.some((r) => !r.ok)) { stops.push(`${p.package}@${p.version}: registry signature: ${results.map((r) => `${r.keyid} ${r.ok ? 'verifies' : r.why}`).join('; ')}`); continue; }
      signature = { status: 'signed', keyid: good.keyid, keyExpires: good.expires };
      keysUsed.set(good.keyid, good.expires);
    }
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
    `licence as those packages' own LICENSE files hold them (d3-geo 3.1.1, internmap 2.0.3); d3-ease's, delaunator's and\n` +
    `robust-predicates' as the standard licence texts with the holders those projects name (their own files are not among\n` +
    `the pinned downloads); quickselect's as the standard ISC text with the holder that d3's unminified bundle names; and\n` +
    `d3-scale-chromatic 3.1.0's LICENSE verbatim (its ISC licence and the ColorBrewer notice), followed by the full text of\n` +
    `the Apache License, Version 2.0, that the ColorBrewer notice refers to.\n`;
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
  const usage = 'usage: node tools/vendor-fetch.mjs --dir <new empty directory> | --from <download directory> | --check-install';
  let code = 2;
  try {
    if (a[0] === '--dir' && a[1] && a.length === 2) { await download(path.resolve(a[1])); code = await verifyAndWrite(path.resolve(a[1])); }
    else if (a[0] === '--from' && a[1] && a.length === 2) code = await verifyAndWrite(path.resolve(a[1]));
    else if (a[0] === '--check-install' && a.length === 1) code = await checkInstall();
    else console.error(usage);
  } catch (e) {
    console.error('vendor-fetch: ' + (e && e.message ? e.message : e));
    code = 1;
  }
  process.exit(code);
}
