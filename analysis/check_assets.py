import os
import re

base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(base, "web", "src", "config.js"), encoding="utf-8").read()
i = s.index("IMAGES: [")
j = s.index("],", i)
names = re.findall(r'"([^"]+)"', s[i:j])
missing = [n for n in names if not os.path.exists(os.path.join(base, "assets", "images", n + ".png"))]
print("images:", len(names))
print("missing:", missing)
