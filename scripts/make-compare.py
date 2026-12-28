#!/usr/bin/env python3
"""参考视频帧（上）与新版网页定帧（下）上下拼图，输出 artifacts/compare-v3/。"""
import pathlib
from PIL import Image, ImageDraw

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
REF = ROOT / "artifacts" / "reference-v3"
SHOT = ROOT / "artifacts" / "screenshots"
OUT = ROOT / "artifacts" / "compare-v3"
OUT.mkdir(parents=True, exist_ok=True)

# 输出键 → (参考帧文件, 网页帧文件)
MAP = {
    "t0.0":   ("ref_0.0.jpg", "desktop_t_0.png"),
    "t3.0":   ("ref_3.2.jpg", "desktop_t_3.0.png"),
    "t4.3":   ("ref_4.3.jpg", "desktop_t_4.3.png"),
    "t5.2":   ("ref_5.2.jpg", "desktop_t_5.2.png"),
    "t6.0":   ("ref_6.0.jpg", "desktop_t_6.0.png"),
    "t13.5":  ("ref_14.0.jpg", "desktop_t_13.5.png"),
    "t18.5":  ("ref_18.0.jpg", "desktop_t_18.5.png"),
    "t26.0":  ("ref_26.0.jpg", "desktop_t_26.0.png"),
    "t29.5":  ("ref_29.5.jpg", "desktop_t_29.5.png"),
}

LABEL_H = 28
WIDTH = 1280

for key, (ref_name, shot_name) in MAP.items():
    ref = Image.open(REF / ref_name).convert("RGB")
    web = Image.open(SHOT / shot_name).convert("RGB")
    ref = ref.resize((WIDTH, round(ref.height * WIDTH / ref.width)))
    web = web.resize((WIDTH, round(web.height * WIDTH / web.width)))

    canvas = Image.new("RGB", (WIDTH, ref.height + LABEL_H + web.height + LABEL_H), (8, 12, 28))
    draw = ImageDraw.Draw(canvas)
    draw.text((12, 8), "REFERENCE  " + ref_name, fill=(190, 215, 255))
    canvas.paste(ref, (0, LABEL_H))
    draw.text((12, ref.height + LABEL_H + 8), "WEB  " + shot_name, fill=(255, 224, 170))
    canvas.paste(web, (0, ref.height + LABEL_H * 2))

    canvas.save(OUT / f"compare_{key}.png")
    print("saved", OUT / f"compare_{key}.png")
