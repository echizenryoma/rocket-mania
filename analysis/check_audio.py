"""Check exported OGG coverage and, when available, RWG sound-table identity."""
from hashlib import sha256
from pathlib import Path
import re
import struct

root = Path(__file__).resolve().parents[1]
config = (root / "web/src/config.js").read_text(encoding="utf-8")
block = config.split("SOUND_MAP: {", 1)[1].split("MUSIC: {", 1)[0]
sounds = dict(re.findall(r'(\w+):\s*"([^"]+)"', block))
music = set(re.findall(r'"(music/[^"]+\.ogg)"', config))
expected = {"sfx/" + v + ".ogg" for v in sounds.values()} | music
errors = []


def inventory(directory):
    return {f.relative_to(directory).as_posix(): sha256(f.read_bytes()).digest()
            for f in directory.rglob("*.ogg")}


export = inventory(root / "assets/audio")
runtime = inventory(root / "web/assets/audio")
for label, files in [("export", export), ("runtime", runtime)]:
    for name in sorted(expected - files.keys()):
        errors.append(f"{label}: missing {name}")
    for name in sorted(files.keys() - expected):
        errors.append(f"{label}: unmapped {name}")
for name in export.keys() & runtime.keys():
    if export[name] != runtime[name]:
        errors.append(f"runtime differs from export: {name}")

print(f"{len(sounds)} keys, {len(set(sounds.values()))} unique effects, {len(music)} music files")
source = root.parent.parent / "source"
image = source / "RocketMania.RWG"
if image.exists():
    data = image.read_bytes()
    if sha256(data).hexdigest() != "800d3439950645efa4516ce2940217ef2bd371cdf7cf150f64b157a3790cf6ae":
        errors.append("Unknown RWG build. Verify the sound table offset before comparing.")
    else:
        originals = inventory(source / "sounds")
        for index, ptr in enumerate(struct.unpack_from("<65I", data, 0xe6c48)):
            name = data[ptr - 0x400000:].split(b"\0", 1)[0].decode("ascii").replace("\\", "/")
            stem = re.sub("[^a-z0-9]+", "_", name.split("/")[-1].lower().replace("'", "")).strip("_")
            path = f"sfx/{stem}.ogg"
            if name + ".ogg" not in originals or originals[name + ".ogg"] != runtime.get(path):
                errors.append(f"RWG 0x{index:02x}: {name} differs from {path}")
        print("Compared 65 original sound table entries")
else:
    print("Original distribution unavailable, skipped RWG comparison")
if errors:
    raise SystemExit("\n".join(errors))
print("Audio inventory OK (file coverage only, see web/selftest.html for event checks)")
