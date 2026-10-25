#!/usr/bin/env python3
"""Regression check: fuse-sprite frame columns must match the connection masks.

The original port used `FRAME_COL = [0, 3, 2, 1]`, which is the order produced by a
counter-clockwise numpy rotation. The image sheet is laid out clockwise: corner
NE(col0) -> ES(col1) -> SW(col2) -> NW(col3). The wrong order made odd rotations of
corners/tees draw 180 degrees away from their logical openings, so a visually
connected green/orange junction did not fire.

Run with the legacy mapping to reproduce the bug:
    python check_pipe_alignment.py --frame-col 0,3,2,1

Run with the current mapping (default) to prove the fix:
    python check_pipe_alignment.py
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent.parent / "source" / "images" / "_pipes.gif"
BOARD_JS = ROOT / "web" / "src" / "board.js"

ROWS = {"straight": 0, "corner": 1, "tee": 2, "cross": 3}
BASE = {"straight": 1 | 4, "corner": 1 | 2, "tee": 2 | 4 | 8, "cross": 1 | 2 | 4 | 8}
EDGES = {
    "N": (slice(0, 4), slice(0, 42)),
    "E": (slice(0, 42), slice(38, 42)),
    "S": (slice(38, 42), slice(0, 42)),
    "W": (slice(0, 42), slice(0, 4)),
}
BIT = {"N": 1, "E": 2, "S": 4, "W": 8}


def rot_mask(mask: int, rot: int) -> int:
    """Rotate a 4-bit opening mask clockwise `rot` times."""
    for _ in range(rot % 4):
        n = 0
        if mask & 1:
            n |= 2
        if mask & 2:
            n |= 4
        if mask & 4:
            n |= 8
        if mask & 8:
            n |= 1
        mask = n
    return mask


def art_edges(cell: np.ndarray) -> int:
    mask = 0
    for name, sl in EDGES.items():
        if (cell[sl] > 40).sum() > 5:
            mask |= BIT[name]
    return mask


def parse_frame_col() -> list[int]:
    text = BOARD_JS.read_text(encoding="utf-8")
    m = re.search(r"const FRAME_COL = \[([0-9,\s]+)\];", text)
    if not m:
        raise SystemExit("FRAME_COL not found in board.js")
    return [int(x) for x in m.group(1).split(",")]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--frame-col", default=None, help="Override frame columns, e.g. 0,3,2,1")
    args = ap.parse_args()
    frame = [int(x) for x in args.frame_col.split(",")] if args.frame_col else parse_frame_col()

    sheet = np.array(Image.open(SOURCE).convert("L"))
    failures = []
    print(f"FRAME_COL = {frame}")
    print(f"{'type':9} {'rot':3} {'frame':5} {'model':5} {'art':5} result")
    for typ, base in BASE.items():
        for rot in range(4):
            col = frame[rot]
            cell = sheet[ROWS[typ] * 42:(ROWS[typ] + 1) * 42, col * 42:(col + 1) * 42]
            model = rot_mask(base, rot)
            art = art_edges(cell)
            ok = model == art
            print(f"{typ:9} {rot:3d} {col:5d} {model:5d} {art:5d} {'PASS' if ok else 'FAIL'}")
            if not ok:
                failures.append((typ, rot, col, model, art))
    print()
    if failures:
        print(f"FAIL: {len(failures)} sprite frames do not match their logical masks")
        return 1
    print("PASS: every sprite frame matches its rotated connection mask")
    return 0


if __name__ == "__main__":
    sys.exit(main())
