#!/usr/bin/env python3
"""Exploratory capstone disassembly around a cited .text address.

Finds the enclosing function by scanning backwards for MSVC prologue / int3
padding, then disassembles forward and lists immediates. Used to locate the
constants that the Ghidra pass attributed to specific addresses.
"""
from __future__ import annotations

import sys
from pathlib import Path

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

REPO = Path(__file__).resolve().parents[3]
RWG = REPO / "source" / "RocketMania.RWG"
IMAGE_BASE = 0x400000


def load_text(pe):
    for s in pe.sections:
        name = s.Name.decode(errors="replace").strip("\x00")
        if name == ".text":
            return IMAGE_BASE + s.VirtualAddress, s.get_data()
    raise SystemExit("no .text")


def find_func_start(data, text_va, target_va, back=0x200):
    """Scan backwards from target for a likely function start.

    MSVC x86 functions usually begin with `push ebp; mov ebp,esp` (55 8B EC)
    or `sub esp, imm` (83 EC xx / 81 EC xx xx xx xx), and are preceded by int3
    (CC) padding or a ret (C3). We look for the nearest plausible prologue.
    """
    off = target_va - text_va
    lo = max(0, off - back)
    best = None
    for i in range(off, lo, -1):
        b = data[i : i + 3]
        if len(b) < 3:
            break
        # int3 padding run -> function starts right after
        if data[i] == 0xCC and (i + 1 >= len(data) or data[i + 1] != 0xCC):
            # the byte after a CC run is a candidate start
            cand = i + 1
            if cand - text_va <= target_va:
                best = cand
                break
        # classic prologue
        if b[0] == 0x55 and b[1] == 0x8B and b[2] == 0xEC:
            best = text_va + i
            break
    if best is None:
        best = text_va + lo
    return best


def disasm_window(data, text_va, start_va, count=80):
    md = Cs(CS_ARCH_X86, CS_MODE_32)
    md.detail = True
    off = start_va - text_va
    out = []
    for insn in md.disasm(data[off : off + count * 8], start_va):
        out.append(insn)
        if len(out) >= count:
            break
    return out


def main():
    addr = int(sys.argv[1], 16) if len(sys.argv) > 1 else 0x427C50
    pe = pefile.PE(str(RWG), fast_load=True)
    text_va, data = load_text(pe)
    fstart = find_func_start(data, text_va, addr)
    print(f"target {addr:#x}  ->  detected function start {fstart:#x}")
    print(f"{'addr':>10}  {'bytes':<20} mnemonic")
    for insn in disasm_window(data, text_va, fstart, 90):
        marker = "  <== target" if insn.address == addr else ""
        hexbytes = insn.bytes.hex(" ")
        print(f"{insn.address:#10x}  {hexbytes:<20} {insn.mnemonic} {insn.op_str}{marker}")
    pe.close()


if __name__ == "__main__":
    main()
