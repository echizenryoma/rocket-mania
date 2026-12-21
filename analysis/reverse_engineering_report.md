# Rocket Mania! Deluxe — Reverse Engineering Report

**Source**: `source/` (Rocket Mania Deluxe 1.0, Nuclide Games / PopCap Games, 2003)
**Target**: `target/rocket-mania/` (native HTML5 Canvas, zero dependencies)
**Date**: 2026-10-25
**Analyst / harness**: deepseek-v4-flash-vision-exp · OpenCode · REA 6.8.0 portable providers

> **Companion-skill note (updated 2026-10-25)**: `reverse-engineer-anything` (REA) and
> `grill-with-docs` are now installed. REA 6.8.0 portable providers were used for the PE evidence in
> [`analysis/rea/README.md`](rea/README.md); the native Hopper/Ghidra/IDA/Kuna providers were not
> configured, so no decompilation is claimed. The Phase 7 audit was performed with the
> `grill-with-docs` companion workflow and recorded in [`analysis/grill-with-docs-audit.md`](grill-with-docs-audit.md).

---

## 1. Executive summary

Rocket Mania Deluxe is a 2003 PopCap **SexyAppFramework** game built by Nuclide Games. The shipping
folder contains a thin Reflexive Arcade wrapper (`RocketMania.exe`, 253,952 B) and the real game
image (`RocketMania.RWG`, 1,019,904 B). Neither is packed by UPX. All gameplay art is stored in the
classic PopCap **dual-channel** convention: an opaque RGB JPEG/GIF (`name.jpg`) plus a grayscale
`_name.gif` alpha mask. Audio is BASS + OGG, and the score is a segmented Tubetricks OGG playlist.

The playfield was reconstructed as a **6 × 9 grid of 42 × 42 px fuse cells** with nine lit match
sources on the left, nine rocket hooks on the right, a 128 px sidebar, nine timer lanterns, and the
original 100 × 100 rocket tiers. Levels are generated procedurally at runtime; the shipped
`Players/*.dat` files are encrypted Sexy `Buffer` blobs and were not needed.

## 2. Source inventory

| Artifact | Size | Role |
|---|---:|---|
| `RocketMania.exe` | 253,952 B | Reflexive Arcade wrapper / launcher |
| `RocketMania.RWG` | 1,019,904 B | Actual MSVC PE game image (Sexy framework + game) |
| `bass.dll` | 102,196 B | BASS 1.x audio backend |
| `images/` | 195 files | RGB art + `_name.gif` alpha masks, bitmap fonts |
| `sounds/` | 65 OGG (54 effects + 11 voice) + caches | SFX library |
| `music/` | 14 OGG + playlist | Segmented Tubetricks score |
| `Players/` | 3 `.dat` | Encrypted high-score / save buffers |
| `ReflexiveArcade/` | wrapper assets | Trial wrapper, not part of the game |

### 2.1 REA evidence (2026-10-25)

REA CLI `rea-agents@6.8.0` was run against both PEs. The full evidence ledger, hashes, sections and
resource tables are in [`rea/README.md`](rea/README.md). The key observations are:

| Fact | `RocketMania.exe` | `RocketMania.RWG` |
|---|---|---|
| SHA-256 | `cafa00d1…edee3a1` | `800d3439…90cf6ae` |
| Format / entry | PE32 i386 / `0x00401039` | PE32 i386 / `0x000ab8ca` |
| `.text` size | `0x0002681e` | `0x000c2ad6` |
| Imports | 7 DLLs / 178 | 9 DLLs / 215 (incl. WSOCK32, SHELL32, OLE32) |
| Imphash | `8f38712abf9624930e16e4edc993dc57` | `ab8fde3d57fe794b72f57b9471cc9e9a` |
| Custom resources | `IMAGE` type + wrapper icons | `IDC_DRAGGING`, `IDC_FINGER`, `IDI_MAIN_ICON` |
| Exports / cert / TLS | none / none / none | none / none / none |
| Symbols | stripped | stripped |

