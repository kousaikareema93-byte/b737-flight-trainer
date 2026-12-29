// Mathematical fixtures only. Do not create a simulator session or assign a grade.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('motion.js','utf8');
const trend=vm.runInNewContext(code.slice(code.indexOf(' function finalTrend('),code.indexOf(' function interceptHeading('))+';finalTrend',{
 Air:{end:()=>({elev:12,width:60,length:4850,displaced:0})},delta:(a,b)=>(a-b+540)%360-180,rad:Math.PI/180,knot:1852/3600
});
const probe=overrides=>trend({nm:204,plan:{},missionStep:13,motion:{air:true,course:359,trackT:359,gs:120,alt:512,vs:-1000,along:203,cross:0,...overrides}});
const center=probe({});
assert.equal(center.zone,'FIRST THIRD');
assert.equal(center.offset,0);
assert.equal(center.outside,false);
assert(probe({trackT:1}).outside);
assert(probe({trackT:357}).lateral<0);
assert.equal(probe({cross:30/1852}).outside,false);
assert.equal(probe({cross:-31/1852}).outside,true);
assert.equal(probe({along:202}).zone,'SHORT');
assert.equal(probe({along:204}).zone,'LONG');
assert.equal(probe({along:206}).zone,'BEYOND');
for(const option of [{ga:1},{air:false},{vs:0},{vs:500},{alt:12},{trackT:179},{trackT:undefined}])assert.equal(probe(option),null);
console.log('17 checks passed: local projection, signs, boundaries and suppression');
