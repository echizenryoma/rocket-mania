# Scratch: zoom right 60% of frames k=70..101 (00:58.3-00:59.35) to locate the
# last rocket launch and identify whether the 00:59.1+ bursts sit at rocket apex
# positions (from mounts, right side) or spawn from board tiles (clear handler).
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
snap = os.path.join(HERE, "_v_30")
cols, cw, ch = 8, 260, 260
frames = list(range(70, 102))
rows_n = (len(frames) + cols - 1) // cols
sheet = Image.new("RGB", (cols * cw, rows_n * ch), (20, 20, 20))
draw = ImageDraw.Draw(sheet)
for i, k in enumerate(frames):
    p = os.path.join(snap, "t_%03d.png" % k)
    im = Image.open(p).convert("RGB")
    # right 62% of 960x540, full height
    crop = im.crop((365, 0, 960, 540)).resize((cw, ch))
    x, y = (i % cols) * cw, (i // cols) * ch
    sheet.paste(crop, (x, y))
    tot = 56.0 + (k - 1) / 30.0
    draw.text((x + 4, y + 4), "%02d:%04.2f" % (tot // 60, tot % 60), fill=(255, 255, 0))
    draw.rectangle((x, y, x + cw - 1, y + ch - 1), outline=(90, 90, 90))
out = os.path.join(HERE, "_c_clear_zoom.png")
sheet.save(out)
print("saved", out, sheet.size)