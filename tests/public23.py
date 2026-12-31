"""Fresh Chromium. Visible documents and UI actions only."""
import os,re
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    url=os.getenv('TRAINER_URL')
    if not url:
        server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
        Thread(target=server.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{server.server_port}/'
        if os.getenv("FORCE_LAB"):url+="?engineering=1"
    from tempfile import TemporaryDirectory
    profile=TemporaryDirectory() if os.getenv("RESTART_ROLL") else None
    errors=[]
    def browser_session():
        opts=dict(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
        if profile:
            browser=pw.chromium.launch_persistent_context(profile.name,executable_path='/usr/bin/chromium',**opts)
            page=browser.pages[0]
        else:
            browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
            page=browser.new_page(**opts)
        page.on('pageerror',lambda e:errors.append(e))
        page.on('dialog',lambda d:d.accept())
        page.set_default_timeout(3000)
        return browser,page
    b,p=browser_session()
    p.goto(url)
    def click(c):
        p.locator(f'[onclick="{c}"]:visible').first.tap()
        assert not errors,errors
    def go(k):
        click(f"go('{k}')")
        if k=='cockpit':click("FlightDeck.open('all')")
    def ov(*keys):
        for k in keys:p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
    def stage(i):
        go('mission')
        if i==9 and os.getenv("UI_CLIMB"):
            assert p.locator(".review[disabled][aria-pressed=true]").count()==2
        if i==2:assert "PM" in p.inner_text("#phaseReason")
        for n in range(2):
            review=p.locator(".review").nth(n)
            if "□" in review.inner_text():review.tap()
        if i==2:assert not p.inner_text("#phaseReason")
        click('missionAdvance()')
        if i==6 and os.getenv("CHECK_REASON"):
            for width,height in [(320,720),(780,360),(360,780)]:
                p.set_viewport_size(dict(width=width,height=height))
                reason=p.locator("#phaseReason")
                assert "VHF 1" in reason.inner_text()
                p.mouse.move(width//2,height//2)
                p.mouse.wheel(0,5000)
                p.wait_for_timeout(450)
                rect=reason.bounding_box()
                nav=p.locator("#flightNav").bounding_box()
                assert rect["y"]>=0 and rect["y"]+rect["height"]<=nav["y"],(width,rect,nav)
                p.screenshot(path=f"/tmp/reason-{width}.png")
                print("Visible above navigation",width)
        if os.getenv("UI_SHOTS"):
            path=os.path.join(os.environ["UI_SHOTS"],f"stage-{i:02}.png")
            p.screenshot(path=path)
        print('completed',i)
        if early:
            if i==7:
                assert '8 / 16' in body()
                print('Independent stages 1–7 executed')
                raise SystemExit(0)
            lesson(i+1)
    def field(fn,k,v):
        x=p.locator(f"""[onchange="{fn}('{k}',this.value)"]:visible""").first
        if x.locator('option').count():x.select_option(str(v))
        else:x.fill(str(v));x.blur()
    def key(k):click(f"cduKey('{k}')")
    def lsk(k):click(f"cduLsk('{k}')")
    def entry(v,k='1L'):
        for c in str(v):key(c)
        lsk(k)
    def body():return p.locator('#app').inner_text()
    field702=os.getenv('FIELD702')
    early=os.getenv('PRACTICE_EARLY')
    def lesson(n):
        if n>1:
            go('mission')
            assert f'{n} / 16' in body(),body()[:320]
            go('menu')
        p.locator('summary').filter(has_text='Independent Practice').first.tap()
        p.select_option('#practiceStage',str(n-1))
        click('PracticeLibrary.start()')
        p.locator('.progress19 bdi').filter(has_text=f'{n} / 16 · ').first.wait_for()
    try:
        if early:lesson(1)
        else:
            if os.getenv('OFFICE'):
                click('Ops.open()')
                click('Ops.edit()')
                if os.getenv("OFFICE_CI"):
                    p.fill('[name=ci]',os.environ["OFFICE_CI"])
                if field702:
                    for k,v in dict(dep='OMDB',arr='OSDI',departure='12L',arrival='05R',alt='OJAI').items():
                        p.select_option('[name='+k+']',v)
                    for k,v in dict(no='VAW702',reg='A6-VAW54',pax=154,cargo=732,gate='G2',stand='S3',ci=os.getenv('CI702','30')).items():
                        p.fill('[name='+k+']',str(v))
                        p.locator('[name='+k+']').blur()
                if os.getenv('ARP_CHECK'):
                    p.fill('[name=via]','OLBA')
                    p.locator('[name=via]').blur()
                click('Ops.schedule()')
                assert "NOTAM · Pending" in body()
                for doc in ['ASSIGN','OFP','FUEL','LOAD','WX','NOTAM']:
                    p.locator('summary').filter(has_text=doc+' · Pending').first.tap()
                    click(f"Ops.approve('{doc}')")
                click('Ops.issue()')
                click("Ops.open('pilot')")
                p.locator('[onclick^="Ops.pickup"]').first.tap()
            else:
                go('assign')
            if os.getenv('OFFICE'):
                assert ('OMDB' if field702 else 'OSAP') in body()
            elif os.getenv('SECOND_ROUTE'):
                if os.getenv('ORIGIN'):p.select_option('#origin',os.environ['ORIGIN'])
                p.locator('#scenario summary').tap()
                p.locator('#destination').select_option(os.getenv('SECOND_ROUTE') if len(os.getenv('SECOND_ROUTE'))==4 else 'OTHH')
                if os.getenv("CROSSWIND"):
                    for selector,value in [('#windDir','225'),('#windKt','18')]:
                        p.fill(selector,value)
                        p.locator(selector).blur()
                elif os.getenv("WEST"):
                    for selector,value in [('#windDir','300'),('#windKt','14')]:
                        p.fill(selector,value)
                        p.locator(selector).blur()
                click('assignCustom()')
            else:
                click('replay314()')
        go('efb')
        click("Bag.open('HOME')")
        click("Bag.receive()")
        click("Bag.open('HOME')")
        click("Bag.open('ASSIGN')")
        docs={}
        for doc in ['ASSIGN','OFP','FUEL','LOAD','WX']:
            docs[doc]=body()
            if doc=='OFP' and field702:
                click('Ops.flightMap()')
                assert 'ALTN OJAI' in p.inner_text('#flightMap')
                assert '1099' in p.inner_text('#flightMap')
                p.locator('#flightMap button').first.tap()
                assert 'scale(1.4)' in p.locator('#flightMap svg > g').get_attribute('transform')
                svg=p.locator('#flightMap svg')
                svg.scroll_into_view_if_needed()
                rect=svg.bounding_box()
                cdp=p.context.new_cdp_session(p)
                for kind,radius in [('Start',22),('Move',40),('Move',55),('End',0)]:
                    touches=[dict(id=i,x=rect['x']+rect['width']/2+sign*radius,
                                  y=rect['y']+rect['height']/2) for i,sign in enumerate([-1,1])] if radius else []
                    cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=touches))
                transform=p.locator('#flightMap svg > g').get_attribute('transform')
                assert float(re.search(r'scale\(([0-9.]+)',transform)[1])>2,transform
                assert p.locator("#flightMap [data-map-zoom]").inner_text()=="350%"
                p.wait_for_timeout(320)  # wait for pinch gesture to settle before tapping Fit
                p.locator('#flightMap button').last.tap()
                assert 'scale(1)' in p.locator('#flightMap svg > g').get_attribute('transform')
                zoom=p.locator('#flightMap [data-map-zoom]')
                assert zoom.inner_text()=='100%'
                for i in (0,0,1):
                    p.locator('#flightMap button').nth(i).tap()
                assert zoom.inner_text()=='140%',zoom.inner_text()
                p.locator('#flightMap button').last.tap()
                print('Pinch zoom and Fit passed',transform)
                from subprocess import check_output
                with p.expect_download() as pdf:click('Bag.downloadDoc()')
                text=check_output(['pdftotext',str(pdf.value.path()),'-']).decode()
                assert 'ARP NAVLOG' in text and 'GATE G2' in text and '?' not in text,text
                print('EFB map and navlog PDF passed')
            if doc=="OFP" and os.getenv("ROUTE_CHECK"):
                click("Bag.page(1)")
                docs[doc]+="\n"+body()
                click("Bag.page(-1)")
            click('Bag.check()')
        click('Bag.accept()')
        print('completed 1')
        if early:lesson(2)
        def read(doc,pattern):
            return re.search(pattern,docs[doc]).group(1)
        flight=read('ASSIGN',r'(?m)^Flight\n([A-Z0-9]+)')
        dep,rwy,length=re.search(r'Departure\s+(\w+) RWY (\w+) / (\d+) m',docs['OFP']).groups()
        arr=read('OFP',r'Arrival\s+(\w+) RWY')
        wind=read('WX',r'(\d{5})KT')
        print(flight,dep,arr,rwy,length,wind)
        if os.getenv("WIND_CHECK"):
            comp=r"(?:HW|TW) [0-9.]+ / X [0-9.]+(?: FROM (?:LEFT|RIGHT))? KT"
            wx=re.findall(comp,docs["WX"])
            assert len(wx)==2 and wx==re.findall(comp,docs["OFP"]),(wx,docs["OFP"])
            print("WX = OFP",wx)

        tow=read('LOAD',r'TOW\s+(\d+)')
        zfw=read('LOAD',r'ZFW\s+(\d+)')
        reserve=read('FUEL',r'(?:FMC reserves SIM|Final reserve)\s+(\d+)')
        fl=read('OFP',r'FL(\d+)')
        land=read('OFP',r'LAND ALT .SIM FT.\s+(\d+)')
        ci=read('OFP',r'Training cost index\s+(\d+)')
        if field702:
            print('702',flight,dep,arr,rwy,wind,tow,zfw,reserve,ci)
            assert (flight,dep,arr,rwy,wind,tow,zfw,fl)==('VAW702','OMDB','OSDI','12L','09010','66679','55692','350')
            assert '11287' in docs['FUEL'] and '66979' in docs['LOAD']
            for k in ('ASSIGN','OFP'):assert 'SIM S3 / GATE G2' in docs[k]
        initial,descent=re.search(r'descent FT\s+(\d+) / (\d+)',docs['OFP']).groups()
        go('cockpit')
        go("mission")
        assert p.inner_text("#phaseReason") and "لم تتحقق الشروط" not in p.inner_text("#phaseReason")
        assert p.locator("[onclick='missionAdvance()']").is_disabled()
        go("cockpit")
        if field702:
            click("rampAct('strobe')")
            assert 'POS DARK · STROBE DARK' in p.inner_text('#posLights')
        ov('bat','gpu')
        if field702:
            assert 'POS LIT · STROBE LIT' in p.inner_text('#posLights')
            click("rampAct('position')")
            assert 'POS LIT · STROBE DARK' in p.inner_text('#posLights')
            click("rampAct('positionOff')")
            assert 'POS DARK · STROBE DARK' in p.inner_text('#posLights')
            print('Position selector and power check passed')
        stage(2)
        go('cockpit')
        click('runClock()')
        ov('irsL','irsL','irsR','irsR')
        go('cdu')
        key('PAGE:INDEX')
        lsk('2L')
        entry(dep,'2L')
        if field702:
            entry('G2','3L')
            assert 'GATE G2' in p.inner_text('.cdu-display')
        if os.getenv("POS_CHECK"):
            scratch=p.locator(".cdu-scratch")
            entry('1','4R')
            assert 'ENTER IRS POS' in scratch.inner_text()
            key('CLR');key('CLR');key('NEXT')
            lsk('4R')
            assert "USE 4L" in scratch.inner_text()
            key('CLR');lsk('5L')
            copied=scratch.inner_text()
            assert re.fullmatch(r'[NS]\d{4}\.\d[EW]\d{5}\.\d',copied),copied
            key('PREV')
            assert scratch.inner_text()==copied
            lsk('4L')
            assert 'USE 4R' in scratch.inner_text()
            key('CLR')
            assert scratch.inner_text()==copied
            lsk('4R')
            assert not scratch.inner_text().strip()
            print('POS validated',dep,copied)
        else:
            key('NEXT');lsk('4L');key('PREV');lsk('4R')
        click('pulse(4)')
        stage(3)
        go('cdu')
        key('PAGE:RTE')
        entry(dep);entry(arr,'1R');entry(flight,'2R')
        lsk('6R');key('EXEC')
        arp_flight=os.getenv("ARP_CHECK") and os.getenv("UI_COMPLETE")
        if os.getenv('ARP_CHECK'):
            go("efb");click("Bag.open('OFP')")
            click("reviewOfficeNav()")
            assert "Dispatch · ARP SIM / OurAirports" in body()
            go("cdu");key("PAGE:RTE");key("NEXT")
            assert "OLBA" not in p.inner_text(".cdu-display")
            entry("DCT","2L");key("EXEC")
            assert "ROUTE DISCONTINUITY" in p.inner_text(".cdu-scratch")
            key("CLR");entry("OLBA","2R")
            assert "MOD" in p.inner_text(".cdu-title")
            key("EXEC")
            assert "ACT" in p.inner_text(".cdu-title")
            go("flight");click("Sim.enable()");click("useNavlog(true)")
            assert "SPHERICAL NAV" in body()
            for repeat in range(2):
                go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                assert 'ACT VIA MATCH' in p.inner_text('#flightMap')
                assert 'OLBA' in p.inner_text('#flightMap')
                go("cdu");key("PAGE:LEGS")
                assert "▶ OLBA" in p.inner_text(".cdu-display")
                key("PAGE:PROG")
                assert "NEXT OLBA" in p.inner_text(".cdu-display")
                go("sim")
                assert "OLBA" in p.locator('[data-watch="nd"]').text_content()
                if not repeat:
                    p.context.set_offline(True);p.reload()
                    p.locator("tr").filter(has_text=flight).locator('[onclick^="activate("]').first.tap()
            assert not errors,errors
            print("Manual ARP review, RTE MOD EXEC, LEGS PROG ND and offline passed")
            if not arp_flight:raise SystemExit(0)
            go("cdu")
        if os.getenv("TURN_ROUTE") or os.getenv("FLY_TURNS"):
            import json
            assert (dep,arr)==("OKKK","OJAI")
            # Synthetic geometry for the importer only. No operational fixes.
            fixes=[dict(ident="SYN"+str(j),distance=160,pos_lat=a,pos_long=b)
                   for j,(a,b) in enumerate([(30,45),(31.55,37.1),(31.65,36.6)] if os.getenv("DESC_PAIR") else [(30,45),(30,42),(31.5,39)],1)]
            plan=dict(origin=dict(icao_code=dep),destination=dict(icao_code=arr),navlog=dict(fix=fixes))
            go("efb");click("Bag.open('OFP')")
            p.locator("#navlogFile").set_input_files(dict(name="synthetic.json",mimeType="application/json",buffer=json.dumps(plan).encode()))
            p.locator("table").filter(has_text="SYN3").first.wait_for()
            go("cdu");key("PAGE:RTE");key("NEXT")
            for j,fix in enumerate(fixes,2):
                entry("DCT",str(j)+"L");entry(fix["ident"],str(j)+"R")
            key("EXEC")
            assert "ACT" in p.inner_text(".cdu-title")
            go("flight");click("Sim.enable()");click("useNavlog(true)")
            def check_path():
                assert "SPHERICAL NAV" in body(),body()[:450]
                go("cdu");key("PAGE:LEGS")
                legs=p.inner_text(".cdu-display")
                # Independent spherical law of cosines for internal legs.
                from math import radians,acos,sin,cos
                assert "▶ SYN1" in legs and "GEO NM" in legs,legs
                assert re.findall(r"SYN[0-9]",legs)==[x["ident"] for x in fixes]
                for prev,nxt in zip(fixes,fixes[1:]):
                    a,b=map(radians,[prev["pos_lat"],nxt["pos_lat"]])
                    dl=radians(prev["pos_long"]-nxt["pos_long"])
                    nm=3440.065*acos(sin(a)*sin(b)+cos(a)*cos(b)*cos(dl))
                    shown=float(re.search(nxt["ident"]+r"\s+([0-9.]+) NM",legs)[1])
                    assert abs(nm-shown)<.1,(shown,nm)
                return legs
            active=check_path()
            if not os.getenv("FLY_TURNS"):
                p.set_viewport_size(dict(width=780,height=360))
                p.context.set_offline(True)
                p.reload()
                p.locator("tr").filter(has_text=flight).locator('[onclick^="activate("]').first.tap()
                go("sim")
                assert check_path()==active and not errors,errors
                print("UI-only synthetic multi-turn route and offline LEGS passed")
                raise SystemExit(0)
        if os.getenv('SHORT_LEG'):
            import json
            for gap in [0,.1]:
                go("efb");click("Bag.open('OFP')")
                test=dict(origin=dict(icao_code=dep),destination=dict(icao_code=arr),
                          navlog=dict(fix=[dict(ident=dep,distance=0,pos_lat=29.22,pos_long=47.97),dict(ident="SYN1",distance=220,pos_lat=30,pos_long=44),
                                           dict(ident="SYN2",distance=gap,pos_lat=30.001,pos_long=43.998)]))
                upload=p.locator("#navlogFile")
                upload.set_input_files(dict(name="synthetic.json",mimeType="application/json",buffer=json.dumps(test).encode()))
                p.locator('table').filter(has_text='SYN2').first.wait_for()
                if gap:assert "220.1" in body()
                go('cdu');key("PAGE:RTE");key('NEXT')
                for i in [0,1,2]:
                    entry("DCT",str(i+2)+"L");entry("SYN"+str(i) if i else dep,str(i+2)+"R")
                key('EXEC')
                if not gap:
                    assert 'CHECK LEG DISTANCE' in body(),body()[:400]
                    key('CLR');lsk('1L')
                else:
                    assert 'ACT' in p.inner_text('.cdu-title')
                    key('PAGE:LEGS');key('NEXT')
                    assert "ORIGIN" in p.inner_text(".cdu-display") and '0.1 NM' in p.inner_text('.cdu-display'),p.inner_text('.cdu-display')
            go("flight");click("Sim.enable()")
            assert "الهندسة خارج حدود" in body() and not errors,body()[:450]
            print("UI-only synthetic duplicate rejected and short leg preserved")
            raise SystemExit(0)
        if os.getenv('ROUTE_CHECK') and not os.getenv('FLY_TURNS'):
            scratch=p.locator(".cdu-scratch")
            key('NEXT')
            labels=re.findall(r'TDX[0-9]+',docs['OFP'])
            assert len(labels)==4,labels
            for n,name in enumerate(labels,2):
                entry('DCT',str(n)+'L');entry(name,str(n)+'R')
            key('EXEC')
            assert 'ACT' in p.inner_text('.cdu-title')
            key('DEL');lsk('2R');key('EXEC')
            assert 'ROUTE DISCONTINUITY' in scratch.inner_text()
            key('CLR');lsk('1L')
            assert labels[0] in p.inner_text('.cdu-display')
            key('PREV')
            p.locator('#coLibrary summary').tap()
            p.fill('#companyId','TRAIN1')
            click('storeCompany()')
            entry('UNKNOWN','2L')
            assert 'NOT IN DATA BASE' in scratch.inner_text()
            key('CLR')
            for _ in 'UNKNOWN':key('CLR')
            entry('TRAIN1','2L')
            assert 'MOD' in p.inner_text('.cdu-title')
            lsk('6L')
            assert 'MOD' not in p.inner_text('.cdu-title')
            entry('TRAIN1','2L');key('EXEC')
            assert 'TRAIN1' in p.inner_text('.cdu-display')
            print('VIA TO, DEL, discontinuity, ERASE, company save, reject and recall passed')
        key('PAGE:DEP/ARR INDEX');lsk('1L');entry(rwy);key('EXEC')
        key('PAGE:DEP/ARR INDEX');lsk('2R')
        arr_rwy=read('OFP',r'Arrival\s+\w+ RWY (\w+)')
        entry(arr_rwy,'1R');key('EXEC')
        assert arr_rwy in p.locator('.cdu-display').inner_text()
        stage(4)
        go('efb')
        click("Bag.open('TO')")
        flap=10 if os.getenv('WEST') else 5
        for k,v in dict(rwyDes=rwy,rwyLen=length,cond='DRY',tow=tow,wdir=int(wind[:3]),wspd=int(wind[3:]),oat=20,qnh=1013,flaps=flap,packs='ON',aice='OFF',thrust='TO').items():
            field('efbSet',k,v)
        click('efbCalculate()')
        if os.getenv("WIND_CHECK"):
            side=re.search("FROM (LEFT|RIGHT)",wx[0])
            assert "Crosswind" in body() and (not side or side[0] in body().split('Crosswind')[1][:30])
            print("EFB matches WX side")
        ground_only=os.getenv('GROUND_ONLY')
        if ground_only:
            click('reviewSetup()')
        else:
            p.locator('summary').filter(has_text='مقارنة الرفارف').first.tap()
            click('compareOptions(this)')
            cards=p.locator('.labOptions article')
            assert cards.count()==36 and 'VR' in cards.first.inner_text()
            assert p.locator('[onclick="efbAcceptPerf()"]:visible').first.is_disabled()
            cards.first.scroll_into_view_if_needed()
            p.screenshot(path='/tmp/options26.png')
            click('compareOptions(this)')
            assert not cards.count()
            print('36 comparisons, approval disabled')
            click('requestClassroom()')
            report=body()
            speeds=re.search(r'V1 (\d+) · VR (\d+) · V2 (\d+)',report).groups()
            cg=read('LOAD',r'LAB TO %MAC / TRIM\s+([\d.]+)')
            trim=re.search(r'TRIM ([\d.]+)',report).group(1)
            assert float(trim)==float(read('LOAD',r'LAB TO %MAC / TRIM\s+[\d.]+ / ([\d.]+)'))
            assert 'NOT BOEING' in report and 'weight ceiling' in report
            print('Card',tow,speeds,trim)
            if field702:assert 'N1 98.4' in report
            if os.getenv('FIELD_SHOTS'):
                p.locator('.bag').screenshot(path='/tmp/field-efb.png')
            click('efbAcceptPerf()')
        go('cdu')
        key('PAGE:INDEX');lsk('6L')
        if os.getenv("WIND_CHECK"):
            assert 'GW NOW' in body()
        if field702:
            entry(tow,'1L')
            assert 'CHECK GW' in p.inner_text('.cdu-scratch')
            key('CLR')
            for _ in tow:key('CLR')
            entry('66979','1L')
            assert '55692' in p.inner_text('.cdu-display')
        if os.getenv('OFFICE_CI'):assert ci==os.environ['OFFICE_CI']
        if not os.getenv('OFFICE'):entry(tow,'1L')
        for j,v in enumerate([fl,zfw,reserve,ci],2):entry(v,'1R' if j==2 else str(j)+'L')
        if field702:assert all(n in p.inner_text('.cdu-display') for n in ['66979','66679','55692','11287'])
        if os.getenv('OFFICE_CI'):
            entry('30','5L');key('EXEC')
            assert 'CHECK ZFW / RSV / CI' in p.inner_text('.cdu-scratch')
            key('CLR');entry(ci,'5L')
        key('EXEC');lsk('6R')
        if not ground_only and not os.getenv("TOGA"):
            entry('1')
            assert 'CHECK EFB N1' in body()
            key('CLR');key('CLR');lsk('1L');lsk('1L')
            assert 'MOD N1' in body()
            key('EXEC')
            assert 'ACT N1' in body()
        lsk('6R')
        entry(flap)
        for j,v in enumerate([] if ground_only else speeds,1):entry(v,str(j)+'R')
        if not ground_only:
            assert 'CG □' in body()
            key('EXEC')
            assert 'ENTER CG FROM LOAD' in body()
            key('CLR');entry('1','3L')
            assert 'CHECK CG / LOAD' in body()
            p.screenshot(path='/tmp/cg-rejected.png')
            key('CLR');key('CLR');entry(cg,'3L')
            assert 'CG '+cg+'% / '+format(float(trim),'.1f') in body()
            print('Missing, wrong and correct CG passed',cg)
        key('EXEC')
        if field702:
            key("NEXT")
            screen=p.inner_text('.cdu-display')
            assert '121T' in screen and 'EFB LINKED' in screen,screen
        stage(5)
        if field702:
            assert speeds==('153','154','168') and float(cg)==24.93 and float(trim)==5
            print('VAW702 Before Start passed')
            if not os.getenv("UI_TAXI"):raise SystemExit(0)
        dynamic_ground = os.getenv("DYNAMIC_GROUND")
        def exchange(index,reply):
            go("sim")
            box=p.locator("#radioBox")
            print("Channel",box.inner_text()[:180])
            frequency=re.search(r'COM1 (\d{3}\.\d{3}) MHz',box.inner_text())[1]
            go("cockpit")
            field("pedSet","com1Standby",frequency)
            click("pedSet('swap1')")
            go("sim")
            click("Sim.readback()")
            if index==3 and os.getenv('GEO_DEP'):
                clearance=box.locator('div[dir=ltr]').filter(has_text='intercept SIM DCT').first.inner_text()
                print('Tower geographic',clearance)
                p.fill('#reply',reply+", "+flight)
                click('Sim.readback()')
                assert '3/10' in box.inner_text()
                reply=clearance.split(', ',1)[1]
            if index==6:
                assigned=re.search(r'Descend to (\d+)',box.inner_text())[1]
                reply="Descend to "+assigned+" feet"
            if index==0:
                code=re.search(r'SQUAWK (\d{4})',box.inner_text())[1]
                go("cockpit")
                field("pedSet","squawk",code)
                go("sim")
                reply+=" squawk "+code
            p.fill("#reply",reply+", "+flight)
            click("Sim.readback()")
            assert str(index+1)+"/10" in box.inner_text(),box.inner_text()
            if index==6:return assigned
        if dynamic_ground:
            go("flight")
            if not arp_flight and not os.getenv("FLY_TURNS"):click("Sim.enable()")
            exchange(0,"Cleared to "+arr)
        go('cockpit')
        ov('apuSelector','apuSelector')
        click('pulse(4)')
        ov('apuGen','gpu','apuBleed','isolation','LF','RF')
        for k in ("doors position beacon crew remove clear" if dynamic_ground else "doors position beacon crew permit remove clear").split():click(f"rampAct('{k}')")
        stage(6)
        if dynamic_ground:exchange(1,"Start approved")
        go('cockpit')
        for i in (2,1):
            ov(f'eng{i}')
            assert 'ENGAGEMENT' in p.locator('.coach').first.inner_text()
            click(f'startLever({i})')
            assert f'ENG {i} START LEVER · CUTOFF' in body()
            click('runClock()')
            motor=p.locator('.motor:visible').filter(has_text=f'ENG {i} ·').first
            motor.get_by_text('27.0',exact=True).wait_for(timeout=8000)
            click('runClock()')
            assert 'MOTORING' in motor.inner_text() and f'ENG {i} START LEVER · CUTOFF' in body()
            assert f'START LEVER {i}' in p.locator('.coach').first.inner_text()
            motor.screenshot(path=f'/tmp/start{i}.png')
            click(f'startLever({i})')
            assert 'IGN ON' in motor.inner_text()
            click('runClock()')
            motor.get_by_text(f'ENG {i} · STABILIZING').wait_for(timeout=7500)
            assert 'CUTOUT' in motor.inner_text()
            p.get_by_text(f'ENG {i} · RUN',exact=True).first.wait_for(timeout=4500)
            click('runClock()')
            ov(f'gen{i}')
            print('Mobile start',i,'RUN')
        if dynamic_ground:
            ov("bleed1","bleed2","hydEngA","hydEngB","packL","packR")
            field("overheadSelect","fltAlt",int(fl)*100)
            field("overheadSelect","landAlt",land)
        stage(7)
        if dynamic_ground:
            exchange(2,"Taxi via Alpha hold short runway "+rwy)
            assert "Taxi via Alpha" in p.inner_text("#radioBox")
            assert "PARK BRAKE SET" in p.inner_text("[data-ready]")
            print("UI-only dynamic flight reached acknowledged taxi clearance")
            if os.getenv("UI_TAXI"):
                go("cockpit")
                field("pedSet","xpdr","ALT ON")
                click("tqSet('parkingBrake')")
                go("sim")
                p.locator(".axisDeck select").select_option(str(flap))
                if os.getenv("WIND_CHECK"):
                    assert wx[0] in p.inner_text("#telemetry"),p.inner_text("#telemetry")
                if field702:
                    p.locator("#clock").tap()
                    assert "▶" in p.inner_text("#telemetry")
                    go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                    p.locator('#flightMap button').first.tap()
                    status=p.locator('[data-flight-status]')
                    before=status.inner_text()
                    assert 'NO GEO POSITION' in before and 'GS 0.0 KT' in before,before
                    status.filter(has_text=before).wait_for(state='hidden',timeout=5000)
                    assert 'scale(1.4)' in p.locator('#flightMap svg > g').get_attribute('transform')
                    print("Map clock live with zoom retained",before,status.inner_text())
                    go("sim");p.locator("#clock").tap()
                thrust=p.locator("[data-axis=both]")
                clock=p.locator("#clock")
                if os.getenv("LONG_ALPHA"):
                    from alpha_ui import taxi_alpha
                    taxi_alpha(p,click,go)
                else:
                    thrust.press("Home")
                    for _ in range(8):thrust.press("ArrowUp")
                    assert thrust.input_value()=="8"
                    p.select_option("#rate","2")
                    clock=p.locator("#clock")
                    clock.tap()
                    if os.getenv("MULTI_TAXI"):
                        cdp=p.context.new_cdp_session(p)
                        p.locator(".axisDeck").scroll_into_view_if_needed()
                        sliders=[p.locator("[data-axis="+k+"]") for k in ("both","tiller","toeL")]
                        boxes=[x.bounding_box() for x in sliders]
                        def gesture(kind,values):
                            points=[dict(id=i+1,x=b["x"]+8+(b["width"]-16)*v,y=b["y"]+b["height"]/2)
                                    for i,(b,v) in enumerate(zip(boxes,values))]
                            cdp.send("Input.dispatchTouchEvent",dict(type="touch"+kind,touchPoints=points))
                        for n in range(1,4):gesture("Start",[.08,.5,0][:n])
                        gesture("Move",[.09,.54,.20])
                        p.wait_for_timeout(240)
                        inputs=[int(x.input_value()) for x in sliders]
                        print("Three touches",inputs)
                        assert 7<=inputs[0]<=11 and 4<=inputs[1]<=12 and 18<=inputs[2]<=22
                        gesture("Move",[.08,.5,0])
                        gesture("End",[])
                        assert sliders[1].input_value()=="0" and sliders[2].input_value()=="0"
                        thrust.press("Home")
                        for _ in range(8):thrust.press("ArrowUp")

                        if os.getenv("RETRY_CHECK"):
                            p.locator("#groundMap div").filter(has_text=re.compile(r"GS [45]\.")).wait_for(timeout=30000)
                            boxes=[x.bounding_box() for x in sliders]
                            gesture("Start",[.04,.95])
                            p.locator("#groundMap").filter(has_text="OFF ALPHA").wait_for(timeout=18000)
                            gesture("End",[])
                            assert "CLEARANCE CANCELLED" in p.inner_text(".clearance31")
                            assert "GS 0.0 KT" in p.inner_text("#groundMap")
                            print("Corridor exit",p.inner_text("#groundMap")[:170])
                            click("retryTaxi()")
                            assert p.locator("#retryTaxi").count()
                            thrust.press("Home")
                            click("retryTaxi()")
                            assert p.locator("#retryTaxi").count()
                            p.locator(".axisDeck button[onclick*=parkingBrake]").tap()
                            click("retryTaxi()")
                            assert not p.locator("#retryTaxi").count()
                            assert "PARK SET" in p.inner_text(".axisDeck")
                            assert "2/10" in p.inner_text("#radioBox") and "185 m TO LIMIT" in p.inner_text("#groundMap")
                            clock.tap()
                            assert "Ⅱ" in p.inner_text("#telemetry")
                            exchange(2,"Taxi via Alpha hold short runway "+rwy)
                            assert "PARK SET" in p.inner_text(".axisDeck")
                            assert p.locator("#radioBox details").text_content().count("Taxi via Alpha")>=2
                            p.locator(".axisDeck button[onclick*=parkingBrake]").tap()
                            thrust.press("Home")
                            for _ in range(8):thrust.press("ArrowUp")
                            clock.tap()
                            p.locator(".axisDeck").scroll_into_view_if_needed()
                            print("Fresh taxi clearance after protected restart")
                        if os.getenv("TURN_CHECK"):
                            p.locator("#groundMap div").filter(has_text=re.compile(r"GS [45]\.")).wait_for(timeout=30000)
                            boxes=[x.bounding_box() for x in sliders]
                            live=p.locator("[data-taxi-live]")
                            for n in range(1,4):gesture("Start",[.08,.5,0][:n])
                            gesture("Move",[.08,.61,0])
                            p.wait_for_timeout(850)
                            right=live.inner_text()
                            print("Turn",right)
                            assert "° RIGHT" in right and "10 KT" in right
                            gesture("Move",[.08,.41,.18])
                            p.wait_for_timeout(720)
                            left=live.inner_text()
                            print("Recovery",left)
                            assert "BRAKES L 0%" not in left and "R 0%" in left
                            gesture("Move",[.08,.5,0])
                            gesture("End",[])
                            assert sliders[1].input_value()=="0" and sliders[2].input_value()=="0"
                            thrust.press("Home")
                            for _ in range(8):thrust.press("ArrowUp")
                            p.wait_for_timeout(400)
                            assert "20 KT" in live.inner_text()
                            assert float(re.search(r"Δ ([0-9.]+)",live.inner_text())[1])<=3,live.inner_text()
                            # Apply fine steering through the visible range. Neutral input
                            # alone does not align the aircraft for the departure roll.
                            for attempt in range(16):
                                angle,side=re.search(r"Δ ([0-9.]+)° (LEFT|RIGHT|CENTER)",live.inner_text()).groups()
                                if float(angle)<=.1:break
                                direction=1 if side=="LEFT" else -1
                                boxes=[x.bounding_box() for x in sliders]
                                gesture("Start",[.08,.5])
                                gesture("Move",[.08,.5+direction*.025])
                                p.wait_for_timeout(min(450,int(float(angle)*600)))
                                gesture("End",[])
                                p.wait_for_timeout(180)
                            assert float(angle)<=.1,live.inner_text()
                            print("Recentered",live.inner_text())
                    p.locator("#groundMap div").filter(has_text=re.compile(r"^[56]\d m TO LIMIT")).wait_for(timeout=40000)
                    clock.tap()
                    thrust.press("Home")
                    p.locator("[data-axis=toes]").press("End")
                    clock.tap()
                    p.locator("#groundMap div").filter(has_text="GS 0.0 KT").wait_for(timeout=9000)
                print("Stopped",p.inner_text("#groundMap")[:125])
                stage(8)
                go("sim")
                assert "Tower" in p.inner_text("#radioBox")
                print("UI-only dynamic taxi to Tower passed")
                if os.getenv("UI_CLIMB"):
                    if os.getenv("STEP_CLIMB"):
                        if os.getenv("ENERGY"):
                            print("Energy",fl,p.locator("[onclick*=ENERGY]").first.inner_text())
                            click("Sim.control('ENERGY')")
                        p.fill('#initialSIM',initial)
                        if os.getenv('CUE_REVIEW') and not os.getenv('ENERGY'):
                            p.locator('summary').filter(has_text='توقفات الصعود').tap()
                            p.fill('#reduceSIM','700')
                            p.fill('#accelSIM','1300')
                        if os.getenv('GEO_DEP'):p.locator('#geoDeparture').check()
                        click("Sim.control('STEP CLIMB')")
                    exchange(3,"Runway "+rwy+" cleared for takeoff"+(" climb to "+initial if os.getenv("STEP_CLIMB") else ""))
                    p.locator("[data-axis=toes]").press("Home")
                    go("cockpit")
                    for _ in range(40):
                        pos=float(re.search(r'ACT ([0-9.]+) · FMC',body())[1])
                        if pos==float(trim):break
                        click('trimMove(1)' if pos<float(trim) else 'trimMove(-1)')
                    assert "MATCH" in p.inner_text("#labTrim")
                    if os.getenv("LONG_ALPHA"):click("mcpSet('fdL')")
                    field("mcpSet","altitude",initial)
                    field("mcpSet","ias",speeds[-1])
                    go("sim")
                    click("Company.send('cabin')")
                    p.fill('#companyReply',flight+' PAX '+read('LOAD',r'Passengers\s+(\d+)'))
                    click('Company.reply()')
                    go("mission")
                    for j in range(2):p.locator(".review").nth(j).tap()
                    go("sim")
                    print("Readiness",p.inner_text("[data-ready]"))
                    telemetry=p.locator("#telemetry")
                    def run(rate):
                        p.select_option("#rate",str(rate))
                        before=re.search(r"Ⅱ (\d+:\d+:\d+)",telemetry.inner_text())[1]
                        clock.tap()
                        # A short accelerated segment may auto-pause before Playwright polls.
                        # Accept only visible motion or a changed simulation time.
                        started=re.compile(r"▶|Ⅱ (?!"+re.escape(before)+r")\d+:\d+:\d+")
                        telemetry.filter(has_text=started).wait_for(timeout=5000)
                    def stopped():
                        telemetry.filter(has_text="Ⅱ").wait_for(timeout=45000)
                        if os.getenv("UI_SHOTS"):
                            p.locator(".watch").first.screenshot(path=os.path.join(os.environ["UI_SHOTS"],f"flight-{len(os.listdir(os.environ['UI_SHOTS'])):02}.png"))
                        print(telemetry.inner_text()[:190])
                    if os.getenv("TOGA"):
                        if os.getenv('ROLL_FLOW'):click("Sim.control('ROLL FLOW')")
                        click("Sim.control('TO/GA')")
                        assert "A/T ARM" in body()
                        click("Sim.control('A/T')")
                        click("Sim.control('TO/GA')")
                        assert "CDU N1 LIMIT" in body(),body()[:450]
                        go("cdu")
                        key("PAGE:N1 LIMIT")
                        lsk("1L");lsk("1L");key("EXEC")
                        assert "ACT N1" in p.inner_text(".cdu-display"),body()[:550]
                        go("sim")
                        click("Sim.control('TO/GA')")
                        assert "SIM N1" in telemetry.inner_text()
                    else:thrust.press("End")
                    run(2)
                    if os.getenv("ROLL_RETRY"):
                        # Deliberately omit rotation in this isolated simulator run.
                        telemetry.filter(has_text="Ⅱ").wait_for(timeout=90000)
                        print("Roll stop",telemetry.inner_text()[:300])
                        assert "SIM RUNWAY LIMIT" in body(),body()[:800]
                        assert "CLEARANCE CANCELLED" in p.inner_text(".clearance31")
                        assert p.locator("#retryTaxi").count()
                        if os.getenv("OFFLINE_ROLL"):
                            def active_legs():
                                go("cdu")
                                key("PAGE:LEGS")
                                screen=p.inner_text(".cdu-display")
                                assert "LEGS" in screen and len(screen)>40,screen
                                go("sim")
                                return screen
                            before=active_legs()
                            p.wait_for_function("!!navigator.serviceWorker.controller",timeout=30000)
                            print("Worker controlling flight before offline reload")
                            history=p.locator("#radioBox details").text_content()
                            p.context.set_offline(True)
                            p.reload()
                            p.locator("tr").filter(has_text=flight).locator('[onclick^="activate("]').first.tap()
                            assert active_legs()==before
                            assert "CLEARANCE CANCELLED" in p.inner_text(".clearance31")
                            assert p.locator("#radioBox details").text_content()==history
                            assert "SIM RUNWAY LIMIT" in body()
                            assert "Ⅱ" in telemetry.inner_text()
                            print("Offline runway stop, CDU LEGS and clearance history restored")
                        thrust.press("Home")
                        p.locator(".axisDeck button[onclick*=parkingBrake]").tap()
                        click("retryTaxi()")
                        assert "PARK SET" in p.inner_text(".axisDeck")
                        assert "2/10" in p.inner_text("#radioBox")
                        assert "185 m TO LIMIT" in p.inner_text("#groundMap")
                        clock.tap()
                        assert "Ⅱ" in telemetry.inner_text()
                        exchange(2,"Taxi via Alpha hold short runway "+rwy)
                        assert "PARK SET" in p.inner_text(".axisDeck")
                        assert "Taxi via Alpha" in p.inner_text(".clearance31")
                        assert not errors,errors
                        if profile:
                            history=p.locator("#radioBox details").text_content()
                            b.close()
                            b,p=browser_session()
                            p.bring_to_front()
                            p.set_default_timeout(12000)
                            p.context.set_offline(True)
                            p.goto(url)
                            p.locator("tr").filter(has_text=flight).locator('[onclick^="activate("]').first.tap()
                            assert active_legs()==before
                            assert p.locator("#radioBox details").text_content()==history
                            assert "Taxi via Alpha" in p.inner_text(".clearance31")
                            assert "PARK SET" in p.inner_text(".axisDeck")
                            assert "185 m TO LIMIT" in p.inner_text("#groundMap")
                            assert not errors,errors
                            print("Offline Chromium process restart after Ground renewal passed")
                        print("Runway limit, cancelled Tower, protected restart and Ground renewal passed")
                        raise SystemExit(0)
                    pitch=p.get_by_label("YOKE INPUT",exact=True)
                    pitch.scroll_into_view_if_needed()
                    box=pitch.bounding_box()
                    import time
                    deadline=time.monotonic()+40
                    while float(re.search(r"IAS ([\d.]+)",telemetry.inner_text())[1])<int(speeds[1]):
                        assert time.monotonic()<deadline
                        assert "▶" in telemetry.inner_text(),telemetry.inner_text()
                        if os.getenv("TOGA") and 125<float(re.search(r"IAS ([\d.]+)",telemetry.inner_text())[1])<138:
                            print("Roll check",telemetry.inner_text()[:350])
                            assert "SIM THR HLD" in telemetry.inner_text() and "100.0/100.0%" in telemetry.inner_text()
                        p.wait_for_timeout(80)
                    p.mouse.move(box["x"]+box["width"]*.76,box["y"]+box["height"]/2)
                    p.mouse.down()
                    try:stopped()
                    finally:p.mouse.up()
                    assert "AIR" in telemetry.inner_text()
                    if os.getenv("TOGA"):
                        print("Departure",telemetry.inner_text()[:540])
                        assert "80 KNOTS · V1 · ROTATE · V2" in telemetry.inner_text()
                    stage(9)
                    go("sim")
                    if os.getenv("LONG_ALPHA"):
                        print("Guide",p.inner_text("[data-climb]"))
                        assert "POSITIVE RATE" in p.inner_text("[data-climb]")
                    click("Crew.selectGear('UP')")
                    go("cockpit")
                    if not os.getenv("STEP_CLIMB"):field("mcpSet","altitude",int(fl)*100)
                    field("mcpSet","ias",250)
                    if not os.getenv("STEP_CLIMB"):exchange(4,"Climb to FL"+fl)
                    go("sim")
                    for mode in (["CMD","LNAV","VNAV"] if os.getenv("TOGA") else ["CMD","A/T","LNAV","VNAV"]):
                        click("Sim.control('"+mode+"')")
                    if os.getenv('CUE_REVIEW'):
                        for label in ['THR REVIEW','ACCEL REVIEW']:
                            run(8)
                            stopped()
                            guide=p.inner_text('[data-climb]')
                            print('Climb cue',guide)
                            assert label in guide and 'GEAR UP' in guide,guide
                        for value in ['2','1','0']:
                            p.locator('.axisDeck select').select_option(value)
                            run(1)
                            p.get_by_text(re.compile('FLAPS ACT '+value+r'\.0')).first.wait_for(timeout=5000)
                            clock.tap()
                            print('Actual flap verified',value)
                    else:p.locator(".axisDeck select").select_option("0")
                    if os.getenv("STEP_CLIMB"):
                        assert 'INITIAL ONLY' in telemetry.inner_text()
                        run(64)
                        stopped()
                        assert "CONTACT DEPARTURE" in telemetry.inner_text(),telemetry.inner_text()
                        print('Initial level',telemetry.inner_text()[:440])
                        exchange(4,"Climb to FL"+fl)
                        assert "MCP "+initial+" FT" in telemetry.inner_text()
                        go("cockpit")
                        field("mcpSet","altitude",int(fl)*100)
                        go("sim")
                        if "ALT INTV" in telemetry.inner_text():click("Sim.control('ALT INTV')")
                        elif "ALT HOLD" in telemetry.inner_text():click("Sim.control('VNAV')")
                    run(256)
                    stopped()
                    stage(10)
                    go("sim")
                    assert "Center" in p.inner_text("#radioBox")
                    if os.getenv("ENERGY"):print('Level plan',p.inner_text('[data-econ]'))
                    print("Dynamic climb to Center passed")
                    if os.getenv("CLIMB_EXPORT"):
                        assert os.getenv("FORCE_LAB") and not errors
                        with p.expect_download(timeout=30000) as dl:click("FDR.save()")
                        dl.value.save_as(os.environ["CLIMB_EXPORT"]+".fdr.json")
                        go("io")
                        with p.expect_download() as dl:click("exportAll()")
                        dl.value.save_as(os.environ["CLIMB_EXPORT"])
                        raise SystemExit(0)
                    if os.getenv("UI_COMPLETE"):
                        def mcp(k,v):
                            go("cockpit")
                            field("mcpSet",k,v)
                            go("sim")
                        def advance(rate):
                            run(rate)
                            stopped()
                        exchange(5,"Maintain FL"+fl)
                        if arp_flight or os.getenv("FLY_TURNS"):
                            def compare_nav():
                                nd=p.locator('[data-watch="nd"]').text_content()
                                print("ND",nd[:230])
                                go("cdu");key("PAGE:PROG")
                                prog=p.inner_text(".cdu-display")
                                print("PROG",prog)
                                name=re.search(r"NEXT (SYN[123]|OJAI|OLBA|HECA)",prog)[1]
                                key("PAGE:LEGS")
                                assert "▶ "+name in p.inner_text(".cdu-display")
                                distance=re.search(r"NEXT "+name+r"\s+([0-9.]+) SIM NM",prog)[1]
                                assert name+" "+distance+" NM" in nd and "GEO SIM" in nd
                                go("sim")
                                return name
                            first=compare_nav()
                            if os.getenv("DIRECT_CHECK"):
                                assert first=="SYN1"
                                for action in ("ERASE","EXEC"):
                                    go("cdu");key("PAGE:LEGS");lsk("2L");lsk("1L")
                                    go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                                    status=p.locator("[data-flight-status]")
                                    line=p.locator("[data-direct]")
                                    print("Before",action,status.inner_text())
                                    assert "MOD DIRECT SYN2" in status.inner_text() and "NEXT SYN1" in status.inner_text()
                                    assert line.get_attribute("points") and line.get_attribute("stroke-dasharray")=="5 5"
                                    go("cdu");key("PAGE:LEGS")
                                    if action=="ERASE":lsk("6L")
                                    else:key("EXEC")
                                    go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                                    print("After",action,status.inner_text())
                                    assert "MOD DIRECT" not in status.inner_text()
                                    if action=="ERASE":assert not line.get_attribute("points")
                                    else:assert "ACT DIRECT SYN2" in status.inner_text() and line.get_attribute("stroke-dasharray")=="none"
                                    go("sim")
                                    assert compare_nav()==("SYN1" if action=="ERASE" else "SYN2")
                            if arp_flight:distance_before=re.search(r"OLBA ([0-9.]+) NM",p.locator('[data-watch="nd"]').text_content())[1]
                            if os.getenv("CROSS_CHECK"):
                                go("cdu");key("PAGE:LEGS")
                                assert first=="SYN1"
                                restriction="250/FL"+str(int(fl)-10)+"A"
                                entry(restriction,"2R")
                                assert "MOD" in p.inner_text(".cdu-title")
                                key("EXEC")
                                assert restriction in p.inner_text(".cdu-display")
                                go("sim")
                        if arp_flight and os.getenv("MAP_TURN"):
                            go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                            live=p.locator('[data-flight-status]')
                            assert 'NEXT OLBA '+distance_before+' NM' in live.inner_text(),live.inner_text()
                            go("sim")
                            run(64)
                            go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                            plane=p.locator('[data-aircraft]')
                            group=p.locator('#flightMap svg > g')
                            nose=p.locator('[data-nose]')
                            p.locator('#flightMap button').first.tap()
                            p.locator('[data-follow]').tap()
                            start_pos=plane.get_attribute('transform')
                            start_heading=nose.get_attribute('transform')
                            start_view=group.get_attribute('transform')
                            print('Map before',live.inner_text(),start_pos,start_heading)
                            assert 'NEXT OLBA' in live.inner_text()
                            live.filter(has_text='NEXT HECA').wait_for(timeout=45000)
                            p.wait_for_timeout(1700)
                            print('Map after',live.inner_text(),plane.get_attribute('transform'),nose.get_attribute('transform'))
                            assert start_pos!=plane.get_attribute('transform')
                            assert start_heading!=nose.get_attribute('transform')
                            view=group.get_attribute('transform')
                            assert start_view!=view and 'scale(1.4)' in view
                            assert 'XTK' in live.inner_text() and 'ROUTE LEFT' in live.inner_text()
                            p.locator('[data-follow]').tap()
                            p.locator('[data-center]').tap()
                            assert not errors,errors
                            go('sim');stopped()
                        else:
                            advance(256 if os.getenv("GA_TURNS") or os.getenv("CROSS_CHECK") else 1024)
                        if arp_flight or os.getenv("FLY_TURNS"):
                            passed=re.findall(r"SIM (?:FLY BY|FIX) (SYN[0-9]|OLBA)",p.locator("#app").text_content())
                            print("Sequenced",passed)
                            assert passed==(["OLBA"] if arp_flight else [] if os.getenv("DIRECT_CHECK") else ["SYN1"] if os.getenv("DESC_PAIR") else ["SYN1","SYN2","SYN3"]),passed
                            if arp_flight:
                                line=p.locator("#app li").filter(has_text="OLBA · XTK").text_content()
                                print(line)
                                assert first=="OLBA" and " NM · LEAD " in line
                                assert float(re.search(r"XTK ([0-9.]+)",line)[1])<=3
                            if os.getenv("CROSS_CHECK"):
                                report=p.locator("#app li").filter(has_text="SIM CROSS SYN2")
                                assert report.count()==1
                                line=report.text_content()
                                print(line)
                                assert 'XTK' in line and 'قيد LEGS' in p.locator('.reviewSim').first.text_content()
                                height,speed=map(int,re.search(r"(\d+) FT (\d+) KT",line).groups())
                                assert height>=(int(fl)-10)*100 and speed<=250,line
                            assert compare_nav()==("SYN2" if os.getenv("DESC_PAIR") else arr)
                        go("mission")
                        fuel=p.locator("#app input[type=number]")
                        fuel.fill(read("FUEL",r"Est\. landing\s+(\d+)"))
                        fuel.blur()
                        if os.getenv("ENERGY"):
                            go("sim")
                            print('Cruise actual',telemetry.inner_text()[:530])
                            assert p.locator('[data-econ]').count()
                            go('mission')
                        stage(11)
                        descent=exchange(6,None)
                        if os.getenv("DESC_PAIR"):
                            go("cdu");key("PAGE:LEGS")
                            print("DESC LEGS",p.inner_text(".cdu-display"))
                            entry("250/FL150A","1R")
                            entry("230/FL100A","2R")
                            key("EXEC")
                            assert all(x in p.inner_text(".cdu-display") for x in ["250/FL150A","230/FL100A"])
                            print("Limits",p.inner_text(".cdu-display"))
                            go("sim")
                        if os.getenv("PAIR_DRAG"):
                            go("cockpit");field("tqSet","speedBrake","FLIGHT DETENT")
                        mcp("altitude",descent)
                        click("Sim.control('VNAV')")
                        if os.getenv("DESC_PAIR"):
                            print("Gates telemetry",telemetry.inner_text()[:900])
                            if os.getenv('GEO_EXPORT'):
                                go('io')
                                with p.expect_download() as d:click('exportAll()')
                                d.value.save_as(os.environ['KEEP_PACKAGE']+'.des.json')
                                go('sim')
                            gates=p.locator("[data-gates]").inner_text()
                            print("Preview",gates)
                            assert "SYN2" in gates and "SYN3" in gates
                        if os.getenv("MAP_DESCENT"):
                            run(64)
                            go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                            live=p.locator('[data-flight-status]')
                            follow=p.locator('[data-follow]')
                            follow.tap()
                            svg=p.locator('#flightMap svg')
                            svg.scroll_into_view_if_needed()
                            rect=svg.bounding_box()
                            cdp=p.context.new_cdp_session(p)
                            for kind,dx in [('Start',0),('Move',32),('Move',50),('End',0)]:
                                touches=[] if kind=='End' else [dict(id=1,x=rect['x']+rect['width']/2+dx,y=rect['y']+rect['height']/2)]
                                cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=touches))
                            assert follow.get_attribute('aria-pressed')=='false'
                            p.locator('[data-center]').tap()
                            follow.tap()
                            for fix in ('SYN2','SYN3',arr):
                                live.filter(has_text='NEXT '+fix+' ').wait_for(timeout=22000)
                                print("Descent map",live.inner_text())
                                offset=p.locator('[data-nose]').evaluate("""e=>{
                                    const m=e.getScreenCTM(),r=e.ownerSVGElement.getBoundingClientRect();
                                    return Math.hypot(m.e-r.x-r.width/2,m.f-r.y-r.height/2);
                                }""")
                                assert offset<2,offset
                                print('Centered px',offset)
                            go("sim");stopped()
                        else:
                            advance(256)
                        if os.getenv("DESC_PAIR"):
                            reports=p.locator("#app li").filter(has_text="SIM CROSS").all_text_contents()
                            print("Crossings",reports)
                            assert len(reports)==2
                            for line,fix,cap in zip(reports,["SYN2","SYN3"],[250,230]):
                                assert fix in line and "IN ALT" in line and f"MAX {cap} KT" in line and "OVER" not in line,line
                        if os.getenv('PAIR_DRAG'):
                            go('cockpit')
                            field('tqSet','speedBrake','DOWN')
                            go('sim')
                        stage(12)
                        exchange(7,"Expect approach at "+arr)
                        approach=p.locator('[data-arrival-speed]')
                        print('Arrival',approach.inner_text())
                        mcp("ias",int(re.search(r"VAPP (\d+)",approach.inner_text())[1]))
                        run(8)
                        telemetry.filter(has_text=re.compile(r'IAS 1[456]\d\.')).wait_for(timeout=30000)
                        clock.tap()
                        click("Crew.selectGear('DOWN')")
                        for pos in [1,2,5,10,15,25,30]:
                            assert 'MARGIN OK' in approach.inner_text(),approach.inner_text()
                            p.locator('.axisDeck select').select_option(str(pos))
                            run(4)
                            approach.filter(has_text=f'FLAPS ACT {pos}.0').wait_for()
                            clock.tap()
                        go("cockpit")
                        field("tqSet","speedBrake","ARMED")
                        go("sim")
                        advance(256)
                        if arp_flight or os.getenv("FLY_TURNS"):
                            assert "SIM FINAL" in p.locator('[data-watch="nd"]').text_content()
                        stage(13)
                        landing=read("OFP",r"Arrival\s+\w+ RWY (\w+)")
                        exchange(8,"Cleared to land runway "+landing)
                        mcp("altitude",0)
                        click("Sim.control('VNAV')")
                        if os.getenv("GA_TURNS"):
                            run(16)
                            telemetry.filter(has_text=re.compile(r" · 4[0-4]\d\d FT · -")).wait_for(timeout=18000)
                            clock.tap()
                            mcp("altitude",descent)
                            click("Sim.goAround()")
                            assert "GA OUTBOUND" in telemetry.inner_text()
                            assert "SIM GA" in p.locator('[data-watch="nd"]').text_content()
                            assert "cleared to land" not in p.inner_text(".clearance31").lower()
                            exchange(7,f"Going around runway {landing}, maintain {descent}, expect approach at {arr}")
                            from ga74 import configure
                            positions=[]
                            def observe_leg(state):
                                if not os.getenv("MAP_GA"):return
                                go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                                live=p.locator('[data-flight-status]')
                                if not positions:
                                    p.locator('#flightMap button').first.tap()
                                    p.locator('[data-follow]').tap()
                                live.filter(has_text=state).wait_for(timeout=35000)
                                row=live.inner_text()
                                print("GA map",row)
                                assert "XTK" in row and "NaN" not in row
                                if "GA " in state:assert "DEST ARP" in row and "NEXT" not in row
                                assert "scale(1.4)" in p.locator('#flightMap svg > g').get_attribute('transform')
                                positions.append(p.locator("[data-aircraft]").get_attribute("transform"))
                                go("sim")
                            observe_leg("SIM GA OUTBOUND")
                            configure(p,click,advance)
                            observe_leg("SIM GA INBOUND")
                            advance(256)
                            observe_leg("SIM FINAL")
                            if positions:assert len(set(positions))==3
                            assert "SIM FINAL" in p.locator('[data-watch="nd"]').text_content()
                            stage(13)
                            exchange(8,"Cleared to land runway "+landing)
                            print("GA reacquired final and new landing clearance")
                            mcp("altitude",0)
                            click("Sim.control('VNAV')")
                        if os.getenv("AUTO_ROLL"):
                            click("Sim.control('PEDALS OFF')")
                            click("Sim.control('AUTO STOP')")
                            assert 'AB ARM' in telemetry.inner_text()
                            click("Sim.control('REV PAIR')")
                            assert 'REV OFF' in telemetry.inner_text() and 'TOUCHDOWN REQUIRED' in body()
                            click("Sim.control('SIM FLARE')")
                            assert "FLARE ARMED" in telemetry.inner_text()
                        advance(16)
                        if not os.getenv("AUTO_ROLL"):
                            print("Handoff",telemetry.inner_text()[:320])
                            assert p.locator('[data-handoff]').count()
                            click("Sim.control('SIM FLARE')")
                            advance(4)
                        assert "GROUND" in telemetry.inner_text()
                        thrust.press("Home")
                        if os.getenv("AUTO_ROLL"):
                            click("Sim.control('REV PAIR')")
                            assert 'REV ON' in telemetry.inner_text()
                            run(8)
                            telemetry.filter(has_text="SB UP").wait_for()
                            assert 'AB ON' in telemetry.inner_text()
                            stopped()
                            assert 'AB OFF' in telemetry.inner_text() and 'REV OFF' in telemetry.inner_text()
                            print('Automatic rollout',p.locator('[data-landing]').first.inner_text())
                        go("cockpit")
                        field("tqSet","speedBrake","DOWN")
                        field("tqSet","flaps",0)
                        go("sim")
                        p.locator("[data-axis=toes]").press("End")
                        if os.getenv("AUTO_ROLL"):
                            run(4)
                            p.wait_for_timeout(3300)
                            clock.tap()
                        else:
                            advance(8)
                        if os.getenv("MAP_GA"):
                            go("efb");click("Bag.open('OFP')");click("Ops.flightMap()")
                            row=p.locator('[data-flight-status]').inner_text()
                            print("Stopped map",row)
                            assert 'LAST AIR POS' in row and 'NEXT' not in row and 'TRK' not in row
                            assert p.locator('[data-aircraft]').get_attribute('visibility')=='hidden'
                            assert p.locator('[data-follow]').is_disabled()
                            go("sim")
                        if os.getenv('FORCE_LAB') and os.getenv('TRANSFER_ALL'):
                            import json
                            with p.expect_download(timeout=30000) as dl:click('FDR.save()')
                            if os.getenv('KEEP_PACKAGE'):dl.value.save_as(os.environ['KEEP_PACKAGE']+'.fdr.json')
                            rec=json.loads(dl.value.path().read_bytes())
                            ticks=[r for seg in rec['parts'] for r in seg['rows']]
                            assert any(r['event']=='LIFTOFF' and r['forces']['normal']>0 for r in ticks)
                            hit,=[r for r in ticks if r['event']=='CONTACT']
                            assert hit['aoaDeg'] is not None
                            print('Flight recorder',len(ticks),hit['impactFpm'],hit['fuel'])
                        stage(14)
                        from taxi_in36 import arrive
                        arrive(p,lambda message:exchange(8,message),run,landing)
                        exchange(9,"Parking approved at "+arr)
                        go("cockpit")
                        click("tqSet('parkingBrake')")
                        for n in [1,2]:click(f"startLever({n})")
                        stage(15)
                        go("cockpit")
                        ov("LF","RF","apuSelector","bat")
                        click("pulse(4)")
                        stage(16)
                        assert "16 / 16 · Complete" in body() and not errors
                        if os.getenv("DESC_PAIR"):
                            p.context.set_offline(True);p.reload()
                            p.locator("tr").filter(has_text=flight).locator('[onclick^="activate("]').first.tap()
                            go('mission')
                            assert p.locator('.navHistory li').filter(has_text="SIM CROSS").all_text_contents()==reports
                            print('Postflight pair restored')
                        if arp_flight:
                            assert p.locator('.navHistory li').all_text_contents()==[line]
                            p.reload()
                            p.locator("tr").filter(has_text=flight).locator('[onclick^="activate("]').first.tap()
                            go('mission')
                            assert p.locator('.navHistory li').all_text_contents()==[line]
                            print('Offline postflight waypoint history restored',line)
                        if os.getenv('OFFICE'):
                            go('menu')
                            click("Ops.open('pilot')")
                            assert "Closed" in body(),body()
                        if os.getenv("TRANSFER_ALL"):
                            import json
                            from pathlib import Path
                            with TemporaryDirectory() as tmp:
                                package=Path(tmp)/'flights.json'
                                go('io')
                                with p.expect_download() as d:click('exportAll()')
                                d.value.save_as(package)
                                if os.getenv("KEEP_PACKAGE"): d.value.save_as(os.environ["KEEP_PACKAGE"])
                                payload=json.loads(package.read_text())
                                if os.getenv('FORCE_LAB'):
                                    from check_fuel69 import audit
                                    print('Matched fuel kg',audit(payload,rec))
                                points=payload['practice']['points']
                                assert {x['stage'] for x in points if x['kind']=='start'}==set(range(16))
                                assert len(payload['flights'][payload['active']]['grades'])>=16
                                print("Full export",len(points),package.stat().st_size)
                                b.close()
                                profile=TemporaryDirectory()
                                b=pw.chromium.launch_persistent_context(profile.name,executable_path='/usr/bin/chromium')
                                p=b.pages[0]
                                p.on('pageerror',lambda e:errors.append(e))
                                p.goto(url)
                                p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
                                p.locator("""[onclick="go('io')"]:visible""").first.click()
                                p.locator('[onchange="importFile(this)"]').set_input_files(package)
                                p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for(timeout=6000)
                                b.close()
                                b,p=browser_session()
                                p.set_default_timeout(15000)
                                p.context.set_offline(True)
                                p.goto(url)
                                go('progress')
                                assert p.locator('[data-grade]').count()>=16
                                go('io')
                                with p.expect_download() as d:click('exportAll()')
                                check=json.loads(d.value.path().read_text())
                                assert check['practice']==payload['practice']
                                assert check['flights'][payload['active']]['grades']==payload['flights'][payload['active']]['grades']
                                print("Desktop import, mobile restart offline, all points and grades identical")
                        if os.getenv("RETRY_ALL"):
                            go('mission')
                            for n in range(1,17):
                                click('StageRetry.list()')
                                p.locator(f'[data-retry="{n}"]').filter(has_not_text=re.compile('Intermediate|Go Around')).first.tap()
                                go('mission')
                                assert p.locator('.progress19 bdi').first.inner_text().startswith(f'{n} / 16 · '),n
                                p.get_by_text('Resume Original Flight',exact=True).tap()
                                go('mission')
                                assert '16 / 16 · Complete' in body() and not errors
                                print('Restored independent stage',n)
                        print("Fresh UI-only dynamic flight complete")
            raise SystemExit(0)
        go('cockpit')
        field('pedSet','xpdr','TA/RA')
        click("tqSet('parkingBrake')")
        stage(8)
        if ground_only:
            assert '9 / 16' in body() and 'ACCEPT PERFORMANCE' in body() and not errors
            assert p.locator("""[onclick="missionAdvance()"]:visible""").first.is_disabled()
            assert '9 / 16' in body()
            print('Ground-only configuration reached hold, blocked takeoff')
            raise SystemExit(0)
        go('cockpit')
        wheel=p.locator('.trimWheel')
        wheel.first.tap()
        assert 'CHECK TRIM' in body()
        wheel.last.tap()
        for _ in range(40):
            actual=float(re.search(r'ACT ([0-9.]+) · FMC',body()).group(1))
            if actual==float(trim):break
            click('trimMove(1)' if actual<float(trim) else 'trimMove(-1)')
        assert 'MATCH' in p.locator('#labTrim').inner_text()
        p.locator('#labTrim').screenshot(path='/tmp/wheels.png')
        print('Trim mismatch and manual adjustment passed')
        field("tqSet","flaps",flap)
        ov('bleed1','bleed2','hydEngA','hydEngB','packL','packR')
        field('overheadSelect','fltAlt',int(fl)*100)
        field('overheadSelect','landAlt',land)
        field('mcpSet','altitude',initial)
        field('mcpSet','ias',speeds[-1])
        go('sim')
        click("Company.send('cabin')")
        p.fill('#companyReply',flight+' PAX '+read('LOAD',r'Passengers\s+(\d+)'))
        click('Company.reply()')
        go('mission')
        for n in range(2):
            review=p.locator(".review").nth(n)
            if "□" in review.inner_text():review.tap()
        go('cockpit')
        def thrust(cmd):
            for n in '12':p.locator(f'input[type=range][onchange*="thrust{n}"]').first.press(cmd)
        thrust('End')
        go('mission');click('missionAdvance()')
        print('completed 9')
        go('cockpit');field('mcpSet','altitude',int(fl)*100);field('tqSet','flaps',0)
        stage(10)
        go('mission')
        fuel=p.locator('#app input[type=number]')
        fuel.fill(read('FUEL',r'Est. landing\s+(\d+)'));fuel.blur()
        stage(11)
        go('cockpit');field('mcpSet','altitude',descent)
        stage(12)
        go('cockpit');field('tqSet','flaps',30);field('tqSet','speedBrake','ARMED')
        stage(13)
        go('cockpit');thrust('Home');field('tqSet','flaps',0);field('tqSet','speedBrake','DOWN')
        stage(14)
        go('cockpit');click("tqSet('parkingBrake')");click('startLever(1)');click('startLever(2)')
        stage(15)
        go('cockpit');ov('LF','RF','apuSelector','bat');click('pulse(4)')
        stage(16)
        assert '16 / 16 · Complete' in body() and not errors
        p.screenshot(path='/tmp/public23.png',full_page=True)
    except Exception:
        # Keep the original failure even when the recorder is unavailable.
        if os.getenv('FORCE_LAB') and os.getenv('KEEP_PACKAGE') and not p.is_closed():
            try:
                with p.expect_download(timeout=5000) as failure:
                    p.locator('''[onclick="FDR.save()"]:visible''').first.click(timeout=2000)
                failure.value.save_as(os.environ['KEEP_PACKAGE']+'.failed.fdr.json')
            except Exception as exc:
                print('Failure recorder unavailable',type(exc).__name__)
        raise
    finally:
        if not p.is_closed() and p.locator('#app').count():print(body()[-850:],errors)
        b.close()
        if profile:profile.cleanup()
