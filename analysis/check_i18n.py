import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
src = root / "web" / "src"
i18n = (src / "i18n.js").read_text(encoding="utf-8")
en_start = i18n.index("en: {")
# English-only dictionary: the en block closes at the first `\n  };` after it.
en_end = i18n.index("\n  };", en_start)
en_block = i18n[en_start:en_end]
# Keys may share a line; capture every `key:` at the object level.
keys = set(re.findall(r'[{,]\s*([A-Za-z0-9_]+)\s*:', en_block))
keys |= set(re.findall(r'^\s*([A-Za-z0-9_]+):', en_block, re.M))

used = set()
pattern = re.compile(r'(?<![A-Za-z0-9_])t\(\s*["\']([A-Za-z0-9_]+)["\']')
toast_pattern = re.compile(r'toastKey\(\s*["\']([A-Za-z0-9_]+)["\']')
for f in src.glob("*.js"):
    text = f.read_text(encoding="utf-8")
    used |= set(pattern.findall(text))
    used |= set(toast_pattern.findall(text))

# Dynamic keys referenced by the ranking table and menu arrays.
used.discard("tutorial")
used |= {"rankNovice", "rankJunior", "rankApprentice", "rankAssistant", "rankCrowd",
         "rankPerformer", "rankPyro", "rankFire", "rankElements", "rankSage", "rankDragon",
         "menuClassic", "menuArcade", "modeClassic", "modeArcade", "modeStrategy",
         "diffEasy", "diffMedium", "diffHard",
         "classicHighScores", "arcadeHighScores", "strategyHighScores",
         "tutorial1", "tutorial2", "tutorial3", "tutorial4", "tutorial5", "tutorial6",
         "bonusCoin", "bonusGem", "bonusBomb", "bonusClock", "bonusMatch",
         "goalClassic", "goalArcade", "goalStrategy"}

missing = sorted(k for k in used if k not in keys)
print("en keys:", len(keys), "used:", len(used))
print("used but missing from en:", missing)
