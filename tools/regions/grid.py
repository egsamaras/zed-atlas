#!/usr/bin/env python3
"""GHS-POP R2023A (epoch 2020, 30 arc-second WGS84 GeoTIFF) -> a 0.05 degree grid of people and urban people.

SPEC section 12.2.2 rule 1 and 12.2.4. Input (made by `sh tools/regions/fetch.sh`):
  data/raw/ghs-pop/GHS_POP_E2020_GLOBE_R2023A_4326_30ss_V1_0.zip  European Commission JRC, CC BY 4.0
Output:
  data/raw/regions/grid005.npz   pop, urban: float64 [3600 rows north to south][7200 columns east from 180W]
  data/raw/regions/grid005.json  header: the source, its sha256, the georeference, totals, the dropped columns

Method
  - The GeoTIFF is unzipped into data/raw/ghs-pop/ and read one 256 x 256 tile at a time (tifffile, segment by
    segment), never as a whole (it would take 7.4 GB as float64); peak memory stays under 1 GB.
  - Each 30" cell goes to the 0.05 degree cell holding its centre (the GHS-POP 4326 grid is offset from the 30"
    lattice by about 0.05 of a pixel, so a 0.05 degree cell takes 6 x 6 source cells, a few take 5 or 7 rows).
  - The raster is 43,202 columns wide and spans 360.017 degrees: its last two columns cover the same longitudes as the
    first two (modulo 360) but hold different values (1,422 people in Fiji at 180 degrees, against 275 in columns 0-1).
    They are kept, each by its centre longitude modulo 360, so the grid holds every person of the file; grid005.json
    reports them.
  - Urban people: people in 30" cells whose density (people / spherical cell area) is at least URBAN_DENS = 1,500 per
    km^2, the GHSL urban-centre density threshold.
  - Sums are float64, in tile order; the result is deterministic for the pinned versions (requirements.txt).
Usage: data/raw/regions/venv/bin/python -I tools/regions/grid.py
"""
import hashlib
import json
import math
import os
import sys
import time
import zipfile

if sys.version_info[:2] != (3, 12):
    sys.exit(f"tools/regions/grid.py needs Python 3.12 (requirements.txt); this is {sys.version.split()[0]}")

import numpy as np  # noqa: E402
import tifffile  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
RAW = os.path.join(ROOT, "data", "raw")
NAME = "GHS_POP_E2020_GLOBE_R2023A_4326_30ss_V1_0"
ZIP = os.path.join(RAW, "ghs-pop", NAME + ".zip")
TIF = os.path.join(RAW, "ghs-pop", NAME + ".tif")
OUT_DIR = os.path.join(RAW, "regions")
RES = 0.05
NX, NY = 7200, 3600
URBAN_DENS = 1500.0  # people per km^2 (GHSL urban centre threshold)
R_KM = 6371.0088  # mean Earth radius (IUGG), as tools/check-data.mjs


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 22), b""):
            h.update(chunk)
    return h.hexdigest()


def runs(idx):
    """Start positions of the runs of equal values in idx, and the value of each run."""
    starts = np.flatnonzero(np.concatenate(([True], idx[1:] != idx[:-1])))
    return starts, idx[starts]


