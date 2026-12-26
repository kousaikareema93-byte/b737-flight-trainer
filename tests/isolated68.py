"""Run motion_checks on a local copy of export 7 without importing it into app state."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
import sys,json
from playwright.sync_api import sync_playwright
b=json.loads(Path(sys.argv[1]).read_bytes())
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
 Thread(target=srv.serve_forever,daemon=True).start()
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=browser.new_page()
 p.goto(f'http://127.0.0.1:{srv.server_port}/')
 p.context.set_offline(True)
 for lab in [False,True]:
  f=next(x['snap'] for x in b['practice']['points'] if x['stage']==7)
  f['engineeringRun']=lab
  assert p.evaluate('snapshot=>{const f0=()=>snapshot;return ('+Path('tests/motion_checks.js').read_text()+')({airOnly:true})}',f)
  print('isolated trim and guidance checks OK, force lab',lab)
 browser.close()
