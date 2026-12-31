#!/usr/bin/env python3
"""Check which image-asset names the original RocketMania.RWG binary references.

Extracts printable ASCII + UTF-16LE strings from the PE and reports, for each
candidate asset stem, whether it appears (and in which encoding). This is the
evidence for "does the original actually use this image," used to decide which
ported-but-unused images to wire up vs. document as deliberate substitutions.

Ghidra full auto-analysis exceeded its startup deadline (provider_timeout), so
this offline byte scan stands in for a decompiler string cross-reference.

Usage: python analysis/scan_binary_asset_refs.py
"""
from __future__ import annotations

import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
BIN = REPO / "source" / "RocketMania.RWG"

# The 44 ported-but-unused stems from audit_asset_usage.py, plus a few controls
# that ARE used (to validate the scan finds known-good names).
CANDIDATES = [
    # controls (known used in original)
    "rocket01", "coinbronze", "lanternon", "nightsky", "matchflame", "talkinghead",
    # font atlases
    "Arial10", "Arial10Bold", "Arial8", "Arial8Bold", "ArialBlack10",
    "DomoAregato11Bold", "DomoAregato14Bold", "DomoAregato22Bold", "DomoAregato36Bold",
    "MyriadCondensedWeb11", "ShowcardGothic22", "Verdana12Bold", "Verdana18Bold",
    "garamondfonttinyX", "fontbig", "fontsmall",
    # particle/effect bases
    "dust", "flame", "sparkle", "match-glow", "rocket-glow",
    "explosion-strip", "fireworksnova1", "fireworksrotate1",
    # UI elements
    "cursor_dragging", "cursor_hand", "cursor_pointer", "cursor_text",
    "optionpress", "optionroll", "pausepress", "pauseroll", "quitpress", "quitroll",
    "register", "matchesleft", "popupbubble", "waitbar",
    "bigpinkstar", "smallpinkstar", "tile", "pipes", "pipes_blue",
]


def extract_strings(data: bytes, min_len: int = 4):
    ascii_strings = set(m.group().decode("ascii", "ignore").lower()
                        for m in re.finditer(rb"[\x20-\x7e]{%d,}" % min_len, data))
    # utf-16le: runs of (char, 0x00)
    utf16 = set()
    for m in re.finditer(rb"(?:[\x20-\x7e]\x00){%d,}" % min_len, data):
        try:
            utf16.add(m.group().decode("utf-16le").lower())
        except Exception:
            pass
    return ascii_strings, utf16


def main() -> int:
    data = BIN.read_bytes()
    print(f"binary: {BIN}  ({len(data):,} bytes)")
    ascii_s, utf16_s = extract_strings(data)
    print(f"strings extracted: {len(ascii_s)} ascii, {len(utf16_s)} utf-16le\n")

    print(f"{'stem':28} {'ascii':6} {'utf16':6}  verdict")
    print("-" * 60)
    referenced, absent = [], []
    for stem in CANDIDATES:
        s = stem.lower()
        a = s in ascii_s
        u = s in utf16_s
        # also substring hit (name may be embedded with extension/prefix)
        a_sub = any(s in x for x in ascii_s) if not a else True
        u_sub = any(s in x for x in utf16_s) if not u else True
        hit = a or u or a_sub or u_sub
        verdict = "REFERENCED" if hit else "not found"
        (referenced if hit else absent).append(stem)
        flag = "" if (a or u) else (" (substr)" if hit else "")
        print(f"{stem:28} {'Y' if (a or a_sub) else '-':6} {'Y' if (u or u_sub) else '-':6}  {verdict}{flag}")

    print(f"\nREFERENCED: {len(referenced)}   NOT FOUND: {len(absent)}")
    print("NOT FOUND:", ", ".join(absent) if absent else "(none)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())