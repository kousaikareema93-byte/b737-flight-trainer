// Pure limit lookup. No flight or storage access.
const assert=require('node:assert/strict');
const source=require('node:fs').readFileSync('motion.js','utf8');
const {flapLimit}=require('node:vm').runInNewContext(source+'\nMotion');
for(const [flapActual,limit] of [[0,Infinity],[.5,250],[1,250],[2,250],[5,250],
  [5.01,210],[10,210],[10.01,200],[15,200],[18,190],[25,190],[28,175],[30,175],[35,162],[40,162]]){
  assert.equal(flapLimit({flapActual}),limit);
}
console.log('15 flap positions passed');
