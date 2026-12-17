"""Bake aerial imagery and Montréal public trees. See SOURCES.md for input files."""

import base64
import io
import json
import math
from pathlib import Path

import glymur
import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import map_coordinates

import lidar

# 2018, MTM zone 8. Read only the required resolution and extent.
mtm = Transformer.from_crs(4326, 2950, always_xy=True)


def aerial(step, size, stride, x0=0, z0=0):
    out = np.zeros((size, size, 3), dtype=np.uint8)
    line = (np.arange(size) + 0.5 - size / 2) * step
    reach = int(size * step * 2.5) + 200
    for sheet, west, top in [
        ("12_SE", 285216.8, 5053976.0),
        ("05_NE", 285173.4, 5040084.6),
    ]:
        src = glymur.Jp2k(f"MOS_18_31H{sheet}_20CM_F08.jp2")
        cx, cy = round((297931.66 + x0 - west) * 5), round((top - 5040993.65 + z0) * 5)
        left, up = (
            (cx - reach) // stride * stride,
            max(0, (cy - reach) // stride * stride),
        )
        if cy + reach <= 0:
            continue
        data = src[
            up : min(cy + reach, src.shape[0]) : stride, left : cx + reach : stride, :3
        ]
        for i in range(0, size, 64):
            x, z = np.meshgrid(line + x0, line[i : i + 64] + z0)
            u, v = mtm.transform(-73.5879016 + x / 78148, 45.5088387 - z / 111145)
            mask = (v >= 5040000) if sheet == "12_SE" else (v < 5040000)
            if not mask.any():
                continue
            coords = [
                ((top - v[mask]) * 5 - up) / stride - 0.5,
                ((u[mask] - west) * 5 - left) / stride - 0.5,
            ]
            for channel in range(3):
                out[i : i + 64, :, channel][mask] = map_coordinates(
                    data[:, :, channel], coords, order=1
                )
    if (out.max(axis=2) == 0).mean() > 0.003:
        raise ValueError("Missing orthophoto coverage")
    return Image.fromarray(out)


def trees():
    # City survey: DHP is trunk diameter in cm, not crown diameter.
    seen = set()
    for page in sorted(Path("trees").glob("*.json")):
        for row in json.loads(page.read_text())["result"]["records"]:
            if not row["Longitude"] or not row["Latitude"]:
                continue
            x = round((float(row["Longitude"]) + 73.5879016) * 78148)
            z = round((45.5088387 - float(row["Latitude"])) * 111145)
            if math.hypot(x, z) > 7950 or (x, z) in seen:
                continue
            seen.add((x, z))
            h = (
                lidar.height[3300 + z // 2, 3300 + x // 2]
                if max(abs(x), abs(z)) < 6600
                else 0
            )
            if not 4 < h < 29:
                h = 5 + math.sqrt(max(0, min(100, float(row["DHP"] or 15)))) * 1.17
            yield x, z, round(h)
    if not seen:
        raise ValueError("Missing public tree records")


def canopy(img):
    # Find dark, textured patches of greenery where the public inventory
    # misses private gardens. A flat grass field should stay open.
    rng = np.random.default_rng(514)
    rgb = np.asarray(img)
    row, col = rng.integers(6, 6138, (2, 890000))
    r, g, b = rgb[row, col].T.astype(np.int16)
    delta = abs(g - rgb[row - 3, col + 3, 1]) + abs(g - rgb[row + 3, col - 3, 1])
    x, z = np.round((np.array([col, row]) - 3072) * 1.1).astype(int)
    h = lidar.height[3300 + z // 2, 3300 + x // 2]
    keep = (
        (g > r + 4)
        & (g > b + 1)
        & (g < 130)
        & (delta > 12)
        & (h > 5)
        & (h < 30)
        & (x * x + z * z > 18**2)
    )
    return np.column_stack([x[keep], z[keep], np.rint(h[keep])])


def outer_canopy(region):
    # Where the fine imagery ends, identify tall green pixels on the coarser sheet.
    rgb = np.asarray(region)
    row, col = np.random.default_rng(514).integers(1, 4095, (2, 2550000))
    x, z = np.round((np.array([col, row]) + 0.5 - 2048) * 3.2).astype(int)
    r, g, b = rgb[row, col].T.astype(np.int16)
    h = lidar.height[3300 + z // 2, 3300 + x // 2]
    keep = (
        (np.maximum(abs(x), abs(z)) >= 3379)
        & (x * x + z * z < 7950**2)
        & (g > r + 4)
        & (g > b + 3)
        & (h > 5)
        & (h < 28)
    )
    return np.unique(np.column_stack([x[keep], z[keep], np.rint(h[keep])]), axis=0)


def facades():
    # Each row is one or two storeys. Quad corners are in the reference
    # image at the given width: upper left, lower left, lower right, upper right.
    atlas = Image.new("RGB", (512, 2048))

    def panel(row, name, width, quad):
        with Image.open(name) as src:
            coords = tuple(c * src.width / width for c in quad)
            rect = src.transform(
                (512, 256), Image.Transform.QUAD, coords, Image.Resampling.BICUBIC
            )
            atlas.paste(rect, (0, row * 256))

    panel(0, "Plateau.jpg", 1200, (765, 221, 763, 603, 853, 585, 855, 158))
    panel(1, "Plateau.jpg", 1200, (858, 160, 855, 573, 966, 546, 973, 77))
    panel(2, "Plateau.jpg", 1200, (979, 294, 971, 524, 1129, 483, 1130, 235))
    panel(3, "Plateau.jpg", 1200, (695, 289, 693, 592, 763, 570, 765, 231))
    panel(4, "Hotel-Dieu.jpg", 1389, (378, 163, 378, 191, 461, 189, 461, 162))
    panel(5, "Hotel-Dieu.jpg", 1389, (209, 137, 209, 162, 266, 161, 266, 136))
    panel(6, "Chapelle.jpg", 1200, (463, 469, 461, 554, 552, 552, 554, 465))
    panel(7, "Chapelle.jpg", 1200, (819, 398, 823, 520, 1032, 513, 1025, 390))
    return atlas


def jpeg(img):
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=87, optimize=True)
    return base64.b64encode(buf.getvalue()).decode()


with open("imagery.js", "w") as out:
    print(
        "// © Gouvernement du Québec, Ville de Montréal (CC BY 4.0). See SOURCES.md.\nconst imagery={",
        file=out,
    )
    print("facades:'" + jpeg(facades()) + "',", file=out)
    region = aerial(3.2, 4096, 16)
    print("region:'" + jpeg(region) + "',", file=out)
    city = aerial(1.1, 6144, 4)
    for name, x, z in [
        ("nw", 0, 0),
        ("ne", 3072, 0),
        ("sw", 0, 3072),
        ("se", 3072, 3072),
    ]:
        print(
            name + ":'" + jpeg(city.crop((x, z, x + 3072, z + 3072))) + "',", file=out
        )
    print("close:'" + jpeg(aerial(0.5, 3072, 2, 600, -330)) + "',", file=out)
    records = np.array(list(trees()), dtype="<i2")
    print(len(records), "public tree locations")
    records = np.vstack([records, canopy(city), outer_canopy(region)]).astype("<i2")
    x, z = records[:, :2].T.astype(float)
    sector = np.floor(np.arctan2(x, -z) * 36 / np.pi)
    records = records[np.lexsort((np.hypot(x, z), sector))]
    print(len(records), "total crowns")
    print("trees:'" + base64.b64encode(records).decode() + "'}", file=out)
