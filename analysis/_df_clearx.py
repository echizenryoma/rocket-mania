# Scratch: definitive clear-moment audio identification + rocket burst timeline.
# (a) xcorr-identify which original SFX assets actually sound in video 00:58.0-01:02.0
#     (seg_full.wav t0 = 00:55.0, 22050 Hz mono). Positive controls: level_up_02
#     (expect ~00:59.40) and dragon_breathing_fire_05 (expect ~01:00.05).
# (b) frame-diff timeline over the sky region to locate rocket launches/apex bursts.
# (c) montage sheet of frames k=46..121 (00:57.5-01:00.0).
import os
import subprocess
import wave

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SFX = os.path.join(HERE, "..", "web", "assets", "audio", "sfx")
TMP = os.path.join(HERE, "_xcorr_tmp")
os.makedirs(TMP, exist_ok=True)


def load_wav(path, rate=22050):
    out = os.path.join(TMP, os.path.basename(path) + ".raw.wav")
    if not os.path.exists(out):
        subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", path,
             "-ac", "1", "-ar", str(rate), out],
            check=True,
        )
    w = wave.open(out, "rb")
    n = w.getnframes()
    data = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64)
    w.close()
    return data


sr = 22050
seg = load_wav(os.path.join(HERE, "_v_audio", "seg_full.wav"), sr)
# window: seg t 3.0 -> 7.0  (video 00:58.0 -> 01:02.0)
t0, t1 = 3.0, 7.0
region = seg[int(t0 * sr):int(t1 * sr)]
rc = region - region.mean()
print("window %.2f..%.2f s (%.2fs)" % (t0, t1, len(rc) / sr))

CANDIDATES = [
    ("voiceLevelUp ctrl", "level_up_02.ogg"),
    ("dragon ctrl", "dragon_breathing_fire_05.ogg"),
    ("firework01", "firework_explosion_01.ogg"),
    ("firework03", "firework_explosion_03.ogg"),
    ("firework04", "firework_explosion_04.ogg"),
    ("firework05", "firework_explosion_05.ogg"),
    ("firework06", "firework_explosion_06.ogg"),
    ("firework07", "firework_explosion_07.ogg"),
    ("applause01", "crowd_applause_01.ogg"),
    ("applause02", "crowd_applause_02.ogg"),
    ("applause04", "crowd_applause_04.ogg"),
    ("ooh04c", "crowd_oohs_04c.ogg"),
    ("ooh05", "crowd_oohs_05.ogg"),
    ("ooh07b", "crowd_oohs_07b.ogg"),
    ("ooh08b", "crowd_oohs_08b.ogg"),
    ("ooh11", "crowd_oohs_11.ogg"),
    ("explosion01", "explosion_01.ogg"),
    ("sting1", "tubetricks_sting_one_v01.ogg"),
    ("launchWoosh", "rocket_launch_woosh_03b.ogg"),
    ("fuseBurn", "fuse_burning_01.ogg"),
]

step = int(0.01 * sr)
print("\n== xcorr identification (top peaks; video time = 00:55 + lag) ==")
for label, fname in CANDIDATES:
    path = os.path.join(SFX, fname)
    if not os.path.exists(path):
        print("%-18s MISSING %s" % (label, fname))
        continue
    tpl = load_wav(path, sr)
    m = len(tpl)
    if m + int(t0 * sr) > len(seg):
        tpl = tpl[: len(seg) - int(t0 * sr)]
        m = len(tpl)
    tc = tpl - tpl.mean()
    te = np.sqrt((tc ** 2).sum())
    best = []
    for s in range(0, len(rc) - m + 1, step):
        chunk = rc[s:s + m]
        ce = np.sqrt((chunk ** 2).sum())
        c = float(np.dot(chunk, tc) / max(ce * te, 1e-9))
        best.append((t0 + s / sr, c))
    top = sorted(best, key=lambda x: -x[1])[:4]
    # dedupe peaks closer than 0.25 s
    ded = []
    for t, c in top:
        if all(abs(t - t2) > 0.25 for t2, _ in ded):
            ded.append((t, c))
        if len(ded) >= 3:
            break
    peaks = "  ".join("00:%05.2f:%+.2f" % (55 + t - 55, c) if (55 + t) < 60 else "01:%05.2f:%+.2f" % (55 + t - 60, c) for t, c in ded)
    # fix formatting: video time mm:ss
    def vt(t):
        tot = 55 + t
        return "%02d:%05.2f" % (tot // 60, tot % 60)
    peaks = "  ".join("%s:%+.2f" % (vt(t), c) for t, c in ded)
    print("%-18s len=%.2fs  %s" % (label, m / sr, peaks))

# ---- (b) frame-diff timeline over the upper (sky/rocket) region ----
print("\n== frame-diff spikes, upper 35%% of frame (t rel 00:56.0) ==")
snap = os.path.join(HERE, "_v_30")
im0 = Image.open(os.path.join(snap, "t_090.png"))
W, H = im0.size
print("frame size %dx%d" % (W, H))
prev = None
rows = []
for k in range(1, 151):
    p = os.path.join(snap, "t_%03d.png" % k)
    if not os.path.exists(p):
        continue
    im = Image.open(p).convert("L").resize((320, 240))
    arr = np.asarray(im, dtype=np.int16)
    sky = arr[: int(240 * 0.35), :]
    if prev is not None:
        d = np.abs(sky - prev)
        rows.append(((k - 1) / 30.0, int((d > 30).sum())))
    prev = sky
base = sorted(r[1] for r in rows)
med = base[len(base) // 2]
for t, n in rows:
    if n > max(med * 3, med + 400):
        tot = 56.0 + t
        print("  t=%05.2f (video %02d:%05.2f) changed=%d" % (t, tot // 60, tot % 60, n))

# ---- (c) montage k=46..121 ----
cols, cw, ch = 10, 240, 180
frames = list(range(46, 122))
rows_n = (len(frames) + cols - 1) // cols
sheet = Image.new("RGB", (cols * cw, rows_n * ch), (20, 20, 20))
from PIL import ImageDraw
draw = ImageDraw.Draw(sheet)
for i, k in enumerate(frames):
    p = os.path.join(snap, "t_%03d.png" % k)
    im = Image.open(p).convert("RGB").resize((cw, ch))
    x, y = (i % cols) * cw, (i // cols) * ch
    sheet.paste(im, (x, y))
    tot = 56.0 + (k - 1) / 30.0
    draw.text((x + 4, y + 4), "%02d:%04.1f" % (tot // 60, tot % 60), fill=(255, 255, 0))
out = os.path.join(HERE, "_c_clear_sheet.png")
sheet.save(out)
print("\nmontage saved %s (%dx%d, %d frames)" % (out, cols * cw, rows_n * ch, len(frames)))