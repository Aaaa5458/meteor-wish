#!/usr/bin/env python3
"""
字体子集生成与覆盖核验：
- 从 index.html / src/style.css / src/app.js 提取全部所需字符（CJK、ASCII 可打印、标点、界面符号）
- 用 MaShanZheng.ttf 生成 woff2 子集到 assets/font-brush.woff2（目标 ≤120KB）
- 核验 cmap 覆盖，输出覆盖数 / 缺失数，并回写 assets/manifest.json
运行：python3 scripts/font-subset.py
"""
import json
import subprocess
import sys
import unicodedata
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SRC_FILES = [ROOT / "index.html", ROOT / "src" / "style.css", ROOT / "src" / "app.js"]
SOURCE_TTF = ROOT / "artifacts" / "font-candidates" / "MaShanZheng.ttf"
OUT_WOFF2 = ROOT / "assets" / "font-brush.woff2"
MANIFEST = ROOT / "assets" / "manifest.json"

# 常用中英文标点与界面符号（字体缺失者回退系统字体，不阻塞构建）
EXTRA_PUNCT = "，。！；：、「」『』（）《》“”‘’·—…!?()[]{}<>=+-*/%&@#_~^|'\"$"
UI_SYMBOLS = "♪↻→✎✦"


def strip_comments(text: str, suffix: str) -> str:
    if suffix == ".js":
        out = []
        i, n = 0, len(text)
        while i < n:
            if text[i:i+2] == "//":
                j = text.find("\n", i)
                i = n if j == -1 else j
            elif text[i:i+2] == "/*":
                j = text.find("*/", i + 2)
                i = n if j == -1 else j + 2
            else:
                out.append(text[i])
                i += 1
        return "".join(out)
    if suffix == ".css":
        return text.replace("/*", " ").replace("*/", " ")
    if suffix == ".html":
        import re
        return re.sub(r"<!--.*?-->", " ", text, flags=re.S)
    return text


def collect_chars() -> set:
    chars = set()
    for f in SRC_FILES:
        text = strip_comments(f.read_text(encoding="utf-8"), f.suffix)
        for ch in text:
            o = ord(ch)
            if 0x20 <= o <= 0x7E:  # ASCII 可打印
                chars.add(ch)
            elif unicodedata.category(ch).startswith("L") or o >= 0x2E80:
                chars.add(ch)
    for ch in EXTRA_PUNCT + UI_SYMBOLS:
        chars.add(ch)
    chars.discard("\n")
    chars.discard("\r")
    chars.discard("\t")
    return chars


def main() -> int:
    required = collect_chars()
    chars_file = ROOT / "scratch" / "subset-chars.txt"
    chars_file.parent.mkdir(parents=True, exist_ok=True)
    chars_file.write_text("".join(sorted(required)), encoding="utf-8")

    cmd = [
        "pyftsubset", str(SOURCE_TTF),
        f"--text-file={chars_file}",
        "--flavor=woff2",
        f"--output-file={OUT_WOFF2}",
        "--layout-features=*",
        "--no-hinting",
        "--desubroutinize",
        "--name-IDs=*",
        "--notdef-glyph",
        "--notdef-outline",
    ]
    subprocess.run(cmd, check=True)

    # 覆盖核验
    font = TTFont(str(OUT_WOFF2))
    cmap = set()
    for table in font["cmap"].tables:
        cmap.update(table.cmap.keys())

    missing = sorted(ch for ch in required if ord(ch) not in cmap)
    covered = len(required) - len(missing)
    size = OUT_WOFF2.stat().st_size

    # 界面符号允许回退系统字体，单独列出
    optional_missing = [ch for ch in missing if ch in UI_SYMBOLS]
    real_missing = [ch for ch in missing if ch not in UI_SYMBOLS]

    print(f"required chars : {len(required)}")
    print(f"covered        : {covered}")
    print(f"missing (CJK/标点): {real_missing}")
    print(f"missing (symbol, 系统字体兜底): {optional_missing}")
    print(f"woff2 bytes    : {size} ({size / 1024:.1f} KB)")
    if size > 120 * 1024:
        print("WARNING: subset exceeds 120KB target", file=sys.stderr)

    # 回写 manifest
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for entry in manifest["assets"]:
        if entry["path"] == "assets/font-brush.woff2":
            entry["bytes"] = size
            entry["glyphs"] = len(cmap)
            entry["subset_required_coverage"] = f"{covered}/{len(required)}"
            entry["subset_required_missing"] = real_missing
            entry["subset_symbol_fallback"] = optional_missing
            break
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
