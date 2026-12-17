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


# June 2018, MTM zone 8. Offsets are the upper left of each source crop.
def crop(sheet, left, top, bottom):
    src = glymur.Jp2k(f"MOS_18_31H{sheet}_20CM_F08.jp2")
    return src[top:bottom:2, left : left + 26200 : 2, :3]


north = crop("12_SE", 50400, 51800, 70066)
south = crop("05_NE", 50600, 0, 8600)
mtm = Transformer.from_crs(4326, 2950, always_xy=True)


def aerial(size, step, x0, z0):
    out = np.empty((size, size, 3), dtype=np.uint8)
    line = (np.arange(size) + 0.5 - size / 2) * step
    for i in range(0, size, 64):
        x, z = np.meshgrid(x0 + line, z0 + line[i : i + 64])
        u, v = mtm.transform(-73.5879016 + x / 78148, 45.5088387 - z / 111145)
        for src, west, top, mask in [
            (north, 295296.8, 5043616.0, v >= 5040000),
            (south, 295293.4, 5040084.6, v < 5040000),
        ]:
            if not mask.any():
                continue
            coords = [(top - v[mask]) / 0.4 - 0.5, (u[mask] - west) / 0.4 - 0.5]
            for channel in range(3):
                out[i : i + 64, :, channel][mask] = map_coordinates(
                    src[:, :, channel], coords, order=1
                )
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
            if math.hypot(x, z) > 2650 or (x, z) in seen:
                continue
            seen.add((x, z))
            yield x, z, min(100, round(float(row["DHP"] or 15)))
    if not seen:
        raise ValueError("Missing public tree records")


def canopy(img):
    # Find dark, textured patches of greenery where the public inventory
    # misses private gardens. A flat grass field should stay open.
    rng = np.random.default_rng(514)
    rgb = np.asarray(img).astype(np.int16)
    row, col = rng.integers(6, 4090, (2, 240000))
    r, g, b = rgb[row, col].T
    delta = abs(g - rgb[row - 3, col + 3, 1]) + abs(g - rgb[row + 3, col - 3, 1])
    x, z = np.round((np.array([col, row]) - 2048) * 1.2).astype(int)
    keep = (
        (g > r + 5) & (g > b + 3) & (g < 105) & (delta > 28) & (x * x + z * z > 650**2)
    )
    return np.column_stack([x[keep], z[keep], rng.integers(18, 65, keep.sum())])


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
    img.save(buf, "JPEG", quality=92, optimize=True)
    return base64.b64encode(buf.getvalue()).decode()


with open("imagery.js", "w") as out:
    print(
        "// © Gouvernement du Québec, Ville de Montréal (CC BY 4.0). See SOURCES.md.\nconst imagery={",
        file=out,
    )
    print("facades:'" + jpeg(facades()) + "',", file=out)
    city = aerial(4096, 1.2, 0, 0)
    print("city:'" + jpeg(city) + "',", file=out)
    print("close:'" + jpeg(aerial(3072, 0.5, 600, -330)) + "',", file=out)
    records = np.array(list(trees()), dtype="<i2")
    print(len(records), "public tree locations")
    records = np.vstack([records, canopy(city)]).astype("<i2")
    print(len(records), "total crowns beyond the summit model")
    print("trees:'" + base64.b64encode(records).decode() + "'}", file=out)