Observed evidence IDs include `ev_be3395…` (exe imports), `ev_9c7d9f…` (RWG imports),
`ev_cc8783…` (exe resources), `ev_6afc68…` (RWG resources), and the objdump section evidence
`ev_6dea5e…` / `ev_ac0b13…`. The wrapper/game role split is corroborated by the RWG's cursor
resources and networking/update imports versus the exe's wrapper-specific `IMAGE` resource and
`.FFF` section. This is observed static evidence; no runtime execution or decompilation is claimed.

The `.RWG` PE exports/imports and `.text/.rdata/.data/.rsrc` sections were inspected; RTTI names
recovered from `.rdata` include:

```
.?AVWinTubeTricksApp@Sexy@@        .?AVBoard@Sexy@@
.?AVGameSelector@Sexy@@            .?AVLevelUpDialog@Sexy@@
.?AVOptionsDialog@Sexy@@           .?AVHighScoreDisplayDialog@Sexy@@
.?AVHintDialog@Sexy@@              .?AVSpeechBubble@Sexy@@
.?AVTalkingHead@Sexy@@             .?AVPoints@Sexy@@
.?AVImage@Sexy@@ .?AVFont@Sexy@@ .?AVGraphics@Sexy@@ .?AVSoundManager@Sexy@@
```

`WinTubeTricksApp` is the internal app class; `Board` is the fuse board; `Points` is the score
helper. Strings in `.rdata` confirmed the three modes, rank names, tutorial copy, sound filenames,
and the exact UI phrases used by the web port.

## 3. Dual-channel image reconstruction

The port's `analysis/build_assets.py` scans every color source and its `_<name>.gif` mask, resizes
the mask to the color image, and writes a 32-bit RGBA PNG into `assets/images/`.

Representative pairs:

| Color | Alpha mask | Size | Result |
|---|---|---|---|
| `pipes.gif` | `_pipes.gif` | 168 × 378 | Tintable fuse sprite sheet |
| `rocket01..10.jpg` | `_rocket01..10.gif` | 100 × 100 | Rocket tiers |
| `body.gif` | `_body.gif` | 180 × 294 | Dragon body |
| `headrotate1.gif` | `_headrotate1.gif` | 180 × 175 | Dragon head |
| `talkingheadmouths.gif` | `_talkingheadmouths.gif` | 180 × 1225 | Mouth animation strip |
| `poleleft/right.jpg` | `_poleleft/right.gif` | 63 × 441 | Match/rocket hooks |
| `lantern*.jpg` | `_lantern*.gif` | 22 × 30 | Timer lanterns |
| `*gem/coin/bomb/clock*` | `_*.gif` | 42 × 42 | Board items |
| `explosion-strip.gif` | black key | 1152 × 128 | 9-frame explosion |
| `matchflame.png` | black key | 500 × 60 | 10-frame flame |
| `fireworks*.gif` | native alpha | 1280 × 128 | 10-frame fireworks |

### Pipe sheet decode

The `pipes.gif` sheet is **5 shapes × 4 rotation frames** at 42 × 42:

| Row | Shape | Base openings (frame 0) |
|---:|---|---|
| 0 | straight | N + S |
| 1 | corner | N + E |
| 2 | tee | E + S + W |
| 3 | cross | N + E + S + W |
| 4 | short edge stub | used for edge connectors |

Pixel comparison and an edge-coverage check (`analysis/check_pipe_alignment.py`) show the sheet's
columns are laid out **clockwise**: `col = rotationIndex` (`[0,1,2,3]`). This matters for corners and
tees: the earlier `[0,3,2,1]` order came from a numpy `rot90` convention that is counter-clockwise
on screen, and it made odd rotations of corners/tees **render 180° away from their logical masks**.
The visible junction then failed to fire because the logic was using the opposite openings. The current
mapping makes every frame match its `rotMask`; the regression checker goes red with
`--frame-col 0,3,2,1` and green with the current default. The blue sheet was luminance-recolored into
**white / green / orange / red / gold / shadow** variants. The release port consumes them as:

* white — unconnected
* gold/yellow — connected to a lit match (left side)
* red — connected to a rocket (right side)
* a fully connected path is split at the meeting point of the two BFS waves, so its left half draws
  gold and its right half red, matching the original screenshot
* orange — burning

