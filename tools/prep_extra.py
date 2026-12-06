#!/usr/bin/env python3
"""Tambahan aset: 4 monster baru + 4 pet dari 50+ Monsters Pack (CC0, isaiah658).
Membuat sheet 1-frame (idle/attack/hurt/death) dan portrait 200x200.
"""
import os, glob, zipfile, urllib.request, shutil, json, re
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
SPR = os.path.join(ASSETS, "sprites")
PORT = os.path.join(SPR, "portraits")
os.makedirs(PORT, exist_ok=True)

PACK_URL = "https://opengameart.org/sites/default/files/50_monsters_pack_2d_version_1.0_0.zip"
PACK_DIR = "/tmp/pack50/x/50+ Monsters Pack 2D/Monsters/Normal Colors"

NEW = {
    "linghu": "1",
    "bai_yun": "26",
    "hei_lou": "29",
    "shi_zhong": "11",
}
PETS = {"mimi": "52", "xiao": "6", "feng": "46", "yuan": "20"}

def source(n):
    for pat in (f"Monster #{n} Front Normal Color Palette.png", f"Monster {n} Front Normal Color Palette.png"):
        pats = glob.glob(os.path.join(PACK_DIR, pat))
        if pats:
            return pats[0]
    raise SystemExit("tidak menemukan Monster #" + n)

def centered(im, size):
    im = im.convert("RGBA")
    im = im.resize((size, size), Image.NEAREST)
    return im

def sheet(src, out):
    im = Image.open(src).convert("RGBA")
    # skala 2x agar sel 128x128 tidak terlalu kecil saat ditarik ke ~200px
    big = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    canvas.paste(big, ((128 - big.width) // 2, (128 - big.height) // 2), big)
    canvas.save(out)

def portrait(src, out):
    im = Image.open(src).convert("RGBA")
    big = im.resize((im.width * 3, im.height * 3), Image.NEAREST)
    canvas = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
    canvas.paste(big, ((200 - big.width) // 2, (200 - big.height) // 2), big)
    canvas.save(out)

def ensure_pack():
    if os.path.isdir(PACK_DIR):
        return
    os.makedirs("/tmp/pack50", exist_ok=True)
    zpath = "/tmp/pack50/pack.zip"
    if not os.path.exists(zpath):
        urllib.request.urlretrieve(PACK_URL, zpath)
    with zipfile.ZipFile(zpath) as z:
        z.extractall("/tmp/pack50/x")

def main():
    ensure_pack()
    for key in list(NEW) + list(PETS):
        num = NEW[key] if key in NEW else PETS[key]
        src = source(num)
        for act in ("idle", "attack", "hurt", "death"):
            sheet(src, os.path.join(SPR, f"{key}_{act}.png"))
        portrait(src, os.path.join(PORT, f"{key}.png"))
        print("ok", key)

    entries = []
    for key in list(NEW) + list(PETS):
        sheets = ",\n".join(
            f'    "{a}": {{"file": "sprites/{key}_{a}.png", "frames": 1, "cell_w": 128, "cell_h": 128}}'
            for a in ("idle", "attack", "hurt", "death")
        )
        entries.append(
            f'  "{key}": {{\n   "key": "{key}",\n   "sheets": {{\n{sheets}\n   }},\n   "cell_w": 128,\n   "cell_h": 128\n  }}'
        )
    block = ",\n".join(entries)
    p = os.path.join(ASSETS, "sprites.js")
    js = open(p, encoding="utf-8").read().rstrip()
    idx = js.rfind("\n }\n};")
    if idx < 0:
        raise SystemExit("tidak menemukan penutup creatures di sprites.js")
    js = js[:idx] + ",\n" + block + js[idx + 1:]
    open(p, "w", encoding="utf-8").write(js + "\n")
    print("sprites.js updated:", len(NEW) + len(PETS), "entries")

if __name__ == "__main__":
    main()
