#!/usr/bin/env python3
"""性能与密度指标采集：双端流星同屏数、帧间隔均值/P95、错误计数、字体覆盖。

输出 artifacts/compare-v3/metrics.json。
"""
import json
import pathlib
import statistics
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
OUT_DIR = ROOT / "artifacts" / "compare-v3"
OUT_DIR.mkdir(parents=True, exist_ok=True)

SEEK_POINTS = [6.0, 13.5, 18.5, 29.5]
VIEWPORTS = {
    "desktop": {"width": 1440, "height": 900, "device_scale_factor": 1},
    "mobile": {"width": 390, "height": 844, "device_scale_factor": 2},
}

FRAME_HOOK = """
(() => {
  window.__frames = [];
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((ts) => { window.__frames.push(ts); cb(ts); });
})();
"""

API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18"
errors = []
failed = []
result = {"viewports": {}, "console_errors": 0, "failed_requests": 0}

def mock_wishes(route):
    route.fulfill(status=200, content_type="application/json", json={
        "id": "mock", "name": "meteor-wish-wishes",
        "data": {"app": "meteor-wish-wishes-v1", "updatedAt": 1798438400000, "wishes": []}
    })

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])

    for name, vp in VIEWPORTS.items():
        page = browser.new_page(viewport={"width": vp["width"], "height": vp["height"]},
                                device_scale_factor=vp["device_scale_factor"])
        page.on("console", lambda m, e=errors: e.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e, e2=errors: e2.append("pageerror: " + str(e)))
        page.on("requestfailed", lambda r, f=failed: f.append(r.url))
        page.add_init_script(FRAME_HOOK)
        page.route(API_URL, mock_wishes)
        page.route("**/og.jpg", lambda r: r.fulfill(status=200, content_type="image/png", body=b""))

        visible_counts = {}
        total_counts = {}
        for t in SEEK_POINTS:
            page.goto(f"http://127.0.0.1:8123/index.html?t={t}")
            page.evaluate("window.__meteor.play()")
            page.wait_for_timeout(2500)  # 等待进入密度稳态后再采样可见数
            st = page.evaluate("window.__meteor.state()")
            visible_counts[str(t)] = int(st.get("meteors", 0))
            total_counts[str(t)] = int(st.get("meteorsTotal", st.get("meteors", 0)))

        # 帧间隔采样：连续播放约 2.5s
        page.goto("http://127.0.0.1:8123/index.html?t=6.0")
        page.evaluate("window.__meteor.play()")
        page.wait_for_timeout(2500)
        frames = page.evaluate("window.__frames")
        intervals = [(frames[i] - frames[i - 1]) for i in range(1, len(frames))]
        intervals = [x for x in intervals if 0 < x < 200]
        intervals.sort()
        mean = statistics.fmean(intervals) if intervals else 0
        p95 = intervals[int(len(intervals) * 0.95) - 1] if intervals else 0

        result["viewports"][name] = {
            "viewport": vp,
            "visible_counts": visible_counts,
            "total_counts": total_counts,
            "frame_interval_ms": {"mean": round(mean, 2), "p95": round(p95, 2), "samples": len(intervals)},
        }
        page.close()

    browser.close()

result["console_errors"] = len(errors)
result["failed_requests"] = len(failed)

# 字体子集覆盖核验
from fontTools.ttLib import TTFont
font_path = ROOT / "assets" / "font-brush.woff2"
font = TTFont(str(font_path))
cmap = font.getBestCmap()
result["font"] = {
    "woff2_bytes": font_path.stat().st_size,
    "glyphs": len(cmap),
}

# dist 字节
result["dist_bytes"] = (ROOT / "dist" / "index.html").stat().st_size

(OUT_DIR / "metrics.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(result, ensure_ascii=False, indent=2))
