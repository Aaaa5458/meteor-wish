#!/usr/bin/env python3
"""v4.3 祝福文字条截图与布局校验：整批同时铺满、全屏散布、整批停留/淡出/换批。

桌面 / 手机，mock API，不写入生产对象。
"""
import hashlib
import json
import pathlib
import time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
OUT = ROOT / "artifacts" / "wish-sea"
OUT.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:8123/index.html"
API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18"
OG_URL = "https://aaaa5458.github.io/meteor-wish/assets/og.jpg"
OG_PATH = ROOT / "assets" / "og.jpg"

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
BLOCKED_SELECTORS = ["#finale", "#controls", "#wish-dock"]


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


def strip_centers(page):
    return page.evaluate("""() => [...document.querySelectorAll('.wish-strip:not(.leaving)')].map(e => {
        const r = e.getBoundingClientRect();
        return { id: e.dataset.id, special: e.classList.contains('special'), x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height, box: {x:r.left,y:r.top,width:r.width,height:r.height} };
    })""")


def wait_ready(page, target):
    start = time.time()
    page.wait_for_function(
        f"document.querySelectorAll('.wish-strip:not(.special)').length >= {target}",
        timeout=10000,
    )
    page.wait_for_function("""() => [...document.querySelectorAll('.wish-strip:not(.special)')].every(e =>
        e.classList.contains('rise') && getComputedStyle(e).opacity === '1')""", timeout=10000)
    elapsed = (time.time() - start) * 1000
    page.wait_for_timeout(1700)
    return elapsed


def validate_layout(page, mobile, blocked_boxes, centers):
    vp_w = page.viewport_size["width"]
    vp_h = page.viewport_size["height"]
    strips = [c for c in centers if not c["special"]]
    count = len(strips)
    expected = 8 if mobile else 10
    assert count == expected, f"strip count {count} != {expected}"

    warm = page.locator(".wish-strip.warm").count()
    white = page.locator(".wish-strip.white").count()
    assert warm + white == page.locator(".wish-strip").count()

    boxes = []
    for i, c in enumerate(strips):
        wish = next(w for w in MOCK if w["id"] == c["id"])
        strip = page.locator(f'.wish-strip[data-id="{c["id"]}"]:not(.special)').first
        text = strip.locator(".strip-text").inner_text().strip()
        assert text == wish["message"], f"strip {i} text mismatch: {text!r} != {wish['message']!r}"
        assert wish["name"] not in text, f"strip {i} shows name"
        assert "…" not in text, f"strip {i} ellipsis"
        box = c["box"]
        assert box["height"] >= 44, f"strip {i} height {box['height']}"
        assert box["x"] >= 16 and box["x"] + box["width"] <= vp_w - 16, f"strip {i} outside viewport"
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

    gap = 9 if mobile else 11
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]:
            assert not boxes_overlap(a, b, gap), f"strips {i} overlap"

    xs = [c["x"] / vp_w for c in strips]
    ys = [c["y"] / vp_h for c in strips]
    x_buckets = {int(x * 5) for x in xs}
    y_span = max(ys) - min(ys)
    if mobile:
        y_rows = {round(c["y"] / vp_h * 10) for c in strips}
        assert len(y_rows) >= 6 or y_span >= 0.55, f"mobile vertical spread weak: rows={len(y_rows)} span={y_span}"
    else:
        assert len(x_buckets) >= 3, f"desktop x buckets only {len(x_buckets)}"
        assert y_span >= 0.55, f"desktop y span {y_span}"
    return {
        "strip_count": count,
        "capacity": 8 if mobile else 12,
        "x_min": min(xs), "x_max": max(xs),
        "y_min": min(ys), "y_max": max(ys), "y_span": y_span,
        "strip_overlap": False,
    }


