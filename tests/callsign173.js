// R029: exercise the production parser with the reported callsign.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const text=fs.readFileSync('crew.js','utf8');
const parse=vm.runInNewContext(text.slice(text.indexOf('function readTokens('),text.indexOf('\n}',text.indexOf('function checkReply('))+2)+';checkReply');
const order='Cleared to land runway 08L';
const check=s=>parse('VAW483',s,[order]);
for(const id of ['VAW483','VAW 483','VAW FOUR EIGHT THREE','VAW FOWER EIGHT TREE']){
  assert.equal(check(id+', '+order),'');
  assert.equal(check(order+' '+id),'');
}
for(const id of ['VAW48','VAW4831','VAW438','VAW140','VAW FOUR EIGHT TWO','','OTHER483']){
  assert.match(check(id+' '+order),/CALLSIGN/);
}
assert.ok(check('VAW483 '+order+' VAW140'));
assert.ok(check('VAW483 VAW483 '+order));
console.log('R029: 8 accepted, 9 rejected');
