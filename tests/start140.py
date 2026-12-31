import sys as runtime
dynamic="--dynamic" in runtime.argv
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
 Thread(target=server.serve_forever,daemon=True).start()
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=390,height=844))
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 prompts=[]
 def handle(d):
  if 'APU BLEED → OFF' not in d.message:return d.accept()
  prompts.append(d.message)
  d.dismiss()
 p.on('dialog',handle)
 p.set_default_timeout(8000)
 p.goto(f'http://127.0.0.1:{server.server_port}/')
 def tap(code):p.locator(f'[onclick="{code}"]:visible').first.tap()
 tap("go('assign')")
 p.select_option('#destination','OLBA')
 tap('assignCustom()')
 if dynamic:
  tap("go('sim')")
  tap('Sim.enable()')
 tap("go('cockpit')")
 tap("FlightDeck.open('all')")
 def ov(key):p.locator(f"""[onclick^="ovAction('{key}'"]:visible""").first.tap()
 for k in ['bat','gpu','apuSelector','apuSelector']:ov(k)
 buses=p.locator('[data-buses]:visible').first
 buses.filter(has_text='APU AVAILABLE').wait_for()
 print('first',buses.inner_text()[:170])
 for k in ('isolation','LF','RF','apuBleed','eng2'):ov(k)
 def check(expected):
  import json
  tap("go('io')")
  with p.expect_download() as dl:tap('exportAll()')
  data=json.loads(dl.value.path().read_bytes())
  f=data['flights'][data['active']]
  sys=f['sys']
  on=bool(sys.get('starts',{}).get('2',{}).get('starter'))
  print('crew',sys.get('clearCrew'),'approval',sys.get('startOK'),'starter',on)
  assert on==expected and not errors
  tap("go('cockpit')")
  tap("FlightDeck.open('all')")
 check(False)
 for k in "doors position beacon crew".split():tap(f"rampAct('{k}')")
 ov('eng2')
 check(False)
 if dynamic:
  ov('eng2')
  msg=p.get_by_text('BLOCKING · CLEARANCE DELIVERY',exact=False).first
  msg.wait_for()
  print(msg.inner_text()[:145])
  assert 'مرحلة 6' in msg.inner_text()
 else:
  tap("rampAct('permit')")
  ov('eng2')
  check(True)
 b.close()
