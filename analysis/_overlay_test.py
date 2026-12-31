from PIL import Image
col = Image.open(r"target/rocket-mania/web/assets/images/column.png").convert("RGBA")
bg = Image.new("RGBA", col.size, (11, 28, 46, 255))
bg.alpha_composite(col)
base = bg.convert("RGB")
tests = [("optionroll", 10, 209), ("pauseroll", 10, 245), ("quitroll", 10, 440)]
for name, x, y in tests:
    art = Image.open(r"target/rocket-mania/web/assets/images/" + name + ".png").convert("RGBA")
    c = base.copy()
    c.paste(art, (x, y), art)
    box = (0, y - 8, 128, y + 43)
    crop = c.crop(box)
    w, h = crop.size
    crop.resize((w * 4, h * 4), Image.NEAREST).save(
        r"target/rocket-mania/analysis/snapshots/overlay_test_" + name + ".png")
print("ok")
