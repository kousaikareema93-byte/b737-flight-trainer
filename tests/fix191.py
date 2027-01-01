import json
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    p.reload()
    E=p.evaluate
    E("go('assign')")
    p.select_option('#origin','OSDI')
    p.select_option('#destination','OMDB')
    E("VAW_no=()=> 'VAW678';assignCustom()")
    assert E("f0().no==='VAW678'&&f0().dep==='OSDI'&&f0().arr==='OMDB'")
    E("go('efb');Bag.receive();go('sim');Sim.enable();go('io')")
    E("""()=>{const f=f0(),m=fmc(f);f.pauseSys=true;
      cockpitAct('bat');cockpitAct('gpu');
      Object.assign(f.sys,{irsL:'NAV',irsR:'NAV'});
      m.v.irsPos=trainingPos(f);alignUnits(f,4,m.v.irsPos);m.rte=true;
      UI.sp='';UI.cduError='';cduKey('PAGE:FIX')}""")
    assert E('inertial(f0().sys,"L").nav')
    def enter(s,k):
        E("([s,k])=>{for(const x of s)cduKey(x);cduLsk(k)}",[s,k])
    def key(k):
        E('k=>cduKey(k)',k)
        assert not E('UI.cduError'),E('UI.cduError')
    route='[f0().fmc.rte,f0().fmc.refAct,f0().motion.lat,f0().motion.leg,f0().motion.fixIndex,f0().plan]'
    before=E(route)
    for name in ('OMDB','OSDI'):
        enter(name,'1L');enter('090','2L');enter('20','3L');key('EXEC');key('NEXT')
    assert E(route)==before
    assert E("f0().fmc.v.refFix2==='OSDI'"),E('f0().fmc.v')
    p.reload()
    assert E("[f0().fmc.v.refFix,f0().fmc.v.refFix2]")==['OMDB','OSDI']
    check="""async ([mode,range,staticND])=>{
      const f=structuredClone(f0());f.efis={mode,range};
      if(staticND)delete f.motion;
      const html=displayData(f,'nd','L',staticND?nd:motionND);
      const svg=new DOMParser().parseFromString(html,'image/svg+xml').documentElement;
      const g=svg.querySelector('[data-nd-fix="2"]');
      if(!g||svg.querySelector('[data-nd-fix="1"]'))throw Error(html.slice(0,300));
      const img=new Image();img.src='data:image/svg+xml,'+encodeURIComponent(html.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="300" height="270" '));
      await img.decode();
      const c=document.createElement('canvas');c.width=300;c.height=270;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
      const cyan=(x,y)=>{const [r,g,b,a]=ctx.getImageData(x,y,1,1).data;return a>50&&r<130&&g>210&&b>215};
      const hits=(x,y)=>Array.from({length:9},(_,i)=>cyan(x+i-4,y)).some(Boolean);
      const r=106*20/range;
      return [+g.querySelector('circle').getAttribute('r'),hits(150+Math.min(44,r*.7),138),hits(150,138-Math.min(105,Math.round(r))),hits(108,138)]
    }"""
    for mode in ('PLAN','MAP'):
        for n in (10,20,40,80):
            for static in (True,False):
                a=E(check,[mode,n,static])
                assert a==[106*20/n,True,n>=20,False],(mode,n,static,a)
    assert E("""()=>{
      const f=structuredClone(f0()),e={mode:'PLAN',range:40};
      const pos=Fields.OMDB.coords;f.motion.dr=pos;
      const html=fixOverlay(f,e);
      if(!html.includes('data-nd-fix="1"')||html.includes('data-nd-fix="2"'))return false;
      f.motion.dr=Motion.pointAt(pos,90,10);
      const svg=new DOMParser().parseFromString('<svg>'+fixOverlay(f,e)+'</svg>','image/svg+xml');
      const xy=svg.querySelector('[data-radial]').getAttribute('d').slice(1).split('L').map(x=>x.split(' ').map(Number));
      return Math.abs(xy[0][0]-123.5)<.01&&Math.abs(xy[16][0]-176.5)<.01&&Math.abs(xy[8][1]-138)<.01
        &&!fixOverlay(f,{mode:'APP',range:40})
    }""")
    key('PAGE:FIX2');enter('180','2L')
    assert E("f0().fmc.v.refRad2==='090'")
    key('EXEC')
    assert E("f0().fmc.v.refRad2==='180'&&f0().fmc.v.refRad==='090'")
    key('DEL');E("cduLsk('1L')")
    assert E("!f0().fmc.v.refFix2&&f0().fmc.v.refFix==='OMDB'")
    assert E(route)==before and not errors,errors
    print('PASS VAW678, dual FIX EXEC, offline reload, PLAN/MAP raster x16, edit/delete isolation')
    b.close()
