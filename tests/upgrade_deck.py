"""Switch one local origin from a stable release to the checkout, including its worker."""

from functools import partial
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright

latest = not os.getenv("FROM_V10")
revision = "4ce5e03" if latest else "4c52b4a"
cache = "v12" if latest else "v10"
if latest and not os.getenv("FROM_V12"):
    revision,cache="b0290a5","v13"
if latest and not os.getenv("FROM_V12") and not os.getenv("FROM_V13"):
    revision,cache=("86e55f2","v14") if os.getenv("FROM_V14") else ("95fbe8d","v15")
if cache=="v15" and not os.getenv("FROM_V15"):
    revision,cache="d4ee83e","v16"
if cache=='v16' and not os.getenv('FROM_V16'):
    revision,cache='0b6cdf8','v17'
if cache=='v17' and not os.getenv('FROM_V17'):
    revision,cache='242a957','v18'
if cache=='v18' and not os.getenv('FROM_V18'):
    revision,cache='c3ce625','v19'
if cache=='v19' and not os.getenv('FROM_V19'):
    revision,cache='5c4055b','v19.1'
if cache=='v19.1' and not os.getenv('FROM_V191'):
    revision,cache='7d22a0d','v20'
if cache=='v20' and not os.getenv('FROM_V20'):
    revision,cache='93ab452','v21'
if cache=="v21" and not os.getenv("FROM_V21"):
    revision,cache="0715f1a","v22"
if cache=='v22' and os.getenv('FROM_V23'):
    revision,cache='45c4bfe','v23'
if os.getenv("FROM_V24"):
    revision,cache="dc8fd8a","v24"
if os.getenv("FROM_V25"):
    revision,cache="d5e59ba","v25"
if os.getenv("FROM_V26"):
    revision,cache="29a5518","v26"
if os.getenv("FROM_V27"):
    revision,cache="40def43","v27"
if os.getenv("FROM_V28"):
    revision,cache="1ac80f8","v28"
if os.getenv("FROM_V29"):
    revision,cache="a3e9d01","v29"
