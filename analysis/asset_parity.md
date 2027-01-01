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
music tracks are separate. Playback-order audit (2027-01-01, RE report §31):
`bgm_levelup.ogg` (original "Tubetricks Level Up Loop One v01") ships but is
never played during the level-clear cinematic or the rank screen — the
original fades the game BGM out at clear (`FUN_00416e50` param 0, called from
`0x425940`) and resumes it only at the next level start (`0x422120`). The
port mirrors this with `RM.Audio.fadeMusicOut`; the asset stays in the
manifest for completeness.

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
progress and fades its leading 16 pixels. All UI text is now rendered with
the original Sexy::Font bitmap atlases (12 fonts, `web/src/bitmap_font.js`
+ `font_data.js`); browser-font rendering survives only in the documented
CSS fallbacks (`styles.css` ~335/~352/~433) and `main.js renderFallback`.
Asset coverage alone does not establish equivalent rendering or prove that
every exported file appears in play.

## Wired original artwork (2026-12 fidelity pass)

- **Cursors.** The four `cursor_*.png` images (pointer 54x54, hand 58x58,
  dragging 37x37, text 9x21) are wired through CSS `url()` with measured
  hotspot pixels (`RM.Config.CURSORS`, `main.js updateCursor`,
  `styles.css` button/input sites). REA evidence: the loader table at
  `0x4e6a80` (FUN_0042b7d0) loads the four names into the image pool; the
  only `CreateCursor` sites (`0x46d80f`/`0x46d82f` inside app init
  FUN_0046d0d0) build two embedded 32x32 hand cursors with hotspots
  (11,4) and (15,10), stored at app+0x41c/app+0x420; `WM_SETCURSOR` is
  routed through FUN_0046a005 to vtable slot +0x20, which was not
  resolved. Mapping PNG roles to hover/drag/text states is therefore a
  documented judgment call, not a traced behavior.
- **Sidebar banner roll/press.** `optionroll/optionpress`,
  `pauseroll/pausepress`, `quitroll/quitpress` (107x35) overlay the baked
  `column.png` labels on hover/press at (10,209)/(10,245)/(10,440).
  Alignment verified by direct overlay of the source PNGs on `column.png`
  (`snapshots/overlay_test_*.png`) and by pixel-diff of hover/press
  captures (`snapshots/sidebar_hover_press_compare.png`).
- **Hint bubble.** `hintbubble.png` (176x180, baked English tutorial text
  identical to the `hintRotateToLaunch` string) replaces the procedural
  bubble in `drawHintBubble`; its downward tail tip is aimed ~4 px above
  the target tile, whose pulse highlight is the original
  `hintonpiece.png` rotation symbol. The procedural bubble (with a
  Verdana12Bold render of the same text) remains only as a load-failure
  fallback. Capture: `snapshots/hint_bubble_port.png`.
- **Strategy counter strip.** `matchesleft.png` (128x44, torch + "left"
  baked) overlays column.png's rocket band in strategy mode, with the
  single gold DomoAregato11Bold digit right-aligned at x=34, baseline
  y=193.
- **Menu slabs and select background.** The six main-menu slabs draw
  `darkbutton.png` (124x35) stretched to 128x32 at x=6 with tops
  168/211/253/304/347/390 measured from video1.mkv f_010. `selectback.png`
  is used verbatim as the menu background: its baked grading matches the
  footage ((57,99,173) at (60,60) vs video (73,104,159)), so the earlier
  left-wall tint and vignette overlays were removed (RE report §28.3).
- **Difficulty/Continue dialog slabs (procedural).** No sprite in the asset
  dump carries the measured video palette: `dialogbutton.png` has a 2px
  transparent margin and its bevel palette does not match the footage. The
  slabs are drawn procedurally (`drawSlab`, RE report §29.1) from the native
  corner template; `dialog.png` still supplies the 9-slice panel frame with
  flat (175,171,162) interior. Fit evidence: `analysis/_wm_verify_diff.py`
  42/42 against fresh `video1fps/f_013.png`/`f_014.png` captures
  (port-exact probes tolerance 0, video probes ±9 for the HDR recording
  lift). Two measurement notes: (1) the CONTINUE-SAVED-GAME ink window was
  widened to x45 because the video predicate's ink starts at x59.6 on that
  row — the left-edge predicate, not the geometry, erodes first; (2) the
  footer verifier window y418..435 deliberately excludes the y442 bevel row
  of the panel bottom edge. Residual: the f_014 EASY top border reads one
  device row low on 52/52 columns (+0.9px from the lock, inside the 1px
  compression-blur tolerance); EASY keeps y=152 and the verifier checks it
  structurally (RE report §29.3).

## Loaded by the original but not drawn (documented judgment)

All of the following ship in `web/assets/images` and are covered by the
manifest decode check (`images_manifest.json`, 145 entries), but no draw
site was established in the port:

| Asset | Native evidence | Why not drawn |
| --- | --- | --- |
| `register.png` 360x360 | name @0x4e48e9+ (shareware dialog: "Register Rocket Mania!", name/code boxes, Cancel/Register) | The port has no registration flow; the dialog belongs to the shareware distribution, not gameplay. |
| `popupbubble.png` 176x264 | name @0x4e7714 (blank parchment bubble, left-pointing tail) | The port reproduces dragon speech via `talkingheadmouths` lip-sync on the RWG timeline; no placement for the bubble was observed in available captures. |
| `waitbar.png` 32x16 | name @0x4e73b8 (yellow hazard-striped bar) | No draw site established; loading uses `loadingbar`/`loadingbarempty`. |
| `bigpinkstar.png` 32x32 / `smallpinkstar.png` 16x16 | names @0x4e7628/@0x4e7634 | No draw site established; score sparkles use the RWG 0x427d00 preset bursts. |
| `tile.png` 42x42 | names @0x4e76e8/@0x4e770c (dark slate square) | Occupied cells use `tile2.png`; cleared cells intentionally show night sky (video1.mkv l_02/l_07 evidence). |
| `flame.png` 24x40 | name @0x4e7661 (torch outline) | Fuse flames use `matchflame.png`; the strategy torch is baked into `matchesleft.png`. |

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
- Loading caption: the `CLICK HERE TO PLAY!` caption in video1fps f_006..f_008 is
  DomoAregato14Bold (slot 0x5d8 per `FUN_004104b0`), logical scale 1, baseline 456; the port
  previously drew it in Arial10Bold (the auxiliary label's slot 0x5cc). Ink alignment dx 1.58
  logical (asymmetric H.264 + HDR erosion over the textured splash), dy 0.69 — locked by
  `analysis/_wm_verify_caption.py` (12/12) and the `snapshots/loading_port.png` capture.

## Strategy match expiry

RWG 0x425c67-0x425c75 spends the inventory match at ignition.
At burn completion, 0x425508 calls 0x427910. REA/Ghidra confirmed the
state-4 exclusion at 0x42795e and the subtype-10 check at 0x427980
before the counter decrement at 0x427992. The port removes burnt tiles
before aging survivors and then applies gravity. A collected match
credits inventory when its flight ends. Browser tests cover the final
inventory match, a missed blue gift, fresh drops and cascades.
