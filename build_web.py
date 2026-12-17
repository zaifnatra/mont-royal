"""Prepare the static site with separately cached textures. Requires Pillow."""

import base64
import hashlib
import io
import re
import shutil
from pathlib import Path

from PIL import Image

root = Path(__file__).parent
out = root / "dist"
assets = out / "assets"
assets.mkdir(parents=True, exist_ok=True)


def external(match):
    name, encoded = match.groups()
    raw = base64.b64decode(encoded)
    if not raw.startswith((b"\xff\xd8", b"\x89PNG")):
        return match[0]
    ext = "png"
    if raw.startswith(b"\xff\xd8"):
        img = Image.open(io.BytesIO(raw))
        if name == "sky":
            img.thumbnail((4096, 1024), Image.Resampling.LANCZOS)
        elif name not in ("close", "facades"):
            img.thumbnail((2048, 2048), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=85 if name in ("close", "facades") else 74)
        raw = buf.getvalue()
        ext = "webp"
    path = assets / f"{name}-{hashlib.sha256(raw).hexdigest()[:12]}.{ext}"
    path.write_bytes(raw)
    url = path.relative_to(out).as_posix()
    # Three RGBA 4096² masks take ~256 MiB with mipmaps. Keep the building
    # geometry and aerial photos intact on phones; downsample just the masks.
    if ext == "png":
        mask = Image.open(io.BytesIO(raw))
        if mask.width == 4096:
            small = mask.resize((2048, 2048), Image.Resampling.BOX)
            buf = io.BytesIO()
            small.save(buf, "WEBP", lossless=True, method=4)
            data = buf.getvalue()
            mobile = assets / f"{name}-{hashlib.sha256(data).hexdigest()[:12]}.webp"
            mobile.write_bytes(data)
            return f"{name}:Math.min(screen.width,screen.height)<768?'{mobile.relative_to(out).as_posix()}':'{url}'"
    return f"{name}:'{url}'"


for f in ("map.js", "imagery.js"):
    (out / f).write_text(
        re.sub(r"([a-z]+):'([a-zA-Z0-9+/=]+)'", external, (root / f).read_text())
    )
for f in [
    "index.html",
    "style.css",
    "lobby.js",
    "app.js",
    "skyline.js",
    "walk.js",
    "traffic.js",
    "atlas-ui.js",
    "atlas-ui.css",
    "streets.webp",
    "tour.js",
    "tour.css",
    "radio.js",
    "three.min.js",
    "ridges.js",
    "SOURCES.md",
    "THREE-LICENSE.txt",
    "sign.txt",
    "dmsans-license.txt",
    "dmserifdisplay-license.txt",
    "Sans.ttf",
    "Display.ttf",
    "sign.ttf",
    "vercel.json",
]:
    shutil.copyfile(root / f, out / f)
shutil.copytree(root / "photos", out / "photos", dirs_exist_ok=True)
