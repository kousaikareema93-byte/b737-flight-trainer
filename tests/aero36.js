const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const Air=vm.runInNewContext(fs.readFileSync('airports.js','utf8')+'\n'+fs.readFileSync('physics.js','utf8')+'\nAir',{AC:{MTOW:79015}});
for(const kg of [46000,58000,65000])for(const flap of [15,30,40]){
 const p=(alpha,h)=>Air.polar(kg,1.225,150,0,flap,0,1,alpha,h);
 const level=p(null).equilibriumDeg;
 assert(Math.abs(p(level).lift-kg*Air.g)<1e-6);
 assert(p(level-1).lift<p(level).lift && p(level+1).lift>p(level).lift);
 assert(p(level,0).drag<p(level,4).drag && p(level,4).drag<p(level,100).drag);
 assert.equal(p(level,0).lift,p(level,100).lift);
 assert(p(25).lift<p(16).lift);
}
console.log('9 polar sweeps passed');
// Envelope around the OMAA test, assumed attitude inputs, not flight telemetry.
const rho=Air.atmosphere(82).rho,kg=66037.3;
function roll(kt,pitch){
 const p=Air.polar(kg,rho,kt,0,5,0,1,pitch,0);
 const thrust=Air.netThrust(rho,98.4);
 return {limit:p.limit,normal:(p.lift+thrust*Math.sin(pitch*Air.rad))/kg-Air.g};
}
const early=roll(157.1,2.5),late=roll(170,8);
assert(early.limit>1.08 && early.normal<0);
assert(late.normal>0);
console.log({early,late});
for(const flap of [5,15,30,40]){
 const critical=(1.50+.035*flap-.26-.025*flap)/.1;
 const polar=(a,h)=>Air.polar(58000,1.225,145,0,flap,0,1,a,h);
 const peak=polar(critical,100);
 assert(peak.cl>polar(critical-.5,100).cl && peak.cl>polar(critical+.5,100).cl);
 assert(Math.abs(peak.cl-(1.50+.035*flap))<1e-10);
 assert(Math.abs(polar(critical,0).induced/peak.induced-.55)<.001);
}
console.log('4 CL break and induced drag model checks passed');
