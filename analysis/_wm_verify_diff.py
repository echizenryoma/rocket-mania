# PASS/FAIL verifier for the Difficulty and Continue dialogs.
#
# Compares the port captures against the original video frames (video1.mkv,
# content scale 1.125x). Exits 0 when every check passes, 1 otherwise.
#
# Coordinate system: logical pixels.
#   video frame : logical * 1.125, cropped to 0..720 x 0..540
#   port capture: logical * 2   (1280x960 = 640x480 canvas @2x)
#
# Check families
#   A. Ink alignment (video vs port): ink center-x diff <= 1.5, center-y diff
#      <= 2.0, vertical overlap >= 0.5, and port ink height >= video height -1
#      (the crisp port ink is taller; video ink erodes under H.264 + HDR cast).
#   B. Port exact color probes (interior / slab fill / border / highlight /
#      notch) — the port is crisp, so these must match to the byte.
#   C. Video loose color probes (+/-9 per channel against the SDR targets) —
#      the binary predates HDR and the recording was captured with the screen
#      in HDR, so video colours carry a lift + compression bleed.
#   D. Panel teal border bands present near the panel top (~y27) and bottom
#      (~y450) in both video and port (structural presence of the dialog panel).
#
# Usage: python analysis/_wm_verify_diff.py   (no arguments; paths resolve
# relative to this file, so it runs from any working directory).
import os
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SNAP = os.path.join(HERE, "snapshots")
F_CONTINUE = os.path.join(SNAP, "video1fps", "f_013.png")
F_DIFFICULTY = os.path.join(SNAP, "video1fps", "f_014.png")
P_CONTINUE = os.path.join(SNAP, "continue_port.png")
P_DIFFICULTY = os.path.join(SNAP, "difficulty_port_hover.png")

S_V = 1.125  # video1.mkv content scale
S_P = 2.0    # port capture device scale

# ---------------------------------------------------------------- predicates
def darkgreen(p):  # title / body ink #2f6554 (47,101,84)
    r, g, b = p
    return r < 90 and (g - r) > 40 and g < 160

def neutral(p):  # hovered label ink #c3c3c3 (ivory)
    r, g, b = p
    return abs(r - g) <= 6 and abs(g - b) <= 8 and r > 188

def green(p):  # resting label ink #5a8b7d (90,139,125)
    r, g, b = p
    return 60 < r < 130 and (g - r) > 40 and g > 120

def gray(p):  # footer ink #818a7f (129,138,127)
    r, g, b = p
    return abs(r - 129) <= 14 and abs(g - 138) <= 14 and abs(b - 127) <= 14 and g > r

def teal(p):  # dialog panel teal border
    r, g, b = p
    return (g - r) >= 25 and (b - r) >= 12 and 70 < g < 160

# ------------------------------------------------------------------- helpers
def load(path, scale, crop=None):
    im = Image.open(path).convert("RGB")
    if crop:
        im = im.crop(crop)
    return im.load(), scale

def get(px, S, x, y):
    return px[int(x * S), int(y * S)]

def bbox(px, S, x0, y0, x1, y1, pred):
    xs, ys = [], []
    for y in range(int(y0 * S), int(y1 * S)):
        for x in range(int(x0 * S), int(x1 * S)):
            if pred(px[x, y]):
                xs.append(x / S)
                ys.append(y / S)
    if not xs:
        return None
    return (min(xs), max(xs), min(ys), max(ys))

RESULTS = []

def record(cat, name, ok, detail):
    RESULTS.append((cat, name, ok, detail))
    print("  [%s] %-4s %-28s %s" % ("PASS" if ok else "FAIL", cat, name, detail))

def fmtbb(b):
    if not b:
        return "none"
    return "x %.1f..%.1f c %.1f  y %.1f..%.1f h %.1f" % (
        b[0], b[1], (b[0] + b[1]) / 2, b[2], b[3], b[3] - b[2])

# ------------------------------------------------- A. ink alignment (video vs port)
def check_ink(cat, name, vpx, ppx, win, pred):
    vb = bbox(vpx, S_V, win[0], win[1], win[2], win[3], pred)
    pb = bbox(ppx, S_P, win[0], win[1], win[2], win[3], pred)
    if vb is None or pb is None:
        record(cat, name, False, "ink missing video=%s port=%s" % (fmtbb(vb), fmtbb(pb)))
        return
    vcx, vcy = (vb[0] + vb[1]) / 2, (vb[2] + vb[3]) / 2
    pcx, pcy = (pb[0] + pb[1]) / 2, (pb[2] + pb[3]) / 2
    vh, ph = vb[3] - vb[2], pb[3] - pb[2]
    # vertical overlap fraction
    lo = max(vb[2], pb[2])
    hi = min(vb[3], pb[3])
    overlap = max(0.0, hi - lo) / min(vh, ph) if min(vh, ph) > 0 else 0.0
    dx, dy = abs(pcx - vcx), abs(pcy - vcy)
    ok = dx <= 1.5 and dy <= 2.0 and overlap >= 0.5 and ph >= vh - 1.0
    record(cat, name, ok,
           "dx %.2f dy %.2f overlap %.2f vh %.1f ph %.1f" % (dx, dy, overlap, vh, ph))

# ------------------------------------------- B/C. colour probes (port exact / video loose)
INT = (175, 171, 162)   # panel flat interior #AFABA2
FILL = (184, 179, 173)  # slab fill #b8b3ad
BORDER = (122, 138, 124)  # slab border #7a8a7c
HILITE = (187, 185, 179)  # slab inner highlight #bbb9b3