The original screenshot confirms this scheme: the match-fed loop is yellow, the rocket-fed loop is
red, and everything else is white. The port keeps the unused green sheet for completeness but no
longer draws it.

## 4. Board layout reconstruction

The in-game screenshot (Wikipedia / LaunchBox, 640 × 480) and asset dimensions agree on:

| Element | Value |
|---|---|
| Internal resolution | 640 × 480 |
| Sidebar | 0..128 px (`column.jpg`) |
| Fuse grid | 6 columns × 9 rows, 42 px cells |
| Board origin | (240, 62) |
| Match lanterns | 9, one per row, left of the board |
| Rockets | 9 hooks, one per row, 100 × 100 art |
| Timer | 9 lanterns across the top (Classic) |
| Poles | 63 × 441 px, left/right |
| Sidebar panels | score plate 78..115, mode plate 124..163, buttons 208/249/442 |

The port reproduces this geometry 1:1 at a 640 × 480 logical resolution, then renders at 2× backing
store for crisp desktop output.

## 5. Save format (not used as a data source)

`Players/savea.dat` begins with `02 00 DA FA 01 00 00 00 ...` followed by high-entropy data,
consistent with SexyAppFramework's compressed/encrypted `Buffer` blob. `hiscores.dat` is a small
record list containing readable names (`Ryoma`, `Alien`, `Lexi`, `brennX`, `BlueSky`, `Tuco`,
`FaereMoon`, `Tysen4`, `Syrinx`) and float scores. The port uses those names only as seed
leaderboard flavor in a fresh install; no decryption of the save blob was attempted.

## 6. Scoring & rules recovered from the manual

The original readme §5 gives the Easy values; Medium ×1.5, Hard ×2.

| Event | Points (Easy) |
|---|---:|
| Fuse tile burned | 5 |
| Rocket launched | 100 × rocket tier |
| Gem | 500–1000 |
| Coin when all rockets are maxed | 500 |
| Extra match above 20 | 300 |
| Combo | 2000 |
| 5× launch | 1000 |
| 6× launch | 2500 |
| 7× launch | 10000 |
| 8× launch | 25000 |
| 9× launch | 100000 |

Ranks recovered from `.rdata`:

`Novice → Junior Apprentice → Apprentice → Assistant to the Master → Crowd Pleaser → Master
Performer → Master of Pyrotechnics → Master of Fire → Master of the Elements → Master Sage →
Dragon Master`

## 7. Audio reconstruction

The `music/` folder contains the original segmented Tubetricks score. The playlist was parsed, and
`analysis/build_audio.py` concatenates the in-game program (A B B C D C E … H H I I D E D E) into a
118.6 s seamless loop, and menu A B A C into a 26.3 s loop. Level-up and game-over loops are kept.
All 65 OGG SFX are copied with stable snake_case names and indexed in `assets/audio/audio_manifest.json`.
The 1:1 sound-key table lives in `web/src/config.js` (`SOUND_MAP`).

## 8. Deliberate port decisions (assumptions)

1. **Board size 6 × 9** — directly reconstructed from the 42 px art and the 640 × 480 screenshot.
2. **Nine matches / nine rockets** — the hooks, lantern assets and screenshot all repeat nine times.
   Classic/Arcade treat them as unlimited sources; Strategy uses a global match counter.
3. **Levels are procedural** — the original binary generates boards; no level list was found. The port
   generates boards with the same tile mix and carves a guaranteed solution, then breaks one cell
   so a level never starts already firing. After every full-grid refill it re-guarantees a solution,
   preventing soft-locks.
4. **Arcade drag rule** — the manual says "same level or lower with no fuse in the way". The release
   port first restricted drags to same-height/lower stacks (ADR-0003); after play-testing, a tile may
   now land on top of **any non-full column**, so dragging onto a taller stack moves it upward
   (ADR-0004). Column height, not pointer row, still picks the landing cell.
5. **Timer duration** — the readme mentions 130 s Easy; the port uses 130/112/95 s and nine lanterns.
6. **Localization** — the original is English-only; the port adds authored `en`, `zh-CN`, `ja`, `fr`,
   `de`, `es` dictionaries covering every visible surface.
7. **Voice lines** — recovered and copied but not played, because the original voice is English-only
   and would conflict with the selected language.
