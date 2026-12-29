import asyncio, json, time, pathlib
from playwright.async_api import async_playwright
ROOT=pathlib.Path('/home/user/Doubao/chats/38456418886368002/meteor-wish')
BASE='http://127.0.0.1:8123/index.html'
API='https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18'
OG='https://aaaa5458.github.io/meteor-wish/assets/og.jpg'
data={'id':'x','name':'meteor-wish-wishes','data':{'app':'meteor-wish-wishes-v1','updatedAt':1,'wishes':[{'id':'w1','name':'小星','message':'新岁平安','date':'2026-12-28','ts':1798438400001}]}}
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path='/usr/local/bin/chromium',args=['--no-sandbox'])
  pg=await b.new_page(viewport={'width':1280,'height':800})
  await pg.route(OG,lambda r:r.fulfill(status=200,content_type='image/jpeg',body=(ROOT/'assets/og.jpg').read_bytes()))
  state={'calls':0}
  async def later(route):
   await asyncio.sleep(17)
   try: await route.fulfill(status=200,content_type='application/json',json=data)
   except Exception: pass
  async def h(route):
   state['calls']+=1
   if state['calls']==1:
    asyncio.create_task(later(route))
    return
   await route.fulfill(status=200,content_type='application/json',json=data)
  await pg.route(API,h)
  t0=time.monotonic()
  await pg.goto(BASE)
  await pg.evaluate("window.__meteor.seek(29.5)")
  await pg.wait_for_selector('#wish-retry:not([hidden])',timeout=19000)
  t_err=time.monotonic()-t0
  err_visible=await pg.locator('#wish-retry').is_visible()
  await pg.wait_for_function("window.__meteor.wishState.loaded && !window.__meteor.wishState.error",timeout=6000)
  t_ok=time.monotonic()-t0
  print(json.dumps({'timeout_error_at':round(t_err,2),'err_visible':err_visible,'recovered_at':round(t_ok,2),'calls':state['calls']},ensure_ascii=False))
  assert 14.5 <= t_err <= 18.5, t_err
  await b.close()
asyncio.run(main())
