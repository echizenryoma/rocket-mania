#!/usr/bin/env python3
"""Asset usage audit: which ported images/audio are actually referenced by game code.

For every file under assets/images and assets/audio, decide whether the web/src
code references it. Handles both literal names ("help1") and dynamic concatenation
("help" + i, "outofhole0" + n, "rocket" + nn, ...). Outputs a USED / UNUSED table
so the port can be completed ("use every asset").

Usage:  python analysis/audit_asset_usage.py
"""
from __future__ import annotations

import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
SRC = REPO / "target" / "rocket-mania" / "web" / "src"
IMAGES = REPO / "target" / "rocket-mania" / "assets" / "images"
AUDIO = REPO / "target" / "rocket-mania" / "assets" / "audio"

# Dynamic name builders seen in the code. If any of these base strings appear,
# images matching the pattern are considered reachable.
DYNAMIC_BASES = {
    "help": ["help0", "help1", "help2", "help3", "help4", "help5", "help6", "help7", "help8"],
    "outofhole0": ["outofhole01", "outofhole02", "outofhole03", "outofhole04", "outofhole05", "outofhole06"],
    "chest": ["chest0", "chest1", "chest2", "chest3", "chest4"],
    "rocket": ["rocket01", "rocket02", "rocket03", "rocket04", "rocket05", "rocket06",
               "rocket07", "rocket08", "rocket09", "rocket10"],
    "gem": ["gem01", "gem02", "gem03", "gem04", "gem05"],
    "lantern": ["lanternon", "lanterndim", "lanternoff", "lanternfrozen"],
    "pipes_": ["pipes_white", "pipes_green", "pipes_orange", "pipes_red", "pipes_gold", "pipes_shadow"],
    "coin": ["coinbronze", "coinsilver", "coingold", "coinplatinum", "coinglow"],
    "ting": ["ting2", "ting4", "ting6", "ting8"],
    "firework": ["firework1", "firework2", "firework3", "firework4", "firework5", "firework6"],
    "volley": ["volley1", "volley2", "volley3", "volley4", "volley5"],
    "crowd": ["crowd1", "crowd2", "crowd3"],
    "ooh": ["ooh04c", "ooh05", "ooh07b", "ooh08b", "ooh11", "ooh1", "ooh2"],
    "gem": ["gem1", "gem2", "gem3", "gem4"],
}


def read_src() -> str:
    blob = []
    for f in sorted(SRC.glob("*.js")):
        blob.append(f.read_text(encoding="utf-8", errors="replace"))
    return "\n".join(blob)


def image_used(stem: str, src: str) -> str:
    # 1. literal reference
    if re.search(r'["\']' + re.escape(stem) + r'["\']', src):
        return "literal"
    # 2. dynamic base that could produce this stem
    for base, members in DYNAMIC_BASES.items():
        if stem in members:
            # is the base builder present in code?
            if re.search(r'["\']' + re.escape(base.rstrip("0123456789")) + r'["\']\s*\+', src) or \
               ('"' + base.rstrip("0123456789") + '" +') in src or \
               ("'" + base.rstrip("0123456789") + "' +") in src:
                return f"dynamic({base}+)"
    return "UNUSED"


def audio_key_used(key: str, src: str, sound_map_values: set) -> str:
    # audio keys are reached via SOUND_MAP alias -> fileFor(alias). Check alias usage.
    return "see SOUND_MAP"


def main() -> int:
    src = read_src()

    print("== IMAGE usage audit ==")
    unused_imgs = []
    used_count = 0
    for f in sorted(IMAGES.glob("*.png")):
        stem = f.stem
        status = image_used(stem, src)
        if status == "UNUSED":
            unused_imgs.append(stem)
        else:
            used_count += 1
    total = len(list(IMAGES.glob("*.png")))
    print(f"  {used_count}/{total} images referenced; {len(unused_imgs)} UNUSED:")
    for s in unused_imgs:
        print(f"    - {s}.png")

    print("\n== AUDIO: SOUND_MAP aliases vs code triggers ==")
    # Extract SOUND_MAP alias -> key from config.js
    cfg = (SRC / "config.js").read_text(encoding="utf-8", errors="replace")
    m = re.search(r"SOUND_MAP:\s*\{(.*?)\n\s*\},", cfg, re.S)
    aliases = {}
    if m:
        for am in re.finditer(r'(\w+):\s*"([^"]+)"', m.group(1)):
            aliases[am.group(1)] = am.group(2)
    # manifest keys
    manifest = json.loads((AUDIO / "audio_manifest.json").read_text(encoding="utf-8"))
    manifest_keys = set(manifest.keys())
    mapped_values = set(aliases.values())
    unmapped = sorted(manifest_keys - mapped_values - {"bgm_game","bgm_menu","bgm_levelup","bgm_gameover"})
    print(f"  SOUND_MAP aliases: {len(aliases)}; manifest keys: {len(manifest_keys)}")
    print(f"  manifest keys NOT referenced by any SOUND_MAP alias: {unmapped or '(none)'}")

    # which aliases are never triggered in code (literal or dynamic)
    dead_aliases = []
    for alias in aliases:
        # literal sfx("alias") / play("alias")
        if re.search(r'(sfx|play)\(\s*["\']' + re.escape(alias) + r'["\']', src):
            continue
        # dynamic: base + something, where alias starts with the base
        found = False
        for base in ("firework", "crowd", "ooh", "ting", "gem", "volley", "voice", "coin", "ice"):
            if alias.startswith(base) and re.search(r'["\']' + re.escape(base) + r'["\']\s*\+', src):
                found = True
                break
        if not found:
            dead_aliases.append(alias)
    print(f"  SOUND_MAP aliases with NO code trigger: {dead_aliases or '(none)'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
