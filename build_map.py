"""Bake the offline data. Run in a scratch directory containing the inputs in SOURCES.md."""

import base64
import io
import itertools
import math
import random
import re

import numpy as np
import osmium as o
import rasterio
import shapely as shp
from PIL import Image, ImageDraw
from rasterio.transform import from_origin
from rasterio.warp import reproject
from scipy.ndimage import gaussian_filter, map_coordinates

import lidar

lon0, lat0 = -73.5879016, 45.5088387


def xy(lon, lat):
    return (round((lon - lon0) * 78148), round((lat0 - lat) * 111145))


def tile(i, j):
    a = np.asarray(Image.open(f"{i}_{j}.png")).astype(float)
    return a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768


dem = gaussian_filter(
    np.block([[tile(i, j) for i in range(2419, 2424)] for j in range(2928, 2933)]), 0.64
)


far = np.block([[tile(i, j) for i in range(148, 155)] for j in range(180, 187)])


def elev(x, z):
    a = (180 + lon0 + x / 78148) / 360 * 8192
    b = (1 - np.arcsinh(np.tan(np.radians(lat0 - z / 111145))) / np.pi) * 4096
    local = lidar.sample(lidar.terrain, x, z)
    outside = map_coordinates(
        far, [(b / 16 - 180) * 256 - 0.5, (a / 16 - 148) * 256 - 0.5], order=1
    )
    return np.where(
        np.maximum(abs(x), abs(z)) > 8160,
        outside,
        np.where(
            local > -100,
            local,
            map_coordinates(
                dem,
                [(b - 2928) * 256 - 0.5, (a - 2419) * 256 - 0.5],
                order=1,
                mode="nearest",
            ),
        ),
    ) - (x * x + z * z) / (2 * 6371000)


def ways():
    fp = (
        o.FileProcessor("m.pbf")
        .with_locations()
        .with_filter(
            o.filter.KeyFilter(
                "building",
                "building:part",
                "highway",
                "natural",
                "water",
                "landuse",
                "man_made",
                "leisure",
                "tourism",
                "name",
            )
        )
    )
    for w in fp:
        if not w.is_way() or not len(w.nodes):
            continue
        l = w.nodes[0].location
        if not (45.29 < l.lat < 45.73 and -73.90 < l.lon < -73.28):
            continue
        tags = dict(w.tags)
        if not tags.keys() & {
            "building",
            "building:part",
            "natural",
            "water",
            "landuse",
            "leisure",
            "highway",
        }:
            continue
        if (
            "highway" in tags
            and tags["highway"] in ["footway", "steps", "path", "cycleway", "service"]
            and (abs(l.lat - 45.507) > 0.01 or abs(l.lon + 73.587) > 0.016)
        ):
            continue
        yield tags, [(p.lon, p.lat) for p in w.nodes]


def water_areas():
    for a in (
        o.FileProcessor("m.pbf")
        .with_areas()
        .with_filter(o.filter.EntityFilter(o.osm.AREA))
        .with_filter(o.filter.TagFilter(("natural", "water"), ("place", "island")))
    ):
        for ring in a.outer_rings():
            if len(ring) < 30:
                continue
            p = [(n.lon, n.lat) for n in ring]
            if not any(45.42 < y < 45.6 and -73.71 < x < -73.46 for x, y in p):
                continue
            if a.tags.get("natural") == "water" and not list(a.inner_rings(ring)):
                yield p


random.seed(514)


def encode(i, fmt="PNG", quality=93):
    buf = io.BytesIO()
    i.save(buf, fmt, quality=quality)
    return base64.b64encode(buf.getvalue()).decode()


# 4 m/pixel. R = building cover; G = vegetation; B = road hierarchy.
mask = Image.new("RGB", (4096, 4096), (26, 15, 0))
draw = ImageDraw.Draw(mask)


def pixels(p):
    return [(2048 + x / 4, 2048 + z / 4) for x, z in p]


# WorldCover: canopy, built-up land, water. Overlay distant streets in red.
cover = np.zeros((4096, 4096), dtype=np.uint8)
with rasterio.open("cover.tif") as src:
    reproject(
        rasterio.band(src, 1),
        cover,
        dst_crs="EPSG:4326",
        dst_transform=from_origin(
            lon0 - 24576 / 78148, lat0 + 24576 / 111145, 12 / 78148, 12 / 111145
        ),
    )
