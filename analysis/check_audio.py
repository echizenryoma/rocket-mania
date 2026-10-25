import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
config = (root / "web" / "src" / "config.js").read_text(encoding="utf-8")
block = config[config.index("SOUND_MAP: {"):config.index("MUSIC: {")]
values = re.findall(r':\s*"([^"]+)"', block)
missing = [v for v in values if not (root / "assets" / "audio" / "sfx" / (v + ".ogg")).exists()]
music = re.findall(r'"music/([^"]+\.ogg)"', config)
missing_music = [m for m in music if not (root / "assets" / "audio" / "music" / m).exists()]
print("sound ids:", len(values), "missing:", missing)
print("music:", len(music), "missing:", missing_music)
