// Frozen-input bench replay only. No flight is edited, created, or scored.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('motion.js','utf8');
const step=vm.runInNewContext(code.slice(code.indexOf(' function freePitchStep('),code.indexOf(' function longitudinal('))+'; freePitchStep');
const r=JSON.parse(fs.readFileSync(process.argv[2])).parts.flatMap(p=>p.rows);
const start=r.findLastIndex(x=>x.event==='YOKE RELEASE stick'),x=r[start];
assert.equal(x.elevator,-1.56);
assert.equal(x.stick,0);
// Exact slew and hold integral should compose with subdivided time
// when the aerodynamic input and damping are frozen over the same tick.
for(const from of [-15,-3,-1.56,-.01,0,1,15])for(const to of [-15,-.5,0,15]){
 const move=(e,t)=>e+Math.sign(to-e)*Math.min(20*t,Math.abs(to-e));
 const once=step(.1,-.49,from,move(from,.1),1.23,5.8,4.5,20);
 let e=from,q=-.49,theta=0;
 for(let i=0;i<10;i++){
  const z=step(.01,q,e,move(e,.01),1.23-theta,5.8,4.5,20);
  e=move(e,.01);q=z.next;theta+=z.rotation;
 }
 assert(Math.abs(once.next-q)<1e-10&&Math.abs(once.rotation-theta)<1e-10);
}
console.log('28/28 slew integrals, 100 ms vs 10 x 10 ms');
for(const version of [90,98]){
 let q=x.pitchRate,pitch=x.pitch,e=x.elevator;
 for(let i=0;i<3;i++){
  const prev=r[start+i],cur=r[start+i+1],h=cur.time-prev.time;
  const surface=cur.elevator,k=3*(prev.ias/150)**2;
  const rest=4-(pitch-prev.pathDeg);
  const damping=(version===90?3:2*Math.sqrt(3))*k/3*150/prev.tas;
  if(version===90){
   q+=h*(k*(surface+rest)-damping*q);pitch+=q*h;
   assert(Math.abs(q-cur.pitchRate)<1e-7);
  }else{
   const z=step(h,q,e,surface,rest,k,damping,20);
   q=z.next;pitch+=z.rotation;
  }
  e=surface;
  console.log(version,cur.time.toFixed(1),pitch.toFixed(4),q.toFixed(4));
 }
}
// Closed form for the critical case at fixed path and fixed elevator.
// Nonzero trim offsets change equilibrium, not damping. No pitch hold.
let count=0,worst=0;
for(const omega of [1,Math.sqrt(3),3])for(const offset of [-2,0,2])
for(const rate of [-2,0,2])for(const dt of [.1,.05,.025]){
 let q=rate,y=0;
 for(let i=1;i<=10/dt;i++){
  const z=step(dt,q,0,0,offset-y,omega**2,2*omega,20);
  q=z.next;y+=z.rotation;
  const t=i*dt,b=rate-omega*offset,decay=Math.exp(-omega*t);
  worst=Math.max(worst,Math.abs(y-(offset+(b*t-offset)*decay)),Math.abs(q-(rate-omega*b*t)*decay));
 }
 count++;
}
console.log(count,'critical damping reference cases, peak absolute error (deg or deg/s)',worst);
assert(worst<1e-8);
// Constant gamma-dot, slewing then holding, vs independently split ticks.
for(const pathRate of [-4,-1,0,1,4])for(const from of [-1.56,0,1.56]){
 const once=step(.1,-.49,from,0,1.23,5.8,4.5,20,pathRate);
 let q=-.49,rotation=0,e=from;
 for(let i=0;i<10;i++){
  const next=Math.sign(e)*Math.max(0,Math.abs(e)-.2);
  const z=step(.01,q,e,next,1.23-rotation+pathRate*i*.01,5.8,4.5,20,pathRate);
  q=z.next;rotation+=z.rotation;e=next;
 }
 assert(Math.abs(once.next-q)<1e-9&&Math.abs(once.rotation-rotation)<1e-9);
}
console.log('15/15 varying flight path composition checks');
