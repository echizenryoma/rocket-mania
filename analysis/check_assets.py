"""Verify the PNG library, runtime paths, and original image/mask coverage."""
import json
import re
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[1]
assets = root / "assets"
runtime = root / "web/assets"
source = root.parent.parent / "source"
config = (root / "web/src/config.js").read_text(encoding="utf-8")
preload = set(re.findall(r'"([^"]+)"', config.split("IMAGES: [", 1)[1].split("],", 1)[0]))
rows = json.loads((assets / "images_manifest.json").read_text(encoding="utf-8"))
sizes = {Path(row["name"]).stem: (row["w"], row["h"]) for row in rows}


def require(ok, message):
    if not ok:
        raise SystemExit(message)


require(len(rows) == len(sizes), "Duplicate PNG names in manifest")
require(preload <= sizes.keys(), f"Missing preloads: {preload - sizes.keys()}")
for folder in (assets, runtime):
    names = {p.stem for p in (folder / "images").glob("*.png")}
    require(names == sizes.keys(), f"{folder}: unexpected or missing PNGs {names ^ sizes.keys()}")
    for name, size in sizes.items():
        path = folder / "images" / (name + ".png")
        with Image.open(path) as image:
            require(image.size == size, f"Wrong dimensions: {path}")
            image.verify()
    if not folder.samefile(assets):
        for original in [assets / "images_manifest.json", *assets.glob("images/*.png"),
                         *assets.glob("fonts/*.txt")]:
            copy = runtime / original.relative_to(assets)
            require(copy.read_bytes() == original.read_bytes(), f"Stale web copy: {copy}")

print(f"{len(sizes)} PNGs verified, {len(preload)} startup images")
if (source / "images").is_dir():
    inputs = [p for p in (source / "images").iterdir() if p.suffix.lower() in {".jpg", ".png", ".gif"}]
    bases = {p.stem.removeprefix("_") for p in inputs}
    require(bases <= sizes.keys(), f"Missing original sheets: {bases - sizes.keys()}")
    for path in inputs:
        name = path.stem.removeprefix("_")
        with Image.open(path) as original, Image.open(assets / "images" / (name + ".png")) as sheet:
            require(original.size == sheet.size, f"Size mismatch: {path.name}")
            if path.stem.startswith("_"):
                require(original.convert("L").tobytes() == sheet.getchannel("A").tobytes(),
                        f"Mask mismatch: {path.name}")
            else:
                require(original.convert("RGB").tobytes() == sheet.convert("RGB").tobytes(),
                        f"RGB mismatch: {path.name}")
    print(f"{len(inputs)} original inputs verified, {len(bases)} base sheets, {len(sizes)-len(bases)} derivatives")
    for metrics in (source / "data").glob("*.txt"):
        require(metrics.read_bytes() == (assets / "fonts" / metrics.name).read_bytes(),
                f"Font data mismatch: {metrics.name}")
