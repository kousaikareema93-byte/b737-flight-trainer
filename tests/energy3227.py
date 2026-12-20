"""Isolated dynamics probes, never write to a user flight or browser storage."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
 Thread(target=srv.serve_forever,daemon=True).start()
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=b.new_page()
 p.goto('http://127.0.0.1:'+str(srv.server_port))
 p.context.set_offline(True)
 rows=p.evaluate("""()=>{
 const result=[];
 for(const kind of ['empty','slow','left','right','both','spool','speed','B','high','lv','vnav','stall','down','aux']){
 const s=sysDefault();
 Object.assign(s,{bat:true,irsAligned:true,eng1:'run',eng2:'run',gen1:true,gen2:true,pumpL:true,pumpR:true,hydEngA:true,hydEngB:true});
 delete s.units;
 const f={dep:'OMDB',arr:'OSDI',sys:s,missionStep:10,nm:1099,loadsheet:{zfw:55692},ofp:{block:11287,reserve:1800},fmc:{perf:true,pos:true,rte:true,v:{crzFL:350}},tq:{parkingBrake:false,thrust1:40,thrust2:40,flaps:0,speedBrake:'DOWN'},mcp:{ias:250,heading:90,altitude:35000}};
 const d=f.motion=Motion.initial(f);
 const speed=kind==='stall'?105:kind==='high'?326:kind==='slow'?138:kind==='speed'?225:250;
 const fuel=['empty','slow','stall'].includes(kind)?.08:5000;
 Object.assign(d,{air:true,time:300,alt:35000,hold:35000,peak:35000,speed,tas:Air.tas(speed,Air.atmosphere(35000)),along:320,gs:430,n1:52,n2:52,ap:true,channel:kind==='B'?'B':'A',at:true,vert:'ALT HOLD',fuel,burn:f.ofp.block-fuel});
 if(['lv','vnav','down'].includes(kind)){
 d.alt=22000;d.tas=Air.tas(speed,Air.atmosphere(d.alt));
 d.vert=kind==='vnav'?'VNAV':'LVL CHG';if(kind==='down')f.mcp.altitude=10000;
 }
 if(kind==='aux')Object.assign(s,{apuRun:true,apuGen:true,hydElecA:true,hydElecB:true});
 if(kind==='spool'){d.at=false;f.tq.thrust1=100;f.tq.thrust2=0}
 let jump=0,peak=0,low=999;
 const ticks=kind==='aux'?3000:1200;
 for(let i=0;i<ticks;i++){
 if(i===10){
 if(['left','both','aux'].includes(kind))s.eng1='off';
 if(['right','both','aux'].includes(kind))s.eng2='off';
 }
 const prev=f.tq.thrust1;
 Motion.tick(f,.1);
 jump=Math.max(jump,Math.abs(prev-f.tq.thrust1));
 peak=Math.max(peak,d.speed);low=Math.min(low,d.speed);
 if([0,19,99,1199,ticks-1].includes(i))result.push({kind,i,alt:d.alt,ias:d.speed,vs:d.vs,peak,low,jump,lever:f.tq.thrust1,n1:d.n1,n2:d.n2,ff:d.ff1+d.ff2,burn:d.burn,margin:d.margin,tas:d.tas,fuel:d.fuel,ap:d.ap,at:d.at,ac:grid(s).any,hyd:loads(s).controls});
 }
 }
 return result
 }""")
 for row in rows:print(json.dumps({k:round(v,3) if type(v)==float else v for k,v in row.items()}))
 end={r['kind']:r for r in rows if r['i']>=1199}
 for r in rows:
    assert abs(r['fuel']+r['burn']-11287)<1e-5,r
    assert r['jump']<=2.251,r
 for k in ['both','empty','slow','stall']:
    r=end[k]
    assert r['alt']<34000 and r['vs']<0 and r['ff']==0 and not any(r[x] for x in ('ap','at','ac','hyd','n1','n2')),r
    assert (r['fuel']>0)==(k=='both')
 assert end['stall']['margin']<1
 for k,n in [('left','n1'),('right','n2')]:
    r=end[k]
    assert r[n]==0 and r['ac'] and r['hyd'] and r['ff']>0,r
 assert not end['left']['ap'] and end['right']['ap']
 assert end['B']['ap']
 aux=end['aux']
 assert aux['ac'] and aux['hyd'] and aux['ap'] and not aux['at'] and aux['ff']==0 and aux['alt']<34000,aux
 for k in ('speed','B','high','lv','down','right'):
    assert abs(end[k]['ias']-250)<1,end[k]
 assert end['lv']['peak']<252 and end['lv']['alt']>25000 and end['down']['alt']<20000
 assert end['vnav']['alt']>24000 and end['vnav']['peak']<=271
 initial=next(r for r in rows if r['kind']=='spool')
 assert 52<initial['n1']<54 and 50<initial['n2']<52
 assert end['spool']['n1']==100 and end['spool']['n2']==20
 print('All',len(end),'isolated scenarios passed')