distant = Image.fromarray(
    np.stack(
        [
            np.where(cover == 50, 100, 0),
            np.where(cover == 10, 255, 0),
            np.where(cover == 80, 255, 0),
        ],
        axis=-1,
    ).astype("uint8")
)
regional = ImageDraw.Draw(distant)
outer_blocks = []
roads = []
houses = []
parts = []


def number(t, k):
    m = re.match(r"[0-9.]+", t.get(k, ""))
    return float(m[0]) if m else 0


# Estimate Hôtel-Dieu eaves from the storeys visible in the reference photos.
hospital = {
    "Pavillon Masson": 11,
    "Pavillon Jeanne-Mance": 27,
    "Pavillon Le Royer": 24,
    "Pavillon de Bullion": 26,
    "Pavillon Olier": 20,
    "Pavillon Vimont": 17,
    "Maison Générale des Religieuses Hospitalières de Saint-Joseph": 13,
}


def roof_height(poly):
    left, top, right, bottom = poly.bounds
    step = max(2, round(max(right - left, bottom - top) / 32))
    z, x = np.mgrid[
        int(top) + 1 : int(bottom) : step, int(left) + 1 : int(right) : step
    ]
    inside = shp.contains_xy(poly, x, z)
    values = lidar.height[3300 + z[inside] // 2, 3300 + x[inside] // 2]
    if len(values) < 4:
        return 0
    h = np.median(values)
    return round(h) if 3.5 <= h <= 230 else 0


def ridge(poly, h):
    # Only add a hip roof when the centre stands above both eaves.
    if not (
        5 <= h <= 21
        and 60 <= poly.area < 850
        and len(poly.exterior.coords) == 5
        and poly.equals(poly.convex_hull)
    ):
        return 0
    pts = np.array(poly.exterior.coords)[:4]
    if np.linalg.norm(pts[1] - pts[0]) < np.linalg.norm(pts[2] - pts[1]):
        pts = np.roll(pts, 1, axis=0)
    a, b, c, d = pts
    span = np.linalg.norm(a - d)
    if span < 6 or span > 22:
        return 0
    u = np.array([0.28, 0.5, 0.72])[:, None]
    v = np.array([0.16, 0.5, 0.84])[:, None, None]
    points = ((1 - u) * a + u * b) * (1 - v) + ((1 - u) * d + u * c) * v
    sides = lidar.sample(lidar.height, points[:, :, 0], points[:, :, 1])
    low, high = np.median(sides[[0, 2]]), np.median(sides[1])
    if (
        abs(high - h) > 5
        or low < 4
        or np.min(np.median(sides[1] - sides[[0, 2]], axis=1)) < 1.15
    ):
        return 0
    return round(min(span * 0.28, 5, (high - low) * 1.4))


measured = 0
for t, points in ways():
    x, z = xy(*points[0])
    dist = math.hypot(x, z)
    if dist > 23600 or len(points) < 2:
        continue
    if (
        dist > 8250
        and "highway" not in t
        and "building" not in t
        and "building:part" not in t
    ):
        continue
    p = [xy(*a) for a in points]
    if "highway" in t:
        k = t["highway"]
        level = (
            3
            if k in ("motorway", "trunk", "primary")
            else 2
            if k in ("secondary", "tertiary")
            else 1
            if k in ("residential", "unclassified", "living_street")
            else 0
        )
        if level and dist > 6500:
            regional.line(
                [(2048 + a / 12, 2048 + b / 12) for a, b in p],
                (150 + 35 * level, 0, 0),
                width=1 if level < 3 else 2,
            )
        if (level and dist < 8400) or dist < 850:
            roads.append((level, p))
    elif ("building" in t or "building:part" in t) and len(p) > 3:
        if t.get("location") == "underground" or t.get("building") in [
            "roof",
            "shed",
            "garage",
            "garages",
        ]:
            continue
        draw.polygon(pixels(p), fill=(random.randint(95, 245), 0, 0))
        h = number(t, "height") or number(t, "building:levels") * 3.25
        measured_here = False
        if t.get("name") == "Chalet du Mont-Royal":
            h = 10
        if not h and 570 < x < 870 and -690 < z < -350:
            h = hospital.get(t.get("name"))
        # OSM ways 1265509706/09: six flats tagged as 60 and 61 floors.
        if dist > 8050 and h > 160 and t.get("building:flats") == "6":
            h = 10
        if dist > 8050 and h < max(16, dist / 550):
            # One oriented envelope per distant footprint. Fit the sides
            # to the longest edge, excluding tiny outbuildings at this scale.
            if dist < 19000 and not number(t, "min_height"):
                dx, dz = max(
                    ((b[0] - a[0], b[1] - a[1]) for a, b in itertools.pairwise(p)),
                    key=lambda d: d[0] ** 2 + d[1] ** 2,
                )
                length = math.hypot(dx, dz)
                if length < 4:
                    continue
                c, s = dx / length, dz / length
                us = [a * c + b * s for a, b in p]
                vs = [b * c - a * s for a, b in p]
                width, depth = max(us) - min(us), max(vs) - min(vs)
                if (
                    width * depth >= max(45, (dist / 1200) ** 2)
                    and min(width, depth) >= 4
                ):
                    u, v = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
                    height = h or (
                        6 if t.get("building") in ("house", "detached") else 9
                    )
                    outer_blocks.append(
                        (
                            round(u * c - v * s),
                            round(v * c + u * s),
                            round(width),
                            round(depth),
                            round(height),
                            round(math.atan2(dz, dx) * 1000),
                        )
                    )
            continue
        poly = shp.Polygon(p)
        if not h and poly.area >= 24 and max(map(abs, poly.bounds)) < 6500:
            h = roof_height(poly)
            if h:
                measured_here = True
        if not h:
            h = {
                "apartments": 14,
                "commercial": 15,
                "office": 23,
                "church": 23,
                "hospital": 24,
                "school": 14,
                "house": 8,
            }.get(t.get("building"), 8 + (x * 17 + z * 7) % 5)
        if h < 4:
            continue
        poly = poly.simplify(
            0.8 if h >= 40 else min(1.85, max(0.8, dist / 3500)),
            preserve_topology=False,
        )
        if poly.geom_type != "Polygon" or poly.area < 24 or poly.area > 68000:
            continue
        cx, cz = poly.centroid.coords[0]
        if (
            math.hypot(cx - 2830, cz + 5490) < 190
            or math.hypot(cx + 2260, cz - 1940) < 66
        ):
            continue
        if (
            math.hypot(cx - 4411, cz + 586) < 40
            or math.hypot(cx + 2237, cz - 1883) < 50
        ):
            continue
        if math.hypot(cx - 1687, cz - 1179) < 50 and h > 160:
            h = 163
        if math.hypot(cx - 1506, cz - 806) < 25 and h > 160:
            h = 188 if "building:part" in t else 12
        if h > 235:
            continue
        measured += measured_here
        item = (poly, round(h), round(number(t, "min_height")))
        if "building:part" in t:
            parts.append(item)
        else:
            houses.append(item)
    elif (
        t.get("landuse") in ["forest", "grass", "cemetery", "recreation_ground"]
        or t.get("leisure") in ["park", "golf_course"]
        or t.get("natural") == "wood"
    ):
        draw.polygon(
            pixels(p),
            fill=(
                0,
                235
                if t.get("natural") == "wood" or t.get("landuse") == "forest"
                else 125,
                0,
            ),
        )
for lvl, p in sorted(roads):
    draw.line(pixels(p), (0, 0, [32, 86, 162, 255][lvl]), width=[1, 2, 3, 4][lvl])
# Sample street lighting along mapped carriageways, not alleys or paths.
lamps = set()
for level, path in roads:
    if not level or len(path) < 2:
        continue
    line = shp.LineString(path)
    for distance in range(10, int(line.length), 29 if level > 1 else 39):
        pt = line.interpolate(distance)
        if math.hypot(pt.x, pt.y) < 8000:
            lamps.add((round(pt.x), round(pt.y)))
# Derive the river from the DEM, add smaller inland water polygons.
for p in water_areas():
    draw.polygon(pixels([xy(*q) for q in p]), (0, 255, 255))
tree = shp.STRtree([q[0] for q in parts])
data = []
for poly, h, lo in houses:
    if h >= 18 and len(tree.query(poly, predicate="contains")):
        h = 10
    data.append((poly, h, lo))
data.extend(parts)
print(
    len(data),
    "building and part records;",
    measured,
    "records with LiDAR height estimates",
)


# Order records by sector to limit transient browser memory to a single batch.
def sector(item):
    x, z = item[0].centroid.coords[0]
    return int(math.hypot(x, z) / 800) * 72 + int(
        math.atan2(x, -z) % math.tau * 72 / math.tau
    )


blocks = []
for poly, h, lo in sorted(data, key=sector):
    coords = list(poly.exterior.coords)[:-1]
    rise = ridge(poly, h) if not lo and max(map(abs, poly.bounds)) < 5500 else 0
    blocks.extend([sector((poly, h, lo)), len(coords), h - rise // 2, lo, rise])
    for a, b in coords:
        blocks.extend([round(a), round(b)])

# Project the skyline west across a two-metre grid. Store the height
# reached by the shadow, so each floor can test its own exposure.
roofs = Image.new("L", (4096, 4096))
roof_draw = ImageDraw.Draw(roofs)
for poly, h, lo in sorted(data, key=lambda row: row[1]):
    if h > lo:
        roof_draw.polygon(
            [(a / 2 + 2048, b / 2 + 2048) for a, b in poly.exterior.coords], fill=h
        )
shadow = np.asarray(roofs).T.copy().astype(np.float32)
for i in range(4094, -1, -1):
    shift = int(i % 3 == 0)
    shadow[i, shift:] = np.maximum(
        shadow[i, shift:], shadow[i + 1, : 4096 - shift] - 0.96
    )
shade = Image.fromarray(np.round(shadow.T).astype(np.uint8))

steps = np.arange(-240, 241)
grid = np.round(steps * (5 + 29 * (steps / 240) ** 2))
outer = 8160 + np.arange(1, 97) * 165
grid = np.concatenate([-outer[::-1], grid, outer])
x, z = np.meshgrid(grid, grid)
with Image.open("belfast_sunset_puresky.jpg") as original:
    original.draft("RGB", (4096, 2048))
    sky = original.resize((8192, 4096), Image.Resampling.LANCZOS).crop(
        (0, 0, 8192, 2048)
    )

with open("map.js", "w") as out:
    print(
        "// © OpenStreetMap contributors (ODbL). See SOURCES.md.\nconst atlas={",
        file=out,
    )
    outer_blocks.sort(key=lambda b: math.atan2(b[0], -b[1]))
    print(len(outer_blocks), "outer building envelopes")
    print(
        "outer:'"
        + base64.b64encode(np.array(outer_blocks, dtype="<i2")).decode()
        + "',",
        file=out,
    )
    print("region:'" + encode(distant) + "',", file=out)
    print("surface:'" + encode(mask) + "',", file=out)
    print("shade:'" + encode(shade) + "',", file=out)
    print(
        "lamps:'"
        + base64.b64encode(np.array(sorted(lamps), dtype="<i2")).decode()
        + "',",
        file=out,
    )
    print(
        "walls:'" + base64.b64encode(np.array(blocks, dtype="<i2")).decode() + "',",
        file=out,
    )
    print(
        "terrain:'"
        + base64.b64encode(np.round(elev(x, z) * 10).astype("<i2")).decode()
        + "',",
        file=out,
    )
    print("sky:'" + encode(sky, "JPEG", 93) + "'}", file=out)

angle = np.arange(4096) * math.tau / 4096
levels = []
for a, b in [(24000, 28000), (28000, 32000), (32000, 62000), (62000, 108000)]:
    r = np.arange(a, b, 180)[:, None]
    x = np.sin(angle) * r
    z = -np.cos(angle) * r
    u = (180 + lon0 + x / 78148) / 360 * 512
    v = (1 - np.arcsinh(np.tan(np.radians(lat0 - z / 111145))) / np.pi) * 256
    h = map_coordinates(
        far, [(v - 180) * 256 - 0.5, (u - 148) * 256 - 0.5], order=1, mode="nearest"
    )
    slopes = (h - 244 - r * r / (2 * 6371000)) / r
    levels.append(slopes.max(axis=0))
with open("ridges.js", "w") as f:
    print(
        "const ridgelines='"
        + base64.b64encode(np.round(np.array(levels) * 12000).astype("<i2")).decode()
        + "'",
        file=f,
    )
