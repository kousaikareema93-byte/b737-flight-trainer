// Isolate capture logic from flight trials. No changes to flight saves.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync('motion.js','utf8');
const run=vm.runInNewContext(src.slice(src.indexOf(' function approachGate('),src.indexOf(' function select('))+';capture',{
 delta:(x,y)=>(x-y+540)%360-180,flareContinuation:()=>false,Crew:{deviations:f=>f.e},
 record:()=>{},resetIntervention:()=>{}
});
function check(loc,gs,heading,trackT,lateral,vertical){
 const motion={ap:true,app:true,course:359,lat:'LNAV',vert:'VNAV',heading,trackT};
 run({motion,e:{loc,gs}});
 assert.deepEqual([motion.lat,motion.vert],[lateral,vertical]);
}
check(0,0,1,0,'LOC','G/S');
check(0,0,1,179,'LNAV','VNAV');
check(0,0,24,10,'LNAV','VNAV');
check(1,0,359,359,'LNAV','VNAV');
check(-.9,.02,359,359,'LOC','VNAV');
check(0,-.21,359,359,'LOC','VNAV');
check(.9,-.2,359,undefined,'LOC','G/S');
console.log('7 SIM capture boundary cases passed')
