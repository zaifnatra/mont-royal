"""Bake the north-up atlas background from the existing OSM/WorldCover masks.

Run before build_web.py. Requires Pillow and NumPy, already used by build_map.py.
Projection: x east, z south, metres from the Mount Royal cross.
"""

import base64
import io
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
BOUNDS = (-5300, -6200, 5700, 4800)  # Keep in sync with atlas-ui.js.
SIZE = 1600


def mask_at_extent(encoded, metres_per_pixel):
    with Image.open(io.BytesIO(base64.b64decode(encoded))) as image:
        extent = tuple(2048 + coord / metres_per_pixel for coord in BOUNDS)
        return np.asarray(
            image.convert("RGB").transform(
                (SIZE, SIZE),
                Image.Transform.EXTENT,
                extent,
                Image.Resampling.BILINEAR,
            )
        )


def main():
    masks = {}
    with (ROOT / "map.js").open("rb") as source:
        for line in source:
            for name, scale in ((b"region", 12), (b"surface", 4)):
                if line.startswith(name + b":'"):
                    masks[name] = mask_at_extent(line.split(b"'", 2)[1], scale)
            if len(masks) == 2:
                break

    region, surface = masks[b"region"], masks[b"surface"]
    colour = np.zeros((SIZE, SIZE, 3), dtype=np.float32) + (19, 30, 44)

    def tint(strength, rgb):
        nonlocal colour
        alpha = (strength / 255)[..., None]
        colour = colour * (1 - alpha) + np.asarray(rgb) * alpha

    tint(np.maximum(region[:, :, 1] * 0.44, surface[:, :, 1] * 0.73), (36, 72, 65))
    tint(surface[:, :, 0] * 0.21, (55, 67, 81))
    tint(region[:, :, 2], (11, 22, 37))
    road = np.where(region[:, :, 2] > 130, 0, surface[:, :, 2])
    tint(road, (114, 126, 141))
    assert np.count_nonzero(road > 40) > SIZE * SIZE / 30, "Street mask is missing"
    Image.fromarray(colour.astype("uint8")).save(
        ROOT / "streets.webp", quality=86, method=6
    )


if __name__ == "__main__":
    main()