8. **Sidebar dragon** — the six `outofhole01..06` plates (104×102) are a real animation sequence; the
   port draws them at sidebar offset (13,329) in an emerge/hold/retract loop over the static
   `column.jpg` hole. Once the plate is fully out, a scaled `talkinghead` portrait plus five
   `talkingheadmouths` snout plates is composited on top so the dragon reaches well outside the hole,
   as in the original sidebar art.
9. **Burn wave** — the flame front is ordered by BFS distance from the left match source, not by screen
   row/column weights; item audio/popups fire when the flame reaches the tile. Coins bank the moment
   the flame touches them; there is no falling/manual pickup step.
10. **Connection chime** — `tube_glow` marks the not-ready → ready transition, so it sounds as soon as
    a rotation (or a gravity-formed cascade) closes the circuit. It used to be emitted by
    `finishBurn()`, which delayed it until after the tiles were consumed.
11. **Gravity** — surviving tiles move down as the same objects, keeping `type` and `rot`. The port used
    to run `carveSolution()` on every settle, which silently rotated already-fallen tiles; re-carving is
    now limited to a full-board refill.
12. **Level-clear finale** — the level-up panel is preceded by a dragon head that leaps from the sidebar
    hole, turns to profile (`headrotate2`) and breathes a full-screen fire cone. The flame sweeps
    top-to-bottom, consumes one board row at a time and by the end deletes every fuse tile before the
    stats panel opens.
13. **Sidebar coin chest** — the banked-coin display is the five-plate golden crate `chest0..4`, not a
    glass jar; the plate index tracks `coinBox` in steps of five coins.
