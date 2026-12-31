from PIL import Image
import os
snap = r"target/rocket-mania/analysis/snapshots"
col = Image.open(r"target/rocket-mania/assets/images/column.png").convert("RGBA")
# composite onto checker-free dark bg
bg = Image.new("RGBA", col.size, (11, 28, 46, 255))
bg.alpha_composite(col)
col_rgb = bg.convert("RGB")
classic = Image.open(os.path.join(snap, "sidebar_port_classic.png")).convert("RGB").resize((128, 480), Image.LANCZOS)
strategy = Image.open(os.path.join(snap, "sidebar_port_strategy.png")).convert("RGB").resize((128, 480), Image.LANCZOS)
# side-by-side full sidebar, 2x
W, H = 128, 480
comp = Image.new("RGB", (W * 3 + 8, H), (20, 20, 20))
comp.paste(col_rgb, (0, 0)); comp.paste(classic, (W + 4, 0)); comp.paste(strategy, (2 * W + 8, 0))
comp = comp.resize(((W * 3 + 8) * 2, H * 2), Image.NEAREST)
comp.save(os.path.join(snap, "sidebar_compare_full.png"))
# zoomed plates: score y58-106, level y106-158, counter y156-206
regions = {"score": (0, 58, 128, 106), "level": (0, 106, 128, 158), "counter": (0, 156, 128, 206)}
for name, box in regions.items():
    crops = [col_rgb.crop(box), classic.crop(box), strategy.crop(box)]
    w = box[2] - box[0]; h = box[3] - box[1]
    z = 4
    comp = Image.new("RGB", (w * 3 + 8, h), (20, 20, 20))
    for i, c in enumerate(crops):
        comp.paste(c, (i * (w + 4), 0))
    comp = comp.resize(((w * 3 + 8) * z, h * z), Image.NEAREST)
    comp.save(os.path.join(snap, f"sidebar_compare_{name}.png"))
print("done")