def measure_cycle(page, first_centers, mobile):
    target = 8 if mobile else 10
    held = page.evaluate("""() => [...document.querySelectorAll('.wish-strip:not(.leaving)')].every(e =>
        getComputedStyle(e).opacity === '1' && !e.classList.contains('leaving'))""")
    assert held, "batch faded before 8s hold check"

    leave_start = None
    fade_start = None
    removal = None
    deadline = time.time() + 4000
    while time.time() < deadline:
        leaving = page.locator(".wish-strip.leaving").count()
        if leaving > 0 and fade_start is None:
            fade_start = time.time()
        elif leaving == 0 and fade_start is not None and removal is None:
            removal = time.time()
            break
        page.wait_for_timeout(40)
    assert fade_start is not None, "batch did not start leaving"
    assert removal is not None, "batch strips were not removed after fade"
    fade_ms = (removal - fade_start) * 1000
    assert fade_ms <= 700, f"fade {fade_ms:.1f}ms > 700ms"

    page.wait_for_function(
        f"document.querySelectorAll('.wish-strip:not(.special):not(.leaving)').length >= {target}",
        timeout=5000,
    )
    next_visible = time.time()
    page.wait_for_function("""() => [...document.querySelectorAll('.wish-strip:not(.special)')].every(e =>
        e.classList.contains('rise') && getComputedStyle(e).opacity === '1')""", timeout=5000)
    page.wait_for_timeout(1100)
    gap_ms = (next_visible - removal) * 1000
    assert gap_ms <= 600, f"next batch gap {gap_ms:.1f}ms > 600ms"

    next_centers = strip_centers(page)
    first_by_id = {c["id"]: c for c in first_centers}
    moved = 0
    for c in next_centers:
        old = first_by_id.get(c["id"])
        if old:
            moved += ((c["x"] - old["x"]) ** 2 + (c["y"] - old["y"]) ** 2) ** 0.5
    assert moved > 30, f"next batch did not move: {moved:.1f}px"
    return {"hold_check_passed": True, "fade_ms": fade_ms, "next_batch_gap_ms": gap_ms, "position_changed": True}


def shoot_viewport(browser, name, vp, dsf, mobile):
    page = browser.new_page(viewport={"width": vp["width"], "height": vp["height"]}, device_scale_factor=dsf)
    page.route(API_URL, make_route())
    page.route(OG_URL, lambda r: r.fulfill(status=200, content_type="image/jpeg", body=OG_PATH.read_bytes()))
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE + "?t=30.0")
    first_batch_ms = wait_ready(page, 8 if mobile else 10)
    assert first_batch_ms <= 1500, f"first batch appeared in {first_batch_ms:.1f}ms"
    blocked_boxes = {sel: page.locator(sel).bounding_box() for sel in BLOCKED_SELECTORS}
    centers = strip_centers(page)
    layout = validate_layout(page, mobile, blocked_boxes, centers)
    expected_count = 10 if not mobile else 8
    assert layout["strip_count"] >= expected_count, f"{name} only has {layout['strip_count']} strips"
    layout["first_batch_ms"] = first_batch_ms
    page.screenshot(path=str(OUT / f"existing-{name}.png"))
    report["screenshots"].append(f"existing-{name}.png")

    cycle = measure_cycle(page, centers, mobile)
    layout.update(cycle)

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
    page.wait_for_selector(".wish-strip.special", timeout=5000)
    page.wait_for_function("""() => {
        const t = document.querySelector('#wish-toast');
        return t && !t.hidden && getComputedStyle(t).opacity === '1';
    }""", timeout=5000)
    page.wait_for_timeout(200)
    page.screenshot(path=str(OUT / f"success-rising-{name}.png"))
    report["screenshots"].append(f"success-rising-{name}.png")
    assert page.locator(".wish-strip.special").count() == 1
    assert page.locator(".wish-strip").count() >= before

    if page.locator("#wish-dialog").evaluate("d => d.open"):
        page.click("#wish-close-card")
    page.wait_for_timeout(300)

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
            assert not boxes_overlap(special_box, normal_box, 9 if mobile else 11), "special strip overlaps normal strip"
    for sel, blocked in blocked_boxes.items():
        assert not boxes_overlap(special_box, blocked), f"special strip overlaps {sel}"

    target_strip = page.locator(".wish-strip:not(.special):not(.leaving)").first
    target_id = target_strip.get_attribute("data-id")
    target_wish = next(w for w in MOCK if w["id"] == target_id)
    target_strip.click()
    page.wait_for_timeout(180)
    assert page.locator("#wish-card-name").inner_text().strip() == target_wish["name"]
    assert page.locator("#wish-card-message").inner_text().strip() == target_wish["message"]
    assert page.locator("#wish-card-date").inner_text().strip() == target_wish["date"]
    page.screenshot(path=str(OUT / f"card-{name}.png"))
    report["screenshots"].append(f"card-{name}.png")
    page.click("#wish-card-close")
    page.wait_for_timeout(200)

    cycle = measure_cycle(page, strip_centers(page), mobile)
    controls = page.locator("#controls").bounding_box()
    dock = page.locator("#wish-dock").bounding_box()
    layout.update({
        "controls_dock_overlap": boxes_overlap(controls, dock),
        "controls": controls,
        "dock": dock,
        "console_errors": errors,
    })
    report["layout_checks"][name] = layout
    assert not errors, f"console errors: {errors}"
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
