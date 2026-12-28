#!/usr/bin/env python3
"""交互冒烟测试：唯一固定文案 / 无模板与心愿控件 / R 键重播 / 点空白不重启 / 音频开关。"""
from playwright.sync_api import sync_playwright
import pathlib

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
BASE = "http://127.0.0.1:8123/index.html"
FIXED_LINES = [
    "愿你眼里常有星河，心中永有热爱，",
    "愿所有奔赴都有回响，",
    "所有等待都不被辜负。",
    "愿前路璀璨，万事顺意，",
    "岁岁皆有星光相伴。",
]
SHORT_PHRASES = ["愿新岁有光", "岁岁安然", "万事如愿"]

errors = []
failed_urls = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("requestfailed", lambda r: failed_urls.append(r.url))

    # 预置旧版本遗留的 localStorage 键，页面必须直接无视，不得据此改变文案
    pg.goto(BASE)
    pg.evaluate("localStorage.setItem('meteor-wish-template-v1', JSON.stringify('short'))")
    pg.evaluate("localStorage.setItem('meteor-wish-lines-v1', JSON.stringify(['旧自定义句子一','旧自定义句子二']))")
    pg.goto(BASE + "?template=long")
    pg.wait_for_timeout(400)

    st = pg.evaluate("window.__meteor.state()")
    print("initial state:", st)
    assert st["template"] == "video"
    assert st["lines"] == FIXED_LINES

    # 旧 localStorage 键未被读取采用，文案仍是固定五句
    lines = pg.evaluate("[...document.querySelectorAll('#lines li')].map(e=>e.textContent)")
    print("rendered lines:", lines)
    assert lines == FIXED_LINES

    # DOM 中不存在模板切换 / 心愿按钮与弹窗
    for sel in ["#btn-template", "#btn-wish", "#wish-dialog", "#wish-form", "#wish-rows"]:
        assert pg.evaluate(f"document.querySelector({sel!r})") is None, sel

    # 页面源码与渲染结果不含短笺三句
    body_text = pg.evaluate("document.body.innerText")
    source = pg.content()
    for ph in SHORT_PHRASES:
        assert ph not in body_text, "rendered short phrase: " + ph
        assert ph not in source, "source short phrase: " + ph

    # 调试钩子：seek / pause / play / restart 可用
    pg.evaluate("window.__meteor.seek(20)")
    pg.evaluate("window.__meteor.pause()")
    pg.evaluate("window.__meteor.play()")
    pg.evaluate("window.__meteor.restart()")

    # R 键重播：进到 20s 后按 R，时间回到起点
    pg.evaluate("window.__meteor.seek(20)")
    pg.keyboard.press("r")
    pg.wait_for_timeout(150)
    t_after = pg.evaluate("window.__meteor.state().t")
    print("t after R:", round(t_after, 3))
    assert t_after < 2

    # 重播按钮可从头播放
    pg.evaluate("window.__meteor.seek(18)")
    pg.click("#btn-replay")
    pg.wait_for_timeout(150)
    t_replay = pg.evaluate("window.__meteor.state().t")
    print("t after replay button:", round(t_replay, 3))
    assert t_replay < 2

    # 点击画面空白不会重启：时间保持不变
    pg.evaluate("window.__meteor.seek(12)")
    pg.locator("#bg").click()
    pg.wait_for_timeout(150)
    t_blank = pg.evaluate("window.__meteor.state().t")
    print("t after blank click:", round(t_blank, 3))
    assert t_blank > 10

    # 环境音按钮可用（不等待音频上下文恢复）
    assert pg.evaluate("!!document.querySelector('#btn-audio')")
    pg.click("#btn-audio")
    pg.wait_for_timeout(100)
    pg.click("#btn-audio")

    b.close()

print("ERRORS:", len(errors))
for e in errors:
    print(" -", e)
print("FAILED REQUESTS:", len(failed_urls))
for u in failed_urls:
    print(" *", u)
