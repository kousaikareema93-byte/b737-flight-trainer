"""Test each conflict separately with two simultaneous schedules."""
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
    def put(k,v):
        p.fill('[name='+k+']',v)
        p.locator('[name='+k+']').blur()
    put('no','VAW701')
    put('time','08:30')
    click('Ops.schedule()')
    click("Ops.open('dispatch')")
    click('Ops.edit()')
    for key,value in dict(no='VAW702',reg='A6-VAW51',crew='TEAM2',gate='G2',stand='S2').items():
        put(key,value)
    def reject(reason):
        click('Ops.schedule()')
        assert reason in p.inner_text('#officeError'),p.inner_text('#officeError')
    for k,same,label in [('no','VAW701','Flight'),('reg','A6-VAW52','registration'),
                         ('crew','TEAM1','Crew'),('gate','G1','gate'),('stand','S1','stand')]:
        other=p.input_value('[name='+k+']')
        put(k,same)
        reject(label)
        put(k,other)
    put('via','OJAI OJAI')
    reject('تكرار')
    put('via','XXXX')
    reject('رموز')
    put('via','')
    put('cargo','50000')
    reject('ZFW')
    put('cargo','600')
    click('Ops.schedule()')
    assert 'REV 1' in p.inner_text('#app')
    p.reload()
    click("Ops.open()")
    assert p.locator('[onclick^="Ops.select"]').count()==2
    click("Ops.open('pilot')")
    assert not p.locator('[onclick^="Ops.pickup"]').count()
    assert not errors,errors
    print('UI individual conflicts, duplicate and unknown airports, overload, concurrent distinct resources, persistence and pilot isolation passed')
    browser.close()