if os.getenv("FROM_V30"): revision,cache="c79a0ef","v30"
if os.getenv("FROM_V301"): revision,cache="159d506","v30.1"
if os.getenv("FROM_V31"): revision,cache="04db500","v31"
if os.getenv("FROM_V311"): revision,cache="dea8a00","v31.1"
if os.getenv("FROM_V312"): revision,cache="532bd0d","v31.2"
if os.getenv("FROM_V313"): revision,cache="99f619e","v31.3"
if os.getenv("FROM_V32"): revision,cache="c5a6a4c","v32"
if os.getenv("FROM_V321"): revision,cache="5124f04","v32.1"
if os.getenv("FROM_V322"): revision,cache="9f0fa8f","v32.2"
if os.getenv("FROM_V323"): revision,cache="190725c","v32.3"
if os.getenv("FROM_V324"): revision,cache="9a84719","v32.4"
if os.getenv("FROM_V3221"): revision,cache="fe0a602","v32.21"
if os.getenv("FROM_V3222"): revision,cache="5772115","v32.22"
if os.getenv("FROM_V3223"): revision,cache="cddf74e","v32.23"
if os.getenv("FROM_V3224"): revision,cache="fab6758","v32.24"
if os.getenv("FROM_V3225"): revision,cache="fccf467","v32.25"
if os.getenv("FROM_V3226"): revision,cache="246ff59","v32.26"
if os.getenv("FROM_V3227"): revision,cache="1d34f8f","v32.27"
if os.getenv("FROM_V3228"): revision,cache="3346deb","v32.28"
if os.getenv("FROM_V3229"): revision,cache="3d2608e","v32.29"
if os.getenv("FROM_V3230"): revision,cache="cddf50e","v32.30"
if os.getenv("FROM_V3231"): revision,cache="9ea4817","v32.31"
if os.getenv("FROM_V3232"): revision,cache="be095a4","v32.32"
if os.getenv("FROM_V3220"): revision,cache="f7791c6","v32.20"
if os.getenv("FROM_V3219"): revision,cache="62a466b","v32.19"
if os.getenv("FROM_V3218"): revision,cache="151e738","v32.18"
if os.getenv("FROM_V3216"): revision,cache="ddbd7a5","v32.16"
if os.getenv("FROM_V3215"): revision,cache="79afba2","v32.15"
if os.getenv("FROM_V3214"): revision,cache="c96d6c0","v32.14"
if os.getenv("FROM_V3213"): revision,cache="a21c4c2","v32.13"
if os.getenv("FROM_V3212"): revision,cache="fdadc2d","v32.12"
if os.getenv("FROM_V3211"): revision,cache="1fa70c4","v32.11"
if os.getenv("FROM_V3210"): revision,cache="e707839","v32.10"
if os.getenv("FROM_V329"): revision,cache="f678d49","v32.9"
if os.getenv("FROM_V328"): revision,cache="6183e92","v32.8"
if os.getenv("FROM_V327"): revision,cache="7a7db2f","v32.7"
if os.getenv("FROM_V326"): revision,cache="a191cf0","v32.6"
if os.getenv("FROM_V325"): revision,cache="53e0c6b","v32.5"
with TemporaryDirectory() as folder, sync_playwright() as pw:
    assets = (".js", ".css", ".webmanifest", ".html", ".png")
    files = [path for path in Path(".").iterdir() if path.suffix in assets]
    for name in check_output(["git", "ls-tree", "--name-only", revision],text=True).splitlines():
        if Path(name).suffix in assets:
            (Path(folder) / name).write_bytes(check_output(["git","show",revision+":"+name]))
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=folder)
    )
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = browser.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(e))

    def click(name):
        p.locator(f'[onclick="{name}"]').first.click()

    p.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    p.wait_for_function("!!navigator.serviceWorker.controller")
    assert p.evaluate(f"caches.has('b737-trainer-{cache}')")
    field=os.getenv("FIELD773") and cache in ("v22","v27","v28","v29","v30","v30.1","v31","v31.1","v31.2","v31.3","v32","v32.1","v32.2","v32.3","v32.4","v32.5","v32.6","v32.7","v32.8","v32.9","v32.10","v32.11","v32.12","v32.13","v32.14","v32.15","v32.16","v32.18")
    assert not os.getenv("FIELD773") or field
    field302=os.getenv("FIELD302")
    if field302:
        assert not field
        click("go('assign')")
        p.select_option('#origin','OKKK')
        p.locator('#scenario summary').click()
        p.select_option('#destination','OJAI')
        click("assignCustom()")
        # Isolated persistence fixture. No claims about original device contents.
        p.evaluate("""()=>{const f=f0();f.no='VAW302';computeOFP(f);saveF(f)}""")
    if field:
        # Reconstruct the reported test case on the original v22 runtime.
        p.evaluate("""()=>{
          const plan={version:3,source:'geometry',via:[],departure:'12L',arrival:Air.ranked('OEJN',{direction:90,wind:10})[0].name,direction:90,wind:10};
          newFlight({dep:'OMDB',arr:'OEJN',plan,nm:Air.routeNm('OMDB','OEJN',[])});
          const f=f0();Object.assign(f,{no:'VAW773',pax:140,cargo:925,alternate:'OERK'});
          computeOFP(f);f.fmc.p.towGW='12023';saveF(f);
        }""")
    field702=os.getenv('FIELD702')
    if field702:
        click('Ops.open()')
        click('Ops.edit()')
        for k,v in dict(dep='OMDB',arr='OSDI',departure='12L',arrival='05R',alt='OJAI').items():
            p.select_option('[name='+k+']',v)
        for k,v in dict(no='VAW702',reg='A6-VAW54',pax=154,cargo=732).items():
            p.fill('[name='+k+']',str(v))
        click('Ops.schedule()')
        for doc in ['ASSIGN','OFP','FUEL','LOAD','WX','NOTAM']:
            p.locator('summary').filter(has_text=doc+' · Pending').first.click()
            click(f"Ops.approve('{doc}')")
        click('Ops.issue()')
        click("Ops.open('pilot')")
        p.locator('[onclick^="Ops.pickup"]').first.click()
        click('Bag.receive()')
        click("go('flight')")
    for name in ([] if field or field302 or field702 else [
        "go('assign')",
        "replay314()" if cache=="v22" else "assignCustom()",
    ])+[
        "Sim.enable()",
        "go('cockpit')",
        *(["FlightDeck.open('all')"] if latest else []),
        "turn('heading',1)",
        "pedSet('swap1')",
        "tqSet('parkingBrake')",
    ]:
        click(name)
    taxi=field and cache in ("v30.1","v31","v31.1","v31.2","v31.3","v32","v32.1","v32.2","v32.3","v32.4","v32.5","v32.6","v32.7","v32.8","v32.9","v32.10","v32.11","v32.12","v32.13","v32.14","v32.15","v32.16","v32.18") and os.getenv("TAXI773")
    if taxi:
        # Legacy persistence fixture only. No stages advanced in the acceptance flight.
        p.evaluate("""()=>{
          const f=f0(),s=f.sys;
          f.reg='A6-VAW52';f.missionStep=7;f.pauseSys=true;
          if("cable" in s){s.cable=false;s.gpuPending=false;f.motion.clearanceHistory=[{index:2,station:"Ground",text:"Taxi via Alpha, hold short runway 12L",answer:"VAW773 taxi via Alpha hold short runway 12L"}]}
          Object.assign(f.motion,{radio:3,requested:false,flapActual:5});
          Object.assign(f.ped,{xpdr:'ALT ON',squawk:'2405'});
          Object.assign(f.tq,{flaps:5,labTrim:5,parkingBrake:true});
          Object.assign(s,{bat:true,gpu:false,eng1:'run',eng2:'run',gen1:true,gen2:true,pumpL:true,pumpR:true,hydEngA:true,hydEngB:true});
          Object.assign(s.fuelSwitches,{LF:true,RF:true});
          Object.assign(f.fmc.v,{rwy:'12L',toCG:'24.95',v1:'153',vr:'154',v2:'168',n1to:'98.4'});
          migrateSystems(f);saveF(f)
        }""")
    assert not os.getenv("TAXI773") or taxi
    if field302:
        click("go('efb')")
        click("Bag.open('HOME')")
        click("Bag.receive()")
        p.evaluate("""()=>{const f=f0();f.missionStep=3;f.fmc.v.posRef=f.dep;f.fmc.p.rteD=f.arr;saveF(f)}""")
    saved = p.evaluate("f0()")
    if field702:assert saved['no']=='VAW702' and saved['packet']['received'] and saved['loadsheet']['tow']==66679
    for path in files:
        (Path(folder) / path.name).write_bytes(path.read_bytes())
    def update_worker():
        p.evaluate("""async()=>{
            const sw=navigator.serviceWorker;
            const reg=await sw.ready;
            const changed=new Promise(resolve=>sw.addEventListener('controllerchange',()=>resolve(),{once:true}));
            await reg.update();
            await Promise.race([changed,new Promise((_,reject)=>setTimeout(()=>reject(Error('activation timeout')),15000))]);
        }""")
    update_worker()
    assert p.evaluate("""async()=>{
        const cache=await caches.open('b737-trainer-v32.36');
        const response=await cache.match('./index.html');
        return !!response && (await response.text()).includes('stations.js');
    }""")
    p.context.set_offline(True)
    p.reload()
    click("activate('" + saved["id"] + "')")
    click("go('cockpit')")
    assert p.locator(".hotspot").count() == 10
    restored=p.evaluate("f0()")
    if taxi and not saved['motion']['time']:
        # Compare all persisted inputs exactly. At t=0, v32.19 derives four idle indicators.
        for side in '12':
            assert restored['motion']['n'+side]==20
            assert restored['motion']['ff'+side]>0
            for key in ['n'+side,'ff'+side]:
                restored['motion'][key]=saved['motion'][key]
        print('Verified idle N1 and positive flow separately for both engines')
    assert restored==saved and not errors,errors
    if field302:
        assert saved["no"]=="VAW302" and saved["packet"]["received"] and saved["missionStep"]==3
        assert saved["fmc"]["p"]["rteD"]=="OJAI" and saved["fmc"]["v"]["posRef"]=="OKKK"
        print("Synthetic VAW302 packet, pending and active FMC, stage restored")
    if taxi:
        click("go('sim')")
        assert "Taxi via Alpha, hold short runway 12L" in p.inner_text("#radioBox")
        assert "PARK BRAKE SET" in p.inner_text("[data-ready]")
        assert p.evaluate("f0().motion.radio===3 && f0().missionStep===7 && !gpuBlocked(f0().sys)")
        p.locator('#radioBox').screenshot(path='/tmp/taxi773.png')
        print('Offline Taxi cursor, clearance and brake reason restored')
    if field:
        assert saved['loadsheet']['zfw']==54625 and saved['no']=='VAW773'
        print("Recreated",cache,saved["plan"],saved["ofp"]["block"],saved["loadsheet"]["tow"])
        if cache in ("v27","v28","v29","v30","v30.1","v31","v31.1","v31.2","v31.3","v32","v32.1","v32.2","v32.3","v32.4","v32.5","v32.6","v32.7","v32.8","v32.9","v32.10","v32.11","v32.12","v32.13","v32.14","v32.15","v32.16","v32.18"):
            assert saved['ofp']['block']==12292 and saved['loadsheet']['tow']==66617
            assert p.evaluate('arrivalFuel(f0())===f0().ofp.fuel.land&&!massCheck(f0(),12023)&&massCheck(f0(),66617)')
        else:
            assert saved['ofp']['block']==12323 and saved['loadsheet']['tow']==66648
            assert p.evaluate("arrivalFuel(f0())===5604&&f0().ofp.fuel.land===5604&&!massCheck(f0(),12023)&&massCheck(f0(),66648)")
    if cache in ("v14", "v15", "v16","v17","v18","v19","v19.1","v20","v21","v22"):
        p.evaluate("Bag.receive()")
        assert p.locator(".cross").count()==1 and not errors,errors
    print(revision,"-> v32.36 offline upgrade passed. Persisted inputs preserved.")
    if os.getenv('ROLLBACK_3222'):
        assert revision=='5772115' and field702
        before=p.evaluate('f0()')
        p.context.set_offline(False)
        for path in files:
            (Path(folder)/path.name).write_bytes(check_output(['git','show',revision+':'+path.name]))
        update_worker()
        p.context.set_offline(True)
        p.reload()
        click("activate('" + saved["id"] + "')")
        assert p.evaluate("caches.has('b737-trainer-v32.22')")
        after=p.evaluate('f0()')
        for k in ['id','fmc','missionStep','packet','disp','checks','loadsheet','ofp','sys']:
            assert after.get(k)==before.get(k),k
        assert not errors,errors
        print('Offline rollback to v32.22 passed')
    browser.close()
    server.shutdown()
