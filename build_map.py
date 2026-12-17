"""Bake the offline data. Run in a scratch directory containing the inputs in SOURCES.md."""

import base64
import io
import math
import random
import re

import numpy as np
import osmium as o
import shapely as shp
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates

lon0, lat0 = -73.5879016, 45.5088387


def xy(lon, lat):
    return (round((lon - lon0) * 78148), round((lat0 - lat) * 111145))


def tile(i, j):
    a = np.asarray(Image.open(f"{i}_{j}.png")).astype(float)
    return a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768


dem = gaussian_filter(
    np.block([[tile(i, j) for i in range(2419, 2424)] for j in range(2928, 2933)]), 0.64
)


def elev(x, z):
    a = (180 + lon0 + x / 78148) / 360 * 8192
    b = (1 - np.arcsinh(np.tan(np.radians(lat0 - z / 111145))) / np.pi) * 4096
    return map_coordinates(
        dem, [(b - 2928) * 256 - 0.5, (a - 2419) * 256 - 0.5], order=1, mode="nearest"
    )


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
        if not (45.43 < l.lat < 45.59 and -73.70 < l.lon < -73.48):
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

for t, points in ways():
    x, z = xy(*points[0])
    dist = math.hypot(x, z)
    if dist > 10400 or len(points) < 2:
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
        if level or dist < 850:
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
        if not h and 570 < x < 870 and -690 < z < -350:
            h = hospital.get(t.get("name"))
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
        if dist > 3200 and h < 21 and dist > 2000 + random.random() * 3000:
            continue
        if dist > 5100 and h < 40:
            continue
        if h < 4:
            continue
        poly = shp.Polygon(p).simplify(
            1 if h >= 50 else max(2, dist / 850), preserve_topology=False
        )
        if (
            poly.geom_type != "Polygon"
            or poly.area < max(32, (dist / 210) ** 2)
            or poly.area > 68000
        ):
            continue
        cx, cz = poly.centroid.coords[0]
        if (
            math.hypot(cx - 2830, cz + 5490) < 190
            or math.hypot(cx + 2260, cz - 1940) < 66
        ):
            continue
        if math.hypot(cx - 1687, cz - 1179) < 50 and h > 160:
            h = 163
        if math.hypot(cx - 1506, cz - 806) < 25 and h > 160:
            h = 188
        if h > 235:
            continue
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
        if math.hypot(pt.x, pt.y) < 3300:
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
print(len(data), "building and part records")
blocks = []
for poly, h, lo in data:
    coords = list(poly.exterior.coords)[:-1]
    blocks.extend([len(coords), h, lo])
    for a, b in coords:
        blocks.extend([round(a), round(b)])

# Project the skyline west across a one-metre grid. Store the height
# reached by the shadow, so each floor can test its own exposure.
roofs = Image.new("L", (4096, 4096))
roof_draw = ImageDraw.Draw(roofs)
for poly, h, lo in sorted(data, key=lambda row: row[1]):
    if h > lo:
        roof_draw.polygon(
            [(a + 2048, b + 2048) for a, b in poly.exterior.coords], fill=h
        )
shadow = np.asarray(roofs).T.copy().astype(np.float32)
for i in range(4094, -1, -1):
    shift = int(i % 3 == 0)
    shadow[i, shift:] = np.maximum(
        shadow[i, shift:], shadow[i + 1, : 4096 - shift] - 0.48
    )
shade = Image.fromarray(np.round(shadow.T).astype(np.uint8))

steps = np.arange(-160, 161)
grid = np.round(steps * (9 + 42 * (steps / 160) ** 2))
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

far = np.block([[tile(i, j) for i in range(148, 155)] for j in range(180, 187)])
angle = np.arange(4096) * math.tau / 4096
levels = []
for a, b in [(8000, 16000), (16000, 32000), (32000, 62000), (62000, 108000)]:
    r = np.arange(a, b, 180)[:, None]
    x = np.sin(angle) * r
    z = -np.cos(angle) * r
    u = (180 + lon0 + x / 78148) / 360 * 512
    v = (1 - np.arcsinh(np.tan(np.radians(lat0 - z / 111145))) / np.pi) * 256
    h = map_coordinates(
        far, [(v - 180) * 256 - 0.5, (u - 148) * 256 - 0.5], order=1, mode="nearest"
    )
    slopes = (h - 241 - r * r / (2 * 6371000)) / r
    levels.append(slopes.max(axis=0))
with open("ridges.js", "w") as f:
    print(
        "const ridgelines='"
        + base64.b64encode(np.round(np.array(levels) * 12000).astype("<i2")).decode()
        + "'",
        file=f,
    )
