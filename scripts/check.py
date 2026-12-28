#!/usr/bin/env python3
"""交互冒烟测试：调试钩子 / 心愿编辑持久化 / 音频开关，无 console error。"""
from playwright.sync_api import sync_playwright
import pathlib, json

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

    pg.evaluate("window.__meteor.seek(20)")
    print("after seek:", pg.evaluate("window.__meteor.state()"))
    pg.evaluate("window.__meteor.pause()")
    print("paused:", pg.evaluate("window.__meteor.state()"))
    pg.evaluate("window.__meteor.play()")
    pg.evaluate("window.__meteor.restart()")
    print("after restart:", pg.evaluate("window.__meteor.state()"))

    # 心愿弹窗
    pg.click("#btn-wish")
    pg.wait_for_timeout(150)
    open_dlg = pg.evaluate("document.getElementById('wish-dialog').open")
    pg.fill("#wish-rows input >> nth=0", "愿新年平安喜乐，")
    pg.click("#wish-save")
    pg.wait_for_timeout(150)
    stored = pg.evaluate("localStorage.getItem('meteor-wish-lines-v1')")
    lines = pg.evaluate("[...document.querySelectorAll('#lines li')].map(e=>e.textContent)")
    print("dialog open:", open_dlg, "| stored:", stored)
    print("lines:", lines)

    # 音频开关（不等待上下文恢复）
    pg.click("#btn-audio")
    pg.wait_for_timeout(100)
    pg.click("#btn-audio")

    b.close()

print("ERRORS:", len(errors))
for e in errors:
    print(" -", e)