def check_probes(cat, px, S, probes, tol):
    for (x, y, exp, tag) in probes:
        p = get(px, S, x, y)
        ok = all(abs(p[i] - exp[i]) <= tol for i in range(3))
        record(cat, tag, ok, "(%d,%d) got %s exp %s tol %d" % (x, y, p, exp, tol))

# ------------------------------------------------------- D. panel teal border bands
def check_panel_bands(cat, px, S):
    rows = []
    for y in range(int(15 * S), int(460 * S)):
        n = sum(1 for x in range(int(60 * S), int(420 * S)) if teal(px[x, y]))
        if n > 200:
            rows.append(y / S)
    groups = []
    for y in rows:
        if groups and y - groups[-1][-1] <= 2.0:
            groups[-1].append(y)
        else:
            groups.append([y])
    def hits(lo, hi):
        return any(g[0] <= hi and g[-1] >= lo for g in groups)
    top = hits(18.0, 36.0)
    bot = hits(440.0, 456.0)
    record(cat, "panel-top-band", top, "teal band near y27: %s" %
           (["%.0f..%.0f" % (g[0], g[-1]) for g in groups if hits(g[0], g[-1]) and g[0] < 100] or "none"))
    record(cat, "panel-bottom-band", bot, "teal band near y450: %s" %
           (["%.0f..%.0f" % (g[0], g[-1]) for g in groups if g[0] > 400] or "none"))

# ------------------------------------------------------------------------- main
def main():
    for path in (F_CONTINUE, F_DIFFICULTY, P_CONTINUE, P_DIFFICULTY):
        if not os.path.exists(path):
            print("missing capture:", path)
            return 2

    v13, _ = load(F_CONTINUE, S_V, (0, 0, 720, 540))
    p13, _ = load(P_CONTINUE, S_P)
    v14, _ = load(F_DIFFICULTY, S_V, (0, 0, 720, 540))
    p14, _ = load(P_DIFFICULTY, S_P)

    print("== A. ink alignment ==")
    # Continue dialog (f_013 vs continue_port.png)
    check_ink("cont", "title", v13, p13, (100, 55, 340, 110), darkgreen)
    check_ink("cont", "NEW-GAME", v13, p13, (120, 312, 320, 345), green)
    check_ink("cont", "CONT-SAVED", v13, p13, (45, 372, 385, 402), green)
    check_ink("cont", "footer", v13, p13, (60, 418, 380, 435), gray)
    # Difficulty dialog (f_014 vs difficulty_port_hover.png)
    check_ink("diff", "title", v14, p14, (100, 55, 340, 110), darkgreen)
    check_ink("diff", "EASY(hover)", v14, p14, (120, 162, 320, 192), neutral)
    check_ink("diff", "MEDIUM", v14, p14, (120, 222, 320, 250), green)
    check_ink("diff", "HARD", v14, p14, (120, 283, 320, 311), green)
    check_ink("diff", "CANCEL", v14, p14, (120, 373, 320, 399), green)

    print("== B. port exact colour probes ==")
    check_probes("contP", p13, S_P, [
        (20, 250, INT, "interior-a"), (214, 285, INT, "interior-b"),
        (60, 320, FILL, "NEWGAME-fill"), (48, 373, FILL, "CONTSV-fill-l"),
        (380, 373, FILL, "CONTSV-fill-r"), (214, 373, FILL, "CONTSV-fill-c"),
        (214, 303, BORDER, "NEWGAME-border"), (214, 305, HILITE, "NEWGAME-hilite"),
        (41, 304, INT, "NEWGAME-notch"),
    ], 0)
    check_probes("diffP", p14, S_P, [
        (214, 340, INT, "interior"), (20, 250, INT, "interior-left"),
        (60, 175, FILL, "EASY-fill"),
        (214, 152, BORDER, "EASY-border"), (39, 175, BORDER, "EASY-side-border"),
        (214, 154, HILITE, "EASY-hilite"), (387, 175, HILITE, "EASY-hilite-col"),
        (41, 153, INT, "EASY-notch"),
    ], 0)

    print("== C. video loose colour probes (+/-9) ==")
    check_probes("contV", v13, S_V, [
        (20, 250, INT, "interior-a"), (214, 285, INT, "interior-b"),
        (60, 320, FILL, "NEWGAME-fill"), (48, 373, FILL, "CONTSV-fill-l"),
        (380, 373, FILL, "CONTSV-fill-r"), (214, 373, FILL, "CONTSV-fill-c"),
    ], 9)
    check_probes("diffV", v14, S_V, [
        (214, 340, INT, "interior"), (60, 175, FILL, "EASY-fill"),
    ], 9)

    print("== D. panel teal border bands ==")
    check_panel_bands("cont", v13, S_V)
    check_panel_bands("cont", p13, S_P)
    check_panel_bands("diff", v14, S_V)
    check_panel_bands("diff", p14, S_P)

    fails = [r for r in RESULTS if not r[2]]
    print("\n%d/%d checks passed." % (len(RESULTS) - len(fails), len(RESULTS)))
    if fails:
        print("FAILED:")
        for (cat, name, _ok, detail) in fails:
            print("  [%s] %s: %s" % (cat, name, detail))
        return 1
    print("ALL PASS")
    return 0

if __name__ == "__main__":
    sys.exit(main())