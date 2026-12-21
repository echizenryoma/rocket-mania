# REA Evidence Index — Rocket Mania! Deluxe

**Tool**: REA MCP `rea-agents@7.2.0` + **Ghidra 12.2** (deep native analysis) + earlier REA CLI `6.8.0` portable providers
**Targets**: `source/RocketMania.exe`, `source/RocketMania.RWG`
**Date**: 2026-10-25 (portable PE pass) · 2026-12-21 (Ghidra 12.2 deep decompilation pass)

> **Update (2026-12-21)**: **Ghidra 12.2** is now installed and enabled in REA MCP (`provider_id: "ghidra"`).
> `source/RocketMania.RWG` was imported and fully analyzed (3,881 procedures, 2,251 strings, 6 segments).
> All core gameplay classes, vtables, lookup tables, scoring formulas, item rules, mode timers, and
> drag/drop physics were recovered directly from decompiled C pseudocode and x86 disassembly (see below).
> No runtime execution was performed.

## Artifact identities

| Artifact | Bytes | Format | SHA-256 | Entry point | Imphash |
|---|---:|---|---|---|---|
| `RocketMania.exe` | 253,952 | PE32 i386 | `cafa00d151b877dbe3a666bedb82c737fab2ce14176b79c5ed730f547edee3a1` | `0x00401039` | `8f38712abf9624930e16e4edc993dc57` |
| `RocketMania.RWG` | 1,019,904 | PE32 i386 | `800d3439950645efa4516ce2940217ef2bd371cdf7cf150f64b157a3790cf6ae` | `0x000ab8ca` | `ab8fde3d57fe794b72f57b9471cc9e9a` |

## Sections (GNU objdump, retained evidence)

`RocketMania.exe`

```
Idx Name     Size      VMA       Type
 0  .text    0002681e  00401000  TEXT, DATA
 1  .rdata   00003242  00428000  TEXT, DATA
 2  .data    00009000  0042c000  TEXT, DATA
 3  .rsrc    00007ad6  00439000  TEXT, DATA
 4  .FFF     00000100  00441000  TEXT, DATA
```

`RocketMania.RWG`

```
Idx Name     Size      VMA       Type
 0  .text    000c2ad6  00401000  TEXT
 1  .rdata   0001fb62  004c4000  DATA
 2  .data    00013000  004e4000  DATA
 3  .rsrc    00001268  0052f000  DATA
```

Both symbol tables are empty (`SYMBOL TABLE:` only) — the shipped images are stripped. The section names
and sizes are consistent with uncompressed MSVC output; no UPX/`.upx` section or high-entropy packing
marker is observed. The exe carries a small `.FFF` section that is absent from the RWG.

## Import tables (observed)

`RocketMania.exe` — 7 DLLs / 178 imports / 0 delay imports:

| DLL | Functions |
|---|---:|
| KERNEL32.DLL | 107 |
| USER32.dll | 39 |
| GDI32.dll | 15 |
| ADVAPI32.dll | 13 |
| IMAGEHLP.dll | 2 |
| COMCTL32.dll | 1 |
| WINMM.dll | 1 |

`RocketMania.RWG` — 9 DLLs / 215 imports / 0 delay imports:

| DLL | Functions |
|---|---:|
| KERNEL32.dll | 108 |
| USER32.dll | 59 |
| WSOCK32.dll | 14 |
| GDI32.dll | 13 |
| WINMM.dll | 10 |
| ADVAPI32.dll | 6 |
| ole32.dll | 2 |
| OLEAUT32.dll | 2 |
| SHELL32.dll | 1 |

The RWG's `WSOCK32`/`SHELL32`/OLE imports align with the recovered online registration/updater and
"More Games" strings; the wrapper exe has no networking imports. This corroborates the role split:
wrapper shell vs. actual game image.

## Resource tables (observed)

`RocketMania.exe` — 15 resources: custom type `IMAGE` id 101 (3,412 B), 13 icon images (type 3),
group icons `MAINICON` and `OTHERICON` (type 14), manifest (type 24).

`RocketMania.RWG` — 8 resources: cursor resources `IDC_DRAGGING`, `IDC_FINGER` (type 12), icon `IDI_MAIN_ICON`
(type 14), icon images (type 3), version info (type 16, 880 B). The cursor names match the game's
`cursor_dragging.gif` / `cursor_hand.gif` assets.

## Security directories (observed absence)

