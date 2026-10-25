# grill-with-docs Audit — Rocket Mania Web Port

**Date**: 2026-10-25
**Workflow**: `grill-with-docs` → `grilling` + `domain-modeling`
**Mode**: internal adversarial review. The `grilling` skill normally interviews a human; this update was a
completion request, so the design-tree rounds below were answered by the implementer against the code and
Evidence, not by pausing the delivery for a user interview. Every surfaced recommendation was adopted.
**Companion artifacts**: [`GLOSSARY.md`](../GLOSSARY.md), [`docs/adr/`](../docs/adr/).

---

## 1. Design-tree rounds

### Round 1 — Distribution & truth

**Q1.1** — Should the port be a bundled SPA or zero-dependency classic scripts?
➡️ Classic scripts. The requirement includes `file://` double-click; ES modules and bundled fetches fail
there. **Adopted** (ADR-0001).

**Q1.2** — Which copy of the art is authoritative: reconstructed vectors or the user's shipped assets?
➡️ The shipped assets, composed from the PopCap dual-channel pairs; code is newly written. **Adopted**;
credits/disclaimer in the README.

**Q1.3** — Should REA evidence be limited to manual strings/RTTI, or should the newly installed REA be run?
➡️ Run REA's portable PE providers and retain evidence IDs; do not claim native decompilation that the host
cannot perform. **Adopted**; see `analysis/rea/README.md`.

### Round 2 — Board & rules

**Q2.1** — Pure random boards or guaranteed solvability?
➡️ Carve a guaranteed route, break it before play, and re-carve after full-grid refills. **Adopted** (ADR-0002).

**Q2.2** — What does "same level or lower" mean for Arcade drag?
➡️ Compare column heights, not pointer rows; the empty space is above a bottom-up stack. **Adopted** (ADR-0003).

**Q2.3** — Should ignition be instant or allow a grace window?
➡️ 0.45 s, matching the manual's "fraction of a second" for late branch edits. **Adopted**.

**Q2.4** — Should level transitions use `setTimeout`?
➡️ No. A pause-aware `levelClearTimer` in the game loop, with a game-over guard while the level is
complete. **Adopted**.

**Q2.5** — Should coins count twice when all rockets are maxed?
➡️ No. Once all rockets are maxed, coin value converts immediately and never enters the coin box; level-end
conversion and coin multipliers respect difficulty. **Adopted**.

**Q2.6** — Should Arcade refill every hole after a burn?
➡️ No. Arcade compacts only; new tiles arrive through the timed stack drop. Full-grid modes refill. **Adopted**.

### Round 3 — Runtime seams

**Q3.1** — Where is the seam between board rules and board drawing?
➡️ `board.js` keeps the rule engine under 1,000 lines; `board_draw.js` is a prototype mixin. This is a
deliberate seam for testability and the file-size red line. **Adopted**.

**Q3.2** — How should audio load and fail?
➡️ Lazy load, decode cache, generation token for track switches, Web Audio on HTTP, HTMLAudio/synth fallback
on `file://`. **Adopted**; the audit also caught that the SFX/music paths were missing their `sfx/` and
`music/` folder segments (all requests 404). Fixed and verified 200.

**Q3.3** — How should HTML modals compose over the Canvas in software rendering?
➡️ Hide the canvas while a modal is open and keep a legible opaque paper panel. Backdrop filters and
canvas/fixed-layer compositing were unreliable under `--disable-gpu`; the modal must never be obscured.
**Adopted**.

**Q3.4** — How should persistence be shaped?
➡️ Namespaced per-record storage plus a single validated export envelope; in-memory fallback. **Adopted**.

**Q3.5** — Where does the high-score table read from?
➡️ A per-screen cache refreshed on entry and invalidated by import/reset, not `localStorage` parsing every
frame. **Adopted**.

**Q3.6** — How should the 6-language dictionary be guarded?
➡️ One inline dictionary per language, a runtime completeness check in the self-test, and a static key
audit. **Adopted**.

### Round 4 — Quality gates

**Q4.1** — Is a 3-screenshot headless check sufficient?
➡️ No. Add `web/selftest.html` covering pointer input, a full 12-rocket progression, save round-trip,
mode economies, i18n completeness, mobile layout, and audio path availability. **Adopted**.

**Q4.2** — Should the documentation keep the "skills missing" note?
➡️ No. Replace it with the actual REA evidence and the grill-with-docs audit; state the remaining
provider limitation (no Hopper/Ghidra/IDA/Kuna). **Adopted**.

---

## 2. Findings & resolutions

