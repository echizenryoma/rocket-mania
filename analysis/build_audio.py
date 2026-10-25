#!/usr/bin/env python3
"""Reassemble the original Tubetricks segmented score and sanitize SFX names."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / "source"
MUSIC_SRC = SRC / "music"
OUT_MUSIC = ROOT / "target" / "rocket-mania" / "assets" / "audio" / "music"
OUT_SFX = ROOT / "target" / "rocket-mania" / "assets" / "audio" / "sfx"
TMP = ROOT / "target" / "rocket-mania" / "analysis" / "_audio_tmp"
for d in (OUT_MUSIC, OUT_SFX, TMP):
    d.mkdir(parents=True, exist_ok=True)

GAME_PLAYLIST = [
    "A", "B", "B", "C", "D", "C", "E", "B", "B", "C", "D", "C", "F",
    "B", "B", "C", "D", "C", "E", "B", "B", "C", "D", "C", "F", "F",
    "H", "H", "I", "I", "D", "E", "D", "E",
]
MENU_PLAYLIST = ["A", "B", "A", "C"]


def seg(prefix: str, letter: str, playlist: str) -> Path:
    p = MUSIC_SRC / f"Tubetricks {prefix} {playlist} {letter}.ogg"
    if p.exists():
        return p
    raise FileNotFoundError(p)


def concat(segments: list[Path], out: Path) -> None:
    list_file = TMP / (out.stem + ".txt")
    list_file.write_text(
        "\n".join(f"file '{p.as_posix()}'" for p in segments) + "\n", encoding="utf-8"
    )
    cmd = [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "concat", "-safe", "0", "-i", str(list_file),
        "-c:a", "libvorbis", "-q:a", "4", str(out),
    ]
    subprocess.run(cmd, check=True)
    print(f"music: {out.name} ({out.stat().st_size / 1024:.0f} KB)")


def slug(name: str) -> str:
    s = name.lower()
    s = s.replace("'", "").replace("___", "")
    s = re.sub(r"[^a-z0-9]+", "_", s).strip("_")
    return s


def main() -> None:
    game_segments = []
    for letter in GAME_PLAYLIST:
        p = MUSIC_SRC / f"Tubetricks In-Game One v02 {letter}.ogg"
        game_segments.append(p)
    menu_segments = [MUSIC_SRC / f"Tubetricks Menu One v02 {x}.ogg" for x in MENU_PLAYLIST]
    concat(game_segments, OUT_MUSIC / "bgm_game.ogg")
    concat(menu_segments, OUT_MUSIC / "bgm_menu.ogg")
    shutil.copy2(MUSIC_SRC / "Tubetricks Level Up Loop One v01.ogg", OUT_MUSIC / "bgm_levelup.ogg")
    shutil.copy2(MUSIC_SRC / "Tubetricks Game Over Loop One v01.ogg", OUT_MUSIC / "bgm_gameover.ogg")

    mapping = {}
    for folder in (SRC / "sounds", SRC / "sounds" / "voice"):
        for p in sorted(folder.glob("*.ogg")):
            key = slug(p.stem)
            target = OUT_SFX / f"{key}.ogg"
            shutil.copy2(p, target)
            mapping[key] = {
                "file": f"sfx/{target.name}",
                "original": p.stem,
                "voice": folder.name == "voice",
            }
    for p in sorted(OUT_MUSIC.glob("*.ogg")):
        mapping[p.stem] = {
            "file": f"music/{p.name}",
            "original": p.stem,
            "music": True,
        }
    (OUT_SFX.parent / "audio_manifest.json").write_text(
        json.dumps(mapping, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(f"audio: {len(mapping)} entries -> {OUT_SFX.parent}")


if __name__ == "__main__":
    main()
