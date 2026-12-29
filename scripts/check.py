#!/usr/bin/env python3
"""交互冒烟测试：唯一固定文案、祝福星海 mock、R 键保护、XSS 安全、失败保留输入。

线上生产对象不会被测试写入：所有 GET/PUT 均由 Playwright route 在本地拦截。
"""
from playwright.sync_api import sync_playwright
import json
import pathlib
import re

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
BASE = "http://127.0.0.1:8123/index.html"
API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18"
OG_URL = "https://aaaa5458.github.io/meteor-wish/assets/og.jpg"
OG_PATH = ROOT / "assets" / "og.jpg"
FIXED_LINES = [
    "愿你眼里常有星河，心中永有热爱，",
    "愿所有奔赴都有回响，",
    "所有等待都不被辜负。",
    "愿前路璀璨，万事顺意，",
    "岁岁皆有星光相伴。",
]
SHORT_PHRASES = ["愿新岁有光", "岁岁安然", "万事如愿"]
FORBIDDEN_WORDS = ["豆包", "Doubao", "AI生成", "由AI"]
XSS_NAME = "小星"
XSS_MSG = "<img src=x onerror=alert(1)>"

errors = []
failed_urls = []


def make_mock_route(browser_scope, fail_put=False):
    received = {"body": None}
    wishes = [
        {"id": "w_a1", "name": "小星", "message": "新岁平安", "date": "2026-12-28", "ts": 1798438400001},
        {"id": "w_a2", "name": XSS_NAME, "message": XSS_MSG, "date": "2026-12-28", "ts": 1798438400002},
        {"id": "w_a3", "name": "星河", "message": "愿前路璀璨", "date": "2026-12-28", "ts": 1798438400003},
    ]

    def handler(route):
        if route.request.url != API_URL:
            route.continue_()
            return
        if route.request.method == "PUT":
            if fail_put:
                route.fulfill(status=500, content_type="application/json", json={"error": "mock fail"})
                return
            received["body"] = json.loads(route.request.post_data)
            wishes[:] = received["body"]["data"]["wishes"]
            route.fulfill(status=200, content_type="application/json", json={
                "id": "ff808181a2289a8e01a2bb4796e42d18",
                "name": "meteor-wish-wishes",
                "data": received["body"]["data"]
            })
            return
        route.fulfill(status=200, content_type="application/json", json={
            "id": "ff808181a2289a8e01a2bb4796e42d18",
            "name": "meteor-wish-wishes",
            "data": {"app": "meteor-wish-wishes-v1", "updatedAt": 1798438400000, "wishes": wishes}
        })

    browser_scope["received"] = received
    return handler


