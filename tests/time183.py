"""UTC date, source, rollover and revision through the office."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    p.reload()
    E=p.evaluate
    def tap(k):p.locator(f'[onclick="{k}"]:visible').first.tap(timeout=6000)
    tap('Ops.open()')
    tap("Ops.open('full')")
    tap("Ops.edit()")
    p.fill('[name=date]','2027-12-31')
    p.fill('[name=time]','23:59')
    tap('Ops.schedule()')
    def verify(start):
        return E("""start=>{
          const r=S.officeSchedule[0],f=r.f;
          const rows=Bag.timing(f);
          if(r.start!==Date.parse('2027-12-31T'+start+'Z')||r.end!==r.start+60000*f.ofp.ete)throw Error('interval');
          for(const [k,v] of Object.entries(r.signatures)){
            for(const t of [r.start,r.end]){
              const iso=new Date(t).toISOString().slice(0,16).replace('T',' ')+'Z';
              if(!v.includes(iso))throw Error(k+' '+iso);
            }
            if(!v.includes('ETE MIN')||!v.includes('Ops schedule'))throw Error(k);
          }
          if(Object.keys(r.approvals).length)throw Error('old approval');
          return rows;
        }""",start)
    print(verify('23:59'),flush=True)
    p.locator('summary').filter(has_text='ASSIGN · Pending').first.tap()
    tap("Ops.approve('ASSIGN')")
    tap("Ops.edit(0)")
    p.fill('[name=time]','07:15')
    p.fill('#whyRev','STD')
    tap('Ops.schedule()')
    print(verify('07:15'),flush=True)
    p.reload()
    verify('07:15')
    assert E("Bag.timing({no:'VAW314',ofp:{ete:1000}})[2][1].startsWith('D+1 01:10Z')")
    assert not errors,errors
    b.close()
