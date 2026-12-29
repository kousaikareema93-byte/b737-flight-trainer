// Analytic geometry probes, not operational flights. Real coordinates in Fields.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=n=>fs.readFileSync(n,'utf8'), ops=code('operations.js'), m=code('motion.js');
const api=vm.runInNewContext(code('airports.js')+'\n'+ops.slice(ops.indexOf('function sphereLeg('),ops.indexOf('function geoFrame('))+m.slice(m.indexOf(' const rad='),m.indexOf(' const lateral='))+
 m.slice(m.indexOf(' function pointAt('),m.indexOf(' function tod('))+
 m.slice(m.indexOf(' function departure('),m.indexOf(' function captures('))+
 'const Air={end:(f,a=true)=>a?Fields[f.arr].ends[f.plan.arrival]:Fields[f.dep].ends[f.plan.departure]};({pointAt,sphereLeg,Fields,arrivalPlan,arrivalFrame,delta})');
let n=0;
for(const arr of ['OEJN','OTHH','OSDI']){
 const field=api.Fields[arr];
 for(const [runway,r] of Object.entries(field.ends)){
  for(const side of [-1,1]){
   const d={air:true,gs:180,geoDeparture:true,accelCue:1840,arrSide:side,arrStep:0,dr:api.Fields.OMDB.coords.slice()};
   const f={dep:'OMDB',arr,plan:{departure:'12L',arrival:runway},motion:d,nm:500};
   const p=api.arrivalPlan(f);
   assert(Math.abs(api.sphereLeg(p.base,p.join,p.base).length-16)<1e-7);
   assert(Math.abs(p.line.length-22)<1e-7);
   const pt=api.pointAt(field.coords,r.heading+180,8);
   d.arrStep=2;d.dr=pt;
   assert(api.arrivalFrame(f));
   assert.equal(pt,d.dr);
   assert(Math.abs(d.along-492)<1e-7&&Math.abs(d.cross)<1e-7);
   assert(Math.abs(api.delta(d.course,r.heading))<.3);
   d.dr=api.pointAt(field.coords,r.heading,2);
   api.arrivalFrame(f);
   assert(Math.abs(d.along-502)<1e-7);
   d.ga=1;assert(!api.arrivalFrame(f));
   d.ga=0;d.useImport=true;assert(!api.arrivalFrame(f));
   n++;
  }
 }
}
console.log(n,'both-side runway projections, signed remaining distance, GA and imported-route exclusion');
