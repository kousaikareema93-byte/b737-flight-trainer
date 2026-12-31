// Pure indication truth table. No simulator state is injected.
const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
const src=fs.readFileSync('motion.js','utf8');
const run=vm.runInNewContext(src.slice(src.indexOf(' function manualCap('),src.indexOf(' function thrustHold('))+';climbIndication',{
 EnergyPlan:{active:f=>f.enabled,schedule:()=>({n1:87})},Air:{end:()=>({elev:100})},mcpState:f=>f.mcp,powered:(s,d,i)=>i<=s
});
const base={air:true,ap:true,at:true,alt:2100,reduceCue:2000,vert:'VNAV'};
let n=0;
function check(expect,delta={},step=9,sys=2,altitude=5000,enabled=true){
 const label=run({motion:{...base,...delta},missionStep:step,sys,mcp:{altitude},enabled},{alt:altitude});
 assert(label.endsWith(expect),label);n++;
}
check('CAP 87%');check('CAP 87%',{vert:'LVL CHG'});
check('TARGET 87%',{ap:false,manualClb:true});
for(const d of [{ap:false},{air:false},{at:false},{alt:2099},{ga:true},{vert:'ALT HOLD'},{takeoffPower:true},{at:false,manualClb:true,ap:false}])check('INACTIVE',d);
for(const step of [8,10,11,13])check('INACTIVE',{},step);
check('INACTIVE',{},9,1);check('INACTIVE',{},9,2,2104);
check('REF OFF',{},9,2,5000,false);
console.log(n,'indication cases passed');
