from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from tempfile import TemporaryDirectory
from functools import partial
from threading import Thread
from pathlib import Path
import shutil,glob,json,urllib.request,socket
import sys;pin=sys.argv[1]
base=Path('lab71')/pin
op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
ip=socket.gethostbyname(socket.gethostname())
for file in base.iterdir():
 assert op.open(f'http://{ip}:3000/{pin}/'+file.name).read()==file.read_bytes()
print('verified',len(list(base.iterdir())),'files')
with TemporaryDirectory() as tmp,sync_playwright() as pw:
 shutil.copytree('backup-lab71-72',tmp,dirs_exist_ok=True)
 shutil.copytree(base,Path(tmp)/pin)
 srv=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=tmp))
 Thread(target=srv.serve_forever,daemon=True).start()
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 for root in [f'http://localhost:{srv.server_port}/','http://localhost:3000/']:
  p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=390,height=844))
  p.set_default_timeout(22000)
  p.on("pageerror",lambda e:print("JS",e))
  p.on("console",lambda m:print("ERROR",m.text[:150]) if m.type=="error" else None)
  def tap(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
  def ready():
   p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
   print(p.locator('header summary').inner_text())
  def export():
   tap("go('io')")
   with p.expect_download() as dl:tap('exportAll()')
   return json.loads(dl.value.path().read_bytes())
  p.goto(root)
  ready()
  tap("go('io')")
  p.locator('[onchange="importFile(this)"]').set_input_files(glob.glob('/tmp/codex-remote-attachments/*/465fc*/*/*json')[0])
  p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
  before=export()
  p.goto(root+pin+'/')
  ready()
  assert pin in p.locator('header summary').inner_text()
  p.context.set_offline(True)
  p.reload()
  assert pin in p.locator('header summary').inner_text()
  after=export()
  assert all(before[k]==after[k] for k in ['flights','active','practice'])
  tap('StageRetry.fuelReview()')
  p.locator('#fuelReview table').wait_for()
  print('offline OK',len(after['practice']['points']))
  p.close()
 b.close()
