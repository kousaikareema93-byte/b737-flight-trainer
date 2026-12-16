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
    assert E("""()=>{
      const f=structuredClone(f0());
      const i={rwyDes:f.plan.departure,rwyLen:String(Air.runwayLength(f)),cond:'DRY',tow:String(f.loadsheet.tow),wdir:'90',wspd:'10',oat:'20',qnh:'1013',flaps:'5',packs:'ON',aice:'OFF',thrust:'TO'};
      f.efb={inputs:i};
      const r=classroomReport(f);
      if(!r||!perfValid(f,r)||!balanceOK(f,r)||!(r.v1<r.vr&&r.vr<r.v2))return false;
      for(const k of ['cg','trim','n1','zfw','block','v1','vr','v2','required','revision'])
        if(perfValid(f,{...r,[k]:r[k]+1}))return false;
      for(const [k,v] of Object.entries({flaps:'1',cond:'WET',oat:'35',intersection:'UNKNOWN',rwyDes:'00',tow:String(+i.tow+1)})){
        const old=i[k];i[k]=v;
        if(classroomReport(f)||perfValid(f,r))return false;
        i[k]=old;
      }
      for(const [k,v] of Object.entries({flaps:'10',aice:'ON',packs:'OFF',thrust:'TO-1',intersection:'SIM-500'})){
        const q=classroomReport(f,{...i,[k]:v});
        if(!q||q.required===r.required&&q.tora===r.tora&&q.vr===r.vr)return false;
      }
      const run=(t,w=f.loadsheet.tow)=>stripRun(f,i,w,'LAB2',t);
      if(!(run(0).required<r.required&&run(40).required>r.required&&run(20,f.loadsheet.tow-2500).required<r.required))return false;
      const load=classroomLoad(f.loadsheet,true,0),center=classroomLoad(f.loadsheet,true,6000);
      if(load.cg<=center.cg||load.zCG!==center.zCG||load.trim>=center.trim)return false;
      const higher=structuredClone(f),end=Air.end(higher,false);
      const orig=end.elev;
      try{end.elev+=1500;if(run(20).required<=r.required)return false}finally{end.elev=orig}
      f.efb.external=r;
      const missing=()=>departureIssues(f,false).some(x=>x.startsWith('STAB TRIM'));
      f.tq=tqState(f);f.tq.labTrim=r.trim+.1;
      if(!missing())return false;
      f.tq.labTrim=r.trim;
      if(missing())return false;
      i.wdir='270';f.plan.direction=270;
      const tail=classroomReport(f);
      return tail.required>r.required&&!perfValid(f,r);
    }""")
    print("LAB2 configuration comparison, integrity, trim, wind, mismatched inputs and revision passed")
    b.close()
