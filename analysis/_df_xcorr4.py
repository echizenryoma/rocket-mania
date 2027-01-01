# Scratch v3: definitive rank-screen music test.
# Slide bgm_levelup (4.85s) over the full rank region (video 01:03.0 -> 01:16.9)
# at 50 ms steps. If the track loops, correlation stays high across the region;
# if it plays once, one peak then silence; if no music, all low.
# Also compare against bgm_game as a tonal control.
import os
import subprocess
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MUSIC = os.path.join(HERE, "..", "web", "assets", "audio", "music")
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


seg = load_wav(os.path.join(HERE, "_v_audio", "seg_full.wav"))
sr = 22050
# rank region: video 01:03.0 == seg t 8.0
region = seg[int(8.0 * sr):]
region_c = region - region.mean()
print("rank region %.2fs" % (len(region) / sr))

for name in ("bgm_levelup.ogg", "bgm_game.ogg"):
    mus = load_wav(os.path.join(MUSIC, name))
    m = len(mus)
    if m > len(region):
        mus = mus[: len(region)]
        m = len(mus)
    tplc = mus - mus.mean()
    tpl_e = np.sqrt((tplc ** 2).sum())
    step = int(0.05 * sr)
    best = []
    for s in range(0, len(region) - m + 1, step):
        chunk = region_c[s:s + m]
        ce = np.sqrt((chunk ** 2).sum())
        c = float(np.dot(chunk, tplc) / max(ce * tpl_e, 1e-9))
        best.append((8.0 + s / sr, c))
    top = sorted(best, key=lambda x: -x[1])[:5]
    print("\n%s (len %.2fs):" % (name, m / sr))
    for t, c in sorted(top):
        print("  peak video 01:%02d.%02d corr=%.3f" % (int(55 + t) // 60, int((55 + t) % 60), c))
    # mean correlation over the whole rank region
    vals = [c for t, c in best]
    print("  mean corr over rank region=%.3f  n=%d" % (sum(vals) / len(vals), len(vals)))
    # print a coarse profile every 0.5s
    prof = []
    for t, c in best:
        if abs((t * 2) - round(t * 2)) < 0.026:
            prof.append("%.1f:%+.2f" % (t, c))
    print("  profile " + " ".join(prof))