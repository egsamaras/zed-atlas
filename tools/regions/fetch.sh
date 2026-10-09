#!/bin/sh
# Download the raw inputs of the region pipeline (SPEC §12.2.4) into data/raw/ (git-ignored, never inlined), from URLs
# that name the release, and check every file's sha256 before use. Re-running skips files that are present and correct.
#   1. GHS-POP R2023A, epoch 2020, 30 arc-second WGS84 (European Commission, Joint Research Centre; Schiavina et al.
#      2023), CC BY 4.0: one 482 MB zip holding a 383 MB GeoTIFF of 43,202 x 21,384 cells -> data/raw/ghs-pop/
#      (tools/regions/grid.py unzips the GeoTIFF and reads it tile by tile).
#   2. Natural Earth 10m admin-1 states and provinces v5.1.1 (public domain): the five files at tag v5.1.1 of
#      nvkelso/natural-earth-vector, each with its own sha256 -> data/raw/ne_admin1/. Fallback: the NACIS zip, accepted
#      only while its sha256 is the 5.1.1 one (NACIS replaces that file in place at each release).
#   3. The package-1 climate inputs (GeoNames cities15000 and countryInfo, NOAA GHCN_CAMS 1991-2020, ETOPO1) through
#      tools/climate/fetch.sh, when missing. cities15000 is a live file: data/regions.json records the sha256 of the copy
#      it was built from, and a newer copy can move a regional temperature by 0.1 degC.
#   4. A Python 3.12 virtual environment with the pinned packages of tools/regions/requirements.txt in
#      data/raw/regions/venv (skipped when present).
# Then:
#   data/raw/regions/venv/bin/python -I tools/regions/grid.py
#   data/raw/regions/venv/bin/python -I tools/regions/build.py
#   node tools/regions/build.mjs && node tools/regions/build.mjs --check
# Usage: sh tools/regions/fetch.sh
set -eu
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RAW="$ROOT/data/raw"
mkdir -p "$RAW/ghs-pop" "$RAW/ne_admin1" "$RAW/regions"

GHS_URL="https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2020_GLOBE_R2023A_4326_30ss/V1-0/GHS_POP_E2020_GLOBE_R2023A_4326_30ss_V1_0.zip"
GHS_ZIP="$RAW/ghs-pop/GHS_POP_E2020_GLOBE_R2023A_4326_30ss_V1_0.zip"
GHS_SHA="579fb7477b33d9be61e9562b170ea108a670b85ef6fe23b61a22d17200929636"
NE_TAG="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/10m_cultural"
NE_BASE="ne_10m_admin_1_states_provinces"
NE_ZIP_URL="https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_1_states_provinces.zip"
NE_ZIP_SHA="efc59726337323058f9446210adc96673179cd344e053666ee3d28cb58ba2b05"

sha() { # file -> sha256 hex
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi
}
ok() { [ -s "$1" ] && [ "$(sha "$1")" = "$2" ]; }
get() { # url dest sha256: download unless present and correct, then verify
  if ok "$2" "$3"; then echo "have $(basename "$2") (sha256 ok)"; return 0; fi
  echo "fetch $1"
  curl -fSL --retry 3 --retry-delay 5 -o "$2.part" "$1" || { rm -f "$2.part"; return 1; }
  if [ "$(sha "$2.part")" != "$3" ]; then
    echo "sha256 mismatch for $1 (expected $3, got $(sha "$2.part"))" >&2
    rm -f "$2.part"
    return 1
  fi
  mv "$2.part" "$2"
}

# 1. GHS-POP
get "$GHS_URL" "$GHS_ZIP" "$GHS_SHA"

# 2. Natural Earth admin-1 v5.1.1, file by file from the tag, else the checksum-gated NACIS zip
ne_ok=1
for f in "shp c6f5c8b4b1320d9417033762419c6df1eb423989cd880fba78ea0b1e3522cbe4" \
         "shx 37a9e2bc79ed31d3bdea3cb62d928f77281a1c88d645cd33430231c75dbcf350" \
         "dbf 445a8a9bea889634faf0af18081830df0b05b8471fc6af8dc42aecdd7a71bba1" \
         "prj a02a27b1d1982c8516d83398e85a3c8b1aef1713c13ef4d84d7bde17430c07c4" \
         "cpg 3ad3031f5503a4404af825262ee8232cc04d4ea6683d42c5dd0a2f2a27ac9824"; do
  ext="${f%% *}"; want="${f#* }"
  get "$NE_TAG/$NE_BASE.$ext" "$RAW/ne_admin1/$NE_BASE.$ext" "$want" || ne_ok=0
done
if [ "$ne_ok" = 0 ]; then
  echo "Natural Earth tag files unavailable or changed; trying the NACIS zip (accepted only with the 5.1.1 sha256)" >&2
  if ! get "$NE_ZIP_URL" "$RAW/ne_admin1/$NE_BASE.zip" "$NE_ZIP_SHA"; then
    echo "The NACIS zip is not release 5.1.1 any more. Fetch the five files of tag v5.1.1 from $NE_TAG/" >&2
    exit 1
  fi
  (cd "$RAW/ne_admin1" && unzip -o -q "$NE_BASE.zip" "$NE_BASE.shp" "$NE_BASE.shx" "$NE_BASE.dbf" "$NE_BASE.prj" "$NE_BASE.cpg")
  for f in "shp c6f5c8b4b1320d9417033762419c6df1eb423989cd880fba78ea0b1e3522cbe4" \
           "shx 37a9e2bc79ed31d3bdea3cb62d928f77281a1c88d645cd33430231c75dbcf350" \
           "dbf 445a8a9bea889634faf0af18081830df0b05b8471fc6af8dc42aecdd7a71bba1" \
           "prj a02a27b1d1982c8516d83398e85a3c8b1aef1713c13ef4d84d7bde17430c07c4" \
           "cpg 3ad3031f5503a4404af825262ee8232cc04d4ea6683d42c5dd0a2f2a27ac9824"; do
    ok "$RAW/ne_admin1/$NE_BASE.${f%% *}" "${f#* }" || { echo "sha256 mismatch for $NE_BASE.${f%% *} from the NACIS zip" >&2; exit 1; }
  done
fi

# 3. climate inputs (package 1)
if [ ! -s "$RAW/cities15000.txt" ] || [ ! -s "$RAW/countryInfo.txt" ] || [ ! -s "$RAW/ghcncams_1991-2020.i16" ] || [ ! -s "$RAW/ghcncams_elev.i16" ]; then
  sh "$ROOT/tools/climate/fetch.sh"
  python3 "$ROOT/tools/climate/grid.py"
fi

# 4. Python 3.12 with the pinned packages
VENV="$RAW/regions/venv"
if [ ! -x "$VENV/bin/python" ]; then
  PY="$(command -v python3.12 || true)"
  if [ -z "$PY" ]; then echo "python3.12 not found: install Python 3.12, then re-run (tools/regions/requirements.txt)" >&2; exit 1; fi
  "$PY" -m venv "$VENV"
  "$VENV/bin/python" -m pip install --quiet --require-virtualenv -r "$ROOT/tools/regions/requirements.txt"
fi
"$VENV/bin/python" -c 'import sys; assert sys.version_info[:2] == (3, 12), sys.version' || { echo "$VENV is not Python 3.12" >&2; exit 1; }

ls -l "$RAW/ghs-pop" "$RAW/ne_admin1"
