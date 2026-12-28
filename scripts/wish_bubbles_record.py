#!/usr/bin/env python3
"""录制祝福文字条轮播：多条发光横条升起漂浮、点开详情卡、新愿望高亮条升空 + toast。

Playwright 逐帧截图，系统 ffmpeg 合成 VP9 webm；仅本地 mock API，不写生产对象。
"""
import hashlib
import json
import pathlib
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
OUT_DIR = ROOT / "artifacts" / "wish-bubbles"
FRAME_DIR = OUT_DIR / "frames"
FRAME_DIR.mkdir(parents=True, exist_ok=True)
for old in FRAME_DIR.glob("*.jpg"):
    old.unlink()

BASE = "http://127.0.0.1:8123/index.html"
API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18"
OG_URL = "https://aaaa5458.github.io/meteor-wish/assets/og.jpg"
OG_PATH = ROOT / "assets" / "og.jpg"
FPS = 10
DURATION = 20.0
FRAME_COUNT = int(round(DURATION * FPS))

MOCK = [
    {"id": "w_r1", "name": "清禾", "message": "愿新的一年眼里常有星河，心中永有热爱", "date": "2026-12-28", "ts": 1798438400001},
    {"id": "w_r2", "name": "星河", "message": "愿前路璀璨，万事顺意", "date": "2026-12-28", "ts": 1798438400002},
    {"id": "w_r3", "name": "月明", "message": "奔赴都有回响", "date": "2026-12-28", "ts": 1798438400003},
    {"id": "w_r4", "name": "云舟", "message": "平安喜乐如常", "date": "2026-12-28", "ts": 1798438400004},
    {"id": "w_r5", "name": "晚风", "message": "所有等待都不被辜负", "date": "2026-12-28", "ts": 1798438400005},
    {"id": "w_r6", "name": "拾光", "message": "愿眼里常有星河热爱", "date": "2026-12-28", "ts": 1798438400006},
    {"id": "w_r7", "name": "南风", "message": "星辰点亮平凡日常", "date": "2026-12-28", "ts": 1798438400007},
    {"id": "w_r8", "name": "星野", "message": "奔赴山海皆有归途", "date": "2026-12-28", "ts": 1798438400008},
    {"id": "w_r9", "name": "小星", "message": "新岁平安，星光相伴", "date": "2026-12-28", "ts": 1798438400009},
    {"id": "w_r10", "name": "小舟", "message": "平安喜乐未来可期", "date": "2026-12-28", "ts": 1798438400010},
]


def make_route():
    wishes = [dict(w) for w in MOCK]

    def handler(route):
        if route.request.method == "PUT":
            body = json.loads(route.request.post_data)
            wishes[:] = body["data"]["wishes"]
            route.fulfill(status=200, content_type="application/json", json={"id": "mock", "name": "meteor-wish-wishes", "data": body["data"]})
            return
        route.fulfill(status=200, content_type="application/json", json={
            "id": "mock", "name": "meteor-wish-wishes",
            "data": {"app": "meteor-wish-wishes-v1", "updatedAt": 1798438400000, "wishes": wishes}
        })
    return handler


report = {"fps": FPS, "duration_seconds": DURATION, "frames": FRAME_COUNT, "mock_only": True, "production_writes": False, "actions": []}
post_submit = {}

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page.route(API_URL, make_route())
    page.route(OG_URL, lambda r: r.fulfill(status=200, content_type="image/jpeg", body=OG_PATH.read_bytes()))
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE + "?t=30.0")
    page.wait_for_function("document.querySelectorAll('.wish-strip:not(.special)').length >= 10", timeout=10000)
    page.wait_for_function("""() => [...document.querySelectorAll('.wish-strip:not(.special)')].every(e =>
        e.classList.contains('rise') && getComputedStyle(e).opacity === '1')""", timeout=10000)

    for i in range(FRAME_COUNT):
        if i == 40:
            page.locator(".wish-strip:not(.special)").first.click()
            report["actions"].append({"frame": i, "action": "open-wish-card"})
        elif i == 43:
            page.click("#wish-card-close")
            report["actions"].append({"frame": i, "action": "close-wish-card"})
        elif i == 80:
            page.click("#btn-wish-entry")
            report["actions"].append({"frame": i, "action": "open-form"})
        elif i == 86:
            page.fill("#wish-name", "小言")
            page.fill("#wish-message", "愿新岁平安顺遂")
            report["actions"].append({"frame": i, "action": "fill-form"})
        elif i == 100:
            page.click("#wish-submit")
            page.wait_for_timeout(1200)
            post_submit = {
                "special_bubble": page.locator(".wish-strip.special").count(),
                "toast_visible": page.locator("#wish-toast").is_visible(),
            }
            report["actions"].append({"frame": i, "action": "submit-wish"})

        page.wait_for_timeout(100)
        page.screenshot(path=str(FRAME_DIR / f"frame_{i:04d}.jpg"), type="jpeg", quality=75)

    report["strip_count_final"] = page.locator(".wish-strip").count()
    report["special_bubble_final"] = page.locator(".wish-strip.special").count()
    report["special_strip_final"] = page.locator(".wish-strip.special").count()
    report["toast_visible_final"] = page.locator("#wish-toast").is_visible()
    report["post_submit"] = post_submit
    report["console_errors"] = errors
    browser.close()

target = OUT_DIR / "recording.webm"
subprocess.run([
    "ffmpeg", "-y", "-framerate", str(FPS),
    "-i", str(FRAME_DIR / "frame_%04d.jpg"),
    "-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-b:v", "1000k",
    str(target)
], check=True, capture_output=True)

report["video"] = {
    "path": str(target),
    "bytes": target.stat().st_size,
    "md5": hashlib.md5(target.read_bytes()).hexdigest(),
}
(OUT_DIR / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(report, ensure_ascii=False, indent=2))
