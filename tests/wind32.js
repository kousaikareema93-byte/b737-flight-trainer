const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8'),html=read('index.html');
const {Air,Fields,stationWind}=vm.runInNewContext([
 read('airports.js'),html.slice(html.indexOf('function stationWind('),html.indexOf('function windLabel(')),read('physics.js'),'({Air,Fields,stationWind})'
].join('\n'));
let count=0;
for(const dep in Fields)for(const arr in Fields)if(dep!==arr){
 for(const {heading:h} of Object.values(Fields[arr].ends)){
  const f={dep,arr,nm:200,motion:{},plan:{wxModel:1,direction:355,wind:21}};
  const project=({wind,direction})=>[wind*Math.cos((direction+180-h)*Math.PI/180),wind*Math.sin((direction+180-h)*Math.PI/180)];
  const a=project(f.plan),b=project(stationWind(f,arr));
  for(const [along,touch,t,wxModel] of [[0,false,0,1],[100,false,.5,1],[200,false,1,1],[0,true,1,1],[200,true,0,0]]){
   f.motion={along,touch};f.plan.wxModel=wxModel;
   const w=Air.flightWind(f,h);
   [w.along,w.cross].forEach((v,i)=>assert(Math.abs(v-(a[i]*(1-t)+b[i]*t))<1e-9,dep+arr+h));
   count++;
  }
 }
}
assert(count>0);console.log(count,'wind checks passed');
for(const [direction,expected] of [[0,'HW 10.0 / X 0.0 KT'],[90,'HW 0.0 / X 10.0 FROM RIGHT KT'],[180,'TW 10.0 / X 0.0 KT'],[270,'HW 0.0 / X 10.0 FROM LEFT KT']]){
 for(const heading of [0,121,357]){
  const w=Air.wind({plan:{direction:(heading+direction)%360,wind:10}},heading);
  assert.equal(Air.windText(w),expected);
 }
}
assert.equal(Air.windText({along:0.001,cross:-0.001}),'HW 0.0 / X 0.0 KT');
assert.equal(Air.windText({}),'WIND N/A');
console.log('Pilot-relative wind side, reciprocal, zero and missing passed');
