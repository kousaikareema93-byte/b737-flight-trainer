"""Run against pinned previews in disposable profiles. No personal save required."""
from playwright.sync_api import sync_playwright
import json
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    def fresh():
        p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
        p.set_default_timeout(15000)
        p.on('dialog',lambda d:d.accept())
        return p
    def load(p,n):
        assert p.goto('http://127.0.0.1:3000/beta-'+str(n)+'/').ok
        p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
        assert p.evaluate('APP_BUILD')=='v32.36.'+str(n)
    p=fresh()
    load(p,171)
    E=p.evaluate
    E("document.querySelector('#practiceStage').value=10;PracticeLibrary.start()")
    E("go('assign')")
    p.select_option('#origin','OSDI')
    p.select_option('#destination','OMDB')
    E("VAW_no=()=> 'VAW678';assignCustom()")
    assert E("f0().no==='VAW678'&&f0().dep==='OSDI'&&f0().arr==='OMDB'")
    E("go('efb');Bag.receive();go('sim');Sim.enable();go('io')")
    with p.expect_download() as download:
        p.locator('[onclick="exportAll()"]').first.tap()
    file=download.value.path()
    data=json.loads(file.read_bytes())
    assert len(data['flights'])==2 and data['practice']['points']
    assert any(x.get('missionStep')==10 for x in data['flights'].values())
    def verify(page):
        out=page.evaluate('StageRetry.backup()')
        for k in ('active','flights','practice'):
            assert data[k]==out[k],k
    load(p,183)
    verify(p)
    p.context.set_offline(True)
    p.reload()
    verify(p)
    print('PASS shared origin offline',flush=True)
    other=fresh()
    load(other,183)
    other.evaluate("go('io')")
    other.locator('input[onchange="importFile(this)"]').set_input_files(dict(name='b737-flights.json',mimeType='application/json',buffer=file.read_bytes()))
    other.wait_for_function('Object.keys(S.flights).length===2')
    other.reload()
    verify(other)
    print('PASS isolated JSON',len(data['practice']['points']),'points')
    b.close()
