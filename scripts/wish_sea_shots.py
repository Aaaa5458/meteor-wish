#!/usr/bin/env python3
"""祝福星笺截图与布局校验：桌面 / 手机，mock API，不写入生产对象。"""
import hashlib
import json
import pathlib
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
OUT = ROOT / "artifacts" / "wish-sea"
OUT.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:8123/index.html"
API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18"

MOCK = [
    {"id": "w_s1", "name": "小星", "message": "新岁平安，星光相伴", "date": "2026-12-28", "ts": 1798438400001},
    {"id": "w_s2", "name": "星河", "message": "愿前路璀璨，万事顺意", "date": "2026-12-28", "ts": 1798438400002},
    {"id": "w_s3", "name": "月明", "message": "奔赴都有回响", "date": "2026-12-28", "ts": 1798438400003},
    {"id": "w_s4", "name": "云舟", "message": "平安喜乐如常", "date": "2026-12-28", "ts": 1798438400004},
    {"id": "w_s5", "name": "晚风", "message": "所有等待都不被辜负", "date": "2026-12-28", "ts": 1798438400005},
    {"id": "w_s6", "name": "拾光", "message": "愿眼里常有星河热爱", "date": "2026-12-28", "ts": 1798438400006},
    {"id": "w_s7", "name": "南风", "message": "岁岁安然万事如愿", "date": "2026-12-28", "ts": 1798438400007},
    {"id": "w_s8", "name": "星野", "message": "奔赴山海皆有归途", "date": "2026-12-28", "ts": 1798438400008},
    {"id": "w_s9", "name": "清禾", "message": "新的一年温柔明亮", "date": "2026-12-28", "ts": 1798438400009},
    {"id": "w_s10", "name": "小舟", "message": "平安喜乐未来可期", "date": "2026-12-28", "ts": 1798438400010},
]

report = {"screenshots": [], "layout_checks": {}, "mock_only": True, "production_writes": False}
BLOCKED_SELECTORS = ["#title", "#lines", "#finale", "#controls", "#wish-dock"]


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


def rect(box):
    return {"left": box["x"], "right": box["x"] + box["width"], "top": box["y"], "bottom": box["y"] + box["height"]}


def boxes_overlap(a, b):
    a, b = rect(a), rect(b)
    return not (a["right"] <= b["left"] or b["right"] <= a["left"] or a["bottom"] <= b["top"] or b["bottom"] <= a["top"])


def wait_bubbles(page, target):
    page.wait_for_function(
        f"document.querySelectorAll('.wish-bubble:not(.special)').length >= {target}",
        timeout=10000,
    )
    page.wait_for_function(
        "document.querySelectorAll('.wish-bubble:not(.special):not(.float)').length === 0",
        timeout=10000,
    )
    page.wait_for_timeout(300)


def validate_bubbles(page, min_size, blocked_boxes):
    bubbles = page.locator(".wish-bubble:not(.special)")
    count = bubbles.count()
    assert count >= min_size[1], f"bubbles {count} < {min_size[1]}"
    warm = page.locator(".wish-bubble.warm").count()
    white = page.locator(".wish-bubble.white").count()
    assert warm + white == page.locator(".wish-bubble").count()
    for i in range(count):
        bubble = bubbles.nth(i)
        box = bubble.bounding_box()
        assert box["width"] >= min_size[0] and box["height"] >= min_size[0], f"bubble {i} too small: {box}"
        name = bubble.locator(".bubble-name").inner_text().strip()
        summary = bubble.locator(".bubble-summary").inner_text().strip()
        assert name and summary, f"bubble {i} missing text"
        for sel, blocked in blocked_boxes.items():
            assert not boxes_overlap(box, blocked), f"bubble {i} overlaps {sel}"
    return count


def shoot_viewport(browser, name, vp, dsf, pool_target, min_size):
    page = browser.new_page(viewport={"width": vp["width"], "height": vp["height"]}, device_scale_factor=dsf)
    page.route(API_URL, make_route())
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE + "?t=30.0")
    wait_bubbles(page, pool_target)
    blocked_boxes = {sel: page.locator(sel).bounding_box() for sel in BLOCKED_SELECTORS}
    bubble_count = validate_bubbles(page, min_size, blocked_boxes)
    page.screenshot(path=str(OUT / f"existing-{name}.png"))
    report["screenshots"].append(f"existing-{name}.png")

    page.click("#btn-wish-entry")
    page.wait_for_timeout(200)
    page.screenshot(path=str(OUT / f"entry-{name}.png"))
    report["screenshots"].append(f"entry-{name}.png")

    page.fill("#wish-name", "新访客")
    page.fill("#wish-message", "万事顺遂，星光相伴")
    page.screenshot(path=str(OUT / f"form-{name}.png"))
    report["screenshots"].append(f"form-{name}.png")

    before = page.locator(".wish-bubble").count()
    page.click("#wish-submit")
    page.wait_for_timeout(1600)
    page.screenshot(path=str(OUT / f"success-rising-{name}.png"))
    report["screenshots"].append(f"success-rising-{name}.png")
    assert page.locator("#wish-toast").is_visible()
    assert page.locator(".wish-bubble.special").count() == 1
    assert page.locator(".wish-bubble").count() == before + 1

    if page.locator("#wish-dialog").evaluate("d => d.open"):
        page.click("#wish-close-card")
    page.wait_for_timeout(180)
    page.locator(".wish-bubble:not(.special)").first.click()
    page.wait_for_timeout(180)
    page.screenshot(path=str(OUT / f"card-{name}.png"))
    report["screenshots"].append(f"card-{name}.png")

    controls = page.locator("#controls").bounding_box()
    dock = page.locator("#wish-dock").bounding_box()
    report["layout_checks"][name] = {
        "bubble_count": bubble_count,
        "pool_target": pool_target,
        "controls_dock_overlap": boxes_overlap(controls, dock),
        "controls": controls,
        "dock": dock,
        "console_errors": errors,
    }
    page.close()


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
    shoot_viewport(b, "desktop", {"width": 1440, "height": 900}, 1, 9, (72, 9))
    shoot_viewport(b, "mobile", {"width": 390, "height": 844}, 2, 5, (62, 5))
    b.close()

dist = ROOT / "dist" / "index.html"
report["dist_bytes"] = dist.stat().st_size
report["dist_md5"] = hashlib.md5(dist.read_bytes()).hexdigest()
try:
    req = urllib.request.Request(API_URL, headers={"Accept": "application/json", "User-Agent": "meteor-wish-check/1.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        remote = json.loads(resp.read().decode("utf-8"))
        report["production_read_only"] = {
            "status": resp.status,
            "wishes": len(remote.get("data", {}).get("wishes", [])),
            "write_performed": False
        }
except Exception as exc:
    report["production_read_only"] = {"status": "unavailable", "error": str(exc), "write_performed": False}
(OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(report, ensure_ascii=False, indent=2))
