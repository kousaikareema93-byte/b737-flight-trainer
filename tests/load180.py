"""Offline Load Control readback across real packet revisions."""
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
    E("go('assign');replay314();go('efb');Bag.receive();go('sim')")
    def tap(code):p.locator(f'[onclick="{code}"]:visible').first.tap(timeout=5000)
    def request():
        tap("Company.send('load')")
        f=E("f0()")
        l=f['loadsheet']
        n=l['pax']
        a,b,front=[int(v+.5) for v in [n*.25,n*.4,l['cargo']*.6]]
        body=f"REV {f['packet']['rev']} PAX {n} A {a} B {b} C {n-a-b} FWD {front} AFT {l['cargo']-front} ZFW {l['zfw']} TOW {l['tow']}"
        assert f['company']['call'].endswith(body)
        return f['no']+' '+body
    def send(body,ok):
        p.fill('#companyReply',body)
        tap('Company.reply()')
        assert E('f0().company.ok')==ok,body
    def revise(pax,cargo):
        E("go('efb');Bag.open('EDIT')")
        p.fill('#revPax',str(pax));p.fill('#revCargo',str(cargo))
        tap('Bag.revise()')
        E("go('sim')")
    old=request()
    send(old,True)
    before=E('f0().loadsheet')
    revise(before['pax'],before['cargo']-51)
    assert not E('!!f0().company')
    mid=request()
    assert E('f0().loadsheet.zfw')==before['zfw']-51
    send(old,False)
    send(old.replace('REV 1','REV 2'),False)
    revise(128,711)
    assert not E('!!f0().company')
    new=request()
    for key in ['REV','PAX','A','B','C','FWD','AFT','ZFW','TOW']:
        fields=new.split()
        j=fields.index(key)+1
        fields[j]=str(int(fields[j])+1)
        send(' '.join(fields),False)
    send(mid,False)
    send(new.replace('FWD ','FWD -'),False)
    send(new.replace('VAW314','VAW315'),False)
    send(new,True)
    p.reload()
    assert E("f0().company.ok&&f0().packet.rev===3")
    print(old,mid,new,sep='\n')
    assert not errors,errors
    b.close()
