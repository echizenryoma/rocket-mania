#!/usr/bin/env python3
"""Deterministic asset reconstruction for the Rocket Mania HTML5 port.

Merges PopCap dual-channel images (RGB color + grayscale _name mask) into
32-bit RGBA PNGs, builds recolored fuse sheets, and prepares additive glows.
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / "source" / "images"
OUT = ROOT / "target" / "rocket-mania" / "assets" / "images"
OUT.mkdir(parents=True, exist_ok=True)


def load_rgba(path: Path) -> Image.Image:
    return Image.open(path).convert("RGBA")


def color_source(name: str) -> Path | None:
    for ext in (".jpg", ".png", ".gif"):
        p = SRC / f"{name}{ext}"
        if p.exists():
            return p
    return None


def compose(name: str, notes: list[str]) -> bool:
    src = color_source(name)
    mask_path = color_source("_" + name)
    if not src and not mask_path:
        return False
    if src:
        img = load_rgba(src)
    else:
        # Mask-only glyph sheets and flame use a white base for runtime tinting.
        with Image.open(mask_path) as mask:
            img = Image.new("RGBA", mask.size, "white")
    if mask_path:
        with Image.open(mask_path) as mask:
            if mask.size != img.size:
                raise ValueError(f"Mask dimensions differ for {name}")
            img.putalpha(mask.convert("L"))
        base = src.name if src else "white"
        notes.append(f"{name}: {base} + {mask_path.name} -> RGBA")
    else:
        notes.append(f"{name}: {src.name} (no mask)")
    img.save(OUT / f"{name}.png")
    return True


def luminance(img: Image.Image) -> Image.Image:
    return img.convert("RGB").convert("L")


def tint_pipes(notes: list[str]) -> None:
    color = load_rgba(SRC / "pipes.gif")
    mask = Image.open(SRC / "_pipes.gif").convert("L")
    color.putalpha(mask)
    base = OUT / "pipes_blue.png"
    color.save(base)

    lum = luminance(color)
    # Lift mid-tones so tinted rope keeps its 3D shading.
    curve = lum.point(lambda v: max(0, min(255, int((v / 255.0) ** 0.82 * 255))))
    tints = {
        "white": (255, 252, 244),
        "green": (72, 236, 72),
        "orange": (255, 146, 34),
        "red": (246, 48, 42),
        "gold": (255, 216, 74),
        "shadow": (36, 96, 72),
    }
    for label, (r, g, b) in tints.items():
        out = Image.new("RGBA", color.size)
        px = out.load()
        lp = curve.load()
        mp = mask.load()
        for y in range(color.height):
            for x in range(color.width):
                a = mp[x, y]
                if not a:
                    continue
                v = lp[x, y] / 255.0
                # Keep highlights bright and shadows saturated.
                k = 0.50 + 0.62 * v
                px[x, y] = (
                    min(255, int(r * k)),
                    min(255, int(g * k)),
                    min(255, int(b * k)),
                    a,
                )
        out.save(OUT / f"pipes_{label}.png")
    notes.append("pipes: 6 tinted RGBA sheets (white/green/orange/red/gold/shadow)")


def glowify(name: str, tint: tuple[int, int, int] | None = None, gamma: float = 0.75,
            notes: list[str] | None = None) -> None:
    img = load_rgba(SRC / name)
    rgb = img.convert("RGB")
    a = rgb.convert("L").point(lambda v: min(255, int((v / 255.0) ** gamma * 255)))
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    if tint is None:
        out.paste(rgb, (0, 0))
    else:
        solid = Image.new("RGBA", img.size, tint + (255,))
        out.paste(solid, (0, 0))
    out.putalpha(a)
    stem = Path(name).stem
    out.save(OUT / f"{stem}_glow.png")
    if notes is not None:
        notes.append(f"{stem}_glow.png: luminance -> alpha")


def flame_strip(notes: list[str]) -> None:
    img = load_rgba(SRC / "matchflame.png")
    rgb = img.convert("RGB")
    a = rgb.convert("L").point(lambda v: min(255, int((v / 255.0) ** 0.55 * 255)))
    img.putalpha(a)
    img.save(OUT / "matchflame.png")
    notes.append("matchflame.png: black-key -> soft alpha (10 frames x 50x60)")


def main() -> None:
    notes: list[str] = []
    bases = {p.stem.removeprefix("_") for p in SRC.iterdir()
             if p.suffix.lower() in {".png", ".jpg", ".gif"}}
    for name in sorted(bases):
        if not compose(name, notes):
            raise FileNotFoundError(name)

    # Original glyph rectangles and spacing accompany the bitmap font sheets.
    fonts = OUT.parent / "fonts"
    fonts.mkdir(exist_ok=True)
    for metrics in sorted((SRC.parent / "data").glob("*.txt")):
        if metrics.stem == "levelfont" or b"LayerSetImage " in metrics.read_bytes():
            shutil.copyfile(metrics, fonts / metrics.name)

    # Glow / additive sprites whose source has a black background.
    for name, tint, gamma in [
        ("match-glow.jpg", (255, 244, 210), 0.6),
        ("rocket-glow.jpg", (255, 236, 180), 0.6),
        ("explosion-strip.gif", (255, 180, 80), 0.8),
        ("sparkle.gif", (255, 250, 220), 0.7),
        ("fireworksnova1.gif", None, 0.7),
        ("fireworksrotate1.gif", None, 0.7),
        ("dust.jpg", (190, 200, 180), 1.0),
    ]:
        if (SRC / name).exists():
            glowify(name, tint, gamma, notes)
    flame_strip(notes)
    tint_pipes(notes)

    # Clean Windows file names for the web build.
    manifest = []
    for p in sorted(OUT.glob("*.png")):
        with Image.open(p) as im:
            manifest.append({"name": p.name, "w": im.width, "h": im.height})
    (OUT.parent / "images_manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8"
    )
    (OUT.parent / "ASSET_BUILD_NOTES.txt").write_text("\n".join(notes), encoding="utf-8")
    # Windows uses a junction. A plain Git checkout has two tracked directories.
    runtime = OUT.parent.parent / "web/assets"
    if runtime.is_dir() and not runtime.samefile(OUT.parent):
        for path in [*OUT.glob("*.png"), *fonts.glob("*.txt"),
                     OUT.parent / "images_manifest.json", OUT.parent / "ASSET_BUILD_NOTES.txt"]:
            dest = runtime / path.relative_to(OUT.parent)
            dest.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(path, dest)
    print(f"built {len(manifest)} images -> {OUT}")
    print("\n".join(notes[-12:]))


if __name__ == "__main__":
    main()
