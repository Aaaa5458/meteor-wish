#!/usr/bin/env python3
"""星海接口恢复测试：首屏失败重试、手动重试、online/visibility 恢复、提交失败保留与重试。"""
import asyncio
import json
import pathlib
import time
from playwright.async_api import async_playwright

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
BASE = "http://127.0.0.1:8123/index.html"
API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18"
OG_URL = "https://aaaa5458.github.io/meteor-wish/assets/og.jpg"
OG_PATH = ROOT / "assets" / "og.jpg"
WISHES = [
    {"id": "w_r1", "name": "小星", "message": "新岁平安", "date": "2026-12-28", "ts": 1798438400001},
    {"id": "w_r2", "name": "星河", "message": "愿前路璀璨", "date": "2026-12-28", "ts": 1798438400002},
]


def payload(wishes=None):
    return {"id": "ff808181a2289a8e01a2bb4796e42d18", "name": "meteor-wish-wishes",
            "data": {"app": "meteor-wish-wishes-v1", "updatedAt": 1798438400000,
                     "wishes": WISHES if wishes is None else wishes}}


async def main():
    report = {"scenarios": {}}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])

        # 1) 首屏 GET 连续失败 3 次，按 800/1600/3000 退避后第 4 次成功
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        await pg.route(OG_URL, lambda r: r.fulfill(status=200, content_type="image/jpeg", body=OG_PATH.read_bytes()))
        log = []
        state = {"calls": 0, "fail": 3}

        async def h1(route):
            state["calls"] += 1
            log.append(time.monotonic())
            if state["calls"] <= state["fail"]:
                await route.fulfill(status=503, content_type="text/plain", body="busy")
            else:
                await route.fulfill(status=200, content_type="application/json", json=payload())

        await pg.route(API_URL, h1)
        await pg.goto(BASE)
        await pg.evaluate("window.__meteor.seek(29.5)")
        await pg.wait_for_selector("#wish-retry:not([hidden])", timeout=5000)
        assert "星海暂未连上" in await pg.locator("#wish-count").inner_text()
        assert await pg.locator("#wish-retry-label").inner_text() == "重试连接星海"
        await pg.wait_for_function("!window.__meteor.wishState.error && window.__meteor.wishState.loaded && window.__meteor.wishState.wishes.length === 2", timeout=15000)
        assert await pg.locator("#wish-retry").is_hidden()
        assert "已有 2 颗愿望星" in await pg.locator("#wish-count").inner_text()
        await pg.wait_for_timeout(300)
        assert await pg.locator(".wish-strip").count() >= 1
        gaps = [round(log[i] - log[i - 1], 2) for i in range(1, len(log))]
        assert len(log) == 4, log
        assert gaps[0] >= 0.7 and gaps[1] >= 1.4 and gaps[2] >= 2.7, gaps
        report["scenarios"]["initial_retry"] = {"requests": len(log), "gaps": gaps, "connected": True}
        await pg.close()

        # 2) 初始全失败 -> 手动点击「重试连接星海」恢复
        pg = await b.new_page(viewport={"width": 390, "height": 844})
        await pg.route(OG_URL, lambda r: r.fulfill(status=200, content_type="image/jpeg", body=OG_PATH.read_bytes()))
        state2 = {"allow": False, "calls": 0}

        async def h2(route):
            state2["calls"] += 1
            if not state2["allow"]:
                await route.fulfill(status=500, content_type="text/plain", body="fail")
            else:
                await route.fulfill(status=200, content_type="application/json", json=payload())

        await pg.route(API_URL, h2)
        await pg.goto(BASE)
        await pg.evaluate("window.__meteor.seek(29.5)")
        await pg.wait_for_selector("#wish-retry:not([hidden])", timeout=5000)
        state2["allow"] = True
        await pg.click("#wish-retry")
        await pg.wait_for_function("!window.__meteor.wishState.error && window.__meteor.wishState.loaded", timeout=5000)
        assert await pg.locator("#wish-retry").is_hidden()
        report["scenarios"]["manual_retry"] = {"calls": state2["calls"], "recovered": True}
        await pg.close()

        # 3) 初始失败 -> online 事件自动恢复
        pg = await b.new_page(viewport={"width": 390, "height": 844})
        await pg.route(OG_URL, lambda r: r.fulfill(status=200, content_type="image/jpeg", body=OG_PATH.read_bytes()))
        state3 = {"allow": False}

        async def h3(route):
            if not state3["allow"]:
                await route.fulfill(status=500, content_type="text/plain", body="fail")
            else:
                await route.fulfill(status=200, content_type="application/json", json=payload())

        await pg.route(API_URL, h3)
        await pg.goto(BASE)
        await pg.evaluate("window.__meteor.seek(29.5)")
        await pg.wait_for_selector("#wish-retry:not([hidden])", timeout=5000)
        state3["allow"] = True
        await pg.evaluate("window.dispatchEvent(new Event('online'))")
        await pg.wait_for_function("!window.__meteor.wishState.error && window.__meteor.wishState.loaded", timeout=5000)
        report["scenarios"]["online_event"] = {"recovered": True}
        await pg.close()

        # 4) 提交 PUT 失败保留输入/待提交愿望，关闭重开后仍可重试并成功
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        await pg.route(OG_URL, lambda r: r.fulfill(status=200, content_type="image/jpeg", body=OG_PATH.read_bytes()))
        store = {"wishes": list(WISHES), "fail_put": True, "puts": 0}

        async def h4(route):
            if route.request.method == "PUT":
                store["puts"] += 1
                if store["fail_put"]:
                    await route.fulfill(status=500, content_type="application/json", json={"error": "mock fail"})
                    return
                body = json.loads(route.request.post_data)
                store["wishes"] = body["data"]["wishes"]
                await route.fulfill(status=200, content_type="application/json", json=payload(store["wishes"]))
                return
            await route.fulfill(status=200, content_type="application/json", json=payload(store["wishes"]))

        await pg.route(API_URL, h4)
        await pg.goto(BASE)
        await pg.evaluate("window.__meteor.seek(29.5)")
        await pg.wait_for_function("window.__meteor.wishState.loaded", timeout=5000)
        await pg.click("#btn-wish-entry")
        await pg.fill("#wish-name", "待重试")
        await pg.fill("#wish-message", "这条会保留下来")
        await pg.click("#wish-submit")
        await pg.wait_for_selector("#wish-error:not([hidden])", timeout=12000)
        err = await pg.locator("#wish-error").inner_text()
        assert "已保留" in err and "重试提交" in err, err
        assert await pg.locator("#wish-submit").inner_text() == "重试提交 ✦"
        await pg.click("#wish-close")
        await pg.click("#btn-wish-entry")
        assert await pg.input_value("#wish-name") == "待重试"
        assert await pg.input_value("#wish-message") == "这条会保留下来"
        assert await pg.locator("#wish-submit").inner_text() == "重试提交 ✦"
        store["fail_put"] = False
        await pg.click("#wish-submit")
        await pg.wait_for_selector("#wish-success-view:not([hidden])", timeout=10000)
        assert any(w["message"] == "这条会保留下来" for w in store["wishes"])
        report["scenarios"]["submit_pending_retry"] = {"puts": store["puts"], "preserved": True, "succeeded": True}
        await pg.close()

        await b.close()
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
