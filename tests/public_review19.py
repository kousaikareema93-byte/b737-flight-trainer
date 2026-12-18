"""Round-trip only synthetic data generated in this temporary browser session."""
import json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(is_mobile=True,has_touch=True,viewport=dict(width=390,height=844))
    p.set_default_timeout(9000)
    errors=[]
    p.on("pageerror",lambda error:errors.append(str(error)))
    p.on('dialog',lambda d:d.accept())
    p.goto('https://kousaikareema93-byte.github.io/b737-flight-trainer/')
    p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    p.context.set_offline(True)
    def tap(c):p.locator(f'[onclick="{c}"]:visible').first.tap()
    def export():
        with p.expect_download() as d:tap('exportAll()')
        return json.loads(d.value.path().read_text())['flights']
    for c in ["go('assign')","assignCustom()","Sim.enable()","go('io')"]:tap(c)
    before=export()
    original=next(iter(before.values()))
    review={'type':'b737-training-review','flight':original}
    p.locator('[onchange="importFile(this)"]').set_input_files(dict(name='synthetic.json',mimeType='application/json',buffer=json.dumps(review).encode()))
    p.wait_for_timeout(600)
    after=export()
    assert after[original['id']]==original and len(after)==2 and not errors,(p.inner_text('body')[-320:],errors)
    print('Published offline synthetic review import and collision retention passed')
