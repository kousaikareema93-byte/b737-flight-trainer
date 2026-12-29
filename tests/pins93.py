"""Coexistence on clean beta origin with offline switch back."""
import sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
source=Path(sys.argv[1])
raw=source.read_bytes()
base=sys.argv[2].rstrip('/')+'/'
old,new=sys.argv[3:5]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    for w,h in ((320,720),(844,390)):
        p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=w,height=h))
        p.set_default_timeout(15000)
        def tap(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
        def load(pin):
            p.goto(base+pin+'/')
            p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
            assert pin in p.locator('header summary').inner_text()
            tap("go('io')")
        def export():
            with p.expect_download() as dl:tap('exportAll()')
            assert dl.value.suggested_filename=='b737-flights.json'
            return json.loads(dl.value.path().read_bytes())
        load(old)
        p.locator('[onchange="importFile(this)"]').set_input_files(source)
        p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
        before=export()
        assert set(json.loads(raw)['flights'])<=set(before['flights'])
        load(new)
        p.context.set_offline(True)
        for pin in (new,old):
            load(pin)
            after=export()
            assert all(before[k]==after[k] for k in ['flights','active','practice'])
            print(w,h,pin,'offline unchanged',len(after['flights']))
        p.close()
    b.close()
assert source.read_bytes()==raw
