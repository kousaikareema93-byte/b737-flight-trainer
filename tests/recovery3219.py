"""User review kept outside the public tree. No writes to the original."""
import hashlib,json,os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
src=Path(os.getenv('REVIEW702','../private702/review.json'))
raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='045c6f2c437e24c8ddeaebf99b4be2323892dcd273265f1c22354a56462f63a7'
old=json.loads(raw)['flight']
from tempfile import TemporaryDirectory
from functools import partial
from subprocess import check_output
upgrade=os.getenv('REVIEW_UPGRADE')
assert not (upgrade and os.getenv('PUBLISHED_OFFLINE'))
with TemporaryDirectory() as folder, ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=folder if upgrade else '.')) as server,sync_playwright() as pw:
 if upgrade:
    assets=[path for path in Path('.').iterdir() if path.suffix in {'.js','.css','.html','.webmanifest','.png'}]
    for path in assets:
        (Path(folder)/path.name).write_bytes(check_output(['git','show','5772115:'+path.name]))
 Thread(target=server.serve_forever,daemon=True).start()
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
 p.set_default_timeout(4500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 if os.getenv('PUBLISHED_OFFLINE'):
    response=p.goto('https://kousaikareema93-byte.github.io/b737-flight-trainer/')
    assert response.ok and response.body()==Path('index.html').read_bytes()
    p.wait_for_function('!!navigator.serviceWorker.controller',timeout=30000)
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
    p.context.set_offline(True)
    p.reload()
    assert not p.evaluate('navigator.onLine')
 else:
    p.goto(f'http://127.0.0.1:{server.server_port}/')
 def click(c):
    p.locator(f'[onclick="{c}"]:visible').first.tap()
    assert not errors,errors
 def go(k):click(f"go('{k}')")
 def dump():
    go('io')
    with p.expect_download() as d:click('exportAll()')
    data=json.loads(d.value.path().read_text())
    return data['flights'][old['id']]
 go('io')
 p.locator('[onchange="importFile(this)"]').set_input_files(src)
 p.wait_for_timeout(450)
 print(p.inner_text('body')[-280:],errors)
 start=dump()
 for k in ['missionStep','fmc','checks','crewLog','packet','disp','efb','sysTime','sys','motion']:
    if start[k]!=old[k]:print('delta',k,[j for j in start[k] if start[k][j]!=old[k].get(j)])
    if k=="motion":
        assert {j for j in start[k] if start[k][j]!=old[k].get(j)}=={"n1","n2","ff1","ff2"}
        continue
    assert start[k]==old[k],k
 print('review imported')
 if upgrade:
    p.wait_for_function('!!navigator.serviceWorker.controller')
    for path in assets:
        (Path(folder)/path.name).write_bytes(path.read_bytes())
    p.evaluate('''async()=>{
      const sw=navigator.serviceWorker,reg=await sw.ready;
      const changed=new Promise(resolve=>sw.addEventListener('controllerchange',()=>resolve(),{once:true}));
      await reg.update();
      await Promise.race([changed,new Promise((_,reject)=>setTimeout(()=>reject(Error('activation timeout')),15000))]);
    }''')
    assert p.evaluate("caches.has('b737-trainer-v32.27')")
    print('Updated worker with original review saved')
 p.context.set_offline(True);p.reload()
 p.locator('[onclick^="activate("]').first.tap()
 if upgrade:
    restored=dump()
    for k in ['missionStep','fmc','checks','crewLog','packet','disp','efb','sysTime','sys','motion']:
        assert restored[k]==start[k],k
    print('Offline upgrade preserved original stage, faults, engines and approvals')
 go('mission')
 matrix=p.locator('[data-recovery]').first.text_content()
 for item in ['SIM HOT','CONNECTED','35000','2020','5000','168','LATER']:assert item in matrix,item
 go('cdu')
 def key(k):click(f"cduKey('{k}')")
 def lsk(k):click(f"cduLsk('{k}')")
 key('PAGE:INDEX');lsk('2L')
 for letter in 'OSDI':key(letter)
 lsk('2L')
 assert 'REF AIRPORT MISMATCH' in p.inner_text('.cdu-scratch')
 for _ in range(5):key('CLR')
 for letter in old['dep']:key(letter)
 lsk('2L')
 key('NEXT');lsk('4L');key('PREV');lsk('4R')
 assert 'IRS L/R SIM FAULT' in p.inner_text('.cdu-scratch')
 key('CLR');key('DEL');key('CLR')
 go('mission')
 for side in 'LR':
    assert 'SIM FAULT'  in p.locator('[data-irs='+side+']').first.inner_text()
    click("unitFault('"+side+"')")
 click('locateTask()')
 assert p.locator('[data-spot]').first.get_attribute('onclick')=="cduKey('NEXT')"
 go('cdu')
 for c in ['cduKey(\'PAGE:INDEX\')',"cduLsk('2L')","cduKey('NEXT')","cduLsk('4L')","cduKey('PREV')","cduLsk('4R')","pulse(4)"]:click(c)
 go('mission')
 for side in 'LR':assert 'NAV AVAILABLE' in p.locator('[data-irs='+side+']').first.inner_text()
 click("hydScenario('A','hot')")
 p.locator('summary').filter(has_text='AIR ·').first.tap()
 click('groundAirCart()')
 f=dump()
 assert f['sys']['irsAligned'] and f['fmc']==dict(old['fmc'],pos=True)
 assert not f['sys']['hyd']['A']['hot'] and not f['sys']['cart']
 assert f['motion']['clearanceHistory']==old['motion']['clearanceHistory']
 assert f['missionStep']==6 and f['disp']==old['disp'] and f['checks']==old['checks']
 for i in '12':
    assert f['motion']['n'+i]==20 and f['motion']['ff'+i]>0
 assert not errors and src.read_bytes()==raw
 print('Offline recovery passed',f['sysTime'],f['motion']['fuel'])
 # A second import must preserve the recovered record, not revert it to the failed state.
 p.locator('[onchange="importFile(this)"]').set_input_files(src)
 p.wait_for_timeout(500)
 with p.expect_download() as d:click('exportAll()')
 flights=json.loads(d.value.path().read_text())['flights']
 copies=[v for v in flights.values() if v.get('reviewOrigin')==old['id']]
 assert len(copies)==1 and copies[0]['sys']['units']['L']['fault']
 assert flights[old['id']]==f and not errors
 print('Collision isolated and original retained')
 go('cockpit')
 click("FlightDeck.open('all')")
 def buses(left,right):
    row=p.locator('[data-buses]').first.inner_text()
    assert left+' → BUS 1' in row and right+' → BUS 2' in row,row
    for k in 'LR':
        assert 'NAV AVAILABLE' in p.locator('[data-irs='+k+']').first.inner_text()
 def switch(k):
    p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
    assert not errors,errors
 buses('IDG 1','IDG 2')
 switch('gen1');buses('APU','IDG 2')
 switch('gen2');buses('APU','APU')
 switch('gen1');switch('apuGen');buses('IDG 1','IDG 1')
 switch('gen2');buses('IDG 1','IDG 2')
 switch('apuGen');buses('IDG 1','IDG 2')
 restored=dump()
 assert restored['fmc']==f['fmc'] and restored['motion']['fuel']==f['motion']['fuel']
 assert all(restored['sys'][key]==f['sys'][key] for key in ('apuGen','gen1','gen2','eng1','eng2'))
 print('IDG pair, split APU, dual APU, single IDG tie, restored pair passed')
 # Existing recovered copy only, using the visible diagnostic controls.
 go('mission')
 p.select_option('#crewLevel','4')
 go('cockpit')
 click("FlightDeck.open('all')")
 for k in ['hydEngA','hydEngB','hydElecA','hydElecB']:switch(k)
 lab=p.locator('#trainingLabs summary')
 if lab.count():lab.first.tap()
 click("scenario('tie')")
 go('mission')
 def verify(n,healthy):
    ch='AB'[n-1]
    side='LR'[n-1]
    pump='BA'[n-1]
    row=p.locator(f'[data-bus-impact="{n}"]').first.inner_text()
    for value in [f'IDG {n} '+('AVAILABLE' if healthy else 'UNAVAILABLE'),'GEN SEL ON',
                  'GCB '+('CLOSED' if healthy else 'OPEN'),f'DC {n} '+('ON' if healthy else 'OFF'),
                  f'IRS {side} '+('AC' if healthy else 'DC'),f'FCC {ch} '+('READY' if healthy else 'NOT READY'),
                  f'HYD ELEC {pump} '+('RUN' if healthy else 'OFF')]:
        assert value in row,(value,row)
 for n in (1,2):
    verify(n,True)
    click(f"FaultLab.set('idg{n}')")
    verify(n,False)
    verify(3-n,True)
    # Check the remaining side before adding the next failure.
    buses('OFF' if n==1 else 'IDG 1','OFF' if n==2 else 'IDG 2')
    if n==1:click("FaultLab.set('idg1')")
 click("FaultLab.set('idg1')")
 verify(1,False);verify(2,False);buses('OFF','OFF')
 click("scenario('tie')")
 buses('APU','APU')
 click("FaultLab.set('idg1')")
 click("FaultLab.set('idg2')")
 buses('IDG 1','IDG 2')
 final=dump()
 assert final['fmc']==f['fmc'] and final['motion']['fuel']==f['motion']['fuel']
 assert any('IDG 1 LOSS IDG 1/IDG 2 → OFF/IDG 2' in e['message'] for e in final['crewLog'])
 print('Isolated IDG failures, FCC, electric pump, DC, NAV, APU fallback and reset passed')
