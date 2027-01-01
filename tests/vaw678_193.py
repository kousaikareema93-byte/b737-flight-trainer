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
    import sys,pathlib
    save,log=[pathlib.Path(x) for x in sorted(sys.argv[1:],key=lambda x:'FDR' in x)]
    data=json.loads(save.read_bytes());f=data['flights'][data['active']]
    rec=json.loads(log.read_bytes());rows=[r for part in rec['parts'] for r in part['rows']]
    assert f['id']==rec['id'] and f['no']=='VAW678'
    for k,j in [('time','time'),('ias','speed'),('altFt','alt'),('vsFpm','vs')]:
        assert rows[-1][k]==f['motion'][j]
    print(len(rows),'samples',sum('REJECT LVL CHG' in r.get('event','') for r in rows),'rejections')
    E("go('io')")
    p.locator('input[onchange="importFile(this)"]').set_input_files(str(save))
    p.wait_for_function('!!f0()',timeout=5000)
    p.reload()
    out=E('StageRetry.backup()')
    for k in ['active','flights','practice']:
        assert out[k]==data[k],(k,[j for j,v in f.items() if out['flights'][data['active']].get(j)!=v])
    print('PASS exact save offline')
    print(E("""()=>{
      const g=structuredClone(f0()),d=g.motion;
      if(Motion.select(g,'LVL CHG'))throw Error('FD denied');
      Motion.tick(g,.1);
      if(d.ap||!d.director||d.vert!=='LVL CHG'||d.takeoffPower)throw Error('FD or thrust');
      const a=structuredClone(f0());a.motion.ap=true;a.motion.channel='A';
      let peak=a.motion.alt;
      for(let i=0;i<1200;i++){Motion.tick(a,.1);peak=Math.max(peak,a.motion.alt)}
      if(!a.motion.ap||Math.abs(a.motion.alt-5000)>10||a.motion.speed>=207)throw Error([a.motion.alt,a.motion.speed,peak]);
      if(a.motion.vnavLevel!==5000||peak>5010)throw Error("capture "+a.motion.vnavLevel);
      return [peak,d.director.pitch,a.motion.alt,a.motion.speed,a.motion.vert,a.motion.ap]
    }"""))
    E("UI.cduPage='TAKEOFF REF 2';UI.sp='1000';UI.cduError='';cduLsk('3L')")
    assert E("UI.cduError==='GROUND STOP REQUIRED'&&!f0().fmc.p.thrRed")
    E("""()=>{const f=f0();f.missionStep=8;f.motion=Motion.initial(f);f.motion.radio=3;f.motion.atHold=true;f.motion.alphaStop=true;f.motion.taxi=Motion.alpha(f.motion).start/1852;
       f.mcp.altitude=5000;UI.sp='';UI.cduError='';UI.cduPage='TAKEOFF REF 2'}""")
    assert E("nextTask(f0()).page==='TAKEOFF REF 2'")
    E("UI.sp='799';cduLsk('3L')")
    assert E("UI.cduError==='INVALID HEIGHT'")
    E("cduKey('CLR')")
    assert E("departureIssues(f0()).some(x=>x.includes('REVIEW HEIGHTS'))")
    E("""()=>{for(const [id,x] of [['3L','1000'],['3R','2000'],['4L','1500']]){UI.sp=x;cduLsk(id)}cduKey('EXEC')}""")
    assert E("heightReady(f0())"),E("[UI.cduError,f0().fmc.p]")
    p.reload()
    assert E('heightReady(f0())&&Motion.valid(f0())')
    print(E("""()=>{
      const f=structuredClone(f0()),d=f.motion;
      f.missionStep=9;Object.assign(d,{air:true,time:120,radio:4,tas:180,alt:3700,vert:'VNAV',speed:170,gs:180,at:true,takeoffPower:true,vs:1500});
      const a=Motion.target(f).ias;
      f.sys.eng2='off';const b=Motion.target(f).ias;
      f.sys.eng2='run';d.alt=4200;const c=Motion.target(f).ias;
      Motion.tick(f,.1);
      if(!(a===179&&b>a&&c>a&&d.manualClb&&!d.takeoffPower&&motionPFD(f).includes('SIM CLB N1')))throw Error([a,b,c,d.manualClb,d.takeoffPower,d.at,d.ap,d.time,d.reduceCue,d.fuel,takeoffN1Ready(f),f.sys.eng1,Motion.accelerationHeight(f)]);
      d.speed=190;d.speedRising=true;d.vs=800;d.flapActual=f.tq.flaps=5;
      if(!Motion.flapCue(f).endsWith('REVIEW FLAPS 1'))throw Error(Motion.flapCue(f));
      f.tq.flaps=1;
      if(!Motion.flapCue(f).includes('TRANSIT'))throw Error('transit');
      for(let i=0;i<15;i++)Motion.tick(f,.1);
      if(d.flapActual!==1)throw Error('hydraulic movement');
      d.speed=230;d.speedRising=true;d.vs=800;
      if(!Motion.flapCue(f).endsWith('REVIEW FLAPS UP'))throw Error(Motion.flapCue(f));
      return [a,b,c]
    }"""))
    E("UI.cduPage='TAKEOFF REF 2';UI.sp='1100';UI.cduError='';cduLsk('3L')")
    assert E("!heightReady(f0())&&f0().motion.redAFE===1000")
    E("cduLsk('6R')")
    assert E("heightReady(f0())&&f0().motion.redAFE===1000")
    E("UI.sp='1100';cduLsk('3L');cduKey('EXEC')")
    assert E("heightReady(f0())&&f0().motion.redAFE===1100")
    assert not errors,errors
    b.close()
