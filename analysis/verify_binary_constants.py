#!/usr/bin/env python3
"""
Cross-check the binary-grounded constants in web/src/config.js against the raw
bytes of source/RocketMania.RWG.

The web port's config.js cites virtual addresses recovered during the Ghidra 12.2
decompilation pass (image base 0x400000). This script re-reads those addresses
directly from the shipped binary and confirms the restored tables still match,
so the "use the binary's logic" claim is verifiable without a decompiler.

Data tables (.rdata / .data) are dumped and interpreted here. Code-embedded
constants (.text) are listed for targeted objdump inspection.

Usage:  python analysis/verify_binary_constants.py
"""
from __future__ import annotations

import struct
import sys
from pathlib import Path

try:
    import pefile
except ImportError:
    print("[ERROR] pefile is required:  pip install pefile", file=sys.stderr)
    sys.exit(1)

REPO = Path(__file__).resolve().parents[3]  # workspace root (holds source/ and target/)
RWG = REPO / "source" / "RocketMania.RWG"
IMAGE_BASE = 0x400000


def va_to_off(pe: pefile.PE, va: int) -> int:
    """Map a virtual address (already including image base) to a file offset."""
    rva = va - IMAGE_BASE
    for section in pe.sections:
        sec_rva = section.VirtualAddress
        sec_size = max(section.Misc_VirtualSize, section.SizeOfRawData)
        if sec_rva <= rva < sec_rva + sec_size:
            return section.PointerToRawData + (rva - sec_rva)
    raise ValueError(f"VA {va:#x} (RVA {rva:#x}) not in any section")


def read_ints(pe, va, count, signed=False):
    off = va_to_off(pe, va)
    data = pe.__data__[off : off + count * 4]
    fmt = "<i" if signed else "<I"
    return list(struct.unpack(f"<{count}{fmt[1]}", data))


def read_floats(pe, va, count):
    off = va_to_off(pe, va)
    data = pe.__data__[off : off + count * 4]
    return list(struct.unpack(f"<{count}f", data))


def section_name(pe, va):
    rva = va - IMAGE_BASE
    for section in pe.sections:
        if section.VirtualAddress <= rva < section.VirtualAddress + section.SizeOfRawData:
            return section.Name.decode(errors="replace").strip("\x00")
    return "?"


def main() -> int:
    pe = pefile.PE(str(RWG), fast_load=True)
    print(f"Loaded {RWG.name}  sha256={pe.__data__.__len__()} bytes")
    print(f"Sections: " + ", ".join(
        f"{s.Name.decode(errors='replace').strip(chr(0))}@{IMAGE_BASE + s.VirtualAddress:#x}"
        for s in pe.sections))
    print()

    results = []

    def check(label, va, expected, actual):
        ok = expected == actual
        results.append((ok, label, va, expected, actual))
        mark = "OK " if ok else "MISMATCH"
        print(f"[{mark}] {label} @ {va:#x} ({section_name(pe, va)})")
        if not ok:
            print(f"        expected: {expected}")
            print(f"        actual:   {actual}")

    # --- Pipe connection masks: 5 shapes x 4 rotations (config.js TILE_TYPES) ---
    # config.js: straight [5,10,5,10], corner [3,6,12,9], tee [14,13,11,7],
    #            cross [15,15,15,15], stub [1,2,4,8]
    masks = read_ints(pe, 0x4C78B8, 20)
    check("pipe mask straight", 0x4C78B8, [5, 10, 5, 10], masks[0:4])
    check("pipe mask corner", 0x4C78B8 + 16, [3, 6, 12, 9], masks[4:8])
    check("pipe mask tee", 0x4C78B8 + 32, [14, 13, 11, 7], masks[8:12])
    check("pipe mask cross", 0x4C78B8 + 48, [15, 15, 15, 15], masks[12:16])
    check("pipe mask stub", 0x4C78B8 + 64, [1, 2, 4, 8], masks[16:20])

    # --- Tile-shape weight ramp (config.js PIPE_WEIGHT_RAMP / PIPE_WEIGHTS) ---
    # start: [160,120,40,20,0]; end classic/arcade easy [130,150,20,10,4] etc.
    # The report cites 0x4e6800 & 0x4e6828. Dump both regions as int arrays.
    print("\n-- weight ramp region 0x4e6800 (raw ints) --")
    print("   ", read_ints(pe, 0x4E6800, 24))
    print("-- weight ramp region 0x4e6828 (raw ints) --")
    print("   ", read_ints(pe, 0x4E6828, 24))

    # --- Upgrade order (config.js UPGRADE_ORDER [4,5,3,6,2,7,1,8,0]) @ 0x4e6990 ---
    order = read_ints(pe, 0x4E6990, 9)
    check("rocket upgrade order", 0x4E6990, [4, 5, 3, 6, 2, 7, 1, 8, 0], order)

    # --- Ranks (config.js RANKS thresholds) @ 0x4c7848 ---
    # 27 ranks, thresholds 0,6000,...,3000000. Dump first 27 as ints.
    print("\n-- ranks region 0x4c7848 (raw ints, first 27) --")
    print("   ", read_ints(pe, 0x4C7848, 27))

    # --- Gem values (config.js GEM_VALUES [500,600,700,800,1000]) @ 0x4231a0 ---
    # This is a .text address; the values are likely immediates. Note for objdump.
    print("\n-- code-embedded constants (verify via objdump) --")
    code_addrs = {
        0x4231A0: "gem values 500/600/700/800/1000",
        0x425410: "ignition grace 0x42=66 ticks",
        0x42A770: "timers 130/100/80 + strategy matches 10/8/6",
        0x42A750: "level target min(49, lvl+9)",
        0x425990: "difficulty multipliers 1/1.5/2",
        0x427C50: "bomb radius dr2+dc2<=12",
        0x424730: "clock freeze +1000 ticks",
        0x425490: "combo window 250 ticks",
        0x42A570: "item drop denom 56/30",
        0x42A890: "arcade fall interval 0.80/0.60/0.40",
        0x428780: "board generation",
    }
    for addr, desc in code_addrs.items():
        print(f"    {addr:#x} ({section_name(pe, addr)}): {desc}")

    # --- Summary ---
    passed = sum(1 for ok, *_ in results if ok)
    total = len(results)
    print(f"\n=== Data-table checks: {passed}/{total} matched ===")
    pe.close()
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
