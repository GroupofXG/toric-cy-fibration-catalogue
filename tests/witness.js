'use strict';
// Check the standalone browser computation against both independently
// verifiable simplex cases. No network or production data required.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=name=>fs.readFileSync('docs/'+name+'.js','utf8');
const {reconstruct,checkCones,baseSectors}=vm.runInNewContext(source('witness')+'\n'+source('evidence')+
 '\n;({reconstruct,checkCones,baseSectors})',{self:{}});
for(const kind of ['sat','unsat']){
 const {vertices,projection:matrix,rays:fan,reduced_points}=JSON.parse(fs.readFileSync('examples/'+kind+'.json'));
 if(kind==='unsat'){
  assert.throws(()=>reconstruct({vertices,matrix,fan}),/compatible lift/);
  continue;
 }
 const r=reconstruct({vertices,matrix,fan});
 assert.equal(JSON.stringify(r.points),JSON.stringify(reduced_points));
 assert.equal(r.volume,27);
 assert.equal(r.cones.length,9);
 const order=r.points.map((_,i)=>i);
 assert(checkCones(r.points,order,r.heights,r.cones).complete);
 assert(baseSectors(r.points,r.cones,matrix,fan).every(x=>x>=0));
 assert(!checkCones(r.points,order,r.heights,r.cones.slice(1)).complete);
 assert(!checkCones(r.points,order,r.heights.map(()=>'0'),r.cones).complete);
}
console.log('Reconstruction, excluded segment, missing cone and invalid lift checks passed.');
