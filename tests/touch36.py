"""Chromium CDP finger gestures on private export 5. No keyboard or flight writes."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,sys
src=Path(sys.argv[1])
raw=src.read_bytes()
flight=json.loads(raw)['active']
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    c=p.context.new_cdp_session(p)
    def click(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
    p.goto(f'http://127.0.0.1:{srv.server_port}/')
    click("go('io')")
    p.locator('[onchange="importFile(this)"]').set_input_files(src)
    p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
    click("go('menu')")
    click(f"activate('{flight}')")
    click("go('sim')")
    for w,h in [(320,720),(780,360),(390,844),(412,915)]:
        p.set_viewport_size(dict(width=w,height=h))
        for axis in ('toeL','toeR','toes','rudder','tiller','both'):
            el=p.locator(f'[data-axis={axis}]')
            el.scroll_into_view_if_needed()
            box=el.bounding_box()
            def touch(t,u):
                c.send('Input.dispatchTouchEvent',dict(type='touch'+t,touchPoints=[] if t=='End' else [dict(x=box['x']+8+u*(box['width']-16),y=box['y']+box['height']/2)]))
            touch('Start',0.25)
            touch('Move',0.85)
            p.wait_for_timeout(80)
            val=int(el.input_value())
            touch('End',0)
            if axis=='both' and 'A/T · CMD' in p.inner_text('#telemetry'):
                assert val<80
            else:
                assert val>=65 and (axis=='both' or int(el.input_value())==0),(axis,val,el.input_value())
        print(w,h,'six touch ranges passed')
    assert not errors and src.read_bytes()==raw,errors
    b.close()
