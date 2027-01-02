import json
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
    E("go('assign');replay314();go('efb');Bag.receive();Bag.open('WX')")
    E("Date.now=()=>Date.parse('2027-01-01T00:00:00Z')")
    now=E('Date.now()/1000')
    station=E('f0().dep')
    snapshot=E('[f0().plan,f0().efb,f0().fmc]')
    met=dict(icaoId=station,obsTime=now-600,rawOb=f'METAR {station} 312350Z 09010KT CAVOK 10/05 Q1013')
    taf=dict(icaoId=station,issueTime='2026-12-31T23:30:00Z',validTimeFrom=now,validTimeTo=now+86400,rawTAF=f'TAF {station} 312330Z 0100/0124 09010KT CAVOK')
    def upload(rows):
        p.locator('[aria-label="NOAA JSON"]').set_input_files(dict(name='wx.json',mimeType='application/json',buffer=json.dumps(rows).encode()))
    upload([met,taf])
    p.wait_for_function('f0().packet.reports?.length===2',timeout=4000)
    saved=E('f0().packet.reports')
    assert p.locator('[data-wx-status]').all_text_contents()==['AGE 10 MIN · OBSERVATION ONLY','IN FORECAST PERIOD']
    for row,reason in [(dict(taf,validTimeTo=now),'تعذر'),(dict(taf,validTimeTo=now+3600),'TAF PERIOD'),(dict(taf,validTimeFrom=now-3600,validTimeTo=now),'EXPIRED'),(dict(met,obsTime=now+1),'FUTURE'),(dict(met,rawOb=met['rawOb'].replace('090','180')),'CONFLICT'),(dict(met,obsTime=now-660,rawOb=met['rawOb'].replace('2350','2349')),'OLDER'),(dict(met,obsTime=now-60),'UTC')]:
        E("document.querySelector('#wxError').textContent=''")
        upload([row])
        p.wait_for_function("r=>document.querySelector('#wxError').textContent.length>0",arg=reason,timeout=3000)
        assert reason in p.locator('#wxError').inner_text(),reason
        assert E('f0().packet.reports')==saved
    p.reload()
    E("Date.now=()=>Date.parse('2027-01-02T00:00:00Z');go('efb');Bag.open('WX')")
    assert 'EXPIRED' in p.locator('[data-wx-status]').all_text_contents()
    assert E('f0().packet.reports')==saved and E('[f0().plan,f0().efb,f0().fmc]')==snapshot
    assert not errors,errors
    b.close()
    print('PASS WX offline, UTC rollover, conflicts, isolation')
