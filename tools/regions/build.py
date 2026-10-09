#!/usr/bin/env python3
"""Sub-national regions of the largest countries (SPEC section 12.2): units, grouping and raw attributes.

Inputs
  data/raw/regions/grid005.npz       GHS-POP R2023A people and urban people on a 0.05 degree grid (tools/regions/grid.py)
  data/raw/regions/grid005.json      its header (source sha256)
  data/raw/ne_admin1/ne_10m_admin_1_states_provinces.{shp,shx,dbf,prj,cpg}   Natural Earth 10m admin-1 v5.1.1
  data/raw/regions/base.json         the engine's countries, 110m polygons, airports and sea routes
                                     (written here by `node tools/regions/build.mjs --base`)
  data/raw/cities15000.txt, data/raw/countryInfo.txt   GeoNames (CC BY 4.0), places for the regional climate weights
  data/borders.json                  closed pairs and their terrain (rule C3)
  tools/regions/curation.json        joins, pins and names (the only hand-made input)
Output
  data/raw/regions/regions-geo.json  per split country: regions (units, raw people, urban people, area, centroid,
                                     capital, airports, ports, GeoNames places), adjacency with band people, border
                                     weights, links, sea links, excluded units, unassigned people; plus a report.
  `node tools/regions/build.mjs` turns it into data/regions.json.

Rules (SPEC 12.2.1-12.2.3; constants in METHOD)
  Split: a mapped (not point), inhabited country with (areaKm2 >= 1e6 and pop >= 1e6) or pop >= 8e7.
  1. Raster: every NE unit and every 110m country polygon is rasterised on the 0.05 degree grid by cell centre with
     the even-odd rule over all the rings of a shape (a scanline fill in numpy: an edge crosses the centre row y when
     min(y1, y2) <= y < max(y1, y2), and the cells whose centre x lies between consecutive crossings of a row are in).
     Where units overlap, the smaller unit (by polygon area) wins, so enclaves and other countries' small units mask.
  2. Units of other engine countries: a unit whose NE adm0_a3 maps (directly, or through ADM0_EXCEPTIONS) to an
     engine country other than the split country is never one of its units; its cells keep their own label, so they
     are masked out of the split country (Hong Kong's 18 districts and Macao inside China's 110m polygon).
  3. Unit -> country: a unit belongs to the engine country whose 110m polygon holds most of its people (cells outside
     every polygon take the nearest polygon within SNAP_CELLS; a unit without people goes by its cells, one without
     cells by its NE label point). A unit whose adm0_a3 is a split country is dropped (and listed in `excluded`) when
     most of its people lie inside the 110m polygon of another engine country; islands the 110m map does not draw
     (Okinawa, Bohol, the Andaman Islands) stay with their country, as rule C1 requires, so "in none" drops only units
     whose adm0_a3 is no engine country. A unit whose adm0_a3 is no engine country (Baykonur, Siachen) goes where its
     people are. Populated cells of a split country's polygon that no unit covers join the nearest cell of the
     country's units within SNAP_CELLS; the rest is `unassigned`. (110m rings stitched at the antimeridian, Russia's
     and Fiji's, are unwrapped before rasterising.)
  4. Components: units are adjacent when their cells touch (4-neighbour, across the antimeridian too) or when cells of
     both lie within STRAIT_KM across water (coast cells; a strait pair). The main component holds most people.
  5. C1, remote parts: a non-main component is remote when it is an exclave (on a landmass that also holds another
     component of the country: Alaska, Kaliningrad, Cabinda) or more than REMOTE_KM from every other component. A
     remote component with an airport, a sea-route port or an international land border becomes a region of its own;
     one without merges, after grouping, into the region whose cells are nearest. The other components are joined for
     grouping by sea links: the minimum spanning tree of the components by their closest cells (so each takes the link
     to its nearest component), links that carry no movement. After grouping every region needs a way in (land or
     strait adjacency, an airport, a port, a land or link attachment); one without merges into its sea-link neighbour.
  6. C2: a unit under SMALL_UNIT_KM2 with an in-country land neighbour merges into the neighbour with which it shares
     the longest boundary (of the same pinned status; ties: the lower adm1_code).
  7. C3: a unit with at most PIN_DENS people per km2 whose international border faces, for at least half its length,
     a closed pair (data/borders.json `closed`) with terrain <= PIN_TERRAIN is pinned; curation `pin` units too.
     Pinned clusters merge only with pinned clusters.
  8. Merge to k = clamp(round(sqrt(area)/300 + sqrt(pop/1e6)/4), K_MIN, K_MAX) clusters, capped by the number of
     substantial units (people >= 1% or area >= 3% of the country), raised to the fewest clusters the C1 regions and
     the pinned and unpinned parts allow, at most K_CAP. Repeatedly the cluster with the smallest popShare + areaShare
     (ties: the lower anchor code; the anchor is the most populous unit) merges into the adjacent cluster (land, strait
     or sea link) minimising (merged score) x m, m = M_SUB when both carry the same non-empty NE region_sub, M_REG when
     they share region, else 1 (ties: the lower anchor code); a merge putting more than MAX_SHARE of the people in one
     cluster is skipped while another merge exists (the next cluster in score order is tried), and when none is left
     merging stops: the country keeps more than k regions rather than a region 0 above MAX_SHARE (Germany: 5).
     Curation `join` pairs are merged first.
  9. Names: a one-unit region takes NE name_en (else name); a multi-unit region takes curation `names[anchor]`, which
     is required. A curation name may also replace a one-unit region's NE name_en where that is not the unit's
     administrative name (NE gives Sikasso, Mali, the name_en "Wassoulou").
  10. Attributes (raw; build.mjs scales and rounds): people, urban people and cell area of the region's cells; the
     population-weighted centroid of the cells' unit vectors (snapped to the most populous cell when it falls outside
     the region); capital, airports and sea ports by the unit whose NE polygon holds them (exact even-odd test), else
     the nearest region cell within LOOKUP_KM, else the nearest region centroid; GeoNames places by the cell they fall
     in, else the nearest region cell within LOOKUP_KM (else dropped); internal adjacency with lenKm (shared
     cell edges), kind and band people (people of each side within BAND_KM of the shared boundary cells; for a strait
     pair, of the coast cells within STRAIT_KM of the other side); border weights per land neighbour (people within
     BAND_KM of that border + BORDER_FLOOR_PER_KM x border km; no raster contact: the region with the cell nearest the
     neighbour's centroid, weight 1); links: the region with the cell nearest the partner's centroid.
Deterministic: index order everywhere, no random numbers. Usage: data/raw/regions/venv/bin/python -I tools/regions/build.py
"""
import collections
import hashlib
import json
import math
import os
import subprocess
import sys
import time

if sys.version_info[:2] != (3, 12):
    sys.exit(f"tools/regions/build.py needs Python 3.12 (requirements.txt); this is {sys.version.split()[0]}")

import numpy as np  # noqa: E402
import shapefile  # noqa: E402
from scipy import ndimage  # noqa: E402
from scipy.spatial import cKDTree  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
RAW = os.path.join(ROOT, "data", "raw")
OUT_DIR = os.path.join(RAW, "regions")
NE_BASE = os.path.join(RAW, "ne_admin1", "ne_10m_admin_1_states_provinces")
CURATION = os.path.join(ROOT, "tools", "regions", "curation.json")

