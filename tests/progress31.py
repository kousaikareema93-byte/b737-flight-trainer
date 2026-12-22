"""Two independent browsers, mobile transfer through ordinary UI; isolated rubric probes."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json,copy
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    errors=[]
    def create(mobile):
        global b,p
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        p=b.new_page(has_touch=True,is_mobile=mobile,viewport=dict(width=360 if mobile else 1280,height=780))
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(8000)
        p.goto(f'http://127.0.0.1:{srv.server_port}/')
        p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    def click(cmd):p.locator(f'[onclick="{cmd}"]:visible').first.tap()
    def go(k):click(f"go('{k}')")
    def export():
        go('io')
        with p.expect_download() as d:click('exportAll()')
        return json.loads(d.value.path().read_text())
    def load(data,reject=False):
        go('io')
        p.locator('[onchange="importFile(this)"]').set_input_files(dict(name="save.json",mimeType="application/json",buffer=json.dumps(data).encode()))
        p.get_by_text('استيراد مرفوض' if reject else 'تم دمج الرحلات',exact=False).first.wait_for()
    create(False)
    go('assign')
    click('assignCustom()')
    go('efb')
    click("Bag.open('HOME')")
    click('Bag.receive()')
    click("Bag.open('HOME')")
    click("Bag.open('ASSIGN')")
    for doc in ['ASSIGN','OFP','FUEL','LOAD','WX']:
        click('Bag.check()')
    click('Bag.accept()')
    data=export()
    assert len(data['practice']['points'])==2
    b.close()
    create(True)
    wrong=copy.deepcopy(data)
    wrong['practice']['points'][0]['stage']=7
    load(wrong,True)
    assert not export()['flights']
    load(data)
    check=export()
    assert check['practice']==data['practice']
    conflict=copy.deepcopy(data)
    conflict['practice']['points'][0]['at']+=1
    load(conflict,True)
    assert export()['practice']==data['practice']
    go('menu')
    go('progress')
    assert '100/100' in p.locator('[data-grade]').first.text_content()
    print('Desktop to mobile transfer and rejected malformed and conflicting snapshots passed')
    # Isolated copies only. Never mutate a flight or advance a stage.
    out=p.evaluate("""()=>{
      const f=structuredClone(f0());
      Training.begin(f);
      Training.mark(f,'GEAR');Training.mark(f,'GEAR');
      Training.finish(f);
      const first=f.grades.at(-1);
      const grade=(codes,end='gate')=>Training.result({codes,end});
      return [first.codes.length,Training.result(first).score,grade(['EXCURSION']).score,
       grade(['GEAR'],'blocked').score,grade(['PATH','SPEED']).score,
       grade(['PATH','SPEED','CONFIG']).label,grade([],'ga').score];
    }""")
    assert out==[1,90,0,None,80,'فاشل',None],out
    assert p.evaluate("""()=>[false,true].map(dynamic=>Training.result({i:8,dynamic,seconds:dynamic?25:0,codes:[],end:"gate"}).score)""")==[None,100]
    assert not errors,errors
    print("Isolated duplicate, critical, blocked, threshold and GA rubric tests passed",out)
    b.close()
