"""State transitions, separate channels and persistence, on a real mobile page."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = b.new_page(is_mobile=True, has_touch=True, viewport=dict(width=390, height=844))
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("dialog", lambda d: d.accept())
    p.set_default_timeout(12000)
    p.goto(os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/"))
    E=p.evaluate
    # White-box negative cases separate from public23.py.
    from packet import verify_packet
    E("go('assign');replay314();go('efb')")
    verify_packet(p,lambda cmd:p.locator(f'[onclick="{cmd}"]').first.tap())
    p.set_default_timeout(4000)
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    E("""()=>{const f=f0();f.pauseSys=true;
        f.efb={inputs:{rwyDes:f.plan.departure,rwyLen:String(Air.runwayLength(f)),cond:'DRY',tow:String(f.loadsheet.tow),wdir:'90',wspd:'10',oat:'20',qnh:'1013',flaps:'5',packs:'ON',aice:'OFF',thrust:'TO'}};
        cockpitAct('bat');cockpitAct('gpu');go('mission')}""")
    E("go('efb');Bag.open('TO')")
    tap('efbCalculate()');tap('requestClassroom()');tap('efbAcceptPerf()')
    assert E('efbAccepted(f0())')
    import json
    E("Bag.open('DATA')")
    ref=json.loads(p.locator('#declaredTemplate').text_content())
    perf=E('f0().efb.external')
    full=dict(entry='FULL',lda='NOT USED',**{k:perf[k] for k in ('tora','toda','asda')})
    ref.update(source='QA',edition='1',section='AD 2.13',entries=[full],**{'from':'2020-01-01','until':'2099-01-01'})
    def upload(row):
        E("Bag.open('DATA')")
        p.locator('#sourceFile').set_input_files(dict(name='ref.json',mimeType='application/json',buffer=json.dumps(dict(ref,entries=[row])).encode()))
        p.wait_for_function('x=>f0().packet.declared?.entries[0].tora===x',arg=row['tora'])
        E("Bag.open('TO')")
    def blocked_offer(reason):
        assert p.locator('[onclick="requestClassroom()"]').first.is_disabled()
        assert reason in p.locator('[data-classroom-conflict]').first.inner_text()
        assert not p.locator('[onclick="compareOptions(this)"]').count()
        task=E('''()=>{const g=structuredClone(f0());g.missionStep=4;
          g.sys.irsAligned=true;const m=fmc(g);m.pos=m.perf=true;m.v.irsPos=trainingPos(g);
          delete g.efb.external;delete g.efb.reviewed;
          return nextTask(g)}''')
        assert task['selector']=='[data-classroom-conflict]',task
        original=E('[f0().efb,f0().fmc]')
        E('requestClassroom()')
        assert original==E('[f0().efb,f0().fmc]')
    upload(dict(full,tora=full['tora']-1))
    blocked_offer('TORA')
    assert p.locator('[onclick="efbAcceptPerf()"]').first.is_disabled()
    E('efbAcceptPerf()')
    assert not E('efbAccepted(f0())')
    upload(full)
    assert p.locator('[onclick="requestClassroom()"]').first.is_enabled()
    assert E('''()=>{const f=structuredClone(f0()),r=f.packet.declared;
      r.until='2021-01-01';return classroomIssue(f)==='OUT OF DATE'}''')
    for key in ('tora','toda','asda','intersection'):
        assert E("k=>departureReferenceIssue(f0(),{...f0().efb.external,[k]:0})",key)==('ENTRY NOT DECLARED' if key=='intersection' else key.upper())
    tap('efbAcceptPerf()')
    p.reload()
    assert E('efbAccepted(f0())') and E('f0().efb.external')==perf
    # Exclusions are explicit, never inferred from missing or zero distances.
    blocked=dict(entry='FULL',tora='NOT USED',toda='NOT USED',asda='NOT USED',lda=3000)
    closed=dict(entry='K9',tora='NOT USED',toda='NOT USED',asda='NOT USED')
    E("go('efb');Bag.open('TO')")
    for rows in [[dict(blocked,toda=0)],[dict(blocked,asda=None)],[blocked,dict(full,entry='A1',lda=None)],[full,closed,closed]]:
        assert E("x=>!!Bag.declaredIssue(f0(),x)",dict(ref,entries=rows))
    assert E("""x=>{const f=structuredClone(f0());f.packet.declared=x;
      return departureEntries(f).join()==='FULL'&&departureReferenceIssue(f,{intersection:'K9'})==='ENTRY NOT USED'
        &&!departureReferenceIssue(f,f.efb.external)}""",dict(ref,entries=[full,closed]))
    saved=E('[f0().plan,f0().landing,f0().efb.external]')
    upload(blocked)
    blocked_offer("DEPARTURE NOT USED")
    E('efbAcceptPerf()')
    assert not E('efbAccepted(f0())')
    p.reload()
    assert E("""()=>{const f=f0();return !departureEntries(f).length&&departureReferenceIssue(f,null)==='DEPARTURE NOT USED'&&
      departureReferenceIssue(f,f.efb.external)==='DEPARTURE NOT USED'&&
      departureIssues(f).includes('DECLARED • DEPARTURE NOT USED')&&
      Bag.declaredView(f).includes('LDA 3000')}""")
    assert saved==E('[f0().plan,f0().landing,f0().efb.external]')
    E("go('efb');Bag.open('DATA')")
    upload(full)
    assert not E('efbAccepted(f0())')
    tap('efbAcceptPerf()')
    assert E('efbAccepted(f0())')
    print('PASS landing-only, closed intersection, malformed exclusions, reload and explicit reapproval')
    assert not errors,errors
    print('PASS takeoff acceptance, re-review, three distances, missing entry, takeoff-only strip and reload')
    b.close()
