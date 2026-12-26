"""Isolated force sensitivity, never modify app saves or progress a stage."""
import sys,json,gzip,csv
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
source=Path(sys.argv[1])
raw=source.read_bytes()
b=json.loads(raw)
snap=next(x['snap'] for x in b['practice']['points'] if x['kind']=='mid' and x['stage']==13 and x['snap']['id']==b['active'])
assert snap['no']=='VAW861'
out=Path(sys.argv[2])
out.mkdir(exist_ok=True)
cases=[dict(name=f'F{flap}-{pax}-{mode}',flap=flap,pax=pax,wind=0,mode=mode)
 for flap in (30,40) for pax in (125,162) for mode in ('base','speed','power','trim','all')]
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
 Thread(target=server.serve_forever,daemon=True).start()
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=browser.new_page()
 p.goto('http://127.0.0.1:%s/?engineering=1'%server.server_port)
 p.context.set_offline(True)
 with (out/'summary.csv').open('w') as fp:
  for case in cases:
   rows=json.loads(p.evaluate("""([f,c])=>{
    const d=f.motion,q=f.tq,l=f.loadsheet,h=c.step??.1,rows=[];
    if(c.pax){
     const diff=(c.pax-l.pax)*AC.PAX_KG;
     if(c.redistribute)l.cargo-=diff;
     else l.zfw+=diff;
     l.pax=f.pax=c.pax;f.cargo=l.cargo;
     if(l.pax>AC.MAX_PAX||l.cargo<0||l.zfw>AC.MZFW||l.zfw+d.fuel>AC.MLW)throw Error('load');
    }
    if(c.flap)d.flapActual=q.flaps=c.flap;
    if(c.wind!=null){f.plan.direction=(d.course+c.wind)%360;f.plan.wind=10;f.plan.wxModel=0}
    if(c.fd!=null)f.mcp.fdL=f.mcp.fdR=c.fd;
    if(c.trim)q.labTrim=c.trim;
    Motion.select(f,'CMD');Motion.select(f,'A/T');
    if(d.ap||d.at)throw Error('handoff');
    const speed=Arrival.speeds(f,c.flap),ref=Motion.balance(f,c.flap,speed.app);
    if(!ref)throw Error('outside solver');
    if(c.mode!=='base'){
     d.speed=speed.app; d.tas=ref.tas;d.vs=ref.vs;d.pitch=ref.pitch;d.forceModel=1;
     delete d.longitudinal;
     if(['power','all'].includes(c.mode)){
      q.thrust1=q.thrust2=ref.lever;
      d.n1=d.n2=Air.spoolTarget(ref.lever/100);
     }
     if(['trim','all'].includes(c.mode))q.labTrim=ref.trim;
    }
    let t=0,start,retard=false;
    while(d.air&&t<110){
     const agl=d.alt-Air.end(f).elev;
     if(agl<=(c.idle??46))retard=true;
     if(retard)q.thrust1=q.thrust2=0;
     if(agl<=(c.flare??46))start??=t;
     const dt=t-start;
     d.stick=dt<(c.duration??Infinity)?(c.pull??4)*Math.min(1,(dt+h)/(c.ramp??h)):0;
     const forces=Motion.tick(f,h);
     rows.push(FDR.frame(f,d.air?'TICK':'CONTACT',forces));t+=h;
    }
    return JSON.stringify({rows,ref,speed})
   }""",[snap,case]))
   ref,speed,rows=rows['ref'],rows['speed'],rows['rows']
   with gzip.open(out/(case['name']+'.json.gz'),'wt',compresslevel=1) as g:json.dump(rows,g,allow_nan=False)
   assert all(15<=r['cg']<=35 and not r['ap'] and not r['at'] and not r.get('flare') for r in rows)
   r=rows[-1]
   start=next((i for i,x in enumerate(rows) if x['engines'][0]['lever']==0),0)
   tail=rows[start:]
   pull=next((r for r in rows if r['stick']!=0),None)
   result=dict(vapp=speed['app'],trim=ref['trim'],lever=ref['lever'],normal=rows[0]['forces']['normal'],accel=rows[0]['forces']['accelBeforeBrakes'],drift=max(abs(x['ias']-speed['app']) for x in rows if x['time']<=snap['motion']['time']+20),pullVS=pull['vsFpm'] if pull else None,initialAoA=rows[0]['aoaDeg'],vs10=next(r['vsFpm'] for r in rows if r['time']>=snap['motion']['time']+9.999),case=case['name'],event=r['event'],kg=rows[0]['kg'],cg=rows[0]['cg'],ias=r['ias'],gs=r['gs'],sink=r['impactFpm'],peakAoA=max(x['aoaDeg'] for x in tail),maxVS=max(x['vsFpm'] for x in tail),energyLoss=tail[0]['energyJkg']-r['energyJkg'],seconds=r['time']-tail[0]['time'],pitch=r['pitch'],path=r['pathDeg'],touchAoA=r['aoaDeg'],n1=r['engines'][0]['n1'],peakCL=max(x['forces']['cl'] for x in tail))
   if case==cases[0]:writer=csv.DictWriter(fp,fieldnames=result);writer.writeheader()
   writer.writerow({k:round(v,3) if type(v)==float else v for k,v in result.items()});fp.flush()
 browser.close()
assert raw==source.read_bytes()
