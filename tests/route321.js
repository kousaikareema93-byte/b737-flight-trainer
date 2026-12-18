// Synthetic import compatibility checks. No flight state or browser storage modified.
const assert=require('node:assert/strict'),vm=require('node:vm');
const src=require('node:fs').readFileSync('operations.js','utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const {importedRoute,routeSignature,validSegments}=vm.runInNewContext([
 section('function importedRoute(', 'async function readNavlog('),
 section('function navRows(', 'function routeBook('),
 section('function validRouteDistances(', 'function storeCompany('),
 '({importedRoute,routeSignature,validSegments})'
].join('\n'),{DWPS:['TDX01','TDX02','TDX03','TDX04']});
const f={dep:'TEST',arr:'DEMO',packet:{rev:2},nm:40,plan:{departure:'01',arrival:'02'}};
const json={origin:{icao_code:f.dep},destination:{icao_code:f.arr},params:{airac:'TEST-A'},
 navlog:{fix:[{ident:'SYN1',pos_lat:1,pos_long:2,distance:'20'},{ident:'SYN2',via_airway:'TRAIN',pos_lat:1,pos_long:3,distance:20}]}};
const parse=()=>({...importedRoute(f,json),rev:f.packet.rev});
f.referencePlan=parse();
const sig=routeSignature(f);
const rows=[{to:'SYN1',via:'DCT'},{to:'SYN2',via:'TRAIN'}];
assert(validSegments(f,rows));
assert(!validSegments(f,rows.slice(0,1)));
assert(!validSegments(f,rows.toReversed ? rows.toReversed() : [...rows].reverse()));
assert.equal(sig,routeSignature({...f,referencePlan:parse()}));
for(const change of [
 g=>g.packet.rev++,g=>g.referencePlan.cycle='TEST-B',g=>g.referencePlan.points[0][1]++,
 g=>g.referencePlan.rows[1][1]='DCT',g=>g.referencePlan.rows[0][2]++,g=>g.plan.departure='02',
 g=>g.plan.arrival='01',g=>g.arr='ELSE'
]){
 const g=structuredClone(f);change(g);assert.notEqual(sig,routeSignature(g));
}
json.navlog.fix[0].pos_lat=91;
assert.throws(parse,/FIELD/);
console.log('Synthetic import, cycle, revision, endpoints, coordinates, constraints on VIA/TO and distance passed');
