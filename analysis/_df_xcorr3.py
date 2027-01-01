# Scratch v2: directional cross-correlation.
# (1) video gameplay window as template, scanned across bgm_game (find video music pos).
# (2) bgm_levelup correlation profile over the rank region (sustained = loop playing).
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


def xcorr(sig, tpl):
    """Return (best_corr, offset_samples) of tpl within sig (tpl may be longer:
    then we slide tpl over sig using overlap of first len(sig) region)."""
    sig = sig - sig.mean()
    tpl = tpl - tpl.mean()
    n, m = len(sig), len(tpl)
    if m > n:
        # slide sig-window over tpl: correlate full tpl against padded sig chunks
        # instead: correlate the last-n template region; simpler: use FFT on full length
        N = 1
        while N < m + n:
            N <<= 1
        T = np.fft.rfft(tpl, N)
        # build signal of length n+m by repeating? No - pad sig with zeros at both ends
        S = np.fft.rfft(sig, N)
        cc = np.fft.irfft(S * np.conj(T), N)
        # cc[i] = correlation of tpl ending... positions where tpl overlaps sig
        # valid offsets: tpl start in [-n+1..m-1] -> overlap length varies; normalize crudely
        cc = cc[: m + n - 1]
        i = int(np.argmax(cc))
        return float(cc[i]), i - n + 1
    N = 1
    while N < n + m:
        N <<= 1
    S = np.fft.rfft(sig, N)
    T = np.fft.rfft(tpl, N)
    cc = np.fft.irfft(S * np.conj(T), N)
    tpl_e = np.sqrt((tpl ** 2).sum())
    cs = np.concatenate([[0.0], np.cumsum(sig ** 2)])
    win_e = cs[m:] - cs[:-m]
    denom = np.sqrt(np.maximum(win_e, 1e-9)) * tpl_e
    cc = cc[: n - m + 1] / np.maximum(denom, 1e-9)
    i = int(np.argmax(cc))
    return float(cc[i]), i


seg = load_wav(os.path.join(HERE, "_v_audio", "seg.wav"))
game = load_wav(os.path.join(MUSIC, "bgm_game.ogg"))
lvl = load_wav(os.path.join(MUSIC, "bgm_levelup.ogg"))

# (1) gameplay video window t=0.3..3.8 as template into bgm_game
tpl = seg[int(0.3 * 22050): int(3.8 * 22050)]
c, off = xcorr(game, tpl)
print("video-gameplay vs bgm_game: corr=%.3f music_offset=%.2fs (video 00:55.3 == music %.2fs)"
      % (c, off / 22050.0, 0.3 + off / 22050.0))

# (2) levelup profile: correlation of lvl (4.9s) against rank region t=7.8..13 (5.2s)
# slide lvl over that region at 50 ms steps
region = seg[int(7.8 * 22050):]
region = region - region.mean()
m = len(lvl)
tplc = lvl - lvl.mean()
tpl_e = np.sqrt((tplc ** 2).sum())
step = int(0.05 * 22050)
best = []
for s in range(0, len(region) - m, step):
    chunk = region[s:s + m]
    ce = np.sqrt((chunk ** 2).sum())
    c = float(np.dot(chunk, tplc) / max(ce * tpl_e, 1e-9))
    best.append((s / 22050.0 + 7.8, c))
top = sorted(best, key=lambda x: -x[1])[:8]
print("levelup top offsets (video t, corr):")
for t, c in sorted(top):
    print("  t=%5.2f (01:%02d.%02d) corr=%.3f" % (t, int(55 + t) // 60, int((55 + t) % 60), c))
sustained = [c for t, c in best if 8.2 <= t <= 12.8]
print("rank-region sustained corr mean=%.3f max=%.3f (n=%d)"
      % (sum(sustained) / len(sustained), max(sustained), len(sustained)))