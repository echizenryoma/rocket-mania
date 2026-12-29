# Rocket Mania! Deluxe — HTML5 Web Port

> Ported with `atb-game-porting` · Powered by [fun.aitobox.com](https://fun.aitobox.com)

![Gameplay](analysis/snapshots/screen_gameplay.png)

A native HTML5 Canvas reimplementation of **Rocket Mania! Deluxe** (Nuclide Games / PopCap, 2003) — rotate the fuse tiles, light a match and launch the rockets. Zero runtime dependencies, works from HTTP or by double-clicking `web/index.html`.

---

## 1. 原始游戏信息 (Original Game Profile)

- **游戏名称**: Rocket Mania! Deluxe (Rocket Mania, 火箭狂欢)
- **开发与发行商**: Nuclide Games / PopCap Games (2003)
- **原始平台与架构**: Windows PE (MSVC C++), PopCap **SexyAppFramework**, BASS audio, DirectX 7+
- **原始规模与体积**:
  - `RocketMania.exe` — 253,952 B (Reflexive Arcade wrapper)
  - `RocketMania.RWG` — 1,019,904 B (actual MSVC game image, SexyAppFramework + RTTI)
  - `bass.dll` — 102,196 B
  - **195** image files (RGB + GIF/PNG alpha masks, bitmap fonts)
  - **65** OGG sound effects + cached WAVs
  - **14** OGG music segments (Tubetricks score) + playlist metadata
- **核心玩法**: 6 × 9 引线棋盘；左侧 9 根火柴、右侧 9 枚火箭；旋转 42 px 引线块，接通火柴与火箭后引线燃烧并发射；金币升级火箭，宝石/炸弹/时钟/火柴为奖励道具。
- **原始分辨率**: 640 × 480，4:3。

## 2. 移植归属与 AI 模型信息 (Porting Provenance)

- **驱动模型 (AI Model)**: `deepseek-v4-flash-vision-exp`
- **开发工具链 (Agent Harness & RE Tools)**: **OpenCode** + **REA 6.8.0** (portable PE providers) + **grill-with-docs** audit + PowerShell / Python 3.13 + Pillow image forensics + MSVC RTTI/string extraction + `ffmpeg` + headless Google Chrome
- **执行技能版本 (Skill Version)**: `atb-game-porting v1.0.0`
- **移植完成时间**: 2026-10-25
- **平台背书**: [fun.aitobox.com](https://fun.aitobox.com)
- **Companion skills**: **REA 6.8.0** portable PE evidence and **grill-with-docs** audit. REA evidence IDs, hashes, sections and resources are in `analysis/rea/README.md`; the design-tree audit is in `analysis/grill-with-docs-audit.md`. The host has no Hopper/Ghidra/IDA/Kuna native provider, so no decompilation or runtime execution is claimed.

## 3. 网页版技术规格与特性 (Web Architecture & Features)

- **运行方式**: 纯原生 HTML5 Canvas（640 × 480 逻辑分辨率，2× backing store，60 FPS），**零外部第三方 JS 库依赖**；经典 `<script>` 加载以兼容 `file://`。
- **渲染分层**: 夜空 → 城市/地面 → 木框 → 42 px 棋盘 → 引线/道具 → 火箭 → 粒子/烟花 → HUD → 覆盖层；所有 `drawImage` 均经 `isImgValid` 守卫并带矢量降级。
- **侧边栏龙动画**：首次旋转教学中，龙先向左飞离棋盘，再从左下角洞口探出，1.5 秒后播放旋转提示语音。之后保持出洞状态，龙头轻微摆动。
- **引线系统**: 4-bit 连接掩码 + 8 方向 BFS；黄色（火柴侧）/红色（火箭侧）/白色（未接通）；完整通路按两侧波前相遇点分成左黄右红，燃烧时为橙色；电路**刚接通时立即播放 `tube_glow` 音效**（由重力/新块形成的连锁通路同理），0.45 s 点火宽限窗口允许即时修改。
- **火柴火柱**: 左侧 9 行各有一簇 10 帧 `matchflame` 动画火焰（`MATCH_X = 204`），配暖色辉光与金属托架，替代此前的灯笼贴图。
- **金币箱**: 侧栏左下的黄金宝箱按 `coinBox` 显示 `chest0..4` 五档堆满程度（0 / 1–5 / 6–10 / 11–15 / 16+），箱面显示数量、下方显示本地化标签。
- **燃烧动画**：火焰从左侧火柴沿引线传播。接触金币时播放提示音，金币飞入收集箱后才入账。多枚火箭同时发射产生的奖励金币在棋盘补位后掉落，需再次接通引线收集。
- **重力与旋转**: 消格后上方引线原样下落，`type`/`rot` 不会被重置；只有当整盘被清空、全部补入新块时才重新雕刻可解路线。
- **通关动画**: 达到火箭目标后，龙从侧边栏洞口跳出，转为侧脸并喷洒覆盖全屏的火焰，火焰会从上到下逐行烧毁棋盘上的所有管道，棋盘清空后再进入结算面板。
- **物理/棋盘**: 燃烧分支清除、逐列重力（下落的引线保持原有形状与旋转）、顶部补块、连锁自动点火；每关开局生成保证可解，整盘补块时重新保证可解，且不会开局自动点火。
- **三种模式**:
  - **Classic** — 10 盏灯笼计时，130/100/80 s（简单/普通/困难），发射目标随关卡增长。 开启提示时，第 1 关从上往下第 6 行、从左往右第 3 列逆时针旋转一次即可接通。
  - **Arcade** — 开局底部三行有引线块，之后逐块下落。拖动时，目标列顶部的空位必须与原格同高或更低。
  - **Strategy** — 10 根火柴起步，每次发射消耗 1 根；3 发以上掉落奖励火柴，需在 3 次发射内拾取。奖励火柴使用原版 42×42 火炬精灵，随剩余次数变色：黄（3）→ 橙（2）→ 蓝（1，带脉冲蓝光），火把下方 3 个圆点同步显示剩余次数，发射时立即更新并飘出 **-1**，烧完即消失。每次发射，棋盘上所有火柴都只 **-1**（与接通几枚火箭无关），新掉的从 3 次开始。
- **奖励密度随进度**: 引线格上的道具掉落概率按关卡递增——第 1 关约 8%，之后每关 +2.8%，上限 32%（`config.ITEM_DROP`）；前期更克制，后期金币/宝石更密集。策略模式的火柴掉率独立计算。
- **计分**: 引线 5 / 火箭 100×等级 / 宝石 500–1000 / 金币满级 500 / 多余火柴 300 / 连锁 2000 / 5×–9× 发射 1000–100000；难度 ×1 / ×1.5 / ×2。
- **音效矩阵**: Web Audio API（HTTP 下零延迟混音、循环 BGM、pitch-shift）+ HTMLAudio/合成器降级（`file://` 或缺失资源）；所有音频按需懒加载，首次手势解锁。
- **多语言**: 6 国语言即时热切换（`en` / `zh-CN` / `ja` / `fr` / `de` / `es`），覆盖菜单、HUD、教程、结算、设置、存档提示与彩蛋。
- **存档**: `StorageManager` 命名空间 `atb_rocket_mania_*`，`try...catch` + 内存降级；进度/设置/最高分/统计；JSON 导出/导入（校验 `game_id`，原子恢复，无需刷新）。
- **多端响应式**: `100dvh` + `aspect-ratio: 4/3` + 安全区 `env(safe-area-inset-*)`；手机底部 48 px 虚拟按键（逆/顺时针、暂停、帮助）；竖屏旋转提示。
- **平台彩蛋**: 控制台 Banner + 工具栏/主菜单/设置持久徽章 + 主菜单标题三连击与“Powered by”按钮触发的本地化彩蛋弹窗，链接 `https://fun.aitobox.com`。

## 4. 快速运行与验证 (Quick Start)

### HTTP（推荐）

```bash
cd target/rocket-mania
python -m http.server 8000
# open http://127.0.0.1:8000/web/index.html
```

### 直接双击（离线）

Open `target/rocket-mania/web/index.html` directly. Classic scripts, relative images and the `web/assets` junction work offline; audio automatically uses the HTMLAudio/synth fallback.

> On a fresh checkout on macOS/Linux, recreate the asset link if it is not preserved:
> `ln -sfn ../assets target/rocket-mania/web/assets`
> (Windows: `mklink /J web\assets ..\assets`)

### Headless verification

```bash
python "<skills>/atb-game-porting/scripts/verify-headless.py" \
  --web-dir target/rocket-mania/web \
  --out-dir target/rocket-mania/analysis/snapshots \
  --min-colored-ratio 0.90 \
  --chrome-bin "C:/Program Files/Google/Chrome/Application/chrome.exe"
```

Run the self-test in a fresh private browser window. It resets and imports saved data for this origin. Wait for `SELFTEST PASS` in the tab title. On failure, search the page for `FAIL`.

```bash
python -m http.server 8765 --bind 127.0.0.1   # from target/rocket-mania
# open http://127.0.0.1:8765/web/selftest.html
```

Static sprite/model alignment check (the reported green/orange junction regression):

```bash
python target/rocket-mania/analysis/check_pipe_alignment.py
# legacy mapping reproduces 4 failures:
python target/rocket-mania/analysis/check_pipe_alignment.py --frame-col 0,3,2,1
```

## 5. 操作 (Controls)

| Action | Desktop | Touch |
|---|---|---|
| Rotate counter-clockwise | Left click / `↺` dock | Tap tile after selecting `↺` |
| Rotate clockwise | Right click / `↻` dock | Tap tile after selecting `↻` |
| Move tile (Arcade) | Drag to another column with a free landing at or below the source tile | Drag |
| Pause | `Space` / sidebar Pause | Dock pause |
| Drop more tiles (Arcade) | Click above the board | Tap above the board |
| Mute / Fullscreen | `M` / `F` | Toolbar |
| Change language | Toolbar select / `L` | Toolbar select |
| Open settings | Sidebar Options / toolbar ⚙ | Dock/toolbar |
| Easter egg | Click the title 3× or “Powered by” | Same |

## 6. 计分与模式 (Modes & Scoring)

| Mode | Goal | Timer | Special |
|---|---|---|---|
| Classic | Launch the target number of rockets | 10 lanterns, 130/100/80 s | Coins upgrade rockets between levels; clocks freeze time |
| Arcade | Fill the rocket quota before a column reaches the top | None | Tiles fall; drag between columns; click the drop zone to speed up |
| Strategy | Score as much as possible before matches run out | None | 10 matches; each launch uses 1; bonus matches from 3+ launches |

Scoring follows the original readme: fuses 5, rockets 100 × tier, gems 500–1000, coins 500 when all rockets are maxed, extra matches 300, combos 2000, and 5×/6×/7×/8×/9× launch bonuses of 1000/2500/10000/25000/100000. Difficulty multiplies by 1 / 1.5 / 2.

Ranks: Novice → Junior Apprentice → Apprentice → Assistant to the Master → Crowd Pleaser → Master Performer → Master of Pyrotechnics → Master of Fire → Master of the Elements → Master Sage → Dragon Master.

## 7. 多语言与存档 (i18n & Save)

- Language auto-detects `navigator.language`, falls back to English, and can be switched live from the toolbar or Settings.
- `localStorage` keys:
  - `atb_rocket_mania_settings`
  - `atb_rocket_mania_progress`
  - `atb_rocket_mania_stats`
  - `atb_rocket_mania_highscores`
- Export envelope:

```json
{
  "game_id": "atb_rocket_mania",
  "version": "1.0.0",
  "timestamp": "2026-10-25T00:00:00.000Z",
  "data": { "settings": {}, "progress": {}, "stats": {}, "highscores": {} }
}
```

- Import validates `game_id`, filters malformed high scores, restores atomically and refreshes the UI immediately.
- Reset Save asks for confirmation and clears all namespaced data.

## 8. 验证结果 (Verification)

| Snapshot | Colored-pixel ratio | Console |
|---|---:|---|
| `screen_initial.png` (menu / live title) | **99.81%** | 0 errors |
| `screen_gameplay.png` (Classic demo board) | **98.7–99.8%** | 0 errors |
| `screen_stage2.png` (Level Up / rank screen) | **≈95.3%** | 0 errors |

`web/selftest.html` checks asset loading, language switching, pointer input, save round-trips, settings and the 390 × 844 mobile layout. Gameplay checks include the following.

- Classic starts unlit across 12 boards. With hints enabled, one counterclockwise turn at row 6, column 3 connects the opening. The next level has no preset.
- The sidebar dragon stays out while its head moves. The level-clear animation empties the board before the statistics screen.
- Coin contact and arrival have separate sounds. Bonus coins appear on tiles. New Strategy matches have three uses after gravity.
- Arcade tiles fall, and drag tests cover same-row, downward and rejected upward landings.

See the [asset and gameplay audit](analysis/asset_parity.md) for RWG addresses, differences and verification commands. The library contains 145 PNGs (101 startup images), 15 font data files, 65 distinct effects and four music files. Run `python analysis/check_assets.py` and `python analysis/check_audio.py` from this directory.

通关龙喷火逐行清场定格预览：

![Level-clear dragon fire](analysis/snapshots/screen_dragonfire.png)

策略模式奖励火柴变色预览（黄 3 次 / 橙 2 次 / 蓝 1 次）：

![Strategy bonus match tiers](analysis/snapshots/screen_strategy.png)

调试预览：`?atb_ui=dragonfire` 定格喷火过场，`?atb_ui=dragon` 定格侧栏龙完全出洞的状态，
`?atb_ui=strategy` 在策略模式放置三档奖励火柴。

## 9. 目录结构 (Layout)

```text
target/rocket-mania/
├── README.md · GLOSSARY.md
├── docs/adr/           (0001..0004, domain decisions)
├── analysis/
│   ├── reverse_engineering_report.md
│   ├── grill-with-docs-audit.md
│   ├── rea/            (REA evidence JSON + index)
│   ├── build_assets.py / build_audio.py
│   ├── check_assets.py / check_i18n.py / check_audio.py / check_pipe_alignment.py
│   └── snapshots/      (3 headless PNGs + bug01.png + dragonfire/strategy previews)
├── assets/
│   ├── images/         (145 base and derived PNGs)
│   ├── audio/music/    (4 reassembled loops)
│   ├── audio/sfx/      (65 OGGs)
│   └── audio_manifest.json
└── web/
    ├── index.html · styles.css · selftest.html
    ├── assets -> ../assets (junction)
    └── src/
        ├── config.js · utils.js · i18n.js · storage.js
        ├── assets.js · audio.js · fx.js · board.js · board_burn.js · board_draw.js
        ├── game.js · ui.js · saveui.js · main.js
```

## 10. Credits & Notice

- Original game: **Rocket Mania! Deluxe** © 2003 PopCap Games, Inc. / Nuclide Games. Design & programming: Luc Van den Borre; art: Sebastien Brunel; music: Ian Livingstone; voice: Marc Silk. PopCap Framework: Brian Fiete & Brian Rothstein.
- This is an unofficial, non-commercial **fan-made technical tribute** built from the user's local copy. All original art/audio remain the property of their respective owners. No original registration/wrapper/online services are included.
- Port code, asset pipeline and documentation: generated with the `atb-game-porting` skill · [fun.aitobox.com](https://fun.aitobox.com).
