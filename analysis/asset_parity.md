# Original asset and gameplay audit

The reference is the x86 PE in `source/RocketMania.RWG`, SHA-256
`800d3439950645efa4516ce2940217ef2bd371cdf7cf150f64b157a3790cf6ae`.
Addresses below are virtual addresses in that build. The native observations
come from LLVM disassembly and Ghidra 12.2 decompilation of a temporary copy.
The browser checks exercise the web port. No native execution trace was taken.

## Audio and gameplay evidence

The table at `0x4e6c48` contains 65 filename pointers, IDs 0x00 through 0x40.
The original web map omitted 0x06, 0x1f and 0x21. Two pairs of crowd aliases
share files, giving 67 keys for 65 distinct effects. The four existing web
music tracks are separate. Their playback order was not audited.

| Native evidence | Web behavior and limits |
| --- | --- |
| 0x425bef and 0x423270 | Short fuse 0x18 starts a burn. Bomb contact keeps the long fuse 0x33. |
| 0x425e30, 0x425fda–0x425ff0 | A positive rocket count selects min(0x1d + count, 0x22). The port dispatches one cue at burn completion. The native loop also requests ID 7 at least three times. Web launch sounds remain tied to individual rocket animations. |
| 0x41b18a, 0x4283bd, 0x425517, 0x4266a3 | Rotation or launch sets the countdown flag. The web tutorial waits for interaction. The exact lifetime of the native flag across resumed sessions is unverified. |
| 0x426620, 0x42669a, 0x4266e9, 0x42684a | Freeze expiry plays 0x35. The rooster plays once at 10 seconds or less. Danger pulses below 10% on a 100-tick cadence. The web cadence uses elapsed seconds. |
| 0x42714f–0x4272dd, 0x41f2d2 | Ten lantern states dispatch ID 4 on a transition. The port infers the transition from the visible lantern count. |
| 0x409148, 0x406b0d | Hint dialog uses 0x25. The leaderboard uses voice 0x3c. |
| 0x426d8c, 0x4275a9, 0x40c4f5–0x40c53c | Dialog 5 selects final rank 0x3d, dialog 4 selects well done 0x3f. The web port delays final rank until after the opening game-over cue. The 150 ms gap is a web timing choice. |
| 0x40219f–0x4021c1 | Rocket upgrade uses 0x26. No independent trigger for 0x27 was established. Only the web audio failure path tries 0x27 if 0x26 cannot play. |

## Image coverage

The scope is `source/images`, excluding the separate ReflexiveArcade launcher.
Of 195 files, 118 supply color and 77 supply grayscale data. There are 64
color/mask pairs and 13 standalone masks. The importer uses white under
standalone masks so they can be tinted. This is a conversion choice.

The 131 base PNGs preserve source RGB where present and all native masks.
The old build overwrote the lantern mask with brightness-derived alpha.
The new build keeps `_lanternon.gif`. The black-backed match flame keeps its
web transparency conversion. Seven glow and seven pipe variants bring the
library to 145 PNGs. Original font metrics are in `assets/fonts/`.

The game preloads 101 images. The loading screen uses both original
bar images at (135, 390). RWG 0x410bb0 clips the fill at 20 + 332 times
progress and fades its leading 16 pixels. The UI still uses browser text. Asset coverage alone does not establish
equivalent rendering or prove that every exported file appears in play.

## Reproduce

Run from the port root with Python and Pillow installed.

- `python analysis/check_assets.py` verifies the manifest, source pixels,
  masks, font data and web paths.
- `python analysis/check_audio.py` compares the exported and web files,
  then checks original sound hashes when the distribution is available.
- `python analysis/check_pipe_alignment.py` verifies all 16 sprite orientations.
- Serve `web/selftest.html` over HTTP in an isolated profile. It tests PNG
  decoding and event dispatch, including volleys of one to six rockets.
  The additional Chrome audit decoded all 69 OGG files with an offline
  audio context. Decoding alone cannot verify playback in a live game.

## First rotation tutorial

The full dragon moves left off screen. The sidebar sequence is a separate
animation. See [six browser samples](snapshots/dragon_return_sequence.png)
at 0.01, 0.30, 0.75, 1.20, 1.40 and 1.50 seconds after dismissal.

- RWG `0x416520` sets the destination to (-200, 100). At 100 Hz,
  `0x4166b0` adds 0.0025 times the remaining displacement to velocity,
  multiplies velocity by 0.94, then advances position. The web port starts
  at (420, 80) with zero velocity, an approximation of the incoming pose.
- `0x416e50` sets a 100-tick delay and a step of 12. `0x416d50` selects
  the hole frame by integer division by 100 and draws it at (12, 323).
- `0x41b1cf` initializes 150 ticks. At zero, `0x426fa1` selects voice 0x36.
  Cross-correlation with the original OGG placed the clip near 19.34 s in
  video1.mkv. Turning early dismisses the bubble without cancelling speech.