def main():
    t0 = time.time()
    if not os.path.exists(TIF):
        if not os.path.exists(ZIP):
            sys.exit(f"missing {os.path.relpath(ZIP, ROOT)}: run sh tools/regions/fetch.sh")
        print(f"unzip {NAME}.tif from {os.path.relpath(ZIP, ROOT)}")
        with zipfile.ZipFile(ZIP) as z, z.open(NAME + ".tif") as src, open(TIF + ".part", "wb") as dst:
            for chunk in iter(lambda: src.read(1 << 22), b""):
                dst.write(chunk)
        os.replace(TIF + ".part", TIF)
    tif_sha = sha256(TIF)
    os.makedirs(OUT_DIR, exist_ok=True)

    with tifffile.TiffFile(TIF) as tf:
        page = tf.pages[0]
        H, W = page.shape
        if page.dtype != np.float64 or not page.is_tiled:
            sys.exit(f"unexpected GeoTIFF layout: dtype {page.dtype}, tiled {page.is_tiled}")
        sx, sy = page.tags["ModelPixelScaleTag"].value[:2]
        tp = page.tags["ModelTiepointTag"].value
        x0, y0 = tp[3], tp[4]
        # centres of the source columns and rows
        xc = x0 + (np.arange(W) + 0.5) * sx
        yc = y0 - (np.arange(H) + 0.5) * sy
        ncol = int(round(360.0 / sx))  # 43,200 distinct columns; the rest repeat the first ones
        bx = np.floor((xc + 180.0) / RES).astype(np.int64) % NX
        by = np.clip(np.floor((90.0 - yc) / RES).astype(np.int64), 0, NY - 1)
        top = np.radians(y0 - np.arange(H) * sy)
        bot = np.radians(y0 - (np.arange(H) + 1) * sy)
        area_row = R_KM * R_KM * math.radians(sx) * (np.sin(top) - np.sin(bot))  # km^2 of a source cell, per row

        pop = np.zeros((NY, NX), dtype=np.float64)
        urb = np.zeros((NY, NX), dtype=np.float64)
        extra = {"cols": list(range(ncol, W)), "people": 0.0}
        tw, th = page.tilewidth, page.tilelength
        n_tiles = 0
        for seg, idx, shape in page.segments(maxworkers=1):
            h, w = idx[-3], idx[-2]
            a = np.asarray(seg, dtype=np.float64).reshape(shape)[0, :, :, 0] if seg is not None else None
            hh, ww = min(th, H - h), min(tw, W - w)
            if a is None:
                continue
            a = a[:hh, :ww]
            a = np.where(a > 0, a, 0.0)  # no-data and negative values count as nobody (the file has none)
            n_tiles += 1
            if w + ww > ncol:  # the columns beyond 360 degrees (kept; reported)
                extra["people"] += float(a[:, max(0, ncol - w):].sum())
            dens_ok = a >= URBAN_DENS * area_row[h:h + hh, None]
            u = np.where(dens_ok, a, 0.0)
            cs, cdst = runs(bx[w:w + ww])
            rs, rdst = runs(by[h:h + hh])
            for src, dst in ((a, pop), (u, urb)):
                red = np.add.reduceat(np.add.reduceat(src, cs, axis=1), rs, axis=0)
                dst[np.ix_(rdst, cdst)] += red

    total, urban = float(pop.sum()), float(urb.sum())
    np.savez_compressed(os.path.join(OUT_DIR, "grid005.npz"), pop=pop, urban=urb)
    head = {
        "source": NAME + ".tif",
        "sha256": tif_sha,
        "zipSha256": sha256(ZIP) if os.path.exists(ZIP) else None,
        "shape": [H, W], "pixelScale": [sx, sy], "origin": [x0, y0], "tiles": n_tiles,
        "res": RES, "nx": NX, "ny": NY, "urbanDens": URBAN_DENS,
        "people": round(total), "urbanPeople": round(urban),
        "columnsBeyond360": {"cols": extra["cols"], "people": round(extra["people"], 3)},
        "python": sys.version.split()[0], "numpy": np.__version__, "tifffile": tifffile.__version__,
        "script": sha256(os.path.abspath(__file__)),
    }
    with open(os.path.join(OUT_DIR, "grid005.json"), "w") as f:
        json.dump(head, f, indent=1)
    print(f"grid: {NY} x {NX} cells at {RES} deg from {n_tiles} tiles; {total / 1e9:.4f} B people, "
          f"{urban / 1e9:.4f} B urban (density >= {URBAN_DENS:.0f}/km2); columns beyond 360 deg {extra['cols']} kept "
          f"({extra['people']:.1f} people); {time.time() - t0:.0f} s")


if __name__ == "__main__":
    main()
