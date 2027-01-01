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
* At the time of writing, no native disassembler provider was configured, so the early sections
  claim no pseudocode or runtime observation; REA Evidence was limited to PE identity, sections,
  imports, resources, exports, certificates and load config. (A Ghidra 12.2 pass was configured
  later on 2026-12-21 — see §12 — and the 2026-12-31 fidelity pass in §27 adds further decompiled
  facts. No native execution trace was taken at any point.)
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

## 16. Tutorial Dialog (`HintDialog`), Gameplay UI Alignment & Spark-to-Rocket Ignition (2026-12-28)

Decompiled directly from `source/RocketMania.RWG` using **REA `rea-agents@7.2.0` + Ghidra 12.2** and cross-checked against `video/video1.mkv` (`16 s` and `22 s`):

| Component | Address / Evidence ID | Recovered Fact | Web Port Status |
|---|---|---|---|
| `Board::Draw` layout | `0x41f540` (`ev_…`) | `city` `(116, 317)`, `ground` `(116, 382)`, `poleleft` `(195, 24)`, `poleright` `(492, 24)`, `GRID` `(250, 78)`, `wire` `(258, 36, 234×17)`, `10` lanterns spaced `22 px`, no outer wooden border | **Restored** (`config.js`, `board_draw.js`, `ui.js`) |
| Left match flames | `0x41ec20` (`ev_cbe57ac8…`) + `t22_02.png` | Flames centered directly on `poleleft.png` hooks (`x=221, y=98+r*42`), no synthetic rail/bracket; additive `matchflame.png` with exact frame formula + warm radial glow | **Restored** (`board_draw.js`) |
| `Coins Collected` HUD | `0x421b80` (`ev_5f084131…`) | Count centered at `(167, 447)` `#edf8e8`; `"Coins Collected"` at `(129, 468)` `#d9e4d4` | **Restored** (`ui.js`) |
| `Sexy::HintDialog` ctor & trigger | `0x408f60` (`ev_d67a3856…`), `0x42d670` (`ev_e5d15663…`) | Checks global/per-mode skip flags (`this+0x549`, `this+0x54a+mode`); `"Click Here To Play"` button, `"Don't show / this again"` checkbox | **Restored** (`storage.js`, `ui.js`, `main.js`) |
| `HintDialog::Draw` & cards | `0x40aef0` (`ev_3617877b…`), `0x409b30` (`ev_58174f66…`), `0x409b60`, `0x409ef0`, `0x40a890`, `0x40acc0`, `0x40a3c0`, `0x40a0e0`, `0x40a210` | **Classic (3 cards)** inside `CRect(30,100,560,280)`: `help1`, `help3`, `help2`. **Arcade (4 cards)** inside `CRect(24,110,572,260)`: `help1`, `help5`, `help8`, `help0`. **Strategy (4 cards)**: `help1`, `help4`, `help6`, `help7`. Each card fades in over `1.0 s` (`100` ticks) staggered by `1.0 s`; animated rotating corner tile inside `help1` cutout `(43,41,42,42)`, sliding tile on `help5`, danger flash on `help0`, blue `torch` row 2 on `help7`. | **Restored** (all 6 languages `en/zh-CN/ja/fr/de/es`) |
| First-move hint bubble | `t16_03.png` | `hintbubble.png` has English baked in; web port draws matching localized parchment speech bubble + floating dragon + `hintonpiece.png` + rotating arrow over a 1-click winning tile | **Restored** (`ui.js`, `main.js`) |
| Spark-to-rocket launch | `board.js` / `board_burn.js` / `fx.js` | Connected rockets remain mounted (`idle`) until the traveling spark reaches `c === cols - 1` and its east overshoot spark arrives on the rocket fuse; `rocket01..10.png` now fly without double `-0.65` rotation from exact clip position | **Fixed** |
| Level-clear cinematic (`00:59–01:02`) | `0x425940` (`ev_e743…`), `0x426f40` (`ev_c143…`), `0x4163a0` (`ev_4766…`), `0x416470` (`ev_da0c…`), `0x4166b0` (`ev_c5f5…`), `0x4172f0` preset `0`, `0x427d00` preset `0xb` (`ev_cd20…`), `0x428de0` (`ev_b95d…`) | Confirmed `glideMode = 1`, `tick 40` cue, `tick 100` dragon start `(200,-200) → (70,310)` with `emitRate = 2/tick`, `emitLeft = 300`, mouth `(headX+145, headY+95)`, `speed = 2.5±1.0`, `life = 100±20`; every cleared tile triggers emitter preset `0xb` (multicolored star sparkles, `speed ≤ 5.5`, `drag = 0.90`, `life = 50..120` ticks) | **Restored** (`main.js`, `ui.js`) |

## 17. LoadingScreen (`00:05–00:07`), Continue/Difficulty Dialogs (`00:11–00:13`) & Yellow Pipe Color (`00:23`) (2026-12-28)

Decompiled from `source/RocketMania.RWG` via **REA `rea-agents@7.2.0` + Ghidra 12.2** and verified against `video/video1.mkv`:

| Component | Address / Evidence ID | Recovered Fact | Web Port Status |
|---|---|---|---|
| `Sexy::LoadingScreen` | `0x4104b0` (`ev_c83f…`), `0x410bb0` (`ev_d7b8…`), `0x4111b0` (`ev_b7de…`) | `loadinggraphic.png` bg; stepped amber-gold progress bar (`155, 407, 329×17`) with **16-px cosine-feathered leading edge** (`alpha = cos(i * 0.0981746875)`); `"CLICK HERE TO PLAY!"` centered at `y = 438` (`h = 26`), normal `#b40000`, hover `#eb7d05`; waits for user click | **Restored** (`ui.js`, `main.js`, `?atb_ui=loading`) |
| `Sexy::ContinueDialog` | `0x402630` (`ev_7a37…`), `0x402ba0` (`ev_0616…`), `0x402b20` (`ev_17a3…`), `0x403380` (`ev_457f…`) | Left-side `dialog.png` `(4, 26, 314×424)` with floating dragon overlapping right edge; `"CONTINUE?"`, 4 body lines, `NEW GAME` (`h-150`) → `DifficultyDialog`, `CONTINUE SAVED GAME` (`h-90`) → resumes saved board; footer `( Level %d, Score %d, Difficulty %s )` (Strategy omits Level) | **Restored** (`storage.js`, `ui.js`, `main.js`, `?atb_ui=continue`) |
| `Sexy::DifficultyDialog` | `0x404380` (`ev_4a12…`), `0x404b20` (`ev_d25a…`), `0x404a70` (`ev_2014…`), `0x404d10` (`ev_8229…`) | Left-side `dialog.png` `(4, 26, 314×424)` + dragon floating beside right edge; `"DIFFICULTY"`, `EASY` (`h-300`), `MEDIUM` (`h-240`), `HARD` (`h-180`), `CANCEL` (`h-85`) | **Restored** (`ui.js`, `?atb_ui=difficulty`) |
| Left-connected yellow pipe | `0x42bdb0` (`ev_e506…`), `0x41e770` (`ev_781e…`) + `t23.png` | HSV hue table: `+0x5f8` blue (orig), **`+0x5fc` = `45.75°` (`0x4046e000`, `pipes_gold.png` `RGB(188,159,54)` / video `t23.png` `RGB(186,160,71)` = `H 46.4°`)**, `+0x600` = `28.75°` (orange), `+0x604` = `0.25°` (red), `+0x608` = `337.25°` (crimson), `+0x60c` = `100.0°` (green), `+0x610` = `-1.0` (white) | **Restored** (`board_draw.js`: `flow === 1` → `pipes_gold`) |
| Multi-rocket crowd "Ooh!" & Applause (`00:27–00:32`) | `0x425490` (`ev_e87c…`), sound table `0x4e6c48` | `n === 1`: silent (`-1`). `n >= 2`: **middle rocket apex (`idx === floor(n/2)`)** plays random `"Ooh!"` — `n=2,3`: `[0x10, 0x0f, 0x0c, 0x0d]` (`ooh11/08b/04c/05`); `n>=4`: `[0x0e, 0x0f, 0x0c, 0x0e]` (`ooh07b/08b/04c/07b`). Tiered applause: `0x1a + min(3, floor(n/2))` (`crowd1` / `crowd2` / `crowd3`) | **Restored** (`config.js`, `board.js`, `board_burn.js`) |

