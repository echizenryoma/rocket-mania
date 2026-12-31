from PIL import Image, ImageChops
import os
snaps = r"target/rocket-mania/analysis/snapshots"
def diff(a, b, box, tag):
    ia = Image.open(os.path.join(snaps, a)).convert("RGB").crop(box)
    ib = Image.open(os.path.join(snaps, b)).convert("RGB").crop(box)
    d = ImageChops.difference(ia, ib)
    bbox = d.getbbox()
    hist = d.convert("L").histogram()
    changed = sum(hist[8:])
    total = ia.width * ia.height
    print(tag, "bbox", bbox, "changed px(>8):", changed, "/", total)
# options band device y 402..478 (logical 201..239), x full
diff("sidebar_port_classic.png", "sidebar_port_classic_hover.png", (0, 402, 256, 478), "options hover")
# quit band device y 872..950
diff("sidebar_port_classic.png", "sidebar_port_classic_quitpress.png", (0, 872, 256, 950), "quit press")
diff("sidebar_port_classic_hover.png", "sidebar_port_classic_quitpress.png", (0, 872, 256, 950), "quit roll->press")
