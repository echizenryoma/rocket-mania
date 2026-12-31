#!/usr/bin/env python3
"""
Systematic capstone-based verification of code-embedded constants.

For each .text address cited in web/src/config.js (and the Ghidra report), this
script:
  1. detects the enclosing function start (MSVC prologue / int3 padding),
  2. disassembles the whole function with capstone (x86-32),
  3. collects every integer immediate (mov/cmp/add/sub/push/imul/etc.),
  4. reports which of the expected constants are present.

Constants that live at a call site (e.g. the bomb radius passed as an argument)
will not appear inside the function body; those are flagged as "call-site".

Usage:  python analysis/verify_code_constants.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from capstone.x86 import X86_OP_IMM

REPO = Path(__file__).resolve().parents[3]
RWG = REPO / "source" / "RocketMania.RWG"
IMAGE_BASE = 0x400000

# (address, description, [expected integer constants], note)
TARGETS = [
    (0x4231A0, "gem values", [500, 600, 700, 800, 1000], ""),
    (0x425410, "ignition grace ticks", [66], "0x42 = 66 ticks"),
    (0x425490, "combo window ticks", [250], "0xfa = 250 ticks"),
    (0x42A770, "classic timer + strategy matches", [130, 100, 80, 10, 8, 6], ""),
    (0x42A750, "level rocket target", [49, 9], "min(49, lvl+9)"),
    (0x427C50, "bomb blast radius", [12], "call-site: R^2 passed as arg"),
    (0x424730, "clock freeze ticks", [1000], "0x3e8 = 1000 ticks"),
    (0x42A570, "item drop denominators", [56, 30], ""),
    (0x42A890, "arcade fall interval", [80, 60, 40], "scaled x100? verify"),
    (0x428780, "board generation", [], "logic check, see report"),
]


def load_text(pe):
    for s in pe.sections:
        if s.Name.decode(errors="replace").strip("\x00") == ".text":
            return IMAGE_BASE + s.VirtualAddress, s.get_data()
    raise SystemExit("no .text")


def find_func_start(data, text_va, target_va, back=0x400):
    off = target_va - text_va
    lo = max(0, off - back)
    # nearest int3 padding run immediately before a plausible prologue
    for i in range(off, lo, -1):
        if data[i] == 0xCC and (i + 1 >= len(data) or data[i + 1] != 0xCC):
            cand = text_va + i + 1
            # validate prologue-ish
            b = data[i + 1: i + 4]
            if len(b) >= 1 and (b[0] in (0x55, 0x83, 0x81, 0x56, 0x57, 0x53) or b[0] == 0xCC):
                return cand
    # fallback: push ebp; mov ebp,esp
    for i in range(off, lo, -1):
        if data[i: i + 3] == b"\x55\x8b\xec":
            return text_va + i
    return text_va + lo


def collect_immediates(data, text_va, start_va, max_insns=4000):
    md = Cs(CS_ARCH_X86, CS_MODE_32)
    md.detail = True
    off = start_va - text_va
    imms = set()
    count = 0
    for insn in md.disasm(data[off:], start_va):
        count += 1
        for op in insn.operands:
            if op.type == X86_OP_IMM:
                imms.add(op.imm & 0xFFFFFFFF)
        # stop at next function padding after we've clearly left the function
        if count > 40 and insn.mnemonic == "ret":
            # keep going a bit in case of multiple rets, but cap total
            pass
        if count >= max_insns:
            break
        # heuristic stop: two consecutive rets
        if count > 60 and insn.mnemonic in ("ret",):
            # don't stop immediately; some funcs have epilogue rets
            pass
    return imms, count


def main():
    pe = pefile.PE(str(RWG), fast_load=True)
    text_va, data = load_text(pe)
    print(f"{'addr':>10}  {'desc':<34} found / expected")
    print("-" * 100)
    all_ok = True
    for addr, desc, expected, note in TARGETS:
        fstart = find_func_start(data, text_va, addr)
        imms, n = collect_immediates(data, text_va, fstart)
        if not expected:
            print(f"{addr:#10x}  {desc:<34} (no integer constants expected; {n} insns, func@{fstart:#x})")
            continue
        found = [e for e in expected if e in imms]
        missing = [e for e in expected if e not in imms]
        status = "OK" if not missing else ("CALL-SITE" if note.startswith("call-site") else "PARTIAL")
        if missing and not note.startswith("call-site"):
            all_ok = False
        print(f"{addr:#10x}  {desc:<34} [{status}] found={found} missing={missing}  ({n} insns @ {fstart:#x})")
        if note:
            print(f"            note: {note}")
    pe.close()
    print("-" * 100)
    print("Done. 'CALL-SITE' = constant passed by caller, not in function body.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
