"""Compare executable page bindings with the declarations in script load order."""
import json,subprocess
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright

expected=json.loads(subprocess.check_output(['node','--expose-internals','tests/definitions171.js','--globals']))
assert expected and 'save' in expected
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    def check():
        p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
        actual=p.evaluate('()=>({'+','.join(f'{k}:Function.prototype.toString.call({k})' for k in expected)+'})')
        assert actual==expected,[k for k in expected if actual.get(k)!=expected[k]]
        assert p.evaluate('save!==FDR.save && Sim.start!==PracticeLibrary.start')
        assert not errors,errors
    check()
    p.context.set_offline(True)
    p.reload()
    check()
    p.locator("summary").filter(has_text="Independent Practice").first.tap()
    p.select_option("#practiceStage","8")
    p.evaluate('PracticeLibrary.start()')
    p.evaluate("go('sim')")
    p.locator('#radioBox').wait_for()
    assert not errors,errors
    print(len(expected),'global functions identical online and offline, independent practice and SIM loaded')
    b.close()
