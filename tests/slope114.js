// Display boundaries only, not validation of airport optics.
const src=require('node:fs').readFileSync('sim.js','utf8'),assert=require('node:assert/strict');
const lights=require('node:vm').runInNewContext(src.slice(src.indexOf(' function slopeLights('),src.indexOf(' function runwayAvailable('))+';slopeLights');
for(const [angle,count] of [[0,0],[2.49,0],[2.5,1],[2.79,1],[2.8,2],[3,2],[3.2,2],[3.21,3],[3.5,4],[9,4]]){
 const svg=lights(angle);
 assert.equal(svg.match(/<circle/g).length,4);
 assert.equal((svg.match(/stroke="#101820" fill="white"/g)||[]).length,count);
}
console.log('10 slope light boundaries passed')
