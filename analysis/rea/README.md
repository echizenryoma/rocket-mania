# REA Evidence Index — Rocket Mania! Deluxe

**Tool**: REA CLI `rea-agents@6.8.0` (portable providers; no native disassembler provider installed)
**Targets**: `source/RocketMania.exe`, `source/RocketMania.RWG`
**Date**: 2026-10-25

> The REA native providers (Hopper, Ghidra, IDA, Kuna) are **not configured** on this host.
> `rea doctor --client opencode --json` reported `healthy: false` and `missing_analysis_engine`
> for all four. The portable providers (`rea-artifact-graph`, `rea-pe-imports`,
> `rea-pe-resources`, `rea-native-exports`, `rea-pe-certificates`, `rea-pe-load-config`,
> `rea-with-objdump`) were available and are the authority for this index.
> No pseudocode, decompilation or runtime execution is claimed.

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

## Conclusions

1. **Observed**: both files are 32-bit MSVC-style PE images, stripped, with no exports/certificates/TLS/load-config.
2. **Observed**: the exe has no networking imports and a wrapper-specific `IMAGE` resource + `.FFF` section;
   the RWG has the game's custom cursors, version info, and WSOCK32/SHELL32/OLE imports.
3. **Inferred (with local strings/RTTI)**: the RWG is the actual game image (`Sexy::WinTubeTricksApp`,
   `Sexy::Board`, etc.); the exe is the Reflexive Arcade wrapper.
4. **Unknown**: exact decompiled control flow, level-generation constants, and runtime behavior. They require a
   configured native provider (Hopper/Ghidra/IDA) and are explicitly out of scope for this Evidence pass.
