"""Mobile UI gestures and independent synthetic runway boundary probes."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto('http://127.0.0.1:'+str(srv.server_port))
    for cmd in ["go('assign')","assignCustom()","Sim.enable()","go('sim')"]:
        p.locator(f'[onclick="{cmd}"]').first.tap()
    c=p.context.new_cdp_session(p)
    def touch(el,end):
        el.evaluate('e=>e.scrollIntoView({block:"center"})')
        r=el.bounding_box()
        c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=r['x']+r['width']*.6,y=r['y']+r['height']/2)]))
        p.wait_for_timeout(400)
        pedal=el.get_attribute('data-pedal') is not None
        if pedal:assert el.get_attribute('aria-pressed')=='true'
        else:assert int(el.input_value())>0
        c.send('Input.dispatchTouchEvent',dict(type=end,touchPoints=[]))
        p.wait_for_timeout(100)
        if pedal:assert el.get_attribute('aria-pressed')=='false'
        else:assert int(el.input_value())==0
    for size in [(360,780),(780,360)]:
        p.set_viewport_size(dict(width=size[0],height=size[1]))
        for name in ['[data-pedal]','[data-axis=toeL]','[data-axis=toeR]','[data-axis=toes]']:
            for end in ['touchEnd','touchCancel']:touch(p.locator(name).first,end)
    assert not errors,errors
    print('16 hold/release/cancel checks passed')
    results=p.evaluate("""()=>{
      return [[3599,22,808],[3601,0,808],[1000,-23,808],[1000,0,901]].map(([x,y,impact])=>{
        const f={arr:'OSDI',nm:100,plan:{arrival:'05R'},missionStep:13,
          motion:{air:false,ga:0,along:100.1,cross:0,gs:150,impact,events:[],findings:[],errors:0,time:1,trace:[],alt:2020}};
        const d=f.motion;
        Assessment.touchdown(f);
        d.along=100+x/1852;d.cross=y/1852;
        Assessment.sample(f,.1);Assessment.sample(f,.1);
        return [d.excursion?.over||false,d.excursion?.side||false,d.errors,Assessment.landing(f).includes('FAILED')];
      })
    }""")
    assert results==[[False,False,0,False],[True,False,1,True],[False,True,1,True],[False,False,1,True]],results
    print('Isolated runway and touchdown checks passed',results)
    b.close()
