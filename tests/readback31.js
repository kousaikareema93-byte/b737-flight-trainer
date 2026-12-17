const assert=require('node:assert/strict');
const code=require('fs').readFileSync('crew.js','utf8');
eval(code.slice(code.indexOf('function readTokens'))+'\nglobalThis.check=checkReply');
for(const [form,good,bad] of [
 ['CLEARED TO OEJN SQUAWK 2405','Cleard to OEJN, Squawk two four zero five','Cleared to OEJN squawk 2406'],
 ['CLIMB TO 5000','climb to five thousand feet','climb to 5000 feet descend 4000'],
 ['MAINTAIN FL350','maintain flight level three five zero','maintain 350'],
 ['TAXI VIA ALPHA HOLD SHORT RUNWAY 12L','taxi via alfa, hold short rwy one two left','taxi via alpha hold short runway 12R'],
 ['BRAKE SET','parking brake set','brake set released'],
 ['REV 1 BLOCK 11000','revision one block 11,000 kg','revision 1 block 11001'],
 ['PAX 140','passengers one four zero','passengers one four nine'],
 ['HEADING 090','heading zero nine zero','heading 190'],
 ['SPEED 250','speed two five zero','speed 250 kg']
]){
 assert.equal(check('VAW773',good+', vaw seven seven three',[form]),'',good);
 for(const invalid of [bad,good+' NOT',good+' 999'])assert.ok(check('VAW773','VAW773 '+invalid,[form]),invalid);
 assert.ok(check('VAW773','VAW774 '+good,[form]));
}
console.log('9 positive, 36 negative vocabulary cases passed')
