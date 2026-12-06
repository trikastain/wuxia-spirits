#!/usr/bin/env python3
"""Prepare monster sprite sheets for the game.

Input : assets_src/mon/PNG/<creature>/<Action><n>.png  (transparent canvases)
Output: assets/sprites/<creature>_<action>.png + assets/sprites.json

Every action sheet uses one shared cell per creature so that all animations
share the same anchor (bottom-center). Frames are placed with the bottom of
the creature's union bounding box at the cell bottom.
"""
import glob, json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets_src", "mon", "PNG")
OUT = os.path.join(ROOT, "assets", "sprites")
PORT = os.path.join(OUT, "portraits")
os.makedirs(OUT, exist_ok=True)
os.makedirs(PORT, exist_ok=True)

ACTIONS = {
    "idle":   ["Idle1", "Idle2", "Idle3"],
    "walk":   ["Walk1", "Walk2", "Walk3", "Walk4", "Walk5", "Walk6"],
    "attack": ["Attack1", "Attack2", "Attack3", "Attack4"],
    "hurt":   ["Hurt1", "Hurt2"],
    "death":  ["Death1", "Death2", "Death3", "Death4", "Death5", "Death6"],
}
# keep the game lean: attack/hurt/death only
ACTIVE = ["idle", "attack", "hurt", "death"]

CREATURES = ["demon", "dragon", "jinn_animation", "lizard", "medusa", "small_dragon"]
NAMES = {
    "demon": "Naga Bhayangkara",  # placeholder, overwritten by data
}


def frame_num(name):
    m = re.search(r"(\d+)\.png$", name)
    return int(m.group(1)) if m else 0


def load_creature(key):
    d = os.path.join(SRC, key)
    if not os.path.isdir(d):
        return None
    frames = {}
    for action, prefixes in ACTIONS.items():
        lst = []
        for prefix in prefixes:
            for p in sorted(glob.glob(os.path.join(d, prefix + "*.png")), key=lambda x: frame_num(os.path.basename(x))):
                lst.append(p)
        if lst:
            frames[action] = lst
    return frames or None


def build(key, frames):
    # global union bbox -> one consistent cell for the whole creature
    boxes = []
    for lst in frames.values():
        for p in lst:
            im = Image.open(p).convert("RGBA")
            b = im.getbbox()
            if b:
                boxes.append(b)
    if not boxes:
        return None
    x0 = min(b[0] for b in boxes); y0 = min(b[1] for b in boxes)
    x1 = max(b[2] for b in boxes); y1 = max(b[3] for b in boxes)
    # small padding, square-ish canvas
    pad = 6
    cell_w = max(64, (x1 - x0) + pad * 2)
    cell_h = max(64, (y1 - y0) + pad * 2)
    # keep cell aspect near 1:1.2 for a battle portrait
    if cell_w / cell_h > 1.5:
        cell_w = int(cell_h * 1.5)
    elif cell_h / cell_w > 1.5:
        cell_h = int(cell_w * 1.5)

    sheets = {}
    for action, lst in frames.items():
        if action not in ACTIVE:
            continue
        n = len(lst)
        sheet = Image.new("RGBA", (cell_w * n, cell_h), (0, 0, 0, 0))
        for i, p in enumerate(lst):
            im = Image.open(p).convert("RGBA")
            b = im.getbbox()
            if not b:
                continue
            crop = im.crop(b)
            # place the frame inside the shared cell, aligned to the creature's
            # global bounding box (same origin for every frame)
            dx = (b[0] - x0) + pad
            dy = (b[1] - y0) + pad
            sheet.alpha_composite(crop, (i * cell_w + dx, dy))
        path = os.path.join(OUT, f"{key}_{action}.png")
        # downscale very large sheets a little for web
        if sheet.width > 2048:
            sheet = sheet.resize((2048, int(sheet.height * 2048 / sheet.width)), Image.LANCZOS)
        sheet.save(path, optimize=True)
        sheets[action] = {"file": f"sprites/{key}_{action}.png", "frames": n,
                         "cell_w": sheet.width // n, "cell_h": cell_h}
    return {"key": key, "sheets": sheets, "cell_w": cell_w, "cell_h": cell_h}


def main():
    # portraits: first idle frame, centred on a square canvas
    for key in CREATURES:
        src = os.path.join(SRC, key, "Idle1.png")
        if not os.path.exists(src):
            continue
        im = Image.open(src).convert("RGBA")
        b = im.getbbox()
        if not b:
            continue
        crop = im.crop(b)
        s = 160 / max(crop.size)
        crop = crop.resize((max(1, int(crop.width * s)), max(1, int(crop.height * s))), Image.LANCZOS)
        sheet = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
        sheet.alpha_composite(crop, ((200 - crop.width) // 2, (200 - crop.height) // 2))
        sheet.save(os.path.join(PORT, f"{key}.png"), optimize=True)

    out = {"creature_sheet_padding": 8, "creatures": {}}
    for key in CREATURES:
        frames = load_creature(key)
        if not frames:
            print("missing", key, file=sys.stderr)
            continue
        info = build(key, frames)
        if info:
            out["creatures"][key] = info
            print(key, {a: v["frames"] for a, v in info["sheets"].items()}, "cell", info["cell_w"], info["cell_h"])
    with open(os.path.join(ROOT, "assets", "sprites.json"), "w") as f:
        json.dump(out, f, indent=1)
    with open(os.path.join(ROOT, "assets", "sprites.js"), "w") as f:
        f.write("/* generated by tools/prep_assets.py — sprite sheet metadata */\n")
        f.write("const SPRITES = " + json.dumps(out, indent=1) + ";\n")


if __name__ == "__main__":
    main()