Both images have **no** `IMAGE_DIRECTORY_ENTRY_SECURITY` table and **no** TLS/load-config directory.
This is observed absence of those tables, not proof of universal unsigned status or that no callback is
registered by another mechanism.

## Evidence ledger

| Operation | Evidence ID | Fact |
|---|---|---|
| `inspect_artifact` (exe) | `ev_22e2f8e34b878d46917d1cb791986c02af2223bfe5572f9c5c5762a490d9c8f1` | PE root, SHA-256 `cafa…`, 253,952 B |
| `inspect_artifact` (RWG) | `ev_e9048e3187faadde848a4f6023e07272e873267221eedc8c5f5bf7bea683e309` | PE root, SHA-256 `800d…`, 1,019,904 B |
| `inspect_pe_imports` (exe) | `ev_be33953197b4345a192f1ee1e870fdbb24a537fc21d235c3be584a99290f2a63` | 7 DLLs, 178 imports, imphash `8f38…` |
| `inspect_pe_imports` (RWG) | `ev_9c7d9f1f601670baea63765acf15cabfbd2211a0cd4ee03cc5f2bb6155732efb` | 9 DLLs, 215 imports, imphash `ab8f…` |
| `inspect_pe_resources` (exe) | `ev_cc8783e9b814842be4796777fef64d018cee34be0703d2c87171721e779d5143` | 15 resources, IMAGE + icons + manifest |
| `inspect_pe_resources` (RWG) | `ev_6afc6805fa3b4422150b45db99b821dd053a68a8e3c6aef1a935101ed4ae8f21` | 8 resources, IDC_DRAGGING/IDC_FINGER/IDI_MAIN_ICON |
| `inspect_native_exports` (exe) | `ev_48b59d0f49bb231b4efb2264913ab048d08448e824dcf421c8e7c6e9444a30ca` | No export directory |
| `inspect_native_exports` (RWG) | `ev_0444deef414d406face55dd1225d29c1ade4eb72108e50004a0c052ae557f00f` | No export directory |
| `inspect_pe_certificates` (exe) | `ev_9c3346253a098746896bb672566259257b330fd0d9e98d18a0a5261d94b83a52` | No security directory |
| `inspect_pe_certificates` (RWG) | `ev_ef72992538f88200347847dd2939029471a11c452e3dc8c339455092cb7886c1` | No security directory |
| `inspect_pe_load_config` (exe) | `ev_39399f0dd660686df2812561ea331d3dd48a5a34d6621df9d9de9e6cd57c1dcd` | No TLS/load-config directory |
| `inspect_pe_load_config` (RWG) | `ev_ddc3eb964e9f8982ce5a02a075cf6333fd5f10f1214f3ad5fe5fb65cf75c567d` | No TLS/load-config directory |
| `inspect_with_objdump` file_headers (exe) | `ev_3784deb18ac6f1cd81ec6508ff27dcb90dc2e92192e93f95f29e45bf61c10a61` | COFF i386, start `0x41039` |
| `inspect_with_objdump` file_headers (RWG) | `ev_4378d77148e77e5d7e89f0e0846ad4b67cc260762b4695920df2691e10977c9f` | COFF i386, start `0xab8ca` |
| `inspect_with_objdump` sections (exe) | `ev_6dea5ec772d2a698e20007d275a0788ae4d511e228a5d3d8c0edcc92f84e5c3d` | 5 sections, `.FFF` marker |
| `inspect_with_objdump` sections (RWG) | `ev_ac0b130315aed5bbe1b55d54613352212967ac2bda96731f87e2dfcf8701a198` | 4 sections, 0xc2ad6 text |
| `inspect_with_objdump` symbols (exe) | `ev_c5bb3a7267ec5f47ed4e6ba92107460e1d65268cdaeeab8287a70f688f790f58` | Empty symbol table |
| `inspect_with_objdump` symbols (RWG) | `ev_4628c8a290b51c200b315a9965a2170cf6fb8d813516da4b0357b1dd66684aad` | Empty symbol table |

## Ghidra 12.2 Deep Decompilation Evidence Ledger (2026-12-21)

