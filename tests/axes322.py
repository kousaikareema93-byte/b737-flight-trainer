"""Clean profile, real CDP touch dispatch. Stationary input isolation, not a taxi flight."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(has_touch=True,is_mobile=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{server.server_port}/'))
    p.set_default_timeout(4500)
    for cmd in ("go('assign')","assignCustom()","Sim.enable()"):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
    touch=p.context.new_cdp_session(p)
    for w,h in [(320,780),(844,390),(390,844),(412,875)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.locator('.axisDeck').scroll_into_view_if_needed()
        controls=[p.locator(f'[data-axis={key}]') for key in ('both','tiller','toeL','toeR')]
        boxes=[x.bounding_box() for x in controls]
        def gesture(kind,fractions):
            points=[dict(id=i+1,x=b['x']+8+(b['width']-16)*v,y=b['y']+b['height']/2)
                    for i,(b,v) in enumerate(zip(boxes,fractions))]
            touch.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=points))
        for n in range(1,5):
            gesture('Start',[.15,.7,.4,.2][:n])
        gesture('Move',[.25,.3,.2,.65])
        p.wait_for_timeout(300)
        values=[int(x.input_value()) for x in controls]
        assert all(abs(x-y)<=3 for x,y in zip(values,[25,-40,20,65])),(w,values)
        gesture('Cancel',[])
        p.wait_for_timeout(150)
        assert [int(x.input_value()) for x in controls]==[values[0],0,*values[2:]]
        gesture('Start',[0])
        gesture('End',[])
        assert controls[0].input_value()=='0' and not errors,errors
        print(w,h,values,'cancel and recapture passed')
    browser.close()
server.shutdown()
