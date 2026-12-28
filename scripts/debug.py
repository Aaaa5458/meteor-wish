#!/usr/bin/env python3
from playwright.sync_api import sync_playwright
import pathlib, json

ROOT = pathlib.Path("/home/user/Doubao/chats/38456418886368002/meteor-wish")
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("console", lambda m: errors.append((m.type, m.text)))
    pg.on("pageerror", lambda e: errors.append(("pageerror", str(e))))
    pg.goto("http://127.0.0.1:8123/index.html?t=13.5")
    pg.wait_for_timeout(700)
    info = pg.evaluate("""() => {
      const out = {};
      out.state = window.__meteor.state();
      const t = document.getElementById('title');
      const li = document.querySelector('#lines li');
      const f = document.getElementById('finale');
      const cs = el => { const s = getComputedStyle(el); return {opacity: s.opacity, clip: s.clipPath, display: s.display}; };
      out.title = {rect: t.getBoundingClientRect().toJSON(), style: cs(t), text: t.textContent};
      out.line = li ? {rect: li.getBoundingClientRect().toJSON(), style: cs(li), text: li.textContent} : null;
      out.finale = {rect: f.getBoundingClientRect().toJSON(), style: cs(f)};
      out.portal = document.getElementById('portal').style.opacity;
      return out;
    }""")
    print(json.dumps(info, ensure_ascii=False, indent=1))
    print("ERRORS:", errors)
    b.close()
