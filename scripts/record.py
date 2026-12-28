#!/usr/bin/env python3
"""按时间轴定帧采集 0 → 30.5s，用系统 ffmpeg 合成 artifacts/compare-v3/recording.webm。

Playwright 自带录屏缺少 ffmpeg 二进制时的降级方案：15fps JPEG 帧序列 → VP9 webm。
"""
import pathlib
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
OUT_DIR = ROOT / "artifacts" / "compare-v3"
FRAME_DIR = OUT_DIR / "frames"
FRAME_DIR.mkdir(parents=True, exist_ok=True)
for old in FRAME_DIR.glob("*.jpg"):
    old.unlink()

FPS = 15
DURATION = 30.5
FRAME_COUNT = int(round(DURATION * FPS))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page.goto("http://127.0.0.1:8123/index.html")
    page.wait_for_function("window.__meteor", timeout=10000)

    for i in range(FRAME_COUNT):
        t = round(i / FPS, 3)
        page.evaluate(f"window.__meteor.seek({t}); window.__meteor.play()")
        page.wait_for_timeout(160)
        page.screenshot(path=str(FRAME_DIR / f"frame_{i:04d}.jpg"), type="jpeg", quality=75)
    browser.close()

target = OUT_DIR / "recording.webm"
subprocess.run([
    "ffmpeg", "-y", "-framerate", str(FPS),
    "-i", str(FRAME_DIR / "frame_%04d.jpg"),
    "-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-b:v", "1000k",
    str(target)
], check=True, capture_output=True)

print("recorded:", target, target.stat().st_size, "bytes,", FRAME_COUNT, "frames")
