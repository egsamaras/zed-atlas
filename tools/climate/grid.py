#!/usr/bin/env python3
"""Convert the NOAA PSL GHCN_CAMS 1991-2020 monthly normals (netCDF) into a flat grid for build.mjs.

Inputs: data/raw/air.mon.ltm.1991-2020.nc    GHCN_CAMS, 0.5 deg land grid, 12 x 360 x 720, Kelvin
        data/raw/air.2m.mon.ltm.1991-2020.nc NCEP/NCAR Reanalysis 1 2 m air, T62 Gaussian grid
                                             (12 x 94 x 192); only used where GHCN_CAMS has no
                                             land (it stops at 60S, so: Antarctica)
        data/raw/etopo1_5min.nc              ETOPO1 relief every 5 arc-minutes, 60S-90N
Output: data/raw/<name>.i16   Int16 little-endian, tenths of a degree Celsius,
                              order [month][lat row][lon col], -32768 = missing
        data/raw/<name>.json  header: shape, and the lat / lon centres (row 0 = north)
        data/raw/ghcncams_elev.i16  mean elevation (m, Int16 LE, sea counted as 0 m) of each
                                    GHCN_CAMS cell, [lat row][lon col] on the same grid

Works with the stock scientific Python (scipy for classic netCDF, h5py for netCDF-4/HDF5);
no other packages are needed.
Usage: python3 tools/climate/grid.py
"""
import json
import os
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW = os.path.join(ROOT, "data", "raw")
GRIDS = [
    ("air.mon.ltm.1991-2020.nc", "ghcncams_1991-2020",
     "NOAA PSL GHCN_CAMS 0.5 deg land 2 m air temperature, long-term monthly mean 1991-2020"),
    ("air.2m.mon.ltm.1991-2020.nc", "ncep_r1_2m_1991-2020",
     "NOAA PSL NCEP/NCAR Reanalysis 1 2 m air temperature (T62 Gaussian), long-term monthly mean 1991-2020"),
]


def read_nc(path):
    """Return (air[12,nlat,nlon] float64 with NaN for missing, lat, lon, units)."""
    with open(path, "rb") as fh:
        magic = fh.read(4)
    if magic[:3] == b"CDF":  # classic / 64-bit offset netCDF
        from scipy.io import netcdf_file

        with netcdf_file(path, "r", mmap=False) as f:
            v = f.variables["air"]
            raw = v[:].astype(np.float64)
            missing = float(v._attributes.get("missing_value", np.nan))
            units = v._attributes.get("units", b"").decode()
            lat = f.variables["lat"][:].astype(np.float64).copy()
            lon = f.variables["lon"][:].astype(np.float64).copy()
    else:  # netCDF-4 is HDF5 underneath
        import h5py

        with h5py.File(path, "r") as f:
            v = f["air"]
            raw = v[:].astype(np.float64)
            missing = float(np.ravel(v.attrs.get("missing_value", [np.nan]))[0])
            units = v.attrs.get("units", b"")
            units = units.decode() if isinstance(units, bytes) else str(units)
            lat = f["lat"][:].astype(np.float64)
            lon = f["lon"][:].astype(np.float64)
    bad = ~np.isfinite(raw) | (raw < 150) | (raw > 400) if units.lower().startswith("degk") else ~np.isfinite(raw)
    if np.isfinite(missing):
        bad |= np.isclose(raw, missing, rtol=1e-6)
    raw[bad] = np.nan
    return raw, lat, lon, units


def convert(src_name, out_name, title):
    src = os.path.join(RAW, src_name)
    if not os.path.exists(src):
        sys.exit(f"missing {src}: run sh tools/climate/fetch.sh first")
    air, lat, lon, units = read_nc(src)
    if units.lower() in ("degk", "k", "kelvin"):
        air = air - 273.15
    nm, nlat, nlon = air.shape
    assert nm == 12, air.shape
    if lat[0] < lat[-1]:  # store north first
        air, lat = air[:, ::-1, :], lat[::-1]
    # A cell is usable only if all 12 months are present.
    full = np.all(np.isfinite(air), axis=0)
    air[:, ~full] = np.nan
    q = np.where(np.isfinite(air), np.round(air * 10), -32768).astype("<i2")
    q.tofile(os.path.join(RAW, out_name + ".i16"))
    hdr = {
        "source": f"{title} ({src_name})",
        "units": "0.1 degC (int16 LE), -32768 missing",
        "shape": [nm, nlat, nlon],
        "lat": [round(float(x), 4) for x in lat],
        "lon": [round(float(x), 4) for x in lon],
        "validCells": int(full.sum()),
    }
    with open(os.path.join(RAW, out_name + ".json"), "w") as fh:
        json.dump(hdr, fh)
    t = air[:, full]
    print(f"{out_name}: {nm}x{nlat}x{nlon} ({units} -> degC), {int(full.sum())} cells with 12 months, "
          f"range {np.nanmin(t):.1f}..{np.nanmax(t):.1f} degC")


def cell_elevation():
    """Mean ETOPO1 elevation of each 0.5 deg GHCN_CAMS cell, with sea counted as 0 m.

    Counting sea as sea level (rather than averaging the land only) fits the GHCN_CAMS values
    better at the ERA5 check cities (validate.mjs): coastal cells behave as if they were low.
    """
    from scipy.io import netcdf_file

    src = os.path.join(RAW, "etopo1_5min.nc")
    if not os.path.exists(src):
        sys.exit(f"missing {src}: run sh tools/climate/fetch.sh first")
    with netcdf_file(src, "r", mmap=False) as f:
        lat = f.variables["latitude"][:].astype(np.float64).copy()
        lon = f.variables["longitude"][:].astype(np.float64).copy()
        z = f.variables["altitude"][:].astype(np.float64).copy()
    keep = lon < 180  # -180 and 180 are the same meridian
    z, lon = np.maximum(z[:, keep], 0.0), lon[keep]
    rows = np.clip(np.floor((90 - lat) / 0.5).astype(int), 0, 359)
    cols = np.floor(np.mod(lon, 360) / 0.5).astype(int) % 720
    total = np.zeros((360, 720))
    count = np.zeros((360, 720))
    for r in range(len(lat)):
        np.add.at(total[rows[r]], cols, z[r])
        np.add.at(count[rows[r]], cols, 1.0)
    elev = np.where(count > 0, total / np.maximum(count, 1), 0.0)
    np.round(elev).astype("<i2").tofile(os.path.join(RAW, "ghcncams_elev.i16"))
    print(f"ghcncams_elev: 360x720 cell mean elevation (sea = 0 m) from ETOPO1, max {elev.max():.0f} m")


def main():
    for g in GRIDS:
        convert(*g)
    cell_elevation()


if __name__ == "__main__":
    main()