def install_og_route(page):
    page.route(OG_URL, lambda r: r.fulfill(status=200, content_type="image/jpeg", body=OG_PATH.read_bytes()))


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])

    # ---- 页面一：静态文案、星海入口、R/输入框保护、XSS 文本安全 ----
    scope = {}
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("requestfailed", lambda r: failed_urls.append(r.url))
    pg.route(API_URL, make_mock_route(scope))
    install_og_route(pg)
    pg.goto(BASE)
    pg.evaluate("localStorage.setItem('meteor-wish-template-v1', JSON.stringify('short'))")
    pg.evaluate("localStorage.setItem('meteor-wish-lines-v1', JSON.stringify(['旧句子']))")
    pg.goto(BASE + "?template=long")
    pg.wait_for_timeout(400)

    st = pg.evaluate("window.__meteor.state()")
    print("initial state:", st)
    assert st["template"] == "video"
    assert st["version"] == "v4.4"
    assert st["lines"] == FIXED_LINES
    assert st["wishes"]["count"] == 3 and st["wishes"]["loaded"] is True
    assert pg.locator("#app-version").inner_text().strip() == "v4.4"
    assert pg.locator("#wish-retry").count() == 1 and pg.locator("#wish-retry").is_hidden()

    lines = pg.evaluate("[...document.querySelectorAll('#lines li')].map(e=>e.textContent)")
    assert lines == FIXED_LINES

    for sel in ["#btn-template", "#btn-wish", "#wish-form", "#wish-rows"]:
        assert pg.evaluate(f"document.querySelector({sel!r})") is None, sel
    assert pg.evaluate("!!document.querySelector('#btn-wish-entry')")
    assert pg.evaluate("!!document.querySelector('#wish-dialog')")
    assert pg.evaluate("!!document.querySelector('#wish-card')")

    body_text = pg.evaluate("document.body.innerText")
    source = pg.content()
    # 微信分享卡片：短标题、绝对 HTTPS 封面、body 真实 JPG 回退节点
    assert '<meta name="app-version" content="v4.4">' in source
    assert "<title>流星寄语_元旦快乐</title>" in source
    assert "写下即上传并公开展示，提交后不可删除。" in source
    assert pg.locator("#wish-lock-note").count() == 1
    assert '<meta property="og:title" content="流星寄语_元旦快乐">' in source
    assert '<meta property="og:image" content="https://aaaa5458.github.io/meteor-wish/assets/og.jpg">' in source
    assert '<meta property="og:image:secure_url" content="https://aaaa5458.github.io/meteor-wish/assets/og.jpg">' in source
    assert '<meta name="twitter:image" content="https://aaaa5458.github.io/meteor-wish/assets/og.jpg">' in source
    assert '<link rel="image_src" href="https://aaaa5458.github.io/meteor-wish/assets/og.jpg">' in source
    assert '<meta itemprop="image" content="https://aaaa5458.github.io/meteor-wish/assets/og.jpg">' in source
    assert pg.locator("#wx-share-cover img").count() == 1
    pg.wait_for_function("document.querySelector('#wx-share-cover img').complete && document.querySelector('#wx-share-cover img').naturalWidth >= 300")
    assert pg.locator("#wx-share-cover img").evaluate("e => getComputedStyle(e).display") != "none"
    for ph in SHORT_PHRASES:
        assert ph not in body_text, "rendered short phrase: " + ph
        assert ph not in source, "source short phrase: " + ph

    # XSS 只能作为纯文本显示；条内只显示完整祝福，不显示名字，也不省略
    pg.evaluate("window.__meteor.seek(29.5)")
    pg.wait_for_selector(".wish-strip", timeout=2000)
    strips = pg.locator(".wish-strip:not(.special)")
    assert strips.count() >= 3
    mock_messages = {w["id"]: w["message"] for w in scope["received"]["body"]["data"]["wishes"]} if scope.get("received", {}).get("body") else {
        "w_a1": "新岁平安", "w_a2": XSS_MSG, "w_a3": "愿前路璀璨",
    }
    for i in range(strips.count()):
        strip = strips.nth(i)
        text = strip.locator(".strip-text").inner_text().strip()
        assert text == XSS_MSG or text in mock_messages.values(), text
        assert "…" not in text
        assert "小星" not in text and "星河" not in text
        box = strip.bounding_box()
        assert box["height"] >= 44 and box["width"] >= 80
        fs = float(strip.locator(".strip-text").evaluate("e => getComputedStyle(e).fontSize").replace("px", ""))
        assert 16 <= fs <= 22
    assert pg.locator(".wish-strip img").count() == 0
    pg.locator(".wish-strip:not(.special)").nth(1).click()
    pg.wait_for_timeout(150)
    assert pg.evaluate("document.querySelector('#wish-card-name').textContent") == XSS_NAME
    assert pg.evaluate("document.querySelector('#wish-card-message').textContent") == XSS_MSG
    assert pg.locator(".wish-card img, .wish-strip img").count() == 0
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(100)
    assert pg.evaluate("window.__meteor.state().t") > 19

    # 弹窗打开时 R 不重播；textarea 内 R 也不重播
    pg.evaluate("window.__meteor.seek(29.5)")
    pg.click("#btn-wish-entry")
    pg.wait_for_timeout(150)
    pg.keyboard.press("r")
    assert pg.evaluate("window.__meteor.state().t") > 19
    pg.focus("#wish-message")
    pg.keyboard.type("祝福中的 R 键")
    pg.keyboard.press("r")
    assert pg.evaluate("window.__meteor.state().t") > 19
    pg.keyboard.press("Escape")

    # 空白校验
    pg.evaluate("window.__meteor.seek(29.5)")
    pg.click("#btn-wish-entry")
    pg.fill("#wish-name", "   ")
    pg.fill("#wish-message", "你好")
    pg.click("#wish-submit")
    assert pg.locator("#wish-error").inner_text().startswith("请先写下")
    pg.fill("#wish-name", "小言")
    pg.fill("#wish-message", "   ")
    pg.click("#wish-submit")
    assert pg.locator("#wish-error").inner_text().startswith("祝福内容")

    # 祝福文字条触控热区：整条 ≥44px 高，桌面宽度足够
    box = pg.locator(".wish-strip").first.bounding_box()
    assert box["width"] >= 80 and box["height"] >= 44

    # 页面不新增文案 / 愿望 localStorage
    assert pg.evaluate("localStorage.getItem('meteor-wish-wishes')") is None
    pg.close()

    # ---- 页面二：PUT 失败时保留全部输入并显示中文错误 ----
    fail_scope = {}
    fp = b.new_page(viewport={"width": 1440, "height": 900})
    fp.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    fp.on("pageerror", lambda e: errors.append(str(e)))
    fp.on("requestfailed", lambda r: failed_urls.append(r.url))
    fp.route(API_URL, make_mock_route(fail_scope, fail_put=True))
    install_og_route(fp)
    fp.goto(BASE)
    fp.wait_for_timeout(300)
    fp.evaluate("window.__meteor.seek(29.5)")
    fp.click("#btn-wish-entry")
    fp.fill("#wish-name", "失败测试")
    fp.fill("#wish-message", "这条不应该写入共享星海")
    fp.click("#wish-submit")
    fp.wait_for_timeout(3000)
    err_text = fp.locator("#wish-error").inner_text()
    assert "愿望星" in err_text or "离线" in err_text
    assert fp.input_value("#wish-name") == "失败测试"
    assert fp.input_value("#wish-message") == "这条不应该写入共享星海"
    assert "已保留" in err_text and "重试提交" in err_text
    assert fp.locator("#wish-submit").inner_text().strip() == "重试提交 ✦"
    assert fp.evaluate("window.__meteor.wishState.pending && window.__meteor.wishState.pending.message") == "这条不应该写入共享星海"
    assert fp.locator("#wish-success-view").is_hidden()
    fp.close()

    # ---- 页面三：成功提交后出星、可打开星卡；PUT body 契约正确 ----
    ok_scope = {}
    op = b.new_page(viewport={"width": 1440, "height": 900})
    op.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    op.on("pageerror", lambda e: errors.append(str(e)))
    op.on("requestfailed", lambda r: failed_urls.append(r.url))
    op.route(API_URL, make_mock_route(ok_scope))
    install_og_route(op)
    op.goto(BASE)
    op.wait_for_timeout(300)
    op.evaluate("window.__meteor.seek(29.5)")
    op.click("#btn-wish-entry")
    op.fill("#wish-name", "新访客")
    op.fill("#wish-message", "万事顺遂")
    strip_count_before = op.locator(".wish-strip").count()
    op.click("#wish-submit")
    op.wait_for_selector("#wish-success-view:not([hidden])", timeout=10000)
    assert op.locator("#wish-success-view").is_visible()
    assert op.locator(".wish-strip.special").count() == 1
    op.wait_for_timeout(1000)
    assert not op.locator("#wish-dialog").evaluate("d => d.open")
    assert op.locator("#wish-toast").is_visible()
    assert op.locator(".wish-strip.special").count() == 1
    assert op.locator(".wish-strip").count() >= strip_count_before
    body = ok_scope["received"]["body"]
    assert body["name"] == "meteor-wish-wishes"
    assert body["data"]["app"] == "meteor-wish-wishes-v1"
    assert len(body["data"]["wishes"]) <= 300
    op.close()

    b.close()

# dist 外链白名单与禁用词审计
dist = ROOT / "dist" / "index.html"
if dist.exists():
    html = dist.read_text(encoding="utf-8")
    urls = re.findall(r"https?://[^\s\"'<>)]+", html)
    allowed = ("https://api.restful-api.dev/objects/", "https://aaaa5458.github.io/meteor-wish/")
    bad = [u for u in urls if not u.startswith(allowed)]
    assert not bad, "non-whitelisted URL: " + ", ".join(bad[:5])
    for word in FORBIDDEN_WORDS:
        assert word not in html, "forbidden word: " + word

print("ERRORS:", len(errors))
for e in errors:
    print(" -", e)
print("FAILED REQUESTS:", len(failed_urls))
for u in failed_urls:
    print(" *", u)