| # | Severity | Finding | Resolution |
|---:|---|---|---|
| 19 | High | Corners/tees at odd rotations drew 180° away from their logical openings (`FRAME_COL` used a numpy CCW order) — the reported c3,r3 green/orange junction looked connected but did not fire | `FRAME_COL = [0,1,2,3]`; `analysis/check_pipe_alignment.py` fails on the legacy mapping and passes now |
| 20 | Medium | Sidebar used the static `column.jpg` dragon; the original six-frame out-of-hole loop was missing, so only a partial dragon was visible | Draw `outofhole01..06` at (13,329) with a 6 s emerge/hold/retract cycle; six frames loaded and loop-index test added |
| 21 | Medium | Burn delays were based on arbitrary left/row weights; the flame did not visibly travel from the match, and coin sounds were missing | `burnDistances()` BFS from the left matches; 0.12 s + 0.07 s/distance, dynamic burn length; contact-triggered coin/gem/bomb audio and popups |
| 22 | Medium | Level clear jumped straight to stats; the requested full-screen dragon fire-breath finale was absent | New `levelclear` state: head jumps from the sidebar hole, turns profile, sweeps a full-screen fire cone down the board to delete every fuse tile row by row, then the stats panel opens |
| 23 | Medium | Fuse colors were green/orange/gold/red, not the original yellow (match side) / red (rocket side) / white (unused) | Gold for the match side, red for the rocket side, white unconnected, orange burning; complete paths split at the BFS wave-front |
| 24 | Medium | The left match column used the small lantern plates instead of the original per-row fire | Nine animated `matchflame` flames at `MATCH_X=204` with a warm glow and metal brackets |
| 25 | Medium | The banked coins sat in a glass jar instead of the original golden crate | `chest0..4` plates chosen by `coinBox`; count on the crate; localized caption |
| 26 | Low | The sidebar dragon stayed mostly inside its hole | Scaled `talkinghead` portrait + five snout plates composited over the exit frame; selftest covers the out curve |
| 27 | High | After a clear, `afterSettle()` re-carved a solution, so the pipes that had just fallen silently changed rotation | Re-carve only when the whole board was consumed and refilled; selftest locks all 42 surviving tiles' `type`/`rot` across gravity |
| 28 | Medium | Coins touched by fire looked like they fell into the grid, and multi-launch bonus coins required manual clicking | Contact coins bank instantly; bonus coins are awarded on spawn and shown as non-interactive upward pops |
| 29 | Medium | Gifted Strategy matches looked the same until they vanished; the original torch tints with the remaining pickups | Use the original 3-colour `torch` sheet: yellow → orange → blue (pulsing halo) as `fizzle` drops 3 → 2 → 1; only `bonus` matches decay |
| 30 | Low | Main menu still offered the High Scores plate after it was no longer wanted | Removed the `menuHighScores` entry, reflowed the five remaining plates, and added a selftest that the menu has no `highscores` action |
| 31 | Medium | The `tube_glow` "circuit closed" sound fired at the end of the burn instead of when the fuse connected | Play it on the not-ready → ready edge in `update()` with a latch, removed the `finishBurn()` call; selftest asserts `tube` on close |
| 32 | High | Bonus matches aged in `afterSettle`, so the remaining uses lagged behind the launch and a fresh gift was aged by the same settle | Age each Strategy match exactly once per launch, before new gifts drop at three uses; add three pips + a floating `-1`; selftest locks one step per launch and checks the fresh value |
| 33 | High | Arcade drag landed tiles only on same/lower stacks, so pipes could move sideways/down but never up | Drop the same-or-lower check; any non-full column is a target, taller stacks move the tile upward (ADR-0004) |
| 34 | High | Item drops used one fixed weight table at every level, so level 1 was as dense as the late game | Level-scaled `ITEM_DROP` chance (8% → 32%) in `pickItem()`; selftest samples levels 1/6/12 |
| 1 | High | Audio module resolved `assets/audio/<file>` while SFX/music live in `sfx/` and `music/`; every request 404ed | Prefix paths, re-test all endpoint 200s and 0 console errors |
| 2 | High | Random refills could create an unsolvable board | Carved route + break + post-refill carve; 12-board selftest |
| 3 | High | Level-up transition used `setTimeout`, ignoring pause and racing game-over | Pause-aware `levelClearTimer`; game-over guard |
| 4 | High | In software-composited headless mode, the canvas painted above fixed modals | Hide canvas while a modal is open; opaque paper panel |
| 5 | High | Board.js exceeded the 1,000-line generation red line | Split rule engine (`board.js`) and draw mixin (`board_draw.js`) |
| 6 | Medium | Arcade drag was based on pointer row and was effectively unusable | Column-height rule; compact-only gravity on drag |
| 7 | Medium | Name prompt could appear over a restarted game | Callback checks game-over state and result identity |
| 8 | Medium | Confirm-quit did not pause the running game | Pause on confirm, resume on cancel |
| 9 | Medium | Game over could win a race against a reached rocket quota | `gameOver` returns while the level-clear timer is active |
| 10 | Medium | Music loads could start after a track switch/stop | `musicGen` generation token and decoded-track cache |
| 11 | Medium | Synth fallback played alongside a valid OGG | Synth only after HTMLAudio failure |
| 12 | Medium | Coin value could be scored twice after all rockets maxed | Immediate conversion only; no double coin box |
| 13 | Medium | Difficulty did not apply to gems/coin conversions/extra matches | Difficulty applied to all documented values |
| 14 | Medium | Missing rank keys and long dock labels | Rank dictionary added; FR/DE/ES dock labels shortened |
| 15 | Medium | High-score table parsed localStorage every frame | Per-screen cache, invalidated on import/reset |
| 16 | Low | Menu footer/version text clipped | Repositioned tagline/powered-by; removed version line |
| 17 | Low | Timer numeric text overlapped the counter on long locales | Replaced with timer bar + lanterns; counter re-laid out |
| 18 | Low | Pure-black nightsky top dropped colored-pixel ratio below 90% | Additive dusk lift + moon glow; verified ≈99% |

