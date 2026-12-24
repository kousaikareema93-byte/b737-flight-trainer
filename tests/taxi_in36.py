"""UI controls only. Hold steering until relative track reaches the perpendicular exit."""
def arrive(p,ack,roll,runway="05R",check_hold=False):
    ack('Exit right runway '+runway)
    axis=lambda name:p.locator('[data-axis='+name+']')
    display=p.locator('[data-inbound]')
    def wait(pattern):
        try:p.wait_for_function("s=>new RegExp(s).test(document.querySelector('[data-inbound]').innerText)",arg=pattern,timeout=35000)
        finally:print(display.inner_text(),p.inner_text('#clock'))
    def power(n):
        axis('both').press('Home')
        for _ in range(n):axis('both').press('ArrowUp')
    def stop():
        power(0)
        axis('toes').press('End')
    axis('toes').press('Home')
    power(7)
    roll(1)
    axis('tiller').focus()
    p.keyboard.down('End')
    wait('Δ (89|9[0-9])\\.')
    p.keyboard.up('End')
    track=float(display.inner_text().split('Δ ')[1].split('°')[0])
    if abs(track-90)>0.7:
        key='PageDown' if track>90 else 'PageUp'
        p.keyboard.down(key)
        p.wait_for_function("""high=>{
            const text=document.querySelector('[data-inbound]').innerText;
            const t=parseFloat(text.split('Δ ')[1]);
            return high?t<=90.3:t>=89.7
        }""",arg=track>90)
        p.keyboard.up(key)
    print(display.inner_text())
    power(4)
    if check_hold:
        p.locator('#taxiIn').filter(has_text='HOLD H ·').wait_for(timeout=35000)
        before=display.inner_text()
        p.locator('#clock').tap()
        assert display.inner_text()==before and 'تشغيل الزمن' in p.inner_text('#clock')
        print('Hold protection',before)
        stop()
        roll(1)
    else:
        wait('LEFT [1-6]\\.')
        stop()
    p.locator('#taxiIn').filter(has_text='VACATED').wait_for()
    ack('Taxi via Bravo to stand S1')
    axis('toes').press('Home')
    power(5)
    roll(4)
    wait("LEFT 4[0-3]")
    power(3)
    wait('LEFT [1-4]\\.')
    stop()
    p.locator('#taxiIn').filter(has_text='DOCKED').wait_for()

def charlie(p,ack,roll):
    """Left exit with touchscreen only. All feedback is read from visible instruments."""
    p.locator('[onclick="TaxiIn.choose(true)"]').tap()
    ack('Exit left runway 05R')
    client=p.context.new_cdp_session(p)
    def finger(k,percent,hold=False):
        el=p.locator(f'[data-axis={k}]')
        el.scroll_into_view_if_needed()
        r=el.bounding_box()
        x=r['x']+8+(r['width']-16)*percent/100
        client.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=r['y']+r['height']/2)]))
        if not hold:up()
    def up():client.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    def wait(expr):
        try:p.wait_for_function("""e=>{
             const row=document.querySelector('[data-inbound]').innerText
             const [heading,target,xtk,left,gs]=row.match(/-?[0-9.]+/g).map(Number)
             return e[0]=='h'?heading<=e[1]:e[0]=='s'?gs>=e[1]:left<=e[1]
        }""",arg=expr,timeout=35000)
        finally:print('Touch',p.inner_text('[data-inbound]'))
    def stop():
        finger('both',0)
        p.locator('[data-brake-lock]:visible').first.tap()
    finger('toes',0)
    finger('both',7)
    roll(1)
    finger('tiller',0,True)
    wait(['h',-86])
    up()
    finger('tiller',40,True)
    wait(['h',-89.7])
    up()
    finger('both',4)
    wait(['m',7])
    stop()
    p.locator('#taxiIn').filter(has_text='VACATED').wait_for()
    ack('Taxi via Charlie to stand N2')
    finger('toes',0)
    finger('both',5)
    roll(4)
    wait(['s',3.3])
    finger('both',4)
    wait(['m',43])
    finger('both',3)
    wait(['m',4])
    stop()
    p.locator('#taxiIn').filter(has_text='DOCKED').wait_for()
