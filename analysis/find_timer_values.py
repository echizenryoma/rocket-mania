#!/usr/bin/env python3
"""Locate the classic-mode timer values (130/100/80 s) in RocketMania.RWG.

The difficulty-setup function at 0x42a770 sets startMatches (10/8/6) per
difficulty and writes a float to [obj+0x6c]. The timer itself is not an
immediate there, so this script:
  1. decodes the three per-difficulty floats precisely,
  2. scans .rdata/.data for 4-byte and float encodings of the timer values
     (seconds 130/100/80 and 100Hz ticks 13000/10000/8000),
  3. reports any hit so the port can cite the exact source address.
"""
from __future__ import annotations

import struct
import sys
from pathlib import Path

import pefile

REPO = Path(__file__).resolve().parents[3]
RWG = REPO / "source" / "RocketMania.RWG"
IMAGE_BASE = 0x400000

# floats written by 0x42a770 (little-endian immediates)
DIFF_FLOATS = {
    "easy (v=1)": 0x40604000,
    "medium (v=2)": 0x40590000,
    "hard (v=3)": 0x40540000,
}


def f32(bits: int) -> float:
    return struct.unpack("<f", struct.pack("<I", bits))[0]


def main() -> int:
    print("== per-difficulty float at [obj+0x6c] ==")
    for label, bits in DIFF_FLOATS.items():
        print(f"  {label:<12} 0x{bits:08x} -> {f32(bits):.6f}")

    pe = pefile.PE(str(RWG), fast_load=True)
    data = pe.__data__

    # candidate timer encodings: seconds, and ticks at several rates
    targets = {}
    for secs in (130, 100, 80):
        targets[secs] = [("int", struct.pack("<i", secs))]
        for rate in (100, 1000):
            targets[secs] += [(f"ticks@{rate}", struct.pack("<i", secs * rate))]
        targets[secs] += [("float", struct.pack("<f", float(secs)))]

    print("\n== scanning .rdata/.data for timer encodings ==")
    hits = 0
    for sec in pe.sections:
        name = sec.Name.decode(errors="replace").strip("\x00")
        if name not in (".rdata", ".data"):
            continue
        base = IMAGE_BASE + sec.VirtualAddress
        blob = sec.get_data()
        for secs, encs in targets.items():
            for label, pat in encs:
                start = 0
                while True:
                    idx = blob.find(pat, start)
                    if idx < 0:
                        break
                    va = base + idx
                    print(f"  [{name}] {va:#010x}  {secs}s as {label}")
                    hits += 1
                    start = idx + 1
    if hits == 0:
        print("  (no direct hits in data sections; timer likely computed or in .text)")
    pe.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