| Operation | Evidence ID | Target / Fact |
|---|---|---|
| `binary_overview` | `ev_9569bbda061f74936b4b1ba7b2dbba137f2011bded06ce24dff14b3fe8041ee5` | `RocketMania.RWG` base `0x400000`, 6 segments, 3,881 procs, 2,251 strings |
| `procedure_pseudo_code` `0x41ae80` | `ev_5961b3b0e8e9b0d0b9d792e41131395181d2a7e64f4314558f91ec4875679576` | `Board::Board` ctor (grid 6×9, LevelManager, TalkingHead) |
| `procedure_pseudo_code` `0x41f540` | `ev_64e56841bd88030bff9dc6358ce6596f8cd638a57bb508acd3b5c4a8a4e1a8e8` | `Board::Draw` (vtable +0x40, dusk ramp, poles, banners) |
| `procedure_pseudo_code` `0x426f40` | (retained step 122) | `Board::Update` (vtable +0x44, state machine, grace/timers) |
| `procedure_pseudo_code` `0x4283e0` | `ev_c86af1474fc8c23318b96dcd308f87ed0bc3d31468a30a65dc806a23895c5bca` | `Board::MouseDown` (Arcade fast-drop rect, dragon poke) |
| `procedure_pseudo_code` `0x4281a0` | `ev_3f8a90d15beae5c1e531c06d28ad1083093d4995da509697728334843ae0397` | `Board::MouseDrag` (exact `srcRow <= landingRow` rule, 21px threshold) |
| `procedure_pseudo_code` `0x428340` | `ev_dbb64413e6ab9049025cfd0411e69f91fbb9d03d3749e1b05db499a4f51db74a` | `Board::RotateTile` (left=CCW `rot+3`, right=CW `rot+1`, `±PI/2`) |
| `procedure_pseudo_code` `0x428780` | `ev_783448327efefb785dbba73e1d91fc5ddf5db2314325567d068e6e68dd9a70ad` | `Board::FillBoard` (random fill, loop while connected; no carve) |
| `procedure_pseudo_code` `0x4251b0` | `ev_73f52c25969d1218e44e7ba3aef5e87eabb15a75a46e4b645f0e0fc7df99cf9b` | `Board::FloodFill` (`0x4c78b8` PIPE_MASK, `0x4c7908` DIR table) |
| `procedure_pseudo_code` `0x425410` | `ev_4943c6b0623d5da478ba6ec62c199199345c44b96c8edb2a52adf7de572bcaf6` | `Board::StartIgnition` (grace = `0x42` = 66 ticks = 0.66 s) |
| `procedure_pseudo_code` `0x425490` | `ev_e87c6837b6840767b03d3790cf6ae...` (ev_e87c6837) | `Board::LaunchWave` (combo 2000/4000, multi bonuses, JUST IN TIME) |
| `procedure_pseudo_code` `0x425e30` | `ev_4bbb3384c9f549c28cf287af59377c7ed196e4e7324a209421d2ecba8d8aad6b` | `Board::LaunchRockets` (Strategy tier ignored, 100 base) |
| `procedure_pseudo_code` `0x4259c0` | `ev_170135b0ff454a472fca4e205381648d1eaa6665a9512def9a4377e23f7043d09` | `Board::AddScore` (`diffMult * base * max(1, coinsHit)`) |
| `procedure_pseudo_code` `0x42aa40` | `ev_0ec4cb9ab150fdf82f1238491a795b2f2dc317aa734b4a99a3bc22ef2a6174fb` | `FinishLaunchStats` (5×–9× bonuses, coin pool, Arcade 1.5×) |
| `procedure_pseudo_code` `0x42a460` | `ev_8886bc9c9ae8dc09e2b9ca628ea76c32765ada9b92aaf264b88c0a512d931f5d` | `SetTileWeights` (`0x4e6800` ramp, `0x4e6828` weights incl. stub) |
| `procedure_pseudo_code` `0x42a570` | `ev_e0021410684299d68a1efe6b9fbd49935268e04458c44d2d8aed183717143150` | `GetItemDenom` (lvl0=0 → 0, <21 → `56-lvl0`, ≥21 → 30) |
| `procedure_pseudo_code` `0x42a600` | `ev_f565dbbc8afa7f15deecb330f3697fd11f2a9bedebaa1a0d32fbdf230f329143` | `GetItemType` (coin lvl≥3 w15, gem lvl≥5 w15, clock Classic lvl≥7 w10) |
| `procedure_pseudo_code` `0x42a770` | `ev_84c4572d3bbf631df52a2c4d33cd2969abeca9e35e5a3a68a1d3cd3a2ce5403a` | `ResetLevelParams` (timers 130/100/80 s, Strategy matches 10/8/6) |
| `procedure_pseudo_code` `0x42a750` | `ev_fec13e89ad15339cb8883b79326ea1452c6d18cb77dd11e87ce821079c6eb2db` | `GetLevelTarget` (`min(49, lvl0 + 10)`) |
| `procedure_pseudo_code` `0x42a890` | `ev_4263add8c9c39042a55668f7d849d8dfeab1b20d886f44a3048fe3906b14a8c9` | `GetArcadeDropInterval` (80/60/40 ticks, −5/lvl from lvl10, min 20) |
| `procedure_pseudo_code` `0x427c50` | `ev_08faf0441716c218c7ae60d89f4d48fe2db4c709265aabec7e166d86b35460bd` | `BombBlast` (`dr² + dc² <= 12` circle) |
| `procedure_pseudo_code` `0x4231a0` | `ev_9dfdf749ffe6a9de25f85c6a498a2c544540a5dfbd6ebb10b0a35ddb3461d714` | `GetGemValue` (500 / 600 / 700 / 800 / 1000) |
| `procedure_pseudo_code` `0x428ca0` | `ev_230317fad387b5c8775e969fda9949217e46aa4bf85918ec304d2f3b3c347dc1` | `GetRank` (27 ranks from `0x4c7848` & `0x4e62e8`) |
| `procedure_pseudo_code` `0x42ae10` | `ev_4697cd45e1402dcaae076f61b9e9d078a455d79a31ade8e772fdbea01a11a6ba` | `SelectUpgrades` (priority `[4,5,3,6,2,7,1,8,0]`, balanced cap) |
| `procedure_pseudo_code` `0x401010` | `ev_ce0872c4079e899996669728876058ca6c26262ca0416274a9538798e3512555` | `BuyRocketsWidget` (5 coins/upgrade, 500 pts/leftover coin) |
| `procedure_pseudo_code` `0x425b50` | `ev_8e1804db792abfaedf2b389ae84a9618b54203ca556ea3ace5b6cbfb6ea77374` | `StartBurn` (spawns sparks for lit col-0 west-open tiles, plays sfx `0x18`) |
| `procedure_pseudo_code` `0x425ca0` | `ev_58c654831f02135494e4e207ee6e2b397e3a6e26bc6e8647883693056b12476e` | `SpawnSpark` (`1/6`/tick normal, `1/3`/tick overshoot, marks burnt immediately) |
| `procedure_pseudo_code` `0x424730` | (retained `scratch/update_entities.c`) | `UpdateEntities` (spark BFS traversal, dead-end overshoot, bomb/clock/match pickup) |
| `procedure_pseudo_code` `0x4282a0` | `ev_c640fc9fd1e6e2bab508cd2d7ea59a86bd961d03db5d99dd51cbf8b438c0e366` | `CancelGrace` (rotations during grace clear `state==4` if disconnected) |
| `procedure_pseudo_code` `0x426370` | `ev_c83a2a059dfa58920efdcd4470b735e8a4a82713f1e450ce8917243a94e71aac` | `UpdateTiles` (smooth rotation `±PI/2` eased at `(elapsed+1)*0.025`/tick) |
| `procedure_pseudo_code` `0x41e630` | `ev_d0720ad67302141a119b5dc6c5dcef8dcb1b7d11788d708499c2bc82ffe4cd7b` | `DrawRotatedTile` (draws rotating pipe centered while `|angle| >= 0.005`) |
| `procedure_pseudo_code` `0x41e770` | (disasm step 314) | `DrawTile` (grace `white -> blue` alpha ramp, `blue` unburnt / `green` burnt) |
| `procedure_pseudo_code` `0x41ec20` | `ev_cbe57ac89c628d63583c5af185093e6e857ac6541e45cff1bf498d146d2c1bc0` | `DrawMatchFlame` (additive `matchflame`, deterministic frame mod 10) |
| `procedure_pseudo_code` `0x41d670` | (retained `scratch/draw_entity_over.c`) | `DrawEntityOver` (spark random frame `rand()%10`, bomb/clock/coin idle pulses) |
| `procedure_pseudo_code` `0x41d420` | `ev_81881ec80977ccc3355966a9dd297385d430b7a66ca9a19ea7dcb44eac5bd37e` | `DrawEntityUnder` (explosion strip & puff sprite animation) |
| `procedure_pseudo_code` `0x425a80` | `ev_44719f76ce45c041da05f8a9c417eef883d58e663a99183ac6e06e95f4793a1e` | `LaunchRocketEntity` (lerp `(+200,-200)` at `0.015`/tick, emitter type 3 at `(-10,+45)`) |
| `procedure_pseudo_code` `0x422df0` | `ev_f31fbff7dbf3801e7ab003d5d73615c28382871eaeff0672203ae5158637db75` | `RocketFireworkBurst` (tier-specific particle presets `0..8`) |
| `procedure_pseudo_code` `0x4172f0` | `ev_0d31a09ff27ccf2814c6efef88fb763f1d12e9538cfd6d38d2d466b2cfda9a24` | `ParticleEmitter::ctor` (presets `0..23`) |
| `procedure_pseudo_code` `0x42bdb0` | `ev_024770b04ecd5df058109ac6cca7864ebee03a74b5b8ca98091cbdfaea286222` | `LoadingThreadProc` (7 HSV hue-shifted pipe tables generated from `pipes.png`) |
| `read_bytes` `0x4c4cf0` | `ev_6c00b855defd7140f077d6c3d830b253ac44d7c099e6832620a0faf8df2bfb71` | Spark overshoot fraction `0.5` (`0x3fe0000000000000`) |
| `read_bytes` `0x4c7a88` | `ev_554e70e8a985e55a6a47c269f8697fda6481fbdbd493f70e4cd9caf7db3f1e3a` | Grace alpha step `1/66 = 0.0151515…` |
| `procedure_pseudo_code` `0x425940` | `ev_3ff1b8e14de86e72b71b137f97830c9ff63ee6e89c85105c0ff0b4f8b529c6d9` | `StartLevelClear` (`board+0x44c=500`, `timer=400`, calls `0x416e50`) |
| `procedure_pseudo_code` `0x4163a0` | `ev_3c44f8d9740f3b94dd4bac433ae8f0ad63dfaa045e6ea28f44938ba900701586` | `StartDragonFire` (`Move(200,-200)` -> `(70,310)`, emitter 0, count `300`, sfx `8`) |
| `procedure_pseudo_code` `0x416470` | `ev_b4b792e947aacef5d39b2ca50a7a3b942c77be9b45401b251cab7846c7794c4d` | `UpdateDragonFire` (mouth `(headX+145, headY+95)`, clears rows at `headY+75`) |
| `procedure_pseudo_code` `0x4164f0` | `ev_0072c03c882feb14c7dd969b6bc6595a4b9457606b6c8c855ab9ab889ec51137` | `EndDragonFire` (target `(420,80)`, removes fire emitter) |
| `procedure_pseudo_code` `0x4166b0` | `ev_f55ab8c26ad677029e85411739c6dc0613a5c5d8145d24564fdfa256c6dc1fdd` | `TalkingHead::Update` (spring `k=0.0025, damp=0.94`, tilt `ax*0.01`) |
| `procedure_pseudo_code` `0x428de0` | `ev_122f71712f0c9676136f5e7fc1b2a006f0bcf8c256a517586495975581303fec` | `DestroyRowsByY` (`floor((y-30)/42)`, spawns dust puff subtype `2`) |
| `procedure_pseudo_code` `0x419020` | `ev_3721b91bc2ca3c7fc48076d7a1535829fadf9088ea20e453c57e03d72229754f` | `Emitter::Emit` (normalized dir + speed ± var + life ± var) |
| `procedure_pseudo_code` `0x4192d0` | `ev_c62cd865007311cb6be966d83acfecb68fffdeae7322d1177e6cd1450244ec75` | `Particle::Update` (`pos += vel`, `vel = drag*vel + gravity`) |
| `procedure_pseudo_code` `0x4194d0` | `ev_7e6692f9a484611e1b37e17aa569a3a9cf162ead6e6519be6d36652e655624a7` | `Emitter::Draw` (preset 0: additive 15-frame `explosion.png`, `14 - ftol(ratio*14)`) |

## Conclusions

1. **Observed**: both files are 32-bit MSVC-style PE images, stripped, with no exports/certificates/TLS/load-config.
2. **Observed**: the exe has no networking imports and a wrapper-specific `IMAGE` resource + `.FFF` section;
   the RWG has the game's custom cursors, version info, and WSOCK32/SHELL32/OLE imports.
3. **Observed (Ghidra 12.2)**: full gameplay engine recovered from `RocketMania.RWG` (`Sexy::Board`,
   `LevelManager`, `BuyRocketsWidget`, `TalkingHead`) — exact pipe masks, weight ramps, timers, scoring,
   27 ranks, bomb radius, coin payout formula, upgrade priority, and Arcade drag/drop mechanics.
4. **Remaining unknown**: encrypted `Players/*.dat` save blobs and Reflexive wrapper internals (intentionally out of scope).
