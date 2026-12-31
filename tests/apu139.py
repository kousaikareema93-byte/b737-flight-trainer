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
 tap("go('cockpit')")
 tap("FlightDeck.open('all')")
 def ov(key):p.locator(f"""[onclick^="ovAction('{key}'"]:visible""").first.tap()
 for k in ['bat','gpu','apuSelector','apuSelector']:ov(k)
 buses=p.locator('[data-buses]:visible').first
 buses.filter(has_text='APU AVAILABLE').wait_for()
 print('first',buses.inner_text()[:170])
 ov('apuBleed')
 ov('apuSelector')
 print('dialogs',prompts,'state',buses.inner_text()[:120])
 print('post warning', 'APU BLEED • SOURCE OFF' in p.inner_text('#app'))
 assert len(prompts)==1 and 'APU AVAILABLE' in buses.inner_text()
 ov('apuBleed')
 ov('apuSelector')
 buses.filter(has_text='COOLDOWN').wait_for()
 buses.filter(has_text='APU OFF').wait_for()
 assert len(prompts)==1 and not errors
 print('Cancel retains APU power. BLEED OFF then APU OFF, cooldown complete.')
 b.close()
