#!/usr/bin/env python3
"""定帧截图自检：桌面 1440×900 / 手机 390×844；收集 console error 与 pageerror。"""
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
SHOTS = ROOT / "artifacts" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)

T_PORTAL_END = 5.3
DESKTOP_T = [0, 3.0, 4.3, 5.2, 6.0, 8.5, 13.5, 18.5, 25.8, 26.0, 29.5]
MOBILE_T = [0, 3.0, 4.3, 6.0, 13.5, 18.5, 29.5]

API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18"
MOCK_WISHES = [
    {"id": "w_s1", "name": "小星", "message": "新岁平安，星光相伴", "date": "2026-12-28", "ts": 1798438400001},
    {"id": "w_s2", "name": "星河", "message": "愿前路璀璨，万事顺意", "date": "2026-12-28", "ts": 1798438400002},
    {"id": "w_s3", "name": "月明", "message": "奔赴都有回响", "date": "2026-12-28", "ts": 1798438400003},
    {"id": "w_s4", "name": "云舟", "message": "平安喜乐如常", "date": "2026-12-28", "ts": 1798438400004},
    {"id": "w_s5", "name": "晚风", "message": "所有等待都不被辜负", "date": "2026-12-28", "ts": 1798438400005},
]

def wish_mock(route):
    if route.request.method == "PUT":
        route.fulfill(status=200, content_type="application/json", json={"id": "mock", "name": "meteor-wish-wishes", "data": {"wishes": MOCK_WISHES}})
        return
    route.fulfill(status=200, content_type="application/json", json={
        "id": "mock", "name": "meteor-wish-wishes",
        "data": {"app": "meteor-wish-wishes-v1", "updatedAt": 1798438400000, "wishes": MOCK_WISHES}
    })

errors = []
failed_urls = []

def attach(page):
    page.route(API_URL, wish_mock)
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("requestfailed", lambda r: failed_urls.append(r.url))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])

    dp = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    attach(dp)
    for t in DESKTOP_T:
        dp.goto(f"http://127.0.0.1:8123/index.html?t={t}")
        if t > T_PORTAL_END:
            dp.evaluate("window.__meteor.play()")
        dp.wait_for_timeout(500)
        dp.screenshot(path=str(SHOTS / f"desktop_t_{t}.png"))
    dp.close()

    mp = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    attach(mp)
    for t in MOBILE_T:
        mp.goto(f"http://127.0.0.1:8123/index.html?t={t}")
        if t > T_PORTAL_END:
            mp.evaluate("window.__meteor.play()")
        mp.wait_for_timeout(500)
        mp.screenshot(path=str(SHOTS / f"mobile_t_{t}.png"))
    mp.close()

    # 离线单文件：file:// + 拦截所有 http(s) 请求
    off = browser.new_page(viewport={"width": 1440, "height": 900})
    attach(off)
    def block(route):
        if route.request.url.startswith(("http://", "https://")):
            route.abort()
        else:
            route.continue_()
    off.route("**/*", block)
    off.goto((ROOT / "dist" / "index.html").as_uri() + "?t=29.5")
    off.evaluate("window.__meteor.play()")
    off.wait_for_timeout(800)
    off.screenshot(path=str(SHOTS / "desktop_offline_t_29.5.png"))
    off.close()

    browser.close()

print("ERRORS:", len(errors))
for e in errors:
    print(" -", e)
print("FAILED REQUESTS:", len(failed_urls))
for u in failed_urls:
    print(" *", u)
