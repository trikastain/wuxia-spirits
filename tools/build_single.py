#!/usr/bin/env python3
"""Bangun wuxia-spirits.html: satu file berisi CSS, JS, dan semua aset
(base64 data URI). Hasil bisa dibuka langsung dengan klik dua kali."""
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "wuxia-spirits.html"

MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".ogg": "audio/ogg"}


def data_uri(path: Path) -> str:
    mime = MIME.get(path.suffix.lower(), "application/octet-stream")
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def patch_art(s: str) -> str:
    reps = [
        ("load('assets/bg/region' + i + '.jpg', null);",
         "load(assetUrl('assets/bg/region' + i + '.jpg'), null);"),
        ("im.src = 'assets/sprites/portraits/' + MONSTERS[k].sprite + '.png';",
         "im.src = assetUrl('assets/sprites/portraits/' + MONSTERS[k].sprite + '.png');"),
        ("im.src = 'assets/' + meta.file;",
         "im.src = assetUrl('assets/' + meta.file);"),
    ]
    for old, new in reps:
        assert s.count(old) == 1, "art.js: pola tidak ditemukan: " + old
        s = s.replace(old, new)
    return s


def patch_portraits(s: str) -> str:
    pat = re.compile("src=\"assets/sprites/portraits/'\\s*\\+\\s*([^+]+?)\\s*\\+\\s*'\\.png\"")
    def rep(m):
        return "src=\"' + assetUrl('assets/sprites/portraits/' + " + m.group(1).strip() + " + '.png') + '\""
    return pat.sub(rep, s)


def patch_audio(s: str) -> str:
    reps = [
        ("a.src = 'assets/audio/' + src;", "a.src = assetUrl('assets/audio/' + src);"),
        ("a.src = MUSIC[k].src;", "a.src = assetUrl(MUSIC[k].src);"),
    ]
    for old, new in reps:
        assert s.count(old) == 1, "audio.js: pola tidak ditemukan: " + old
        s = s.replace(old, new)
    return s


def main() -> None:
    assets = {}
    for p in sorted((ROOT / "assets").rglob("*")):
        if p.is_file():
            key = "assets/" + p.relative_to(ROOT / "assets").as_posix()
            assets[key] = data_uri(p)

    shim = (
        "window.INLINE_ASSETS = "
        + json.dumps(assets, separators=(",", ":"))
        + ";\n"
        + "function assetUrl(p){"
        + " return (window.INLINE_ASSETS && Object.prototype.hasOwnProperty.call(window.INLINE_ASSETS,p))"
        + " ? window.INLINE_ASSETS[p] : p; }"
        + ";new MutationObserver(function (muts) { muts.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType !== 1) return; if (n.tagName === 'IMG') { var sr0 = n.getAttribute('src'); if (sr0 && sr0.indexOf('assets/') === 0) n.src = assetUrl(sr0); } if (n.querySelectorAll) n.querySelectorAll('img').forEach(function (im) { var sr = im.getAttribute('src'); if (sr && sr.indexOf('assets/') === 0) im.src = assetUrl(sr); }); }); }); }).observe(document.documentElement, { childList: true, subtree: true });"
    )

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "css/style.css").read_text(encoding="utf-8")
    html = html.replace(
        '<link rel="stylesheet" href="css/style.css">',
        "<style>\n" + css + "\n</style>",
        1,
    )

    sprites_js = (ROOT / "assets/sprites.js").read_text(encoding="utf-8")
    html = html.replace(
        '<script src="assets/sprites.js"></script>',
        "<script>\n" + sprites_js + "\n</script>\n<script>\n" + shim + "\n</script>",
        1,
    )

    for name in ["data.js", "audio.js", "art.js", "screens.js", "battle.js", "game.js"]:
        src = (ROOT / "js" / name).read_text(encoding="utf-8")
        if name == "audio.js":
            src = patch_audio(src)
        elif name == "art.js":
            src = patch_art(src)
        elif name == "screens.js":
            src = patch_portraits(src)
        html = html.replace(
            f'<script src="js/{name}"></script>',
            "<script>\n" + src + "\n</script>",
            1,
        )

    if "<script src=" in html or 'href="css/' in html or 'href="js/' in html:
        raise SystemExit("ada referensi eksternal yang tersisa")
    if "INLINE_ASSETS" not in html:
        raise SystemExit("peta aset tidak terpasang")

    OUT.write_text(html, encoding="utf-8")
    print(f"ok: {OUT} ({OUT.stat().st_size/1024/1024:.2f} MB, {len(assets)} aset)")


if __name__ == "__main__":
    main()
