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
