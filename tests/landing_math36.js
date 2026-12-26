// Unit fixture only. No flight, checklist or browser state changes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(file,'utf8');
const calc=vm.runInNewContext([read('airports.js'),read('physics.js'),read('crew.js'),
 'Arrival.speeds'].join('\n'),{AC:{MTOW:79015},fuelNow:f=>f.fuel,stationWind:f=>f.plan});
let n=0;
for(const kg of [46000,58000,65000]){
 for(const flaps of [30,40]){
  const ref=Math.ceil(1.3*Math.sqrt(kg*2*9.80665/(1.225*124*(flaps===30?2.55:2.9)))*3600/1852);
  for(const [offset,wind,plus] of [[0,0,5],[0,16,8],[0,40,15],[90,16,5],[180,16,5]]){
   const v=calc({arr:'OTHH',fuel:3000,loadsheet:{zfw:kg-3000},plan:{arrival:'34R',direction:(336+offset)%360,wind}},flaps);
   assert.equal(v.kg,kg);
   assert.equal(v.ref,ref);
   assert.equal(v.app,ref+plus);
   n++;
  }
 }
}
console.log(n,'SIM landing speed cases passed');
