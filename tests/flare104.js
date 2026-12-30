// Predicate-only safety probes. No flight state or stage modified.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('motion.js','utf8');
const fn=(a,b)=>src.slice(src.indexOf(' function '+a+'('),src.indexOf(' function '+b+'('));
const guard=vm.runInNewContext(fn('flareContinuation','cancelApp')+fn('canFlare','finalTrend')+';flareContinuation',{
 Air:{end:()=>({elev:26,length:4000,displaced:0,width:60})},
 Crew:{gear:f=>f.motion.gear},grid:s=>s,loads:s=>s
});
function probe(motion={},sys={},stage=13){
 return guard({motion:{app:true,air:true,ap:true,flare:true,flareArm:true,gear:1,lat:'LOC',vert:'G/S',along:918.01,cross:0,alt:41,flapActual:30,...motion},
 sys:{any:true,controls:true,ilsExercise:true,irsAligned:true,...sys},missionStep:stage,plan:{},nm:918});
}
assert(probe());assert(probe({flapActual:40}));
for(const k of ['app','air','ap','flare','flareArm'])assert(!probe({[k]:false}),k);
for(const k of ['any','controls','ilsExercise','irsAligned'])assert(!probe({},{[k]:false}),k);
for(const x of [{ga:1},{gear:.8},{flapActual:15},{lat:'ROLL'},{vert:'PITCH'},{along:917.9},{along:921},{cross:.02},{cross:-.02},{alt:127}])assert(!probe(x));
assert(!probe({},{},12));
console.log('2 eligible and 20 excluded cases passed; no new capture or implicit assistance');
