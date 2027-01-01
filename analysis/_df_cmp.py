# Scratch: side-by-side comparison crops, video vs port capture, normalized
# to logical coords (video /1.125, port /2). Crops are stacked for eyeballing.
import sys
from PIL import Image

def norm(path, scale):
    im = Image.open(path).convert("RGB")
    return im.crop((0, 0, im.width // scale * 1 if False else im.width, im.height)) \
             .resize((int(im.width / scale * 2), int(im.height / scale * 2)), Image.LANCZOS)

# video f_013: 960x540 content; logical = /1.125 -> scale to 2x logical = *16/9
v = Image.open(r"analysis/snapshots/video1fps/f_013.png").convert("RGB")
# content region x 0..720, y 0..540 -> logical 640x480
vc = v.crop((0, 0, 720, 540)).resize((1280, 960), Image.LANCZOS)
p = Image.open(r"analysis/snapshots/continue_port.png").convert("RGB")  # already 1280x960

def stack(a, b, box, out):
    ca = a.crop(box); cb = b.crop(box)
    w, h = ca.size
    im = Image.new("RGB", (w, h * 2 + 6), (255, 0, 255))
    im.paste(ca, (0, 0)); im.paste(cb, (0, h + 6))
    im.save(out)
    print("saved", out)

# full panel
stack(vc, p, (0, 0, 900, 960), r"analysis/snapshots/_c_full13.png")
# title region
stack(vc, p, (250, 120, 650, 240), r"analysis/snapshots/_c_title13.png")
# body + slabs
stack(vc, p, (40, 260, 860, 560), r"analysis/snapshots/_c_body13.png")
# footer
stack(vc, p, (180, 800, 700, 900), r"analysis/snapshots/_c_foot13.png")

# difficulty hover
v2 = Image.open(r"analysis/snapshots/video1fps/f_014.png").convert("RGB")
vc2 = v2.crop((0, 0, 720, 540)).resize((1280, 960), Image.LANCZOS)
p2 = Image.open(r"analysis/snapshots/difficulty_port_hover.png").convert("RGB")
stack(vc2, p2, (0, 0, 900, 960), r"analysis/snapshots/_c_full14.png")
stack(vc2, p2, (40, 260, 860, 560), r"analysis/snapshots/_c_body14.png")