#!/usr/bin/env python3
"""Parse the original Sexy::Font definitions (source/data/*.txt) into a JS
manifest consumed by web/src/bitmap_font.js.

Each font .txt declares, in order:
    Define CharList   ( 'A', 'B', ... );
    Define WidthList  ( 25, 24, ... );
    Define RectList   ( ( x, y, w, h ), ... );  # glyph cell in the atlas strip
    Define OffsetList ( ( dx, dy ), ... );      # per-glyph placement nudge
    Define KerningPairs  ( "AT", "AV", ... );   # 2-char pairs (optional)
    Define KerningValues ( -1, -1, ... );       # advance delta per pair

    LayerSetAscent          Main <n>;           # baseline offset of the line
    LayerSetCharWidths      Main (' ') (<w>);   # space advance
    LayerSetKerningPairs    Main KerningPairs KerningValues;

CharList entries are quote-wrapped; the apostrophe itself is encoded as "'"
(double-quote wrapped) and the double-quote character as '"'.  Arial-style
fonts pad the list with high-byte filler glyphs; those are preserved so index
alignment with WidthList/RectList is exact (they are simply never requested
for ASCII rendering).

Only the 12 fonts the game actually loads at runtime are emitted (loader
slots param_1[0x16d..0x178] == app-struct offsets 0x5b4..0x5e0, verified via
REA on RocketMania.RWG).  ArialBlack10 / levelfont / garamondfonttiny ship
in source/data but are never loaded, so they are excluded.

Output: web/src/font_data.js  ->  window.RM.FONT_DATA = { <name>: {...}, ... }
Fields per font: chars, widths, rects, offsets, ascent, spaceWidth,
imgW/imgH and (when present) kerning { "AB": delta, ... }.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(ROOT)), "source", "data")
IMG_DIR = os.path.join(ROOT, "assets", "images")
OUT_JS = os.path.join(ROOT, "web", "src", "font_data.js")

CHAR_RE = re.compile(r"""(["'])((?:\\.|(?!\1).)+?)\1""", re.S)
INT_RE = re.compile(r"-?\d+")
RECT_RE = re.compile(r"\(\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*\)")
OFF_RE = re.compile(r"\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)")
KPAIR_RE = re.compile(r'"((?:\\.|[^"\\])*)"')
ASCENT_RE = re.compile(r"LayerSetAscent\s+Main\s+(-?\d+)\s*;")
SPACEW_RE = re.compile(r"LayerSetCharWidths\s+Main\s*\(\s*' '\s*\)\s*\(\s*(-?\d+)\s*\)\s*;")
KERN_GATE_RE = re.compile(r"LayerSetKerningPairs\s+Main\s+KerningPairs\s+KerningValues\s*;")


def unescape(s):
    """Resolve backslash escapes inside a CharList entry ('\\\\' -> '\\')."""
    out = []
    i = 0
    while i < len(s):
        if s[i] == "\\" and i + 1 < len(s):
            out.append(s[i + 1])
            i += 2
        else:
            out.append(s[i])
            i += 1
    return "".join(out)


def block(text, name):
    """Return the parenthesised body of a `Define <name>` block, or None.

    Lists are terminated by `)` + `;`.  CharList can itself contain the `;`
    and `)` characters as quoted entries, so we must anchor on `);` (paren
    immediately followed by semicolon) rather than a bare `;`.
    """
    m = re.search(r"Define\s+" + name + r"(.*?)\)\s*;", text, re.S)
    return m.group(1) if m else None


def png_size(path):
    """Read PNG IHDR width/height without PIL (pure struct)."""
    with open(path, "rb") as f:
        head = f.read(33)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    import struct
    w, h = struct.unpack(">II", head[16:24])
    return w, h


def parse_font(txt_name):
    path = os.path.join(DATA_DIR, txt_name + ".txt")
    if not os.path.exists(path):
        return None, "no .txt"
    text = open(path, "rb").read().decode("latin-1")

    cb = block(text, "CharList")
    wb = block(text, "WidthList")
    rb = block(text, "RectList")
    ob = block(text, "OffsetList")
    if cb is None or wb is None:
        return None, "missing CharList/WidthList"

    chars = CHAR_RE.findall(cb)
    chars = [c for _, c in chars]
    widths = [int(x) for x in INT_RE.findall(wb)]

    rects = []
    if rb:
        rects = [[int(a), int(b), int(c), int(d)] for a, b, c, d in RECT_RE.findall(rb)]
    offsets = []
    if ob:
        offsets = [[int(a), int(b)] for a, b in OFF_RE.findall(ob)]

    n = len(chars)
    if len(widths) != n:
        return None, "CharList(%d) != WidthList(%d)" % (n, len(widths))
    if rects and len(rects) != n:
        return None, "CharList(%d) != RectList(%d)" % (n, len(rects))
    if offsets and len(offsets) != n:
        return None, "CharList(%d) != OffsetList(%d)" % (n, len(offsets))

    # Layer directives: baseline offset and space advance are mandatory for an
    # atlas font; a missing one means the .txt is not a usable Main layer.
    am = ASCENT_RE.search(text)
    if am is None:
        return None, "no LayerSetAscent directive"
    ascent = int(am.group(1))
    sm = SPACEW_RE.search(text)
    if sm is None:
        return None, "no space-width LayerSetCharWidths directive"
    space_width = int(sm.group(1))

    # Kerning is optional: only emitted when the layer actually wires it up.
    # Keys are the literal 2-char pairs the engine looks up (it reads the next
    # char before drawing the current one -- see FUN_00447c8f).
    kerning = {}
    if KERN_GATE_RE.search(text):
        kb = block(text, "KerningPairs")
        vb = block(text, "KerningValues")
        if kb is None or vb is None:
            return None, "KerningPairs wired but blocks missing"
        pairs = [unescape(p) for p in KPAIR_RE.findall(kb)]
        vals = [int(x) for x in INT_RE.findall(vb)]
        if len(pairs) != len(vals):
            return None, "KerningPairs(%d) != KerningValues(%d)" % (len(pairs), len(vals))
        bad = [p for p in pairs if len(p) != 2]
        if bad:
            return None, "kerning key not 2 chars: %r" % (bad[:3],)
        kerning = dict(zip(pairs, vals))

    # We keep ALL glyphs to stay faithful; the renderer looks characters up by
    # value and simply never asks for the high-byte fillers.
    rec = {
        "chars": chars,
        "widths": widths,
        "rects": rects,
        "offsets": offsets,
        "ascent": ascent,
        "spaceWidth": space_width,
    }
    if kerning:
        rec["kerning"] = kerning

    # Cross-check against the ported atlas image if present.
    img = os.path.join(IMG_DIR, txt_name + ".png")
    if os.path.exists(img):
        size = png_size(img)
        if size:
            rec["imgW"], rec["imgH"] = size
            if rects:
                maxx = max(x + w for x, y, w, h in rects)
                if maxx > size[0]:
                    return None, "RectList max-x %d > atlas width %d" % (maxx, size[0])
    return rec, "ok"


def main():
    # The 12 bitmap fonts RocketMania.RWG actually loads, in runtime slot
    # order (app-struct 0x5b4..0x5e0 == loader slots param_1[0x16d..0x178]).
    # ArialBlack10 / levelfont / garamondfonttiny exist in source/data but
    # are never loaded, so they stay out of the manifest.
    names = [
        "Arial8Bold", "Arial8", "Arial10", "Verdana12Bold", "Verdana18Bold",
        "ShowcardGothic22", "Arial10Bold", "DomoAregato36Bold",
        "DomoAregato22Bold", "DomoAregato14Bold", "DomoAregato11Bold",
        "MyriadCondensedWeb11",
    ]
    out = {}
    report = []
    for name in names:
        rec, status = parse_font(name)
        if rec is None:
            report.append("FAIL  %-24s %s" % (name, status))
            continue
        # Only include if a ported atlas image exists.
        img = os.path.join(IMG_DIR, name + ".png")
        if not os.path.exists(img):
            report.append("FAIL  %-24s no atlas png" % name)
            continue
        out[name] = rec
        report.append("OK    %-24s chars=%d asc=%d space=%d kern=%d img=%dx%d" % (
            name, len(rec["chars"]), rec["ascent"], rec["spaceWidth"],
            len(rec.get("kerning", {})), rec.get("imgW", 0), rec.get("imgH", 0)))

    if len(out) != len(names):
        print("\n".join(report))
        print("ERROR: %d/%d fonts parsed -- refusing to write manifest" % (len(out), len(names)))
        return 1

    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("/* Original Sexy::Font atlas manifests for the 12 fonts the game loads\n"
                " * (runtime slots 0x5b4..0x5e0), parsed from source/data/*.txt by\n"
                " * analysis/build_font_data.py -- do not edit by hand.\n"
                " * Per font: chars/widths/rects/offsets (parallel arrays), ascent,\n"
                " * spaceWidth, optional kerning {\"AB\": delta}, imgW/imgH. */\n")
        f.write("(function () {\n")
        f.write('  "use strict";\n')
        f.write("  var RM = (window.RM = window.RM || {});\n")
        f.write("  RM.FONT_DATA = ")
        f.write(json.dumps(out, separators=(",", ":"), ensure_ascii=True))
        f.write(";\n})();\n")

    print("\n".join(report))
    print("\nWrote %d fonts -> %s" % (len(out), OUT_JS))
    return 0


if __name__ == "__main__":
    sys.exit(main())
