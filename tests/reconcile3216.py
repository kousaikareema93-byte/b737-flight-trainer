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
    def change(n):
        click("Bag.open('EDIT')")
        p.fill('#revPax',str(n))
        click('Bag.revise()')
        click("Bag.open('OPS')")
    change(134)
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
    import re
    fuel=p.locator('details').filter(has_text='FUEL ORDER / SIM').text_content()
    assert 'Extra · 200 KG' in fuel
    expected=int(re.search(r'BLOCK · (\d+) KG',fuel)[1])
    assert expected>original
    print('Block before and after',original,expected)
    for k in ['LOAD','FUEL','OFP']:approve(k)
    assert send.is_disabled()
    assert 'PAX · 135 → 134 → 135' in p.inner_text('.reconcile')
    click('Ops.reconcile()')
    assert p.inner_text('#officeError') and send.is_disabled()
    p.fill('#resolution','First decision')
    click('Ops.reconcile()')
    assert send.is_enabled()
    pilot(1,False)
    change(133)
    click("go('menu')")
    click('Ops.open()')
    click('Ops.select(1)')
    assert send.is_disabled()
    assert 'PAX · 135 → 133 → 135' in p.inner_text('.reconcile')
    p.fill('#resolution','Retain original manifest for exercise')
    click('Ops.reconcile()')
    assert 'First decision' in p.inner_text('#app')
    assert 'Extra KG · 0 → 0 → 200' in p.inner_text('.reconcile')
    click('Ops.issue()')
    p.reload()
    pilot(2)
    assert block()==expected
    assert 'PAX · 135 → 133 → 135' in p.inner_text('.reconcile')
    assert 'Retain original' in p.inner_text('#opsDesk')
    click("go('menu')")
    pilot(1,False)
    assert '133 PAX' in p.inner_text('#opsDesk')
    assert not errors,errors
    print('3-way comparison, stale decision, offline receipt and original preserved')