## 18. Post-Connection Flash & Burn Color Correction (`00:27–00:30`, 2026-12-28)

Cross-checking `video/video1.mkv` (`26.5–30.5 s`, frames `v1_flash/f_05.png`–`f_08.png`) against **REA `rea-agents@7.2.0` + Ghidra 12.2** decompilation corrects the earlier §13 assumption that slot `+0x5f8` was blue:

| Function | Evidence ID | Recovered Behavior |
|---|---|---|
| `0x00425410` | `ev_eedb2d5e230c123ba482d9c9afa261024cab3173dadab7951316953618891f19` | Sets `board+0x2e8 = 1`, `board+0x2f0 = groupId`, `board+0x2ec = 0x42` (`66` ticks = `0.66 s`), and moves every connected tile (`tile+0x74 == groupId`) from state `1` to state `4`. |
| `0x0041e770` | `ev_781ecb2ad9b8785671ef8772368b78bc2df2fd0f6b32093b7b454f695355330f` | When `tile+100 == 4` and `board+0x2ec >= 0` (`f_05` → `f_06`): draws **`+0x610` (`pipes_white`)** as opaque base, enables `SetColorizeImages(true)` (`0x443183`) with `Color(255,255,255,alpha)` (`0x44315f`, normal alpha blend), and draws **`+0x5f8` (`pipes_orange` in the shipped game — NO blue path!)** fading in linearly `k = 1 - igniteTimer / 0.66`. When `board+0x2ec < 0` (`f_07` → `f_08`): unburnt tiles (`tile+0x60 == 0`) render solid **`pipes_orange`**, while burnt tiles (`tile+0x60 != 0`) render **`pipes_green` (`+0x60c`)**. Non-connected match-side tiles stay `pipes_gold` (`+0x5fc`), rocket-side stay `pipes_red` (`+0x608`), unconnected stay `pipes_white`. |
| `0x0041e690` | `ev_bb4a5e31ffcbb393e21fd4fb385f6fd22863643a49bc1ff2a1eb8c3e2c6e6d14` | Draws additive (`SetDrawMode(1)`, `0x443175`) pipe overlay sprites (`+0xac` / `+0xb0`) for special state `tile+0x50 == 1` or blinking every `50/100` ticks when `tile+0x50 == 0 && param_3 == 2`. |
| `0x00425b50` | `ev_6132b111076161f6db0813c0bccd9c6cfa927cdbc1d019d195b32086225d9835` | At end of the `0.66 s` grace window, spawns sparks (`0x425ca0`) at every col-0 west-open connected tile and plays sound `0x18` (`fuse_burning_01d_short`). |
| `0x00425ca0` | `ev_fdd6e1995b9376e147da1b49786571cfbcd858a883c5446c3dde711844354b4d` | Marks destination tile `tile+0x60 = 1` (`burnt = true`) immediately on spark spawn, flipping it from `pipes_orange` to `pipes_green` as the flame passes. |

