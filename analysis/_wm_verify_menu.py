from PIL import Image

# Verify the ported menu render (menu_port.png, 1280x960 device = 640x480 logical)
# against the video1.mkv f_010 measurements, using the same ink predicates.
img = Image.open(r"target/rocket-mania/analysis/snapshots/menu_port.png").convert("RGB")
img = img.resize((640, 480), Image.LANCZOS)
px = img.load()

def mint_ink(p):
    r, g, b = p
    return (g - r) >= 25 and (g - b) >= 8 and (r + g + b) >= 420

def pale_ink(p):
    r, g, b = p
    return (b - g) >= 12 and (b - r) >= 30 and (g - r) >= 10 and (r + g + b) >= 420

def teal(p):
    r, g, b = p
    return (g - r) >= 30 and (b - r) >= 25 and (r + g + b) >= 400

tops = [168, 211, 253, 304, 347, 390]
names = ["Classic", "Arcade", "Strategy", "HighScores", "Options", "Quit"]
# video f_010 logical-space ground truth (ink bbox): center ~70.2; the
# ported labels draw DomoAregato14Bold at baseline top+22 (see RE report §28.2)
expect = {
    "Classic": (69.8, 174.2, 191.1), "Arcade": (69.3, 217.8, 233.8),
    "Strategy": (70.7, 260.4, 279.1), "HighScores": (70.2, 311.1, 329.8),
    "Options": (70.2, 352.9, 372.4), "Quit": (70.2, 396.4, 416.0),
}
for i, T in enumerate(tops):
    xs, ys = [], []
    for y in range(T, T + 32):
        for x in range(0, 140):  # slab spans x 6..134; exclude cliff/dragon bg
            p = px[x, y]
            if mint_ink(p) or pale_ink(p):
                xs.append(x); ys.append(y)
    if xs:
        c = (min(xs) + max(xs)) / 2
        ec, ey0, ey1 = expect[names[i]]
        print("%-11s ink c %.1f (want %.1f, d %+.1f)  y %.1f..%.1f (want %.1f..%.1f)" %
              (names[i], c, ec, c - ec, min(ys), max(ys), ey0, ey1))
    else:
        print("%-11s NO INK" % names[i])

xs, ys = [], []
for y in range(435, 475):
    for x in range(0, 640):
        if teal(px[x, y]):
            xs.append(x); ys.append(y)
if xs:
    from collections import Counter
    dom = Counter(px[x, y] for x, y in zip(xs, ys)).most_common(1)[0][0]
    print("caption  ink x %.1f..%.1f (want 72.0..564.4) c %.1f (want 318.2)  y %.1f..%.1f (want 446.2..461.3)  dom %s (want ~(116,195,195))" %
          (min(xs), max(xs), (min(xs) + max(xs)) / 2, min(ys), max(ys), dom))
else:
    print("caption  NO INK")