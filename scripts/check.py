#!/usr/bin/env python3
"""交互冒烟测试：模板切换 / 心愿持久化 / 调试钩子 / 音频开关，无 console error。"""
from playwright.sync_api import sync_playwright
import pathlib

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto("http://127.0.0.1:8123/index.html")
    pg.wait_for_timeout(400)

    st = pg.evaluate("window.__meteor.state()")
    print("initial state:", st)
    assert st["template"] == "short" and len(st["lines"]) == 3

    pg.evaluate("window.__meteor.seek(20)")
    pg.evaluate("window.__meteor.pause()")
    pg.evaluate("window.__meteor.play()")
    pg.evaluate("window.__meteor.restart()")

    # 切换到长笺
    pg.click("#btn-template")
    pg.wait_for_timeout(250)
    st = pg.evaluate("window.__meteor.state()")
    tpl = pg.evaluate("localStorage.getItem('meteor-wish-template-v1')")
    print("after switch:", st, "| stored template:", tpl)
    assert st["template"] == "long" and len(st["lines"]) == 5

    # 刷新后保持长笺
    pg.goto("http://127.0.0.1:8123/index.html?t=29.5")
    pg.wait_for_timeout(300)
    st = pg.evaluate("window.__meteor.state()")
    print("after reload:", st)
    assert st["template"] == "long" and len(st["lines"]) == 5

    # 切回短笺
    pg.click("#btn-template")
    pg.wait_for_timeout(250)
    st = pg.evaluate("window.__meteor.state()")
    tpl = pg.evaluate("localStorage.getItem('meteor-wish-template-v1')")
    print("switch back:", st, "| stored template:", tpl)
    assert st["template"] == "short" and len(st["lines"]) == 3

    # 自定义心愿覆盖内置模板
    pg.click("#btn-wish")
    pg.wait_for_timeout(150)
    assert pg.evaluate("document.getElementById('wish-dialog').open")
    pg.fill("#wish-rows input >> nth=0", "愿新年平安喜乐，")
    pg.click("#wish-save")
    pg.wait_for_timeout(150)
    stored = pg.evaluate("localStorage.getItem('meteor-wish-lines-v1')")
    lines = pg.evaluate("[...document.querySelectorAll('#lines li')].map(e=>e.textContent)")
    print("custom stored:", stored, "| lines:", lines)
    assert lines[0] == "愿新年平安喜乐，" and len(lines) == 3

    # 音频开关（不等待上下文恢复）
    pg.click("#btn-audio")
    pg.wait_for_timeout(100)
    pg.click("#btn-audio")

    b.close()

print("ERRORS:", len(errors))
for e in errors:
    print(" -", e)