## 2.1 Reported bug — `bug01.png` (c3,r3 green/orange junction)

**Symptom**: the 4th cell from the left / 4th from the top looked connected to the orange
rocket-side path, but green+orange did not ignite.

**Root cause**: the pipe sheet's columns are ordered clockwise (`NE → ES → SW → NW`), while
`FRAME_COL = [0,3,2,1]` was derived from numpy `rot90`, which is counter-clockwise on screen.
For **corners and tees at odd rotations**, the rendered sprite was therefore 180° away from the
logical opening mask. The model was using the opposite openings, so the visible junction was not a
logical junction; the apparent "gold" tile could also be a false intersection.

**Feedback loop / regression** (`analysis/check_pipe_alignment.py`):

```text
# legacy mapping: red
$ python check_pipe_alignment.py --frame-col 0,3,2,1
corner 1 frame3 model 6 art 9 FAIL
corner 3 frame1 model 9 art 6 FAIL
tee    1 frame3 model13 art 7 FAIL
tee    3 frame1 model 7 art13 FAIL
FAIL: 4 sprite frames do not match their logical masks

# fixed mapping: green
$ python check_pipe_alignment.py
PASS: every sprite frame matches its rotated connection mask
```

**Fix**: `FRAME_COL = [0,1,2,3]` in `web/src/board.js` (exported to the draw mixin). Rotation
direction and click semantics are unchanged: left-click still rotates counter-clockwise and
right-click clockwise; every visual frame now matches its connection mask. **Verified** by the
red/green checker plus the full headless and self-test gates.

## 3. Deep-module review

- **Board** is a deep module: callers see `resetBoard`, `update`, `rotate`, `beginDrag/updateDrag/endDrag`,
  `launch`, and a few queries; the flow graph, burn timeline, gravity, refill, items, and rocket state stay
  behind the seam. Drawing is a separate prototype seam, so tests and headless runs can drive rules without
  the renderer.
- **Game** owns scoring, modes, timers, and progression; it exposes `addScore`, `addCoins`, `onLaunch`,
  `levelClear`, `gameOver`, and `submitHighScore` to the board. The board never talks to the UI directly.
- **Audio** hides provider choice behind `play`/`playMusic`/`setMuted`; no caller knows whether a buffer,
  HTMLAudio element, or synth produced the sound.
- **Storage** hides fallback and schema behind `getSettings`/`saveSettings`/`exportSave`/`importSave`.
- **Shell** hides DOM modal lifecycle and file I/O behind `openSettings`/`confirm`/`toast`/`promptName`.
- **Testability**: `web/selftest.html` reaches these seams directly; `verifySolution()` exists specifically
  to test the carved-board invariant.

## 4. Accepted options (all)

1. Classic scripts + no bundler (ADR-0001).
2. Carved guarantee + break + post-refill carve (ADR-0002).
3. Column-height Arcade drag, any non-full column (ADR-0003 → ADR-0004).
4. Pause-aware level timer and guarded game-over.
5. Separate rule/draw seams and sub-1,000-line modules.
6. Lazy, cached, tokenized dual-mode audio with correct folder paths.
7. Hide canvas under HTML modals for software-compositing safety.
8. Namespaced storage + validated export/import + in-memory fallback.
9. High-score cache invalidation.
10. 6-language completeness checks + static key audit.
11. REA portable Evidence + explicit native-provider limitation.
12. `GLOSSARY.md` and four ADRs.
13. Sprite frame order aligned to the clockwise sheet layout (`[0,1,2,3]`), with a red/green regression checker.

## 5. Verification after the audit

- `verify-headless.py`: 3 snapshots, 0 console errors, 99.81% / 98.7–99.8% / ≈95.3% colored.
- `web/selftest.html`: **SELFTEST PASS**; 12-launch Classic progression, save round-trip, Strategy/Arcade,
  i18n, mobile, audio request path verified 200 in the HTTP server log.
- Static checks: 86/86 runtime images, 46/46 sound IDs, 4/4 music files, all 6 dictionaries key-complete.
