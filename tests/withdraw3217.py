"""Pilot dispatch amendment through rendered controls."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import os
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(is_mobile=True,has_touch=True,viewport={'width':320,'height':740})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(5000)
    def click(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{server.server_port}/'))
    click('Ops.open()')
    click('Ops.edit()')
    click('Ops.schedule()')
    send=p.locator('[onclick="Ops.issue()"]')
    assert send.is_disabled()
    def approve(k):
        p.locator('summary').filter(has_text=k+' · Pending').first.tap()
        click(f"Ops.approve('{k}')")
    for k in ['ASSIGN','LOAD','FUEL','OFP','WX','NOTAM']:approve(k)
    assert send.is_enabled()
    click('Ops.issue()')
    def pilot(rev,receive=True):
        click("Ops.open('pilot')")
        p.locator('[onclick^="Ops.pickup"]').filter(has_text='REV '+str(rev)+' ·').tap()
        if receive:click('Bag.receive()')
        click("Bag.open('OPS')")
    pilot(1)
    def block():
        import re
        return int(re.search(r'BLOCK (\d+) KG',p.inner_text('#opsDesk'))[1])
    original=block()
    click('Ops.request()')
    assert p.inner_text('#requestError')
    p.fill('#pilotReason','Extra 200 <SIM>')
    click('Ops.request()')
    assert 'Requested' in p.inner_text('#opsDesk')
    p.context.set_offline(True)
    p.reload()
    click('Ops.open()')
    click('Ops.select(0)')
    assert 'Extra 200 <SIM>' in p.inner_text('#app')
    click('Ops.respond(false)')
    p.fill('[name=extra]','200')
    p.fill('#whyRev','Added fuel')
    click('Ops.schedule()')
    assert send.is_disabled()
    click("Ops.open('pilot')")
    p.locator('[onclick^="Ops.pickup"]').first.tap()
    click("Bag.open('OPS')")
    p.once("dialog",lambda d:d.dismiss())
    click('Ops.withdraw()')
    assert 'In review' in p.inner_text('#opsDesk')
    p.once("dialog",lambda d:d.accept())
    click('Ops.withdraw()')
    p.reload()
    click("Ops.open()")
    click("Ops.select(1)")
    assert 'Withdrawn' in p.inner_text('#app') and not send.count()
    p.locator('.officeAudit summary').tap()
    assert 'Extra 200' in p.inner_text('.officeAudit') and 'Withdrawn' in p.inner_text('.officeAudit')
    pilot(1,False)
    assert block()==original
    p.fill('#pilotReason','New reason')
    click('Ops.request()')
    assert 'Requested' in p.inner_text('#opsDesk') and not errors,errors
    print('Pending withdrawal, offline audit, archived draft and retry passed')
