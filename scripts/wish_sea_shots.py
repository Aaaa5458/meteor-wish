#!/usr/bin/env python3
"""祝福文字条截图与布局校验：桌面 / 手机，mock API，不写入生产对象。"""
import hashlib
import json
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
OUT = ROOT / "artifacts" / "wish-sea"
OUT.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:8123/index.html"
API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18"

MOCK = [
    {"id": "w_s1", "name": "清禾", "message": "愿新的一年眼里常有星河，心中永有热爱，愿所有奔赴都有回响，所有等待都不被辜负，岁岁有星，愿你平安喜乐", "date": "2026-12-28", "ts": 1798438400001},
    {"id": "w_s2", "name": "星河", "message": "愿前路璀璨，万事顺意", "date": "2026-12-28", "ts": 1798438400002},
    {"id": "w_s3", "name": "月明", "message": "奔赴都有回响", "date": "2026-12-28", "ts": 1798438400003},
    {"id": "w_s4", "name": "云舟", "message": "平安喜乐如常", "date": "2026-12-28", "ts": 1798438400004},
    {"id": "w_s5", "name": "晚风", "message": "所有等待都不被辜负", "date": "2026-12-28", "ts": 1798438400005},
    {"id": "w_s6", "name": "拾光", "message": "愿眼里常有星河热爱", "date": "2026-12-28", "ts": 1798438400006},
    {"id": "w_s7", "name": "南风", "message": "星辰点亮平凡日常", "date": "2026-12-28", "ts": 1798438400007},
    {"id": "w_s8", "name": "星野", "message": "奔赴山海皆有归途", "date": "2026-12-28", "ts": 1798438400008},
    {"id": "w_s9", "name": "小星", "message": "新岁平安，星光相伴", "date": "2026-12-28", "ts": 1798438400009},
    {"id": "w_s10", "name": "小舟", "message": "平安喜乐未来可期", "date": "2026-12-28", "ts": 1798438400010},
]

report = {"screenshots": [], "layout_checks": {}, "mock_only": True, "production_writes": False}
BLOCKED_SELECTORS = ["#title", "#finale", "#controls", "#wish-dock"]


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


def boxes_overlap(a, b, gap=4):
    a, b = rect(a), rect(b)
    return not (a["right"] + gap <= b["left"] or b["right"] + gap <= a["left"] or a["bottom"] + gap <= b["top"] or b["bottom"] + gap <= a["top"])


def wait_strips(page, target):
    page.wait_for_function(
        f"document.querySelectorAll('.wish-strip:not(.special)').length >= {target}",
        timeout=10000,
    )
    page.wait_for_function(
        "document.querySelectorAll('.wish-strip:not(.special):not(.float)').length === 0",
        timeout=10000,
    )
    page.wait_for_timeout(300)


def validate_strips(page, mobile, blocked_boxes):
    strips = page.locator(".wish-strip:not(.special):not(.leaving)")
    count = strips.count()
    expected_pool = 3 if mobile else 7
    assert count == expected_pool, f"strip count {count} != {expected_pool}"
    warm = page.locator(".wish-strip.warm").count()
    white = page.locator(".wish-strip.white").count()
    assert warm + white == page.locator(".wish-strip").count()

    boxes = []
    for i in range(count):
        strip = strips.nth(i)
        box = strip.bounding_box()
        wish = next(w for w in MOCK if w["id"] == strip.get_attribute("data-id"))
        text = strip.locator(".strip-text").inner_text().strip()
        assert text == wish["message"], f"strip {i} text mismatch: {text!r} != {wish['message']!r}"
        assert wish["name"] not in text, f"strip {i} shows name"
        assert "…" not in text, f"strip {i} ellipsis"
        assert box["height"] >= 44, f"strip {i} height {box['height']}"
        assert box["x"] >= 16 and box["x"] + box["width"] <= page.viewport_size["width"] - 16
        fs = float(strip.locator(".strip-text").evaluate("e => getComputedStyle(e).fontSize").replace("px", ""))
        lines = strip.locator(".strip-text").evaluate("e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))")
        assert lines <= 2, f"strip {i} has {lines} lines: {text!r}"
        if mobile:
            assert 14 <= fs <= 17, f"mobile font {fs}"
        else:
            assert 16 <= fs <= 22, f"desktop font {fs}"
        for sel, blocked in blocked_boxes.items():
            assert not boxes_overlap(box, blocked), f"strip {i} overlaps {sel}"
        boxes.append(box)

    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]:
            assert not boxes_overlap(a, b, 6), f"strips {i} overlap"
    return count


def shoot_viewport(browser, name, vp, dsf, mobile):
    page = browser.new_page(viewport={"width": vp["width"], "height": vp["height"]}, device_scale_factor=dsf)
    page.route(API_URL, make_route())
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE + "?t=30.0")
    wait_strips(page, 3 if mobile else 7)
    blocked_boxes = {sel: page.locator(sel).bounding_box() for sel in BLOCKED_SELECTORS}
    line_items = page.locator("#lines li").element_handles()
    for idx, item in enumerate(line_items):
        blocked_boxes[f"#lines li {idx}"] = item.bounding_box()
    strip_count = validate_strips(page, mobile, blocked_boxes)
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

    before = page.locator(".wish-strip").count()
    page.click("#wish-submit")
    page.wait_for_timeout(1600)
    page.screenshot(path=str(OUT / f"success-rising-{name}.png"))
    report["screenshots"].append(f"success-rising-{name}.png")
    assert page.locator("#wish-toast").is_visible()
    assert page.locator(".wish-strip.special").count() == 1
    assert page.locator(".wish-strip").count() >= before

    if page.locator("#wish-dialog").evaluate("d => d.open"):
        page.click("#wish-close-card")
    page.wait_for_timeout(3200)

    special = page.locator(".wish-strip.special").first
    special_box = special.bounding_box()
    special_text = special.locator(".strip-text").inner_text().strip()
    assert special_text == "万事顺遂，星光相伴"
    assert "新访客" not in special_text and "…" not in special_text
    assert special_box["height"] >= 44
    assert special_box["x"] >= 16 and special_box["x"] + special_box["width"] <= page.viewport_size["width"] - 16
    for normal in page.locator(".wish-strip:not(.special):not(.leaving)").element_handles():
        normal_box = normal.bounding_box()
        if normal_box:
            assert not boxes_overlap(special_box, normal_box, 6), "special strip overlaps normal strip"
    for sel, blocked in blocked_boxes.items():
        assert not boxes_overlap(special_box, blocked), f"special strip overlaps {sel}"

    page.locator(".wish-strip:not(.special):not(.leaving)").first.click()
    page.wait_for_timeout(180)
    page.screenshot(path=str(OUT / f"card-{name}.png"))
    report["screenshots"].append(f"card-{name}.png")

    controls = page.locator("#controls").bounding_box()
    dock = page.locator("#wish-dock").bounding_box()
    report["layout_checks"][name] = {
        "strip_count": strip_count,
        "pool_target": 3 if mobile else 7,
        "controls_dock_overlap": boxes_overlap(controls, dock),
        "controls": controls,
        "dock": dock,
        "console_errors": errors,
    }
    page.close()


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
    shoot_viewport(b, "desktop", {"width": 1440, "height": 900}, 1, False)
    shoot_viewport(b, "mobile", {"width": 390, "height": 844}, 2, True)
    b.close()

dist = ROOT / "dist" / "index.html"
report["dist_bytes"] = dist.stat().st_size
report["dist_md5"] = hashlib.md5(dist.read_bytes()).hexdigest()
(OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(report, ensure_ascii=False, indent=2))
