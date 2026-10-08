#!/bin/sh
# Download the raw inputs for data/climate.json into data/raw/ (never inlined into the page).
#   1. NOAA PSL GHCN_CAMS 0.5-degree land 2 m air temperature, long-term monthly mean 1991-2020
#      (NOAA data, no restrictions; credit "NOAA PSL, Boulder, Colorado, USA").
#   2. NOAA PSL NCEP/NCAR Reanalysis 1 2 m air temperature, long-term monthly mean 1991-2020
#      (T62 Gaussian grid; NOAA data, same credit). Used only where GHCN_CAMS has no land: Antarctica.
#   3. NOAA NGDC ETOPO1 relief (ice surface), every 5th arc-minute, 60S-90N, via the NOAA ERD ERDDAP
#      server ("may be used and redistributed for free"). Gives each 0.5-degree cell its mean land
#      elevation, for the lapse-rate adjustment from the cell to each town.
#   4. GeoNames cities15000 and countryInfo (CC BY 4.0): every populated place with 15,000+ people
#      (and every capital), and the ISO2 -> ISO3 table with national populations.
# Usage: sh tools/climate/fetch.sh   (re-running skips files that are already present)
# Then:  python3 tools/climate/grid.py && node tools/climate/build.mjs && node tools/climate/validate.mjs
set -eu
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RAW="$ROOT/data/raw"
mkdir -p "$RAW"

get() { # url dest
  if [ -s "$2" ]; then echo "have $(basename "$2")"; return; fi
  echo "fetch $1"
  curl -fsSL --retry 3 --retry-delay 5 -o "$2.part" "$1"
  mv "$2.part" "$2"
}

get https://downloads.psl.noaa.gov/Datasets/ghcncams/Derived/air.mon.ltm.1991-2020.nc "$RAW/air.mon.ltm.1991-2020.nc"
get https://downloads.psl.noaa.gov/Datasets/ncep.reanalysis.derived/surface_gauss/air.2m.mon.ltm.1991-2020.nc "$RAW/air.2m.mon.ltm.1991-2020.nc"
get "https://upwell.pfeg.noaa.gov/erddap/griddap/etopo180.nc?altitude%5B(-60.0):5:(90.0)%5D%5B(-180.0):5:(180.0)%5D" "$RAW/etopo1_5min.nc"
get https://download.geonames.org/export/dump/cities15000.zip "$RAW/cities15000.zip"
get https://download.geonames.org/export/dump/countryInfo.txt "$RAW/countryInfo.txt"
if [ ! -s "$RAW/cities15000.txt" ]; then (cd "$RAW" && unzip -o -q cities15000.zip cities15000.txt); fi

ls -l "$RAW"