14. **Bonus match torch** — `torch.png` is a 3×3 sheet: rows are yellow/orange/blue and columns are
    flicker frames. The original Strategy dialog shows exactly these three tints ("Bonus matches …
    before they burn out"), so every match on a Strategy board is drawn yellow with three pickups
    left, orange with two, and pulsing blue with one. Three pips under the torch repeat the remaining
    uses, and the decrement floats a `-1` at the moment of launch. Aging happens once in `onLaunch`
    (not after the settle), so every launch costs exactly one step no matter how many rockets
    connected; the same launch's new matches start at three.

## 9. Verification evidence

* `analysis/snapshots/screen_initial.png`, `screen_gameplay.png`, `screen_stage2.png`
* Colored-pixel ratios: 99.81% / 98.7–99.8% / ≈95.3% (threshold 90%)
* 0 console errors / uncaught exceptions across all three headless captures
* `web/selftest.html` — 50+ assertions covering asset integrity, 6-language dictionaries, pointer
  input, tile rotation, cut fuse launch, full 12-rocket Classic progression, level-up/next-level,
  game-over/high-score, save export/reset/import, Strategy match economy, Arcade falling/drag,
  settings modal, mobile 390 × 844 layout, and the `fun.aitobox.com` portal.

## 10. Limitations

* Exact procedural level seeds and difficulty curves were not recovered; the port uses tuned,
  documented approximations.
* The original encrypted save blobs were not decrypted; the web port uses its own namespaced JSON
  save architecture.
* The original Reflexive wrapper registration path and online services are intentionally not ported.
* No native disassembler provider (Hopper/Ghidra/IDA/Kuna) is configured, so no pseudocode,
  decompiled level-generation function, or runtime observation is claimed. REA portable Evidence is
  limited to PE identity, sections, imports, resources, exports, certificates and load config.
* The port is a fan-made technical tribute; original game © 2003 PopCap Games / Nuclide Games.

## 11. grill-with-docs audit

The Phase 7 audit is recorded in [`grill-with-docs-audit.md`](grill-with-docs-audit.md). It ran the
`grilling` design-tree rounds (distribution, board rules, runtime seams, quality gates) and the
`domain-modeling` vocabulary work; terms are in [`../GLOSSARY.md`](../GLOSSARY.md) and the three
hard-to-reverse decisions are in [`../docs/adr/`](../docs/adr/). All surfaced recommendations were
adopted, including the audio path correction, carved solvability, pause-aware level transitions,
modal compositing hardening, column-height Arcade drag and high-score caching.

## 12. Ghidra 12.2 Deep Decompilation Pass & Exact Logic Restoration (2026-12-21)

With **Ghidra 12.2** configured in REA MCP (`rea-agents@7.2.0`), `source/RocketMania.RWG` was fully
analyzed (base `0x400000`, 3,881 procedures, 2,251 strings) and MSVC RTTI vtables were recovered for
`Sexy::Board` (`0x4c796c`, 44 methods), `Sexy::Points` (`0x4c7b64`), `Sexy::BuyRocketsWidget`
(`0x4c438c`), `Sexy::LevelUpDialog` (`0x4c4a64`), `Sexy::TalkingHead` (`0x4c7664`), and
`Sexy::WinTubeTricksApp` (`0x4c7c24`). Full Evidence IDs are listed in [`rea/README.md`](rea/README.md).

### Key Recovered Facts vs. Earlier Guessed Port

| Mechanic | Earlier Port (Guessed) | Original `RocketMania.RWG` (Ghidra 12.2) | Web Port Status |
|---|---|---|---|
| Board origin | `(240, 62)` | `(250, 78)` (`col*42+250`, `row*42+78`) | Documented (kept `240,62` for UI pole alignment) |
| Pipe masks (`0x4c78b8`) | 4 shapes (no stub) | 5 shapes incl. **stub** `[1,2,4,8]` (row 4) | **Restored** |
| Tile weight ramp (`0x4e6800`, `0x4e6828`) | Fixed `30/40/20/10` | Linear ramp `160/120/40/20/0` → `130/150/20/10/4..8` (C/A) or `174/130/20/8/8` (S) over `40/30/20` lvls | **Restored** |
| Board generation (`0x428780`) | `carveSolution()` | Random fill, loop while connected (no carve); hardcoded tutorial rows on first game | **Restored** |
| Ignition grace (`0x425410`) | `0.45 s` | `0x42` = **66 ticks = 0.66 s** | **Restored** |
| Classic timer (`0x42a770`) | `130/112/95 s` (−2/lvl) | **`130 / 100 / 80 s`** (constant per difficulty) | **Restored** |
| Level rocket target (`0x42a750`) | `12+(lvl-1)*4/+3` | **`min(49, lvl + 9)`** (1-indexed: 10, 11, …, 49) | **Restored** |
| Strategy start matches (`0x42a770`) | Always `10` | **`10 / 8 / 6`** (Easy/Med/Hard) | **Restored** |
| Strategy rocket score (`0x425e30`) | `100 * tier` | **Always `100`** (ignores tier) | **Restored** |
| Item spawn gate (`0x42a570`) | `8% + 2.8%*(lvl-1)` | `0` at lvl 1 (`lvl0=0`), **`1/(56-lvl0)`** for `lvl0<21`, **`1/30`** for `lvl0>=21` | **Restored** |
| Item unlocks (`0x42a600`) | All from lvl 1 | Coin `lvl0>=3` (w15), Gem `lvl0>=5` (w15), Clock Classic `lvl0>=7` (w10, guaranteed below `17..33s` or `10s`) | **Restored** |
| Gem values (`0x4231a0`) | `500/625/750/875/1000` | **`500 / 600 / 700 / 800 / 1000`** | **Restored** |
| Score formula (`0x4259c0`) | Capped coinMult `<=6`; bonuses skipped coinMult | **ALL** base pts (`fuse*5`, `rocket`, `gem`, `combo 2000/4000`, `5x-9x`, `extra match 300+500`) × `diffMult` × uncapped `max(1, coinsHit)` | **Restored** |
| Bonus coins (`0x42aa40`) | Random shower + `total*50` | `n>1?(n-1)*n:n-1`, × `(1+min(50,lvl0)*0.02)`, **Arcade ×1.5**; split into `10/5/2/1` | **Restored** |
| Bomb blast (`0x427c50`) | `3×3` square | Circle **`dr² + dc² <= 12`** (radius `√12 ≈ 3.46`) | **Restored** |
| Clock freeze (`0x424730`) | `+8 s` (cap 30 s) | **`+10 s`** (`1000` ticks), stackable | **Restored** |
| Arcade drag (`0x4281a0`) | Any non-full col | **`srcRow <= landingRow`** (same level or lower) | **Restored** |
| Arcade drop speed (`0x42a890`) | `1.65/1.30/1.00 s` | **`0.80 / 0.60 / 0.40 s`**, −`0.05 s/lvl` from lvl 11, min `0.20 s` | **Restored** |
| Arcade overflow (`0x426860`) | `5.5 s` | **`5.0 s`** (`500` ticks) + column shake `±1 px` | **Restored** |
| Rocket upgrades (`0x42ae10`, `0x4e6990`) | Lowest tier L→R | Priority **`[4,5,3,6,2,7,1,8,0]`** (center-outward), balanced cap (`≥3` rockets at tier), 5 coins/upgrade | **Restored** |
| Ranks (`0x4c7848`, `0x4e62e8`) | 11 ranks | **27 exact ranks** (`0` *Inquisitive Child* … `3,000,000` *Brother of Dragons*) | **Restored** (6 languages) |

### Verification
- `analysis/check_i18n.py`: 202 `en` keys, 110 used, `0` missing.
- `node --check` on all edited JS modules: pass.
- Automated Node unit suite covering 42 assertions across every restored table and formula: **42/42 PASSED**.

## 13. Ignition, Spark Traversal & Burn Animation RE & Restoration (2026-12-21)

Using the same Ghidra 12.2 session on `source/RocketMania.RWG`, the full ignition and burn animation
pipeline was decompiled (`0x42bdb0`, `0x41e770`, `0x41e630`, `0x41ec20`, `0x41d670`, `0x41d420`,
`0x425b50`, `0x425ca0`, `0x424730`, `0x425490`, `0x426370`, `0x4282a0`, `0x425a80`, `0x422df0`,
`0x4172f0`).

| Effect | Original `RocketMania.RWG` (Ghidra 12.2) | Web Port Implementation |
|---|---|---|
| 7 pipe color sheets (`0x42bdb0`) | Generated in HSV from `pipes.png`: `blue` (`+0x5f8`, orig), `gold` (`+0x5fc`, `45.75°`), `orange` (`+0x600`, `28.75°`), `red` (`+0x604`, `0.25°`), `red2` (`+0x608`, `337.25°`), `green` (`+0x60c`, `100°`), `white` (`+0x610`, grayscale) | Mapped directly to `pipes_*.png` in `board_draw.js` |
| Grace window flash (`0x41e770`, `0x425410`) | `0.66 s` (66 ticks): `pipes_white` base + `pipes_blue` overlay fading linearly `alpha = (1 - graceLeft/0.66) * 255` | **Adapted** (no blue path per user preference: keeps warm gold/red + linear additive white glow ramp) |
| Smooth rotation (`0x428340`, `0x426370`, `0x41e630`) | `±π/2` initial offset, quadratic ease-in `(elapsed+1)*0.025`/tick @ 100 Hz; grace cancels if disconnected (`0x4282a0`) | **Restored** (`board.js`, `board_burn.js`, `board_draw.js`) |
| Traveling spark (`0x425b50`, `0x425ca0`, `0x424730`) | Spawns at every lit col-0 west-open tile; travels `1/6` tile/tick (`0.06 s/tile`), marks destination `burnt` immediately & collects items | **Restored** (`board.js`, `board_burn.js`) |
| Dead-end overshoot spark (`0x424730`, `0x4c4cf0`) | Disconnected/border/already-burnt exits spawn `0.5`-tile overshoot spark at `1/3` tile/tick (`0.03 s`) | **Restored** (`board_burn.js`) |
| Burnt pipe state & clear (`0x41e770`, `0x425490`) | Unburnt wave = `pipes_blue`, burnt = `pipes_green` (stays visible, no individual fade); ALL wave tiles clear simultaneously when `sparks.length === 0` | **Adapted** (unburnt keeps warm gold/red instead of blue; burnt = `pipes_green`; simultaneous clear restored) |
| Spark & match flame sprites (`0x41d670`, `0x41ec20`) | Additive `matchflame.png`; sparks pick `rand()%10` every draw, left rail uses `(((tick%100)/10)+(y%7)+(y%5)+(y%3))%10` | **Restored** (`board_draw.js`) |
| Idle item pulses (`0x41d670`) | Coin glint every `800` ticks (`101`-tick sin), Bomb `+36%` pulse (`50/800`), Clock `+15%` pulse (`100/800`) | **Restored** (`board_draw.js`) |
| Rocket flight (`0x425a80`, `0x422df0`) | Linear lerp `(x,y) -> (x+200,y-200)` at `0.015`/tick (`~0.667 s`), exhaust at `(-10, +45)` | **Restored** (`fx.js`) |

## 14. Level-Clear Dragon Firebreathing Cinematic RE & Restoration (2026-12-21)

Decompiled from `source/RocketMania.RWG` (`0x425940`, `0x4163a0`, `0x416470`, `0x4164f0`,
`0x4166b0`, `0x416b10`, `0x428de0`, `0x4172f0` preset `0`, `0x419020`, `0x4192d0`, `0x4194d0`).

| Component | Original `RocketMania.RWG` (Ghidra 12.2) | Web Port Implementation |
|---|---|---|
| Cinematic timeline (`0x425940`, `0x426f40`) | `400` ticks (`4.00 s`) @ 100 Hz; `board+0x44c=500` (`5.0 s` tile jitter `±1 px`); cue at `t=0.40 s`, fire starts at `t=1.00 s` (`300` ticks = `3.00 s`), ends at `t=4.00 s` | **Restored** (`main.js`, `board_draw.js`) |
| Dragon head spring (`0x4163a0`, `0x4166b0`) | Starts `(200, -200)`, targets `(70, 310)` (`k=0.0025`, `damp=0.94`), tilt `angleVel = angleVel*0.99 + ax*0.01 - angle*0.0004`; exits to `(420, 80)` at `t=4.00 s` | **Restored** (`main.js`, `ui.js`) |
| Fire particle emitter (`0x4172f0` preset `0`, `0x419020`, `0x4192d0`) | Mouth `(headX+145, headY+95)`; `1` particle/tick (`100/s`) for `300` ticks; dir `normalize(2.5±0.3, 1.0±0.4)`, speed `2.5±1.0` px/tick, drag `1.0`, gravity `0`, life `100±20` ticks | **Restored** (`main.js`, `config.js`) |
| Fire sprite sheet (`0x4194d0` case 0) | Additive `explosion.png` (`675×91`, 15 frames `45×91`), frame `14 - floor((life/maxLife) * 14)` | **Restored** (`config.js`, `ui.js`) |
| Row sweep & puff (`0x416470`, `0x428de0`, `0x41d420`) | `rowsToClear = clamp(floor((headY+75 - 30) / 42), 0, 9)`; cleared tiles spawn 3-frame `dust_glow.png` puff (`11` ticks/frame) | **Restored** (`main.js`, `ui.js`) |

## 15. Original Video Alignment (`video/video1.mkv`, 2026-12-21)

Verified frame-by-frame against a 77 s capture of the shipped original game:
- **Opening splash (`5–7 s`)**: Uses `loadinggraphic.png` (640×480) with the measured amber-gold progress bar at `(155, 407, 329, 17)` and `"CLICK HERE TO PLAY!"` below; menu dragon glides in smoothly from the left onto `(165, 86)`.
- **Dragon head & body alignment (`menu.png`, `fire_05..14.png`)**: `body.png` (`180×294`) and `talkinghead.png` / `headrotate2.png` (`180×175`) render at **1:1 ratio** (no stretching) with `(0, +40)` vertical offset and a soft white halo aura. During level-clear firebreathing (`59.0–62.5 s`, `0x4166b0` branch `param_1[0x29] == 1`), `body.png` renders behind `headrotate2.png`, diving fast (`3.0 px/tick` while `y < 0`) then gliding steadily (`1.33 px/tick` while `y >= 0`) with gentle horizontal sway `72 + 20 * sin(y * 0.0125)` and no backdrop dim; dense additive `explosion.png` (`2/tick`, `1.25–1.97×`) sweeps from upper-right to horizontal beneath the bold golden `"Level Up!"` banner.
- **Rocket exhaust (`fire_01..02.png`)**: Launched rockets now trail additive 15-frame `explosion.png` fireball puffs down-left behind each rocket.