SPLIT_AREA_KM2 = 1e6
SPLIT_MIN_POP = 1e6
SPLIT_POP = 8e7
METHOD = {
    "SPLIT_AREA_KM2": SPLIT_AREA_KM2, "SPLIT_MIN_POP": SPLIT_MIN_POP, "SPLIT_POP": SPLIT_POP, "K_MIN": 4, "K_MAX": 20,
    "K_CAP": 24, "MAX_REGIONS": 300, "RES_DEG": 0.05, "URBAN_DENS": 1500, "SMALL_UNIT_KM2": 3000, "STRAIT_KM": 25,
    "REMOTE_KM": 500, "SNAP_CELLS": 3, "BAND_KM": 50, "BORDER_FLOOR_PER_KM": 1000,
}
MAX_SHARE = 0.35        # rule 8: no merge may put more than this share of the people in one cluster while another merge exists
M_SUB, M_REG = 0.6, 0.8  # rule 8: merge-cost multipliers for a shared NE region_sub / region
SUBST_POP, SUBST_AREA = 0.01, 0.03  # rule 8: a substantial unit holds >= 1% of the people or >= 3% of the area
PIN_DENS, PIN_TERRAIN, PIN_SHARE = 100.0, 0.5, 0.5  # rule C3
LOOKUP_KM = 50.0        # airports, ports, capital, places: nearest region cell within this distance
ADM0_EXCEPTIONS = {"SDS": "SSD", "SAH": "ESH", "PSX": "PSE", "KOS": "XKX"}  # NE adm0_a3 -> engine iso3 where they differ
SKIP_PLACES = {"PPLX", "PPLH", "PPLQ", "PPLW"}  # as tools/climate/build.mjs
R_KM = 6371.0088
RES = METHOD["RES_DEG"]
NX, NY = int(round(360 / RES)), int(round(180 / RES))
RAD = math.pi / 180
TRACE = {a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--trace=")}  # print the merges of these countries


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 22), b""):
            h.update(chunk)
    return h.hexdigest()


def log(msg):
    print(msg, flush=True)


# ------------------------------------------------------------------------------------------------ grid geometry
ROW_LAT = 90.0 - (np.arange(NY) + 0.5) * RES
COL_LON = -180.0 + (np.arange(NX) + 0.5) * RES
ROW_AREA = R_KM * R_KM * (RES * RAD) * (np.sin(np.radians(90.0 - np.arange(NY) * RES)) - np.sin(np.radians(90.0 - (np.arange(NY) + 1) * RES)))
EDGE_NS_KM = R_KM * RES * RAD                                  # a meridian cell edge (between horizontal neighbours)
EDGE_EW_KM = R_KM * RES * RAD * np.cos(np.radians(90.0 - (np.arange(NY - 1) + 1) * RES))  # parallel edge below row j


def xyz(lat, lon):
    la, lo = np.radians(lat), np.radians(lon)
    c = np.cos(la)
    return np.stack([R_KM * c * np.cos(lo), R_KM * c * np.sin(lo), R_KM * np.sin(la)], axis=-1)