- **Web Port Status**: **Restored** in [`board_draw.js`](../web/src/board_draw.js) (`drawPipeAt` now accepts `skipShadow` and preserves `ctx.globalAlpha` so the white→orange cross-fade isn't clobbered; `drawTile` cross-fades `pipes_white` → `pipes_orange` with normal alpha over `0.66 s`, then shows `pipes_orange` unburnt / `pipes_green` burnt; `drawVectorPipe` maps `pipes_orange` to `#ff9a2e`).

## 19. Multi-Rocket Bonus Coin Drop & Connect-to-Settle (`00:42–00:45`) + Left-Side Fuse Score Counter (`f_07`–`f_09`) (2026-12-28)

Decompiled from `source/RocketMania.RWG` via **REA `rea-agents@7.2.0` + Ghidra 12.2** and verified against `video/video1.mkv` (`v1_coins/c_03, c_06, c_12, c_14, c_15, c_16.png` and `v1_flash/f_07, f_08, f_09.png`):

| Feature | Address / Evidence ID | Recovered Behavior |
|---|---|---|
| Bonus coin / match formula | `0x0042aa40` (`ev_2e23407c…`) | At end of burn (`0x00425490` → `0x00425732`): **Classic/Arcade** `n >= 2` adds `(n-1)*n` scaled by `(1 + min(50, lvl0)*0.02)` (Arcade `×1.5`) into `pendingCoins`; **Strategy** `n >= 3` adds `n - 2` bonus matchsticks. |
| Greedy denom split & drop dispatch | `0x00428d10` (`ev_bf84acd9…`) | Decomposes `pendingCoins` into `[10, 5, 2, 1]` and calls `0x00423d10` per coin (or `0x00423e20` per Strategy matchstick). |
| Upper-half tile placement | `0x00423d10` (`ev_17db7993…`), `0x00423e20` (`ev_ce9c8d06…`) | Picks `col = rand()%cols`, `row = rand()%floor(rows/2)` (upper half `0..3`), scans for an existing non-burning tile with no item, attaches coin entity (`type=6`) or match (`type=10`), and plays SFX `0x19`. **Does NOT credit `coinBox` yet!** |
| Spark pickup & jar flight | `0x00423270` case `6` (`ev_a9d8eaeb…`), `0x00423120` (`ev_c6c685c1…`), `0x00423200` (`ev_63a65e5f…`), `0x00424730` subtype `7` (`ev_f1ad08aa…`) | When a spark hits a coin tile, detaches the coin (subtype `7`) and flies linearly to the **`Coins Collected` jar `(0x87, 0x1a4)` = `(135, 420)`** at `0.02`/tick (`0.50 s` @ 100 Hz). Credits `coinBox` (`+1/+2/+5/+10`) and plays chime (`ching_01`/`02`/`05`; `10` plays both `02`+`05`) **only on arrival** (`c_14`→`c_15`→`c_16`: `0`→`3`). |
| Left-side rolling fuse counter | `0x00429050` (`ev_8bb3c646…`), `0x00429060` (`ev_318fc12e…`), `0x00429080` (`ev_6a5f4d2f…`), `0x00425a60` (`ev_83771422…`), `0x004290b0` (`ev_5bd1f148…`), `0x00429230` (`ev_f1f5df65…`) | `fuseRow` = middle lit col-0 match row (`0x429060`); `fuseCount` increments `+1` per spark-lit tile (`0x429050`). Draws `floor(count * 5 * diffMult)` at `x = colToX(-1) - 30 = 178`, `y = rowToY(row) + 28 = 106 + row*42`, colored via `HSLToRGB(min(255, count*5), 255, 128)` (`5` red-orange → `60` yellow-green → `85` bright green). After burn finishes, spawns subtype `9` fading linearly over **`255` ticks (`2.55 s`)**. |

- **Web Port Status**: **Restored** in [`board.js`](../web/src/board.js), [`board_burn.js`](../web/src/board_burn.js), and [`board_draw.js`](../web/src/board_draw.js).

## 20. Final Clear No-Refill, Transparent Tile Bed & `LevelUpDialog` (`00:59–01:04`, 2026-12-28)

Verified against `video/video1.mkv` (`v1_lvlup/l_02.png`, `l_07.png`, `l_11.png`, `l_13.png`, `l_16.png`) and decompiled from `source/RocketMania.RWG` via **REA `rea-agents@7.2.0` + Ghidra 12.2**:

| Component | Address / Evidence ID | Recovered Behavior | Web Port Status |
|---|---|---|---|
| Final clear no-refill | `l_02.png` + `board.js` `finishBurn()` | The launch that reaches `launchedThisLevel >= target` compacts existing tiles **without** refilling new tiles or dropping bonus coins/matches. Also removed duplicate Strategy match drop from `game.js`. | **Fixed** (`board.js`, `game.js`) |
| Empty cell transparent bed | `l_02.png`, `l_07.png`, `c_14.png` | `tile2.png` is drawn **only** where `grid[r][c]` is occupied (no solid `#153527` background fill behind empty cells), so dragon fire-swept rows & final-clear holes expose the night sky, stars, and city silhouette. | **Fixed** (`board_draw.js`) |
| `Sexy::LevelUpDialog::Draw` & `Update` | `0x0040f660` (`ev_54643c07…`), `0x00410340` (`ev_a8c38ebd…`), `0x0040f5a0` (`ev_eea1dfec…`), `0x0040c9c0`..`0x0040ce00` | Fullscreen `RankBackground.png` (`640×480`); attic window firework clip `(91, 60, 372×109)` with `city.png` at `(91, 122)`; `"Well Done!"` centered at `y=45`; `rankstrip.png` (`200×6000`, 30 frames `200×200`) at `(220, 90)` atop the bronze urn; pulsing HSL rank title at `(306, 355)` with 2-layer shadow; left ceramic vase rotating stats centered at `x=97` (`0x61`) cycling every `1.50 s` (`150` ticks, clickable to advance); floating dragon on the right with lip-sync; bottom baked scroll button `(178, 433, 250×43)` for `"START THE NEXT LEVEL"`. | **Restored** (`ui.js`, `main.js`, `i18n.js` 6-language sync) |

## 21. Level-2 Coin Upgrade Hint (`01:07–01:09`) & `"Get Ready!"` Cue (`01:10–01:11`) (2026-12-28)

Verified against `video/video1.mkv` (`v1_coin_hint/h_02, h_04, h_06.png` and `v1_getready/g_02, g_04.png`) and decompiled from `source/RocketMania.RWG` via **REA `rea-agents@7.2.0` + Ghidra 12.2**:

| Feature | Address / Evidence ID | Recovered Behavior | Web Port Status |
|---|---|---|---|
| Coin upgrade `HintDialog` (case `6`) | `0x0042d670` (`ev_80acecdc…`), `0x00408f60` (`ev_b978145b…`), `0x0040aef0` (`ev_a75bf00d…`) | Compact single-topic dialog (`dialog.png`, `(52, 78, 536×262)`) checking global skip (`app+0x549`) and per-topic skip (`app+0x54a + 6`). Displays `"Collect coins to upgrade rockets!"`, fading `coingold.png` (`5`), `"Coins drop when you launch many rockets at once."`, `"Five coins will upgrade one rocket."`, `"Click Here To Play"`, and `"Don't show this again"`. Also catalogs cases `3/4/5/7` (Gem, Bomb, Clock, Bonus Matches). | **Restored** (`storage.js`, `i18n.js` 6-language, `ui.js`, `main.js`, `?atb_ui=coinhint`) |
| `"Get Ready!"` voice & banner | `0x0041f540` (`s_Get_Ready__004e6640`), `get_ready_02.ogg` (`1.07 s`) | Plays `voiceGetReady` (now preloaded in `audio.js` `CORE`) with peeking dragon lip-sync and bold golden `"Get Ready!"` banner (`1.5 s`) when entering Level 2+ or dismissing the coin upgrade hint. | **Restored** (`audio.js`, `ui.js`, `main.js`) |

## 22. Sidebar Peeking Dragon Sway Alignment (`00:35–00:37`, 2026-12-28)

Verified against `video/video1.mkv` (`v1_dragon/strip.png`) and decompiled from `source/RocketMania.RWG` via **REA `rea-agents@7.2.0` + Ghidra 12.2**:

- **`Sexy::TalkingHead::Update` (`0x004166b0`, `ev_c5f5bc56…`)** & **`Draw` (`0x00416b10`, `ev_ea77f550…`)**:
  - Idle sway uses `sin((tick + 0x1bb) * 0.02)` horizontally (`2.0 rad/s`) and `sin(tick * 0.027777777777777776)` vertically (`1/36 rad/tick`).
  - Default resting mouth frame is **`4`** (closed smile); mouth frames only cycle while a voice line is actively playing.
  - During gameplay the dragon stays permanently emerged (`outofhole06.png`) and never retracts/disappears back into the hole.
- **Web Port Status**: **Restored** in [`ui.js`](../web/src/ui.js) (`sidebarDragonFrame` returns `5`, `sidebarDragonOut` returns `1`, `drawSidebarDragon` applies the exact sway frequencies + subtle tilt and keeps frame `4` when silent).

## 23. Dragon Head-Body Neck Alignment Fix (`00:09`, 2026-12-28)

Verified via assembly disassembly of `Sexy::TalkingHead::Draw` (`0x00416b10`, `ev_ea77f550…`) and `.rdata` double constant `0x004c7790 = 40.0` against `video/video1.mkv` (`v1_neck/n_02.png`):

- `shadow.png` (`+0x90`): `(0, 0x28)` = `(0, 40)`
- `body.png` (`+0x88`): `(headX, 0x14)` = `(headX, 20)`
- `head` (`+0x828`): `(headX, 40.0 - headX)` (`idle headX = 15.0` → `(15, 25)`)
- Earlier port placed `body.png` at `(0, 40)` and `head` at `(0, 0)` — a **45 px vertical error** exposing the neck stump (`y = 143`) below the dragon's jaw (`y ≈ 125`).
- Anchoring `head` at `(0, 0)` keeps all call sites stable with exact relative offsets **`shadow (-15, 15)`** and **`body (0, -5)`**. Verified visually for both `talkinghead.png` and `headrotate2.png` (`v1_neck/check_dragon.png`).

## 24. Coin Drop, Flame-Touch & Jar-Arrival Audio Logic (`00:44–00:45`, 2026-12-28)

Verified directly from `source/RocketMania.RWG` sound table `0x004e6c48` and decompiled functions `0x00423d10`, `0x00423120`, and `0x00424730`:

| Moment | Function / Address | Sound Table IDs (`0x004e6c48`) | Rule |
|---|---|---|---|
| Coin / bonus match drops onto board | `0x00423d10` (`ev_17db7993…`) | `0x19` = `Magic Tinkeling Sound With Ping 01b` (`tinkle`) | Played once per dropped coin/matchstick. |
| Flame spark touches coin tile | `0x00423270` case `6` → `0x00423120` (`ev_c6c685c1…`) | `0x29` = `Ting 02b shift 2` (`ting2`), `0x2a` = `shift 4` (`ting4`), `0x2b` = `shift 6` (`ting6`), `0x2c` = `shift 8` (`ting8`) | **Escalates by number of coins touched in the current burn (`board+0x490`, clamped at `0x2c`), NOT by denomination!** Also spawns `"Score x N"` when `board+0x490 >= 2`. |
| Flying coin arrives at jar `(135, 420)` | `0x00424730` subtype `7` (`ev_f1ad08aa…`) | `0x09` = `Ching 01` (`coin1`), `0x0a` = `Ching 02` (`coin2`), `0x0b` = `Ching 05` (`coin5`) | **Varies by denomination**: `1 → 0x09`, `2 → 0x0a`, `5 → 0x0b`, `10 → 0x0a + 0x0b` (plays both!). |

- **Web Port Status**: **Restored** in [`audio.js`](../web/src/audio.js) (`CORE` preload), [`board.js`](../web/src/board.js) (`coinTouchCount` reset + `tinkle` drop cue), and [`board_burn.js`](../web/src/board_burn.js) (`ting2`/`ting4`/`ting6`/`ting8` escalation + `"Score xN"` popup on spark touch).

## 25. Bomb, Clock (Time Freeze), Gem & Bonus Match Audio & Animations (2026-12-28)

Decompiled from `source/RocketMania.RWG` (`0x00423270`, `0x00424730`, `draw_entity_over.c`) and matched against sound table `0x004e6c48`:

| Item | On Spark Touch (`0x00423270`) | Animation | On Detonation / Arrival (`0x00424730`) |
|---|---|---|---|
| **Bomb** (`case 0 → 1`) | `0x33` = `Fuse Burning 01` (`fuse`) | Swells `scale = 1.0 + ticks * (1/42) * 0.3` for **`85` ticks (`0.85 s`)** (`draw_entity_over.c` line 259) | Plays `0x32` = `Explosion 01` (`bomb`) **twice**, screen shake (`0.25 s`), circular blast `dr² + dc² <= 12` (`0x427c50`). |
| **Clock** (`case 0xc → 0xd`) | `0x2d..0x31` = `Gem Picked Up` (`gem`..`gem4`, escalating by `board+0x494`) | Flies to top lantern **`(376, 40)`** at `0.02/tick` (`0.50 s`) | Plays `0x34` = `ot_new_ice_cubes_02b` (`ice2`), adds **`+10 s`** (`1000` ticks) freeze time, lanterns turn frozen. |
| **Gem** (`case 2 → 3`) | `0x2e..0x31` = `Gem Picked Up shift 1..4` (`gem1`..`gem4`, escalating by `board+0x494`) | Flies to score plate **`(40, 70)`** at `0.02/tick` (`0.50 s`) | Adds gem value (`500/600/700/800/1000 × diffMult`). |
| **Bonus Match** (`case 10 → 0xb`) | `0x2d..0x31` = `Gem Picked Up` (`gem`..`gem4`, escalating by `board+0x494`) | Flies to **`(40, 70)`** at `0.02/tick` (`0.50 s`) | Adds `+1` match (overflow >= 20 converts to bonus score). |

- **Web Port Status**: **Restored** in [`config.js`](../web/src/config.js) (`ice2`), [`audio.js`](../web/src/audio.js) (`CORE` preload), [`board.js`](../web/src/board.js) (`bombFuses`, `itemFlights`, `gemTouchCount`), [`board_burn.js`](../web/src/board_burn.js), and [`board_draw.js`](../web/src/board_draw.js).

## 26. Rocket Upgrade Coin-Flight Animation (`Sexy::BuyRocketsWidget`, 2026-12-28)

Decompiled from `source/RocketMania.RWG` (`0x00401010`, `0x00402070`, `0x00401530`, `0x0042ae10`, `0x0042ada0`, `0x0042add0`):

- **Cost & selection (`0x0042ae10` / `0x0042ada0`, `ev_bc59b241…` / `ev_b5fe7fec…`)**: **`5` coins** per `+1` rocket tier (max `10`). Priority order **`[4, 5, 3, 6, 2, 7, 1, 8, 0]`** (center-outward), capped at the highest tier with `>= 3` rockets.
- **Parallel staggered coin stream (`0x00401010`, `ev_ce0872c4…`)**:
  - For each upgrading rocket row `r`, spawns **5 coins** staggered **`-0x32` (`-0.50 s`)** apart from the Coins Collected jar **`(0x8c, 0x18d)` = `(140, 397)`** to rocket **`(colToX(6)+10, rowToY(r)-10)` = `(512, 68 + r*42)`**.
  - When all rockets are max tier (`10`), up to **15 coins** fly staggered **`-0xe` (`-0.14 s`)** to the score plate **`(60, 45)`** converting `coinBox * 500 * diffMult` into `"Bonus Points!"`.
- **Exact tick timeline & sounds (`0x00402070`, `ev_cce778f9…` / `0x00401530`, `ev_7319fc04…`)**:
  - **`tick 0`**: `coinBox -= 1`, plays **`0x11` = `coin_leaving_treasure_chest_05.ogg`** (`coin10`).
  - **`tick 0..0x37` (`0..0.55 s`)**: coin arcs to target rocket.
  - **`tick 0x37` (`0.55 s`)**: plays **`0x1a` = `rocket_being_bought_02.ogg`** (`rocketBuy`) + sparkle burst. On the **5th coin (`i === 4`)**, bumps `rocketLevels[r] += 1` (`0x0042add0`) and plays **`0x26` = `magic_rocket_upgraded_03.ogg`** (`upgrade2`).
  - **`tick 0x38..0x55` (`0.55..0.85 s`)**: additive `rocket-glow_glow` flash behind the upgraded rocket.
- **Web Port Status**: **Restored** in [`config.js`](../web/src/config.js) (`rocketBuy`), [`audio.js`](../web/src/audio.js) (`CORE` preload), [`i18n.js`](../web/src/i18n.js) (6-language), [`game.js`](../web/src/game.js) (`planRocketUpgrades()`), [`ui.js`](../web/src/ui.js) (`drawUpgrading()`), and [`main.js`](../web/src/main.js) (`startUpgradeSequence()` / `updateUpgradeAnim()` / `?atb_ui=upgrade`).

## 27. Bitmap-Font Atlases, Cursors & Sidebar Fidelity Pass (2026-12-31)

### 27.1 Sexy::Font rendering semantics (loader `FUN_0042b9b0`)

Exactly 12 font atlases are loaded by game code; `RM.Config.FONT_IMAGES` is
restricted to those 12 and every UI string renders through them
(`web/src/bitmap_font.js` + generated `font_data.js`). Recovered semantics:

* Atlas layout: `RectList` is a single row of glyph cells; `OffsetList` holds
  per-glyph `(dx, dy)` with `dy` always 0; `WidthList` is the pen advance.
  Space is advance-only. A zero-width rect skips the blit but keeps the
  advance. Kerning is a lookahead pair adjustment.
* Vertical anchor: `cell_top = baseline − ascent`; `BF.draw`'s y is the
  baseline, with optional alpha/shadow/color/align.
* Runtime plumbing: the font table lives in the app struct via `this+0x4dc`;
  the image pool is a sub-struct at `+0x5a4` (slot stride 4):
  `0x5b4 = Arial8Bold` … `0x5e0 = MyriadCondensedWeb11`.
* Per-font ascent / space / kerning: DomoAregato 11/14/22/36 → ascent
  13/17/27/44; Arial8/8Bold ascent 11; Arial10/10Bold ascent 12;
  Verdana12/18Bold ascent 16/24 (no kerning); ShowcardGothic22 ascent 23
  (no kerning; backtick is zero-width advance-only); MyriadCondensedWeb11
  ascent 13.
* Tinting: 10 atlases are white and tintable via an offscreen `source-in`
  cache per font+color. DomoAregato22Bold/36Bold carry baked fire gradients
  and are drawn as-is.

### 27.2 Cursor artwork

See [`asset_parity.md`](asset_parity.md) §"Wired original artwork". Summary:
the four `cursor_*.png` names sit in the loader table at `0x4e6a80`
(FUN_0042b7d0, `images/` prefix); the only `CreateCursor` sites
(`0x46d80f`/`0x46d82f` inside `FUN_0046d0d0`) build two embedded 32x32 hand
cursors with hotspots (11,4) and (15,10) stored at app+0x41c/app+0x420;
`WM_SETCURSOR` routes through `FUN_0046a005` to vtable slot +0x20
(unresolved). The PNG→CSS-role mapping is a documented judgment call.

### 27.3 Binary-exact sidebar (`Sexy::Draw`, digit loop @`0x41fd6e`)

* Score: digits only, no thousands commas, DomoAregato14Bold `#c00a0a`
  (the `0xde` red-channel ambiguity is documented; 0xc0 chosen), baseline
  y=98, right-to-left on a fixed 13px pen, rightmost digit starting at
  `x = 101 − trunc((8 − len) * 13 / 2)`. Red flash `#ff1414` belongs to the
  gameover states.
* Level line: `sprintf("Level  %d")` @`0x41fdf5` (TWO spaces), Arial8Bold
  `#ffff80` alpha 200/255 at (64,130) — drawn only when mode !== "strategy".
* Mode line: `"%s %s"` @`0x41ffbd` (ONE space), Arial8Bold alpha 180/255 at
  y=138 in strategy, else alpha 160/255 at y=146.
* Counter: a single gold DomoAregato11Bold digit `#eeb122`, right-aligned at
  x=34, baseline y=193 (all modes). Strategy additionally overlays
  `matchesleft.png` (128x44, torch + "left" baked) at (0,160,128,44) over
  column.png's rocket band.
* Sidebar banner labels (Options/Pause/Quit) are baked into `column.png`;
  the port registers bare hit regions and swaps in the 107x35
  `*roll`/`*press` art on hover/press at (10,209)/(10,245)/(10,440).

### 27.4 Verification

* `web/selftest.html` full pass via `analysis/_run_selftest.mjs` (real-time
  CDP; virtual time starves rAF): 145 manifest PNGs decode at source
  dimensions; classic/arcade/strategy chains green.
* Visual captures: `snapshots/sidebar_compare_*.png` (original vs port),
  `snapshots/sidebar_hover_press_compare.png`,
  `snapshots/overlay_test_*.png`, `snapshots/hint_bubble_port.png`
  (original `hintbubble.png` + `hintonpiece.png` pulse highlight).

## 28. GameSelector main menu (2026-12-31 deepening pass)

### 28.1 Binary structure

* `GameSelector` RTTI `0x4e4624`; constructor `FUN_00404e30` copies the label
  strings into widget records: `"High Scores"` @`0x4e464c` (pointer refs at
  `0x4053eb`/`0x405469`), `"Options"` @`0x4e4644`, siblings at `0x4e462c`..
  `0x4e4648`; the caption `"Select a game type from the list to the left.
  Try them all!"` @`0x4e45e0` sits in the 7-entry hint table `0x4e44d0`.
* The menu carries exactly six slabs: no title art (the title belongs to the
  loading screen) and no Help/About buttons (neither exists in the original).

### 28.2 Video measurements (video1.mkv f_010, scale 1.125)

* Slabs: tops 168/211/253/304/347/390, h 32, x=6 w=128 (`darkbutton.png`
  124x35 stretched).
* Labels: DomoAregato14Bold scale 1, centered x~70; mode group mint
  `#97bcab` (video core pixel (150,187,170)), system group pale `#92a8bd`
  (video core (147,169,192)) -- both at full brightness, i.e. the original
  applies no dimming over menu text.
* Caption: Verdana12Bold scale 1 `#74c3c3` (video core (116,198,197)), ink
  x 72.0..564.4, y 446.2..461.3; atlas ink rows 3..18 (ascent 16) solve the
  baseline to 459.2/459.3 from both ends -> baseline 459.
* Label baseline: atlas ink-top rows against the video ink tops solve to
  top+22.2..top+23.4 (mean 22.8); naive cell centering would give top+21 but
  the footage sits ~1px lower. Adopted top+22; the post-fix capture places all
  six vertical ink centers within +-0.9px of the video (mean -0.26).

### 28.3 Overlay removal (double-darkening)

* The first deepening draft drew a left-wall tint gradient
  (`rgba(6,18,18,.82)` -> 0 over x 0..300) plus a post-UI vignette on top of
  `selectback.png`. Pixel probes showed the menu side at 35-40% of the
  footage brightness at (60,60)/(60,440) while `selectback.png` itself matches
  the footage ((57,99,173) vs video (73,104,159)): the art already carries the
  original cliff-wall grading. Both overlays were removed from `drawMenu`;
  labels and caption now render at full atlas color.

### 28.4 High Scores

* The sixth slab opens the local high-scores screen. The original button
  targeted a PopCap online service (`result.txt` / `www.popcap.com` strings);
  the local board is the offline equivalent and is documented as out of scope
  for network parity.

### 28.5 Verification

* `analysis/_wm_verify_menu.py` (same ink predicates on the port capture and
  the video ground truth): centers within +-1.7px, y boxes within +-1.4px
  except the Options bottom (the video predicate clips the faint `p`
  descender); caption x 72..566, center 319, y 447..461.
* `analysis/_shot_menu.mjs` captures `snapshots/menu_port.png`,
  `menu_port_hover.png`, `menu_port_farewell.png` at 1280x960. Farewell is
  entered by setting the state directly: `quitApp()` calls `window.close()`,
  which tears down the CDP target and hangs the capture.
* `web/selftest.html` asserts six slabs including `highscores`; full pass via
  `analysis/_run_selftest.mjs`.

## 29. Difficulty & Continue Dialog Pixel Alignment (2027-01-01)

Deepening pass over §17: both dialogs were re-measured against the fresh
`video1fps` captures (`f_013.png` Continue, `f_014.png` Difficulty, 960x540,
content x 0..720 = logical 640x480 at device scale 1.125) and rebuilt to
pixel lock. The recording was captured with HDR enabled on an SDR-only
binary, so video colours carry a lift plus compression bleed; the port side
is verified exact (tolerance 0) and the video side with ±9 per channel.

### 29.1 Binary layout (`FUN_00404a70`)

* `FUN_00404a70` is the `Sexy::DifficultyDialog` slab layout routine: it
  computes the EASY/MEDIUM/HARD/CANCEL button rects from the dialog rect
  using the `h-300`/`h-240`/`h-180`/`h-85` offsets already recovered in §17.
  Hover handling does not live there — it is inside the button vtable draw
  function, which repaints the slab in its roll state.
* `dialogbutton.png` carries a 2px transparent margin in the asset dump and
  no sprite in the dump carries the measured video palette (weak sage border
  ~(122,138,124) on (184,179,173) fill with the (187,185,179) inner
  highlight). Both dialogs therefore draw their slabs procedurally from the
  native corner template at native scale (`drawSlab`: IN=8, BAND=4, STEP=2;
  notched corners are true cutouts so the panel shows through). The 9-slice
  `dialog.png` ring is still used for the panel frame, with flat (175,171,162)
  interior from inset 10 and the native corner cells redrawn on top.

### 29.2 Video measurements (logical coordinates, scale 1.0)

* Panel: (5,27,418,423), content centre x=214. Footer Arial10 `#818a7f`
  baseline y=431; the verifier samples y418..435, which deliberately
  excludes the y442 bevel row of the panel's bottom edge.
* Title ShowcardGothic22 scale 1 `#2f6554`, baseline y=91.5, centred
  x=214. Continue body Verdana12Bold scale 1 `#2f6554`, baselines
  151.5/181.5/211.5/261.5 (dy=0 on all four).
* Slabs x=39 w=351: Continue NEW GAME (39,303,351,48) and CONTINUE SAVED
  GAME (39,363,351,48); Difficulty EASY (39,152,351,50), MEDIUM
  (39,213,351,48), HARD (39,272,351,49), CANCEL (39,368,351,37).
* Labels ShowcardGothic22 scale 1, resting `#5a8b7d`, hover `#c3c3c3` —
  hover tints the LABEL only, never the slab fill (settled by an f_014 EASY
  region probe). Baseline = `y + h/2 + ascent*sc/2`.
* The peeking dragon is drawn last at (412,98) scale 0.99.
* Font slot locks re-confirmed against `font_data.js`: title slot `0x5c8` =
  ShowcardGothic22 (ascent 23, spaceWidth 6, imgH 29), body `0x5c0` =
  Verdana12Bold (16/6/19), footer `0x5bc` = Arial10 (ascent 12, spaceWidth
  4, imgH 15) — all native scale 1.0.

### 29.3 EASY hover-border residual (resolved, no code change)

A full-width border scan of f_014 found the EASY top border one device row
lower than the locked geometry on 52/52 sampled columns (deviation 172 vs
the locked row on every column), while MEDIUM matched on 50/52. That is an
offset of +0.9px (EASY) / +0.3px (MEDIUM) from the locks — inside the 1px
compression-blur tolerance of the HDR recording; the earlier "+1.8px"
reading was a single-column artifact. EASY keeps y=152 unchanged, and
`analysis/_wm_verify_diff.py` verifies EASY structurally (fill/border/
highlight/notch probes at exact coordinates plus ink-alignment) instead of
probing the blurred video border row.

### 29.4 Verification

* `analysis/_wm_verify_diff.py`: 42/42 PASS — family A ink alignment (9
  text blocks, dx≤1.5/dy≤2.0/overlap≥0.5), family B port-exact colour
  probes (17, tolerance 0), family C video loose probes (8, ±9 per channel),
  family D panel teal-band presence (8). Ground truth:
  `snapshots/video1fps/f_013.png`/`f_014.png` vs
  `snapshots/continue_port.png`/`difficulty_port_hover.png` captured by
  `analysis/_shot_continue.mjs`/`_shot_difficulty.mjs`.
* The original Sexy::Font atlases bake glyph cores at alpha 253 (the
  ShowcardGothic22 alpha histogram peaks at 253 with 17205 px), so ink
  composited over an opaque fill lands ±1 per channel off the pure tint.
  `web/selftest.html` compares label tints with ±2 tolerance for this
  reason; exact-match assertions would be wrong against the source art.
* `web/selftest.html` regression block (font metrics, space/letter-spacing
  advances, slab fill/border/highlight/notch cutout, panel flat interior +
  native teal corner, resting/hover label tints): full pass via
  `analysis/_run_selftest.mjs` (now accepts an optional page argument).

## 30. Loading-screen caption font (2027-01-01)

* The video1fps f_006..f_008 caption `CLICK HERE TO PLAY!` is a comic handwriting face:
  device ink rows 496..513 (logical 440..456), x 222..495 (logical 197..440), dark red lifted
  by the HDR cast. The gold loading bar above it (device rows 455..480) is a separate ink
  cluster and must stay excluded from caption predicates.
* Binary: constructor `FUN_004104b0` assigns font slot 0x5cc (Arial10Bold) to widget
  `param_1[0x24]` and slot 0x5d8 (DomoAregato14Bold) to `param_1[0x25]`; the caption draw
  inside `FUN_004111b0` goes through `param_1[0x25]`'s vtable+0x34 with box
  `(0x140-(w+8)/2, 0x1b6, w+8, 0x1a)`. The caption is therefore DomoAregato14Bold, centred at
  x=320 logical, box top 438 — the port's previous Arial10Bold was the auxiliary label's slot.
* Scale: logical 1.0 (video 1.125x). Native advance sum 248 logical px minus the `AY` kern
  -2 = 246, matching the eroded video ink width (242.6 logical); cap 17 logical vs video 16.9.
* Baseline 456 logical = box top 438 + 1 px pad + ascent 17. Port ink rows 439..456 vs video
  440..457: the video cap-top row is eroded by one row and its row 457 (n=5) is compression
  bleed; row 439 on the port carries only the 4 px of the rounded C/k tops.
* Residuals recorded, not chased: dx 1.58 logical (asymmetric erosion over the textured
  splash; the port centre is exact per the binary formula), dy 0.69, overlap 0.98. The caption
  verifier therefore uses dx tol 2.0 where the dialog verifier uses 1.5.
* Verification: `analysis/_wm_verify_caption.py` 12/12 (frames f_006..f_008 mutually stable
  to 0.00 logical px); `web/selftest.html` gains 4 caption assertions (DomoAregato14Bold
  metric 17/13/24, advance 246 incl. the AY kern, ink row span 440..456); capture via
  `analysis/_shot_loading.mjs` (atb_ui=loading probe) to `snapshots/loading_port.png`.

## 31. Level-up cinematic audio & timing (video 00:58–01:03) (2027-01-01)

The segment 00:56–01:06 is ONE continuous Level-1 sequence: lit-fuse board (00:56–00:58.5) →
"Level Up!" banner + fire sweep from ~00:59.0 → dragon glide + roar through 01:02.5 → "Well
Done!" rank/attic screen from 01:03.00 (frame-exact cut at 30 fps). Banner onset measured at
the `t_090`→`t_092` frame-size jump (00:58.97–00:59.03, `analysis/_v_30/` frame `t_NNN` =
00:56.0 + (NNN−1)/30 s); rank cut at the `t_211` size jump = 01:03.00.

### 31.1 Clear trigger is settle-gated, not a fixed wait

`0x425490` gates the clear on the board settle state: `board+0x530 != 2 && score >= 1 &&
state ∉ {4,5} && board+0x530 == 1` → call `0x425940`. `0x425940` sets `board+0x44c = 500`
(5.0 s tile jitter = the port's `clearShake`), state = 4, timer = 400, and calls
`FUN_00416e50(snd, 0, ·)` — a music fade-out, NOT a new track. There is no dead wait: the
clear fires the moment the board settles while the last volley's rockets may still be in
flight.

### 31.2 Music envelope semantics (`FUN_00416e50`)

`FUN_00416e50(this, param_1, param_2)` sets the volume envelope `this+0xb4 =
(-(param_1 != 0) & 0x18) − 0xc`: param_1 = 1 → +12 (fade-in), param_1 = 0 → −12 (fade-out).
Callers: `0x416520` (music start, (1,100)), `0x416590` ((0,100)), `0x421f30` (pause),
`0x425940` (clear → fade-out). An earlier claim that `0x4164f0` switches music at the rank
dialog was WRONG: `0x4164f0` is the firework-object finalizer and `0x416470` the per-tick
fire emitter; neither touches music.

### 31.3 No BGM during the cinematic or on the rank screen (triple evidence)

1. Binary: `0x425980` (timer 0 → state 5) and `0x40c2c0` (rank dialog) contain zero music
   calls. Music resumes only at the next level start (`0x422120` → `FUN_00416520(snd, 1)`).
2. FFT cross-correlation of `bgm_levelup` over the full rank region (01:03.0–01:16.9): mean
   correlation −0.002 (`analysis/_df_xcorr4.py`).
3. RMS profile: rank region 875–2336 vs `bgm_levelup` 5862 (`analysis/_df_xcorr3.py`).

`bgm_levelup.ogg` = original "Tubetricks Level Up Loop One v01.ogg" (`build_audio.py:64`);
it ships in the distribution but is never played in this sequence. The port keeps the asset
and no longer calls `playMusic("levelup")`.

### 31.4 Cinematic timeline (`0x426f40` @ 100 Hz, 400 ticks = 4.00 s)

Tick 40 → voice 0x3a "Level Up 02"; tick 100 → dragon glide + roar; per-tick
`FUN_00416470` fire sweep while timer < 300 (row sweep `0x428de0`,
`floor((sweepY − 30) / 42)`); timer 0 → `FUN_00425980` → state 5 → rank dialog via
`0x40c2c0` (voice 0x3f "Well Done" + board event 0x1c applause; type == 5 → 0x3d final
rank). The rank cut lands exactly at tick 400, so the final row sweep and the cut share a
tick (video: dragon visible only through 01:02.5).

### 31.5 Sound table `0x4e6c48` and the sting elimination

Table fully decoded via `read_bytes` (field `bytes_hex`): 0x12–0x17 = Firework Explosion
01/03/04/05/06/07; 0x1b–0x1d = Crowd Applause 01/02/04; 0x23/0x24 = Tubetricks Sting
One/Two; 0x32 = Explosion 01; 0x33 = Fuse Burning 01; 0x3a = voice Level Up 02; 0x3f =
voice Well Done 01. An exhaustive search found NO sting playback at the clear. The port's
`levelClear()` → `sfx("sting1")` was wrong; asset xcorr also peaked sting1 at 00:58.91,
BEFORE the clear (`analysis/_df_clearx.py`).

### 31.6 Clear-moment audio attribution: last-ignition apex tail

The firework/crowd sound at ~00:59.15 is the tail of the LAST ignition (final volley
rocket apex bursts + crowd ooh), not a separate clear-trigger SFX layer. Decisive evidence
(`analysis/_df_clearx.py` sliding xcorr, 20 candidates + 2 positive controls;
`analysis/_df_zoomclear.py` right-side frame montage k = 70–101): firework01/03/07 peaks
00:59.18–00:59.22 ≈ onset 00:59.15; positive control voiceLevelUp @00:59.47 ≈ expected
00:59.40 (tick 40 after the 00:59.0 banner); montage shows banner at k = 91 (00:59.0) and
right-side bursts + "100" score popup at k ≈ 94–95 (00:59.07–00:59.13) = apex of the final
volley. ⇒ No firework/applause cluster is added inside `levelClear()`; the existing apex
SFX (`board_burn.js`) covers it once the clear is settle-gated (the board settles while
the last rocket is still in flight, so the apex lands ~0.5 s after clear — matching the
video). The tick-400 `crowd1` handler is kept.

### 31.7 Port changes & verification

- `game.js`: settle-gated clear driver — the armed clear fires when `board.phase ===
  "idle"` (RWG 0x425490 gate), with a 5.0 s fallback cap so a non-settling board cannot
  stall the transition; `onLaunch` arms the cap instead of the old fixed 2.4 s dead wait;
  `levelClear()` calls `RM.Audio.fadeMusicOut(1.0)` and drops `sfx("sting1")` +
  `playMusic("levelup")`. Timing safety: `board.launch()` sets `phase = "burning"` before
  calling `game.onLaunch` (`board.js`), so the board is never idle when the flag is armed.
- `audio.js`: new `A.fadeMusicOut(dur)` — WebAudio path ramps `musicGain` to 0.0001 and
  stops the source behind a `musicGen`/source-identity gate; HTML path ramps `volume` via
  rAF then pauses. `startMusicBuffer` now cancels scheduled gain automation so a track
  started inside a fade window begins at full volume.
- `main.js`: cinematic `dur` 4.5 → 4.0 (400 ticks @ 100 Hz); the rank cut now coincides
  with the final row sweep exactly as in the original.
- `selftest.html`: 13 new assertions — clear fades music out once (dur 1.0); cinematic
  lasts 4.0 s; voiceLevelUp + dragon cues fire; no sting1 in the clear window; crowd1
  ends the cinematic; no "levelup" BGM at clear or rank; music resumes ("game") at the
  next level; board empties at the cut; settle-gate unit checks (holds while burning /
  settling, fires when idle, fallback cap fires when the board never settles).
- `node analysis/_run_selftest.mjs` → ALL PASS.

### 31.8 Evidence regeneration

The reference video is `video/video1.mkv` (workspace root, outside the port repo). The
media extracts below are local scratch (regenerable, not committed); the scripts are
committed and decode their OGG candidates into `analysis/_xcorr_tmp/` on each run:

- Frames: `ffmpeg -ss 56 -i video/video1.mkv -vf fps=30 analysis/_v_30/t_%03d.png` —
  frame `t_NNN` = 00:56.0 + (NNN−1)/30 s.
- Audio: `ffmpeg -ss 55 -i video/video1.mkv -vn -ac 1 -ar 22050
  analysis/_v_audio/seg_full.wav` — seg t + 55 s = video time (00:55.0 → end of video).
- `analysis/_df_clearx.py` — sliding xcorr of 20 candidate SFX + 2 positive controls over
  video 00:58.0–01:02.0 (§31.6 peaks) and the `_v_30` frame montage (§31 banner/onset).
- `analysis/_df_zoomclear.py` — right-side zoom montage of frames k = 70–101.
- `analysis/_df_xcorr3.py` / `_df_xcorr4.py` — bgm_levelup/bgm_game correlation and RMS
  over the rank region (§31.3 items 2–3).

## 32. Real-Time Connectivity Re-Evaluation After Fall & Rocket Re-Mount (2027-01-01)

### 32.1 Symptom

After tiles are eliminated and fall (post-burn gravity), tiles that are actually connected
keep rendering white/stale instead of gold/red, and the match↔rocket circuit does not
re-form until the player rotates a tile.

### 32.2 Root-cause audit

Tile color is derived from `computeFlow()` (`board.js:470`): src seed = `grid[r][0]` with a
W opening (mask & 8) and `matches[r]` (`:482-487`); dst seed = `grid[r][cols-1]` with an
E opening (mask & 2) **and `rk.state === "idle"`** (`:490-495`). flow 0 → white, 1 → gold,
2 → red, 3 → gold/red split at the two BFS wave-fronts (`board_draw.js:247-260`).

All three rocket-state transitions audited:

1. `main.js:525` save restore → followed by `computeFlow()` at `:528` — covered.
2. `board_burn.js:108` ignite → the row is consumed by the burn; `finishBurn` recomputes —
   covered.
3. `board.js:689` re-mount (`rk.state = "idle"`) — **the only gap**: the dst-seed
   condition changed but nothing invalidated the flow, so the rocket side never
   re-seeded and `ready` never re-formed.

Every grid-mutation path was checked for `flowDirty` coverage: constructor (`:53`),
`dropTile` (`:594`) and `afterSettle` (`:1230`) all set it, consumed at `:715` on the
idle/igniting path. The re-mount branch was the sole mutation that altered a seeding
condition without setting `flowDirty`.

### 32.3 Fix

`board.js:687-699`: the re-mount branch now sets `this.flowDirty = true`. The flag is
consumed on the next idle/igniting frame (the same frame when the board is idle) and
survives burning/settling early-returns until afterSettle/next idle — matching the
existing invalidation pattern used by `dropTile` and `afterSettle`.

### 32.4 Verification

Scratch probe `web/_probe_flow.html` (deleted before commit) drives the game
deterministically (`app.startGame` + `app.showPause = true` halts the rAF loop, then
manual `g.update(1/60)`; `freshFlow(b)` recomputes and diffs per-tile flow):

- s1 — full match↔rocket row: rocket in flight → flow 1 (stale gold); re-mount → flow 3.
  PASS.
- sW — rocket-side-only row reproducing the **white** symptom: col-0 stub rot 1 (E only,
  no W opening → no match seed) plus straights to the rocket; rocket forced "launching" →
  row flow 0 (white); re-mount → flow 2 (red). PASS.
- s2 — cascade: burn clears a row, tiles fall, the re-mounted rocket auto-ignites the
  re-formed circuit; board returns to idle with fresh flow on every tile. PASS.
- s3/s4 — fuzz classic/arcade, 220 iterations each; invariant: no stale flow while
  idle/igniting. PASS.

`web/selftest.html` gains 6 regression assertions (remount re-judges connectivity: white
in flight / re-mounted / white becomes red; match-only in flight / re-mounted (full) /
full circuit flows). `node analysis/_run_selftest.mjs` → ALL PASS.
