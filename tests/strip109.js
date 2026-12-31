// Compare untouched LAB2 inputs with a disposable engineering build.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function load(root){
 const read=name=>fs.readFileSync(root+'/'+name,'utf8');
 const ops=read('operations.js'),version=ops.match(/const issuedRating=.*?;/),section=(a,b)=>ops.slice(ops.indexOf('function '+a+'('),ops.indexOf('function '+b+'('));
 return vm.runInNewContext(read('index.html').match(/const AC = .*?;/)[0]+'\n'+read('airports.js')+'\n'+read('physics.js')+'\n'+(version?.[0]||'')+section('ratingLever','compareLab')+section('stripRun','stripLimit')+';stripRun')
}
const run=load('.'),lab=load(process.argv[2]),prior=process.argv[4]&&load(process.argv[4]);
const f=JSON.parse(fs.readFileSync(process.argv[3])).flights['F1798468856071-72bqfa'];
const card=f.efb.external;
for(const kg of [60000,card.inputs.tow*1,74000])for(const temp of [0,20,35]){
 const [a,b]=[run,lab].map(fn=>fn(f,card.inputs,kg,'LAB2',temp,true));
 if(kg===+card.inputs.tow&&temp===20)assert.equal(a.required,card.required);
 assert(a.vr===b.vr&&a.n1===b.n1&&b.required>a.required&&b.burn>a.burn);
 if(prior){
  const old=prior(f,card.inputs,kg,'LAB2',temp,true);
  assert.equal(old.vr,b.vr);assert.equal(old.n1,b.n1);
  console.log(kg,temp,b.vr,b.n1,old.required,b.required,old.burn.toFixed(3),b.burn.toFixed(3));continue;
 }
 console.log(kg,temp,a.vr,a.n1,a.required,b.required,a.burn.toFixed(3),b.burn.toFixed(3));
}