def cell_xyz(flat):
    return xyz(ROW_LAT[flat // NX], COL_LON[flat % NX])


def gc_km(lat1, lon1, lat2, lon2):
    a = math.sin((lat2 - lat1) * RAD / 2) ** 2 + math.cos(lat1 * RAD) * math.cos(lat2 * RAD) * math.sin((lon2 - lon1) * RAD / 2) ** 2
    return 2 * R_KM * math.asin(min(1.0, math.sqrt(a)))


def chord_to_arc(d):
    return 2 * R_KM * np.arcsin(np.minimum(1.0, np.asarray(d) / (2 * R_KM)))


def cell_of(lat, lon):
    j = min(NY - 1, max(0, int(math.floor((90.0 - lat) / RES))))
    i = int(math.floor((lon + 180.0) / RES)) % NX
    return j * NX + i


# ------------------------------------------------------------------------------------------------ rasteriser
def raster_rings(rings):
    """Flat indices of the cells whose centre lies inside the rings (even-odd rule over all rings)."""
    xa, ya, xb, yb = [], [], [], []
    for ring in rings:
        p = np.asarray(ring, dtype=np.float64)
        if len(p) < 3:
            continue
        if p[0, 0] != p[-1, 0] or p[0, 1] != p[-1, 1]:
            p = np.vstack([p, p[:1]])
        xa.append(p[:-1, 0]); ya.append(p[:-1, 1]); xb.append(p[1:, 0]); yb.append(p[1:, 1])
    if not xa:
        return np.zeros(0, dtype=np.int64)
    xa, ya, xb, yb = (np.concatenate(v) for v in (xa, ya, xb, yb))
    ymin, ymax = np.minimum(ya, yb), np.maximum(ya, yb)
    jlo = np.floor((90.0 - ymax) / RES - 0.5).astype(np.int64) + 1
    jhi = np.floor((90.0 - ymin) / RES - 0.5).astype(np.int64)
    jlo, jhi = np.maximum(jlo, 0), np.minimum(jhi, NY - 1)
    cnt = jhi - jlo + 1
    keep = cnt > 0
    if not keep.any():
        return np.zeros(0, dtype=np.int64)
    xa, ya, xb, yb, jlo, cnt = xa[keep], ya[keep], xb[keep], yb[keep], jlo[keep], cnt[keep]
    e = np.repeat(np.arange(len(cnt)), cnt)
    off = np.repeat(np.cumsum(cnt) - cnt, cnt)
    j = jlo[e] + (np.arange(len(e)) - off)
    yc = 90.0 - (j + 0.5) * RES
    x = xa[e] + (yc - ya[e]) * (xb[e] - xa[e]) / (yb[e] - ya[e])
    order = np.lexsort((x, j))
    j, x = j[order], x[order]
    # each row has an even number of crossings (the half-open rule); pair them in order
    if len(j) % 2 or np.any(j[0::2] != j[1::2]):
        raise RuntimeError("raster: odd crossing count in a row")
    jj, x1, x2 = j[0::2], x[0::2], x[1::2]
    i1 = np.clip(np.ceil((x1 + 180.0) / RES - 0.5).astype(np.int64), 0, NX)
    i2 = np.clip(np.ceil((x2 + 180.0) / RES - 0.5).astype(np.int64), 0, NX)
    n = i2 - i1
    ok = n > 0
    jj, i1, n = jj[ok], i1[ok], n[ok]
    if not len(n):
        return np.zeros(0, dtype=np.int64)
    s = np.repeat(np.arange(len(n)), n)
    o = np.repeat(np.cumsum(n) - n, n)
    cols = i1[s] + (np.arange(len(s)) - o)
    return jj[s] * NX + cols


def unwrap_ring(ring):
    """Copies of a ring of the 110m map (TopoJSON stitched at the antimeridian, so an edge may jump from 180 to -180)
    with continuous longitudes: the ring itself, and when it leaves [-180, 180] its copy shifted by 360 degrees; a
    ring around a pole (Antarctica) is closed along the pole. Rings of Natural Earth 10m are split at the antimeridian
    and never need this."""
    p = np.asarray(ring, dtype=np.float64).copy()
    if len(p) < 3:
        return [p]
    d = np.diff(p[:, 0])
    shift = np.concatenate(([0.0], -360.0 * np.round(d / 360.0)))
    if not shift.any():
        return [p]
    p[:, 0] = p[:, 0] + np.cumsum(shift)
    if abs(p[-1, 0] - p[0, 0]) > 180:  # encircles a pole: close it along the pole on the side it lies on
        pole = 90.0 if p[:, 1].mean() > 0 else -90.0
        p = np.vstack([p, [[p[-1, 0], pole], [p[0, 0], pole]], p[:1]])
    out = [p]
    if p[:, 0].max() > 180:
        out.append(p - [360.0, 0.0])
    if p[:, 0].min() < -180:
        out.append(p + [360.0, 0.0])
    return out


def ring_area(ring):
    p = np.asarray(ring, dtype=np.float64)
    if len(p) < 3:
        return 0.0
    x, y = p[:, 0], p[:, 1]
    a = 0.5 * float(np.sum(x[:-1] * y[1:] - x[1:] * y[:-1]) + x[-1] * y[0] - x[0] * y[-1])
    return a * math.cos(float(np.mean(y)) * RAD)


# ------------------------------------------------------------------------------------------------ union-find
class DSU:
    def __init__(self, items):
        self.p = {x: x for x in items}

    def find(self, x):
        while self.p[x] != x:
            self.p[x] = self.p[self.p[x]]
            x = self.p[x]
        return x

    def union(self, a, b, keep=None):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return ra
        if keep is not None:
            root, other = (ra, rb) if self.find(keep) == ra else (rb, ra)
        else:
            root, other = (ra, rb) if ra < rb else (rb, ra)
        self.p[other] = root
        return root


# ------------------------------------------------------------------------------------------------ main
def main():
    t0 = time.time()
    for f in ("grid005.npz", "grid005.json"):
        if not os.path.exists(os.path.join(OUT_DIR, f)):
            sys.exit(f"missing data/raw/regions/{f}: run data/raw/regions/venv/bin/python -I tools/regions/grid.py")
    subprocess.run(["node", os.path.join(ROOT, "tools", "regions", "build.mjs"), "--base"], check=True, cwd=ROOT)
    base = json.load(open(os.path.join(OUT_DIR, "base.json")))
    grid_head = json.load(open(os.path.join(OUT_DIR, "grid005.json")))
    g = np.load(os.path.join(OUT_DIR, "grid005.npz"))
    POP, URB = g["pop"].ravel(), g["urban"].ravel()
    curation = json.load(open(CURATION))
    borders_doc = json.load(open(os.path.join(ROOT, "data", "borders.json")))

    C = base["countries"]
    NC = len(C)
    iso_idx = {c["iso3"]: i for i, c in enumerate(C)}
    split = [c["iso3"] for c in C if not c["point"] and c["inhabited"] and
             ((c["areaKm2"] >= SPLIT_AREA_KM2 and c["pop"] >= SPLIT_MIN_POP) or c["pop"] >= SPLIT_POP)]
    split_set = set(split)
    log(f"split countries: {len(split)} ({' '.join(sorted(split))})")

    # ---------------------------------------------------------------- Natural Earth units, rasterised
    rd = shapefile.Reader(NE_BASE)
    recs = rd.records()
    shapes = rd.shapes()
    NU = len(recs)
    code = [r["adm1_code"] for r in recs]
    if len(set(code)) != NU:
        sys.exit("NE adm1_code values are not unique")
    ne_iso = []
    unmapped = collections.Counter()
    for r in recs:
        a = r["adm0_a3"]
        e = a if a in iso_idx else ADM0_EXCEPTIONS.get(a)
        if e is not None and e not in iso_idx:
            e = None
        if e is None:
            unmapped[a] += 1
        ne_iso.append(e)
    log(f"NE admin-1: {NU} units; adm0_a3 exceptions used: " +
        ", ".join(f"{k}->{v}" for k, v in sorted(ADM0_EXCEPTIONS.items()) if any(r['adm0_a3'] == k for r in recs)) +
        f"; codes with no engine country (rule 3 decides): {' '.join(sorted(unmapped))}")

    def shape_rings(s):
        parts = list(s.parts) + [len(s.points)]
        return [s.points[parts[k]:parts[k + 1]] for k in range(len(s.parts))]

    rings_of = [shape_rings(s) for s in shapes]
    uarea_poly = [abs(sum(ring_area(rg) for rg in rings)) for rings in rings_of]
    lab = np.zeros(NY * NX, dtype=np.int32)
    for u in sorted(range(NU), key=lambda u: (-uarea_poly[u], u)):
        cells = raster_rings(rings_of[u])
        lab[cells] = u + 1
    log(f"rasterised units: {int((lab > 0).sum())} land cells ({time.time() - t0:.0f} s)")

    # 110m country polygons
    clab = np.zeros(NY * NX, dtype=np.int32)
    order = []
    for i, c in enumerate(C):
        if c["polygons"]:
            order.append((-sum(abs(ring_area(p[0])) for p in c["polygons"]), i))
    for _, i in sorted(order):
        cells = raster_rings([cp for poly in C[i]["polygons"] for ring in poly for cp in unwrap_ring(ring)])
        clab[cells] = i + 1
    # cells outside every polygon take the nearest polygon within SNAP_CELLS (with the antimeridian wrapped)
    PAD = METHOD["SNAP_CELLS"] + 1
    cl2 = clab.reshape(NY, NX)
    ext = np.concatenate([cl2[:, -PAD:], cl2, cl2[:, :PAD]], axis=1)
    dist, (iy, ix) = ndimage.distance_transform_edt(ext == 0, return_indices=True)
    snapped = ext[iy, ix]
    snapped[dist > METHOD["SNAP_CELLS"]] = 0
    clabs = snapped[:, PAD:-PAD].ravel().astype(np.int32)
    del dist, iy, ix, snapped, ext
    log(f"rasterised 110m countries ({time.time() - t0:.0f} s)")

    # ---------------------------------------------------------------- rule 3: unit -> country
    land = lab > 0
    lab_l = lab[land].astype(np.int64)
    pop_l = POP[land]

    def by_country(cl_l):
        """unit -> {country index: (people, cells)} for the cells of each unit, by the given country raster"""
        key = lab_l * (NC + 1) + cl_l
        uq, inv = np.unique(key, return_inverse=True)
        ppl = np.bincount(inv, weights=pop_l)
        ncell = np.bincount(inv)
        out = collections.defaultdict(dict)
        for k, p, n in zip(uq.tolist(), ppl.tolist(), ncell.tolist()):
            u, c = divmod(k, NC + 1)
            out[u - 1][c - 1] = (p, n)
        return out
    snapped_by = by_country(clabs[land])
    inside_by = by_country(clab[land])
    maj = [None] * NU
    for u in range(NU):
        cand = sorted(((p, n, -c) for c, (p, n) in snapped_by.get(u, {}).items() if c >= 0), reverse=True)
        if cand:
            maj[u] = C[-cand[0][2]]["iso3"]
        else:  # no cell within SNAP_CELLS of any polygon: the NE label point
            c = int(clabs[cell_of(float(recs[u]["latitude"] or 0), float(recs[u]["longitude"] or 0))])
            maj[u] = C[c - 1]["iso3"] if c else None
    # A unit whose adm0_a3 is a split country stays with it unless most of its people (cells, when it has none) lie
    # inside the polygon of another engine country. Islands the 110m map does not draw (Okinawa, Bohol, the Andaman
    # Islands) stay: SPEC 12.2.2 rule C1 counts them as parts of their countries, so "in none" drops only units whose
    # adm0_a3 is no engine country.
    owner = [None] * NU
    for u in range(NU):
        e = ne_iso[u]
        if e is not None and e in split_set:
            d = inside_by.get(u, {})
            tot_p = sum(p for p, n in d.values())
            tot_n = sum(n for p, n in d.values())
            oth_p = sum(p for c, (p, n) in d.items() if c >= 0 and C[c]["iso3"] != e)
            oth_n = sum(n for c, (p, n) in d.items() if c >= 0 and C[c]["iso3"] != e)
            foreign_share = oth_p / tot_p if tot_p > 0 else (oth_n / tot_n if tot_n > 0 else 0.0)
            if foreign_share > 0.5:
                best_c = max(((p, n, -c) for c, (p, n) in d.items() if c >= 0 and C[c]["iso3"] != e))
                owner[u] = C[-best_c[2]]["iso3"]
            else:
                owner[u] = e
        elif e is not None:
            owner[u] = e
        else:
            owner[u] = maj[u]
    kept = {s: [u for u in range(NU) if owner[u] == s] for s in split}
    excluded = {s: sorted(code[u] for u in range(NU) if maj[u] == s and owner[u] != s) for s in split}
    dropped = {s: sorted(code[u] for u in range(NU) if ne_iso[u] == s and owner[u] != s) for s in split}
    for s in split:
        oth = [code[u] for u in kept[s] if ne_iso[u] != s]
        if oth:
            log(f"  {s}: units with no engine adm0 joined by rule 3: {' '.join(oth)}")
        if dropped[s]:
            log(f"  {s}: own units dropped by rule 3: " + ", ".join(f"{code[u]} {recs[u]['name']} (-> {owner[u]})" for u in range(NU) if code[u] in dropped[s]))
        if excluded[s]:
            log(f"  {s}: units of other engine countries removed (rule 2): {len(excluded[s])} " +
                ", ".join(sorted({f'{owner[u]}' for u in range(NU) if code[u] in excluded[s] and owner[u] != s})))

    unit_owner_idx = np.array([0] + [iso_idx[o] + 1 if o is not None else 0 for o in owner], dtype=np.int32)

    # ---------------------------------------------------------------- snapping: uncovered populated cells
    ulab = lab.copy()
    unassigned = {}
    for s in split:
        si = iso_idx[s] + 1
        mine = np.zeros(NU + 1, dtype=bool)
        mine[[u + 1 for u in kept[s]]] = True
        target = (lab == 0) & (POP > 0) & (clabs == si)
        if not target.any():
            unassigned[s] = 0.0
            continue
        own = mine[lab]
        idx = np.flatnonzero(own | target)
        rows, cols = idx // NX, idx % NX
        wraps = cols.max() - cols.min() > NX - 200
        r0, r1 = max(0, rows.min() - PAD), min(NY, rows.max() + PAD + 1)
        sub_l = lab.reshape(NY, NX)[r0:r1]
        own2 = own.reshape(NY, NX)[r0:r1]
        tgt2 = target.reshape(NY, NX)[r0:r1]
        if wraps:
            c0, c1 = 0, NX
            own_e = np.concatenate([own2[:, -PAD:], own2, own2[:, :PAD]], axis=1)
            lab_e = np.concatenate([sub_l[:, -PAD:], sub_l, sub_l[:, :PAD]], axis=1)
            tgt_e = np.concatenate([np.zeros_like(tgt2[:, -PAD:]), tgt2, np.zeros_like(tgt2[:, :PAD])], axis=1)
            off = PAD
        else:
            c0, c1 = max(0, cols.min() - PAD), min(NX, cols.max() + PAD + 1)
            own_e, lab_e, tgt_e = own2[:, c0:c1], sub_l[:, c0:c1], tgt2[:, c0:c1]
            off = 0
        d, (iy, ix) = ndimage.distance_transform_edt(~own_e, return_indices=True)
        ty, tx = np.nonzero(tgt_e)
        ok = d[ty, tx] <= METHOD["SNAP_CELLS"]
        src = lab_e[iy[ty[ok], tx[ok]], ix[ty[ok], tx[ok]]]
        gy = ty[ok] + r0
        gx = (tx[ok] - off + c0) % NX
        ulab[gy * NX + gx] = src
        lost_y, lost_x = ty[~ok] + r0, (tx[~ok] - off + c0) % NX
        unassigned[s] = float(POP[lost_y * NX + lost_x].sum())
    log(f"snapped uncovered cells ({time.time() - t0:.0f} s)")

    # ---------------------------------------------------------------- unit statistics (on ulab)
    ul = ulab.astype(np.int64)
    upop = np.bincount(ul, weights=POP, minlength=NU + 1)[1:]
    area_cells = np.repeat(ROW_AREA, NX)
    uarea = np.bincount(ul, weights=area_cells, minlength=NU + 1)[1:]
    ucells = np.bincount(ul, minlength=NU + 1)[1:]

    # ---------------------------------------------------------------- unit adjacency (shared cell-edge km)
    L2 = ulab.reshape(NY, NX)
    pair_len = collections.defaultdict(float)

    def add_pairs(A, B, w):
        m = (A != B) & (A > 0) & (B > 0)
        if not m.any():
            return
        a, b = A[m].astype(np.int64), B[m].astype(np.int64)
        ww = np.broadcast_to(w, A.shape)[m]
        lo, hi = np.minimum(a, b), np.maximum(a, b)
        k = lo * (NU + 1) + hi
        uq2, inv2 = np.unique(k, return_inverse=True)
        s2 = np.bincount(inv2, weights=ww)
        for kk, v in zip(uq2.tolist(), s2.tolist()):
            pair_len[(kk // (NU + 1) - 1, kk % (NU + 1) - 1)] += v

    add_pairs(L2[:, :-1], L2[:, 1:], np.full((NY, NX - 1), EDGE_NS_KM))
    add_pairs(L2[:, -1:], L2[:, :1], np.full((NY, 1), EDGE_NS_KM))
    add_pairs(L2[:-1, :], L2[1:, :], EDGE_EW_KM[:, None] * np.ones((1, NX)))
    unb = collections.defaultdict(dict)
    for (a, b), v in pair_len.items():
        unb[a][b] = unb[a].get(b, 0.0) + v
        unb[b][a] = unb[b].get(a, 0.0) + v
    log(f"unit adjacency: {len(pair_len)} pairs ({time.time() - t0:.0f} s)")

    # landmasses (all units' cells, 4-connected, wrapped)
    lm, nlm = ndimage.label(L2 > 0)
    dsu_lm = DSU(range(nlm + 1))
    for y in np.flatnonzero((lm[:, 0] > 0) & (lm[:, -1] > 0)).tolist():
        dsu_lm.union(int(lm[y, 0]), int(lm[y, -1]))
    lm_root = np.array([dsu_lm.find(k) for k in range(nlm + 1)], dtype=np.int64)
    LM = lm_root[lm].ravel()
    del lm

    # GeoNames places (as tools/climate/build.mjs: skip sections and historical places; ISO2 -> ISO3 by countryInfo)
    iso2to3 = {}
    for line in open(os.path.join(RAW, "countryInfo.txt"), encoding="utf8"):
        if line.strip() and line[0] != "#":
            f = line.rstrip("\n").split("\t")
            iso2to3[f[0]] = f[1]
    places = collections.defaultdict(list)
    for line in open(os.path.join(RAW, "cities15000.txt"), encoding="utf8"):
        f = line.rstrip("\n").split("\t")
        if len(f) < 15 or f[7] in SKIP_PLACES:
            continue
        if not (float(f[14] or 0) > 0):
            continue
        i3 = iso2to3.get(f[8])
        if i3 in split_set:
            places[i3].append((int(f[0]), float(f[4]), float(f[5])))

    closed_terrain = {}
    terr = {(p["a"], p["b"]): p["terrain"] for p in borders_doc["pairs"]}
    for p in borders_doc["closed"]:
        t = terr.get((p["a"], p["b"]))
        if t is not None and t <= PIN_TERRAIN:
            closed_terrain[(p["a"], p["b"])] = t
            closed_terrain[(p["b"], p["a"])] = t

    cur_names = curation.get("names", {})
    cur_join = curation.get("join", [])
    cur_pin = curation.get("pin", [])
    code_idx = {c_: u for u, c_ in enumerate(code)}
    for e in cur_join:
        for c_ in e["units"]:
            if c_ not in code_idx:
                sys.exit(f"curation join names unknown unit {c_}")
    for e in cur_pin:
        if e["unit"] not in code_idx:
            sys.exit(f"curation pin names unknown unit {e['unit']}")

    out_countries = {}
    report = {}
    used_names = set()
    total_regions = 0
    for s in split:
        ts = time.time()
        crow = C[iso_idx[s]]
        U = [u for u in kept[s] if ucells[u] > 0]
        zero = [u for u in kept[s] if ucells[u] == 0]
        Uset = set(U)
        uidx = np.zeros(NU + 1, dtype=bool)
        uidx[[u + 1 for u in U]] = True
        cells = np.flatnonzero(uidx[ulab])
        cunit = ulab[cells] - 1
        cxyz = cell_xyz(cells)
        cpop = POP[cells]
        tree_all = cKDTree(cxyz)
        P = float(upop[U].sum())
        A = float(uarea[U].sum())
        # zero-cell units: the first member with cells of their curation join group, else the unit holding the cell
        # nearest their NE label point
        attach = {}
        for u in zero:
            grp = [code_idx[c_] for e in cur_join if code[u] in e["units"] for c_ in e["units"] if code_idx[c_] in Uset]
            if grp:
                attach[u] = grp[0]
                continue
            q = xyz(float(recs[u]["latitude"] or 0), float(recs[u]["longitude"] or 0))
            _, k = tree_all.query(q)
            attach[u] = int(cunit[k])

        # land adjacency inside the country, and foreign contact per unit
        nb_land = {u: {v: L for v, L in unb[u].items() if v in Uset} for u in U}
        foreign = {u: collections.defaultdict(float) for u in U}
        for u in U:
            for v, L in unb[u].items():
                o = owner[v]
                if v not in Uset and o is not None and o != s:
                    foreign[u][o] += L

        # coast cells (a 4-neighbour with no unit), per unit
        y, x = cells // NX, cells % NX
        water = np.zeros(len(cells), dtype=bool)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            yy, xx = np.clip(y + dy, 0, NY - 1), (x + dx) % NX
            water |= ulab[yy * NX + xx] == 0
        coast_by_unit = {}
        for u in U:
            m = (cunit == u) & water
            if m.any():
                k = np.flatnonzero(m)
                coast_by_unit[u] = (k, cxyz[k], ROW_LAT[cells[k] // NX], COL_LON[cells[k] % NX])
        # strait pairs (not land-adjacent; coast cells within STRAIT_KM)
        strait = {}
        trees = {}
        cu = sorted(coast_by_unit)
        bbox = {}
        for u in cu:
            _, _, la, lo = coast_by_unit[u]
            span = lo.max() - lo.min() > 300
            bbox[u] = (la.min(), la.max(), lo.min(), lo.max(), span)
        dlat = METHOD["STRAIT_KM"] / (R_KM * RAD)
        for ai, a in enumerate(cu):
            for b in cu[ai + 1:]:
                if b in nb_land[a]:
                    continue
                A_, B_ = bbox[a], bbox[b]
                if A_[1] + dlat < B_[0] or B_[1] + dlat < A_[0]:
                    continue
                maxlat = min(89.0, max(abs(A_[0]), abs(A_[1]), abs(B_[0]), abs(B_[1])) + dlat)
                dlon = dlat / max(0.01, math.cos(maxlat * RAD))
                if not (A_[4] or B_[4]) and (A_[3] + dlon < B_[2] or B_[3] + dlon < A_[2]):
                    continue
                if a not in trees:
                    trees[a] = cKDTree(coast_by_unit[a][1])
                _, pb, lb, ob = coast_by_unit[b]
                sel = (lb >= A_[0] - dlat) & (lb <= A_[1] + dlat)
                if not sel.any():
                    continue
                d, _ = trees[a].query(pb[sel], distance_upper_bound=METHOD["STRAIT_KM"] * 1.001)
                dm = float(np.min(d))
                if dm <= METHOD["STRAIT_KM"]:
                    strait[(a, b)] = dm
        gadj = {u: set(nb_land[u]) for u in U}
        for a, b in strait:
            gadj[a].add(b)
            gadj[b].add(a)

        # components
        dsu = DSU(U)
        for u in U:
            for v in gadj[u]:
                dsu.union(u, v)
        comps = collections.defaultdict(list)
        for u in U:
            comps[dsu.find(u)].append(u)
        comp_list = sorted(comps.values(), key=lambda us: (-sum(upop[w] for w in us), min(code[w] for w in us)))
        comp_of = {}
        for ci, us in enumerate(comp_list):
            for u in us:
                comp_of[u] = ci
        # edge cells per component (a 4-neighbour outside the component) for distances between components
        ccomp = np.array([comp_of[int(u)] for u in cunit], dtype=np.int64)
        comp_cell = np.full(NY * NX, -1, dtype=np.int64)
        comp_cell[cells] = ccomp
        edge = np.zeros(len(cells), dtype=bool)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            yy, xx = np.clip(y + dy, 0, NY - 1), (x + dx) % NX
            edge |= comp_cell[yy * NX + xx] != ccomp
        del comp_cell
        comp_edge = {ci: np.flatnonzero((ccomp == ci) & edge) for ci in range(len(comp_list))}
        comp_tree = {ci: cKDTree(cxyz[k]) for ci, k in comp_edge.items()}
        ncomp = len(comp_list)
        cdist = {}
        for a in range(ncomp):
            for b in range(a + 1, ncomp):
                small, big = (a, b) if len(comp_edge[a]) <= len(comp_edge[b]) else (b, a)
                d, k = comp_tree[big].query(cxyz[comp_edge[small]])
                j = int(np.argmin(d))
                cs, cb = int(cunit[comp_edge[small][j]]), int(cunit[comp_edge[big][k[j]]])
                ua, ub = (cs, cb) if small == a else (cb, cs)
                cdist[(a, b)] = (float(chord_to_arc(d[j])), ua, ub)
        # landmass test for exclaves
        comp_lms = {ci: set(np.unique(LM[cells[ccomp == ci]]).tolist()) for ci in range(ncomp)}
        apt_rows = [a for a in base["airports"] if a["iso3"] == s]
        sea_rows = [r for r in base["sea"] if r["a"] == s or r["b"] == s]

        def lookup_cell(lat, lon, km=LOOKUP_KM):
            """Index into `cells` of the cell a point falls in, else the nearest country cell within km, else None."""
            fc = cell_of(lat, lon)
            k = np.searchsorted(cells, fc)
            if k < len(cells) and cells[k] == fc:
                return int(k)
            d, k = tree_all.query(xyz(lat, lon), distance_upper_bound=km)
            return int(k) if np.isfinite(d) else None

        def port_of(r):
            return r["portA"] if r["a"] == s else r["portB"]

        # points (airports, sea ports, the capital) go to the unit whose Natural Earth polygon holds them (even-odd
        # test on the exact rings), else to the unit of the nearest country cell within LOOKUP_KM; a unit too small to
        # hold a cell stands for the unit it is attached to
        unit_rings = {u: [np.asarray(rg, dtype=np.float64) for rg in rings_of[u] if len(rg) >= 3] for u in kept[s]}

        def point_unit(lat, lon):
            for u in kept[s]:
                x0, y0, x1, y1 = shapes[u].bbox
                if not (x0 <= lon <= x1 and y0 <= lat <= y1):
                    continue
                inside = False
                for p in unit_rings[u]:
                    ya, yb = p[:-1, 1], p[1:, 1]
                    c_ = (ya > lat) != (yb > lat)
                    if c_.any():
                        xa, xb = p[:-1, 0][c_], p[1:, 0][c_]
                        xi = xa + (lat - ya[c_]) * (xb - xa) / (yb[c_] - ya[c_])
                        inside ^= bool(np.count_nonzero(xi > lon) % 2)
                if inside:
                    return attach.get(u, u)
            return None

        def lookup_unit(lat, lon, km=LOOKUP_KM):
            u = point_unit(lat, lon)
            if u is not None:
                return u
            k = lookup_cell(lat, lon, km)
            return int(cunit[k]) if k is not None else None

        remote = {}
        for ci in range(1, ncomp):
            exclave = any(comp_lms[ci] & comp_lms[cj] for cj in range(ncomp) if cj != ci)
            dmin = min(cdist[(min(ci, cj), max(ci, cj))][0] for cj in range(ncomp) if cj != ci)
            if exclave or dmin > METHOD["REMOTE_KM"]:
                us = set(comp_list[ci])
                has_apt = any(lookup_unit(a["lat"], a["lon"]) in us for a in apt_rows)
                has_port = any(lookup_unit(port_of(r)[1], port_of(r)[0]) in us for r in sea_rows if port_of(r))
                has_border = any(foreign[u] for u in us)
                remote[ci] = {"exclave": exclave, "km": dmin, "access": bool(has_apt or has_port or has_border),
                              "airport": has_apt, "port": has_port, "border": has_border}
        # sea links: minimum spanning tree over the non-remote components
        live = [ci for ci in range(ncomp) if ci not in remote]
        sea_links = []
        if len(live) > 1:
            cand = sorted(((cdist[(a, b)][0], code[cdist[(a, b)][1]], code[cdist[(a, b)][2]], a, b)
                           for ai, a in enumerate(live) for b in live[ai + 1:]))
            dcomp = DSU(live)
            for dkm, _, _, a, b in cand:
                if dcomp.find(a) != dcomp.find(b):
                    dcomp.union(a, b)
                    _, ua, ub = cdist[(a, b)]
                    sea_links.append((ua, ub, dkm))
        gmerge = {u: set(gadj[u]) for u in U}
        for ua, ub, _ in sea_links:
            gmerge[ua].add(ub)
            gmerge[ub].add(ua)

        # C3 pins
        pinned = set()
        for u in U:
            tot = sum(foreign[u].values())
            if tot <= 0 or uarea[u] <= 0 or upop[u] / uarea[u] > PIN_DENS:
                continue
            facing = sum(L for o, L in foreign[u].items() if (s, o) in closed_terrain)
            if facing >= PIN_SHARE * tot:
                pinned.add(u)
        for e in cur_pin:
            u = code_idx[e["unit"]]
            if u in Uset:
                pinned.add(u)

        # initial clusters: zero-cell attachments, C2, curation joins, C1 fixed regions
        cl = DSU(U)
        c2 = []
        for u in sorted(U, key=lambda w: code[w]):
            if uarea[u] >= METHOD["SMALL_UNIT_KM2"]:
                continue
            nbs = [(L, v) for v, L in nb_land[u].items() if (v in pinned) == (u in pinned)]
            if not nbs:
                continue
            L, v = sorted(nbs, key=lambda t: (-t[0], code[t[1]]))[0]
            c2.append((code[u], code[v]))
            cl.union(u, v)
        for e in cur_join:
            us = [code_idx[c_] for c_ in e["units"] if code_idx[c_] in Uset]
            if us and all(owner[code_idx[c_]] == s for c_ in e["units"]):
                if len({u in pinned for u in us}) > 1:
                    sys.exit(f"curation join {e['units']} mixes pinned and unpinned units")
                for u in us[1:]:
                    cl.union(us[0], u)
        fixed = set()
        aside = []
        for ci, info in remote.items():
            us = comp_list[ci]
            if info["access"]:
                for u in us[1:]:
                    cl.union(us[0], u)
                fixed.add(cl.find(us[0]))
            else:
                aside.append(ci)
        aside_units = {u for ci in aside for u in comp_list[ci]}
        clusters = {}
        for u in U:
            if u in aside_units:
                continue
            clusters.setdefault(cl.find(u), []).append(u)
        fixed = {cl.find(r) for r in fixed}

        def anchor(members):
            return min(members, key=lambda w: (-upop[w], code[w]))

        def cstat(members):
            return float(upop[members].sum()), float(uarea[members].sum())

        def carries(members, field):
            vals = {recs[w][field] or "" for w in members}
            return vals.pop() if len(vals) == 1 else ""

        # k
        area, pop = crow["areaKm2"], crow["pop"]
        target = max(METHOD["K_MIN"], min(METHOD["K_MAX"], int(math.floor(math.sqrt(area) / 300 + math.sqrt(pop / 1e6) / 4 + 0.5))))
        subst = sum(1 for u in U if upop[u] >= SUBST_POP * P or uarea[u] >= SUBST_AREA * A)

        def parts(pin_flag):
            nodes = [c_ for c_ in clusters if c_ not in fixed and ((clusters[c_][0] in pinned) == pin_flag)]
            d = DSU(nodes)
            ns = set(nodes)
            for c_ in nodes:
                for u in clusters[c_]:
                    for v in gmerge[u]:
                        cv = cl.find(v)
                        if cv in ns:
                            d.union(c_, cv)
            return len({d.find(c_) for c_ in nodes})
        kmin = len(fixed) + parts(True) + parts(False)
        k = max(min(target, subst), kmin)
        if k > METHOD["K_CAP"]:
            sys.exit(f"{s}: needs {k} regions, more than K_CAP {METHOD['K_CAP']}")

        owner_c = {u: cl.find(u) for u in U if u not in aside_units}
        capped_at = None
        while len(clusters) > k:
            stats = {c_: cstat(m) for c_, m in clusters.items()}
            score = {c_: stats[c_][0] / P + stats[c_][1] / A for c_ in clusters}
            anchors = {c_: code[anchor(m)] for c_, m in clusters.items()}
            order_c = sorted((c_ for c_ in clusters if c_ not in fixed), key=lambda c_: (score[c_], anchors[c_]))
            choice = None
            for a in order_c:
                pa = clusters[a][0] in pinned
                nbs = set()
                for u in clusters[a]:
                    for v in gmerge[u]:
                        cv = owner_c.get(v)
                        if cv is not None and cv != a and cv not in fixed and (clusters[cv][0] in pinned) == pa:
                            nbs.add(cv)
                if not nbs:
                    continue
                opts = []
                for b in nbs:
                    mm = 1.0
                    ra, rb = carries(clusters[a], "region_sub"), carries(clusters[b], "region_sub")
                    if ra and ra == rb:
                        mm = M_SUB
                    else:
                        ga, gb = carries(clusters[a], "region"), carries(clusters[b], "region")
                        if ga and ga == gb:
                            mm = M_REG
                    opts.append(((score[a] + score[b]) * mm, anchors[b], b))
                opts.sort()
                for _, _, b in opts:
                    if stats[a][0] + stats[b][0] <= MAX_SHARE * P:
                        choice = (a, b)
                        break
                if choice:
                    break
            if choice is None:  # every remaining merge would put more than MAX_SHARE of the people in one cluster
                capped_at = len(clusters)
                break
            a, b = choice
            if s in TRACE:
                log(f"    merge {code[anchor(clusters[a])]} ({stats[a][0] / P:.3f}) + {code[anchor(clusters[b])]} ({stats[b][0] / P:.3f})")
            keep = a if stats[a][0] >= stats[b][0] else b
            other = b if keep == a else a
            clusters[keep].extend(clusters.pop(other))
            for u in clusters[keep]:
                owner_c[u] = keep

        # remote components without access: into the region whose cells are nearest
        def nearest_cluster(units_set):
            """the cluster whose cells are nearest the units' cells: (cluster, km, unit there, unit of the set)"""
            idx_src = np.flatnonzero(np.isin(cunit, list(units_set)))
            best_ = None
            for c_, m in clusters.items():
                idx_c = np.flatnonzero(np.isin(cunit, m))
                d, k_ = cKDTree(cxyz[idx_c]).query(cxyz[idx_src])
                j = int(np.argmin(d))
                dm = float(d[j])
                if best_ is None or (dm, code[anchor(m)]) < best_[:2]:
                    best_ = (dm, code[anchor(m)], c_, int(cunit[idx_c[k_[j]]]), int(cunit[idx_src[j]]))
            return best_[2], float(chord_to_arc(best_[0])), best_[3], best_[4]
        aside_log = []
        for ci in aside:
            us = comp_list[ci]
            c_, dkm, ua, ub = nearest_cluster(set(us))
            clusters[c_].extend(us)
            for u in us:
                owner_c[u] = c_
            sea_links.append((ua, ub, dkm))  # recorded with the C1 grouping links (no movement)
            gmerge[ua].add(ub)
            gmerge[ub].add(ua)
            aside_log.append(f"{'+'.join(code[u] for u in us)} -> {code[anchor(clusters[c_])]} ({dkm:.0f} km)")

        # region attributes for the way-in check, and the check itself (merge into the sea-link neighbour)
        def build_regions():
            regs = sorted(clusters.values(), key=lambda m: (-float(upop[m].sum()), code[anchor(m)]))
            rof = {}
            for r, m in enumerate(regs):
                for u in m:
                    rof[u] = r
            return regs, rof
        way_log = []
        while True:
            regs, rof = build_regions()
            creg = np.array([rof[int(u)] for u in cunit], dtype=np.int64)
            has = [False] * len(regs)
            for (a, b) in list(pair_len_keys(nb_land)) + list(strait):
                if rof[a] != rof[b]:
                    has[rof[a]] = has[rof[b]] = True
            for a in apt_rows:
                u_ = lookup_unit(a["lat"], a["lon"])
                if u_ is not None and u_ in rof:
                    has[rof[u_]] = True
            for r in sea_rows:
                p = port_of(r)
                if p:
                    u_ = lookup_unit(p[1], p[0])
                    if u_ is not None and u_ in rof:
                        has[rof[u_]] = True
            for r, m in enumerate(regs):
                if any(foreign[u] for u in m):
                    has[r] = True
            for partner in list(crow["links"]) + list(crow["neighbors"]):
                nc = C[iso_idx[partner]]
                _, k_ = tree_all.query(xyz(nc["centroid"][1], nc["centroid"][0]))
                if partner in crow["links"] or not any(o == partner for u in U for o in foreign[u]):
                    has[creg[k_]] = True
            bad = [r for r in range(len(regs)) if not has[r]]
            if not bad or len(regs) == 1:
                break
            r = bad[0]
            m = regs[r]
            partners = sorted({(dkm, rof[ub] if ua in m else rof[ua]) for ua, ub, dkm in sea_links if (ua in m) != (ub in m)})
            if not partners:
                sys.exit(f"{s}: region {code[anchor(m)]} has no way in and no sea link")
            tgt = regs[partners[0][1]]
            ca, ct = owner_c[m[0]], owner_c[tgt[0]]
            clusters[ct].extend(clusters.pop(ca))
            for u in clusters[ct]:
                owner_c[u] = ct
            way_log.append(f"{code[anchor(m)]} -> {code[anchor(tgt)]}")
        for u in zero:
            owner_c[u] = owner_c[attach[u]]
        regs, rof = build_regions()
        for u in zero:
            rof[u] = rof[attach[u]]
            regs[rof[u]].append(u)
        creg = np.array([rof[int(u)] for u in cunit], dtype=np.int64)
        nR = len(regs)
        total_regions += nR
        # every region's units are connected by land (0), a strait (1), a C1 sea link (3) or, for a unit too small to
        # hold a cell, its attachment (2)
        unit_adj = [[code[a], code[b], 0] for a, b in pair_len_keys(nb_land)]
        unit_adj += [[code[a], code[b], 1] for a, b in strait]
        unit_adj += [[code[u], code[attach[u]], 2] for u in zero]
        unit_adj += [[code[a], code[b], 3] for a, b, _ in sea_links]
        for r, m in enumerate(regs):
            ms = set(m)
            dd = DSU(sorted(ms))
            for a_, b_, _k in unit_adj:
                ua_, ub_ = code_idx[a_], code_idx[b_]
                if ua_ in ms and ub_ in ms:
                    dd.union(ua_, ub_)
            if len({dd.find(u) for u in ms}) != 1:
                sys.exit(f"{s}: region {code[anchor([u for u in m if u in Uset])]} is not connected")

        # names
        names = []
        missing = []
        for m in regs:
            an = anchor([u for u in m if u in Uset])
            if len(m) == 1:
                nm = (cur_names.get(code[an]) or {}).get("name") or (recs[an]["name_en"] or recs[an]["name"] or "").strip()
            else:
                nm = (cur_names.get(code[an]) or {}).get("name")
                if not nm:
                    missing.append(f"{code[an]} [{recs[an]['name']}] = " + ", ".join(sorted(recs[w]["name"] for w in m)))
                    nm = "?" + (recs[an]["name"] or code[an])
            names.append(nm)
            used_names.add(code[an])
        if missing:
            log(f"  {s}: multi-unit regions without a curation name:\n    " + "\n    ".join(missing))
        if len(set(names)) != len(names):
            log(f"  {s}: duplicate region names {sorted(n for n in names if names.count(n) > 1)}")

        # attributes
        rpop = np.bincount(creg, weights=cpop, minlength=nR)
        rurb = np.bincount(creg, weights=URB[cells], minlength=nR)
        rarea = np.bincount(creg, weights=area_cells[cells], minlength=nR)
        reg_out = []
        for r, m in enumerate(regs):
            k_ = np.flatnonzero(creg == r)
            w = cpop[k_] if rpop[r] > 0 else area_cells[cells[k_]]
            v = (cxyz[k_] * w[:, None]).sum(axis=0)
            lat = math.degrees(math.atan2(v[2], math.hypot(v[0], v[1])))
            lon = math.degrees(math.atan2(v[1], v[0]))
            fc = cell_of(lat, lon)
            pos = np.searchsorted(cells, fc)
            if not (pos < len(cells) and cells[pos] == fc and creg[pos] == r):
                top = k_[int(np.argmax(cpop[k_]))]
                lat, lon = float(ROW_LAT[cells[top] // NX]), float(COL_LON[cells[top] % NX])
            an = anchor([u for u in m if u in Uset])
            reg_out.append({"id": code[an], "name": names[r], "units": sorted((code[u] for u in m), key=lambda c_: (-upop[code_idx[c_]], c_)),
                            "rawPop": float(rpop[r]), "rawUrban": float(rurb[r]), "rawArea": float(rarea[r]),
                            "rawLat": lat, "rawLon": lon, "capital": False, "airports": [], "ports": [], "places": []})

        def region_at(lat, lon, km=LOOKUP_KM):
            u_ = lookup_unit(lat, lon, km)
            if u_ is not None and u_ in rof:
                return rof[u_]
            return min(range(nR), key=lambda r: (gc_km(lat, lon, reg_out[r]["rawLat"], reg_out[r]["rawLon"]), r))
        reg_out[region_at(crow["capital"]["lat"], crow["capital"]["lon"])]["capital"] = True
        for a in apt_rows:
            reg_out[region_at(a["lat"], a["lon"])]["airports"].append(a["iata"])
        for r in sea_rows:
            p = port_of(r)
            if p:
                reg_out[region_at(p[1], p[0])]["ports"].append(r["key"])
        lost_places = 0
        for gid, la, lo in places[s]:
            k_ = lookup_cell(la, lo)
            if k_ is None:
                lost_places += 1
                continue
            reg_out[int(creg[k_])]["places"].append(gid)

        # internal adjacency: lenKm, kind and band people
        rpair = collections.defaultdict(float)
        for u in U:
            for v, L in nb_land[u].items():
                if u < v and rof[u] != rof[v]:
                    rpair[(min(rof[u], rof[v]), max(rof[u], rof[v]))] += L
        rstrait = {}
        for (a, b), dkm in strait.items():
            ra, rb = rof[a], rof[b]
            if ra != rb:
                key_ = (min(ra, rb), max(ra, rb))
                if key_ not in rpair:
                    rstrait.setdefault(key_, []).append((a, b))
        # boundary cells of each land pair
        nbr_r = np.full((4, len(cells)), -1, dtype=np.int64)
        reg_cell = np.full(NY * NX, -1, dtype=np.int64)
        reg_cell[cells] = creg
        for t, (dy, dx) in enumerate(((-1, 0), (1, 0), (0, -1), (0, 1))):
            yy, xx = np.clip(y + dy, 0, NY - 1), (x + dx) % NX
            nbr_r[t] = reg_cell[yy * NX + xx]
        del reg_cell
        cell_lat = ROW_LAT[cells // NX]
        bandkm = METHOD["BAND_KM"]
        dlat_b = bandkm / (R_KM * RAD)

        def band_people(r, bxyz, blat):
            sel = np.flatnonzero((creg == r) & (cell_lat >= blat.min() - dlat_b) & (cell_lat <= blat.max() + dlat_b))
            if not len(sel):
                return 0.0
            d, _ = cKDTree(bxyz).query(cxyz[sel], distance_upper_bound=bandkm)
            return float(cpop[sel][np.isfinite(d)].sum())

        adj_out = []
        for (ra, rb), L in sorted(rpair.items()):
            ka = np.flatnonzero((creg == ra) & np.any(nbr_r == rb, axis=0))
            kb = np.flatnonzero((creg == rb) & np.any(nbr_r == ra, axis=0))
            kk = np.concatenate([ka, kb])
            bx, bl = cxyz[kk], cell_lat[kk]
            adj_out.append([reg_out[ra]["id"], reg_out[rb]["id"], L, band_people(ra, bx, bl), band_people(rb, bx, bl), 0])
        for (ra, rb), prs in sorted(rstrait.items()):
            ka_l, kb_l = [], []
            for a, b in prs:
                ia, ib = coast_by_unit[a][0], coast_by_unit[b][0]
                ta, tb = cKDTree(cxyz[ia]), cKDTree(cxyz[ib])
                da, _ = tb.query(cxyz[ia], distance_upper_bound=METHOD["STRAIT_KM"])
                db, _ = ta.query(cxyz[ib], distance_upper_bound=METHOD["STRAIT_KM"])
                ka_l.append(ia[np.isfinite(da)])
                kb_l.append(ib[np.isfinite(db)])
            kk = np.concatenate(ka_l + kb_l)
            bx, bl = cxyz[kk], cell_lat[kk]
            adj_out.append([reg_out[ra]["id"], reg_out[rb]["id"], 0.0, band_people(ra, bx, bl), band_people(rb, bx, bl), 1])

        # border attachments per engine land neighbour
        borders_out = {}
        how = {}
        own_idx = unit_owner_idx  # unit (+1) -> engine country index + 1
        for nb in crow["neighbors"]:
            ni1 = iso_idx[nb] + 1
            km_r = np.zeros(nR)
            bcells = []
            for t, (dy, dx) in enumerate(((-1, 0), (1, 0), (0, -1), (0, 1))):
                yy, xx = np.clip(y + dy, 0, NY - 1), (x + dx) % NX
                nflat = yy * NX + xx
                hit = own_idx[ulab[nflat]] == ni1
                hit &= ulab[nflat] > 0
                if not hit.any():
                    continue
                elen = np.full(len(cells), EDGE_NS_KM) if dx else (EDGE_EW_KM[np.clip(np.minimum(y, y + dy), 0, NY - 2)])
                km_r += np.bincount(creg[hit], weights=elen[hit], minlength=nR)
                bcells.append(cxyz[hit])
                bcells.append(cell_xyz(nflat[hit]))
            if not bcells:
                nc = C[iso_idx[nb]]
                lat, lon = nc["centroid"][1], nc["centroid"][0]
                _, k_ = tree_all.query(xyz(lat, lon))
                borders_out[nb] = [[reg_out[int(creg[k_])]["id"], 1.0]]
                how[nb] = "nearest"
                continue
            bx = np.concatenate(bcells)
            bl = np.degrees(np.arcsin(np.clip(bx[:, 2] / R_KM, -1, 1)))
            tb = cKDTree(bx)
            w = []
            for r in range(nR):
                sel = np.flatnonzero((creg == r) & (cell_lat >= bl.min() - dlat_b) & (cell_lat <= bl.max() + dlat_b))
                near = 0.0
                if len(sel) and km_r[r] >= 0:
                    d, _ = tb.query(cxyz[sel], distance_upper_bound=bandkm)
                    near = float(cpop[sel][np.isfinite(d)].sum())
                wt = near + METHOD["BORDER_FLOOR_PER_KM"] * km_r[r]
                if wt > 0:
                    w.append([reg_out[r]["id"], wt])
            borders_out[nb] = w
            how[nb] = "raster"
        links_out = []
        for partner in crow["links"]:
            nc = C[iso_idx[partner]]
            _, k_ = tree_all.query(xyz(nc["centroid"][1], nc["centroid"][0]))
            links_out.append([reg_out[int(creg[k_])]["id"], partner])

        out_countries[s] = {
            "key": crow["key"], "regions": reg_out, "adj": adj_out, "borders": borders_out, "links": links_out,
            "seaLinks": [[code[a], code[b], d_] for a, b, d_ in sea_links],
            "excluded": sorted(set(excluded[s]) | set(dropped[s])), "unassigned": unassigned.get(s, 0.0),
            "unitAdj": sorted(unit_adj),
        }
        report[s] = {"units": len(kept[s]), "zeroCellUnits": [code[u] for u in zero], "target": target, "substantial": subst,
                     "kmin": kmin, "k": k, "stoppedByMaxShare": capped_at, "regions": nR, "components": ncomp,
                     "remote": {"+".join(code[u] for u in comp_list[ci]): info for ci, info in remote.items()},
                     "aside": aside_log, "wayIn": way_log, "pinned": sorted(code[u] for u in pinned), "c2": c2,
                     "seaLinks": len(sea_links), "strait": len(strait), "borderHow": how, "placesLost": lost_places,
                     "unassignedShare": unassigned.get(s, 0.0) / max(1.0, P + unassigned.get(s, 0.0))}
        log(f"{s} {crow['name'][:20]:20s} units {len(kept[s]):3d} comps {ncomp:3d} remote {len(remote)} pins {len(pinned):2d} "
            f"k {target}/{subst}/{kmin}{'' if capped_at is None else ' (35% cap)'} -> {nR:2d} regions: " +
            "; ".join(f"{r['name']} {r['rawPop'] / 1e6:.1f}M" for r in reg_out) + f"  ({time.time() - ts:.1f} s)")

    if total_regions > METHOD["MAX_REGIONS"]:
        sys.exit(f"{total_regions} regions, more than MAX_REGIONS {METHOD['MAX_REGIONS']}")
    unused = sorted(set(cur_names) - used_names)
    if unused:
        log(f"curation names not used as an anchor: {' '.join(unused)}")
    ne_files = []
    for ext in ("shp", "shx", "dbf", "prj", "cpg"):
        ne_files.append({"name": f"Natural Earth 10m admin-1 states and provinces v5.1.1 (.{ext})",
                         "url": f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/10m_cultural/ne_10m_admin_1_states_provinces.{ext}",
                         "licence": "public domain", "sha256": sha256(f"{NE_BASE}.{ext}")})
    sources = [{"name": "GHS-POP R2023A, epoch 2020, 30 arc-second WGS84 (European Commission, Joint Research Centre; Schiavina et al. 2023)",
                "url": "https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2020_GLOBE_R2023A_4326_30ss/V1-0/GHS_POP_E2020_GLOBE_R2023A_4326_30ss_V1_0.zip",
                "licence": "CC BY 4.0", "sha256": grid_head["zipSha256"]}] + ne_files
    # the inputs this file was built from: `node tools/regions/build.mjs --check` refuses a stale regions-geo.json
    inputs = {
        "tools/regions/grid.py": grid_head.get("script"),
        "tools/regions/build.py": sha256(os.path.abspath(__file__)),
        "tools/regions/curation.json": sha256(CURATION),
        "data/borders.json": sha256(os.path.join(ROOT, "data", "borders.json")),
        "data/raw/regions/base.json": sha256(os.path.join(OUT_DIR, "base.json")),
        "data/raw/cities15000.txt": sha256(os.path.join(RAW, "cities15000.txt")),
        "data/raw/countryInfo.txt": sha256(os.path.join(RAW, "countryInfo.txt")),
        "GHS-POP GeoTIFF": grid_head["sha256"],
    }
    doc = {"version": 1, "method": METHOD, "sources": sources, "inputs": inputs, "countries": out_countries,
           "report": report, "totalRegions": total_regions}
    with open(os.path.join(OUT_DIR, "regions-geo.json"), "w") as f:
        json.dump(doc, f)
    log(f"wrote data/raw/regions/regions-geo.json: {total_regions} regions in {len(split)} countries ({time.time() - t0:.0f} s)")


def pair_len_keys(nb_land):
    for u, d in nb_land.items():
        for v in d:
            if u < v:
                yield (u, v)


if __name__ == "__main__":
    main()
