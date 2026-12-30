"""IndexedDB transport stress only. Synthetic events, no flight, stage or physics."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from tempfile import TemporaryDirectory
from functools import partial
from playwright.sync_api import sync_playwright
import json
with TemporaryDirectory() as tmp,sync_playwright() as pw:
 root=Path(tmp)
 (root/'index.html').write_text("""<meta charset=utf-8><script>
 const fixture={id:'storage-check',no:'TEST',motion:{},tq:{},sys:{}},UI={},APP_BUILD='transport';
 const f0=()=>fixture,Motion={engineering:()=>false},note=console.error;
 </script><script src="rec.js"></script>
 <button onclick="FDR.save()">download</button>""")
 src=Path('fdr.js').read_text()
 # Isolate serialization, flushing, recording cap and cross-run ordering.
 (root/'rec.js').write_text(src[:src.index(' function frame(')]+"""
 function frame(f,event){return {event,value:'اختبار',n:f.motion.time}}
 const Air={end:()=>({elev:0})};
 """+src[src.index(' function sample('):])
 with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=tmp)) as server:
  Thread(target=server.serve_forever,daemon=True).start()
  b=pw.chromium.launch(executable_path='/usr/bin/chromium')
  p=b.new_page()
  p.goto(f'http://127.0.0.1:{server.server_port}/')
  def export():
   with p.expect_download() as dl:p.locator('button').click()
   return json.loads(dl.value.path().read_bytes())['parts']
  p.evaluate("""()=>{FDR.toggle();for(let i=1;i<=30001;i++){
   fixture.motion.time=i;FDR.sample(fixture,'PROBE')}
   FDR.sample(fixture,'END PROBE');FDR.toggle()}""")
  parts=export()
  rows=[x for part in parts for x in part['rows']]
  assert len(rows)==30003 and rows[-1]['event']=='END PROBE'
  assert [x['n'] for x in rows[1:-1]]==list(range(1,30002))
  assert all(x['value']=='اختبار' for x in rows)
  p.reload()
  p.evaluate("()=>{FDR.toggle();FDR.sample(fixture,'SECOND');FDR.toggle()}")
  more=export()
  assert more[:len(parts)]==parts and more[-1]['rows'][-1]['event']=='SECOND'
  print(len(parts),'segments',len(rows),'rows, ordered, Unicode intact, second run retained first run')
  b.close()
