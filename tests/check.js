'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert').strict;
const ctx=vm.createContext({self:{CATALOGUE_MANIFEST:null},assert});
vm.runInContext(fs.readFileSync('docs/model.js','utf8')+String.raw`
const groups=new Map();
for(const line of fixtures()){
 const r=parseRow(line);
 if(!groups.has(r.slot))groups.set(r.slot,[]);
 groups.get(r.slot).push(r);
 assert.equal(r.flat===1,r.algebra!==null);
 assert.equal(r.smooth===1,r.fan.every((v,i)=>det(v,r.fan[(i+1)%r.rays])===1));
}
const query=(mode,a)=>Array.from(groups.values()).flatMap(group=>[...matches(group,mode,a)]);
assert.equal(query('rows',{}).length,fixtures().length);
assert.equal(query('pairs',{}).length,9);
assert.equal(query('pairs',{f:'10',other:'8',size:'3'}).length,1);
assert.equal(query('pairs',{f:'10',other:'8',k3:'1'}).length,1);
assert.equal(query('sets',{fibers:'F10,F8',relation:'exact'}).length,2);
assert.equal(query('sets',{fibers:'F10,F8'}).length,3);
assert.equal(query('sets',{fibers:'F10,F10'}).length,0);
assert.equal(query('sets',{length:'0'}).length,9);
assert.equal(query('rows',{g:'A12'}).length,0);
assert.equal(query('rows',{tor:'3'}).length,1);
assert.equal(query('rows',{solo:'0',h:'7'}).length,1);
assert.equal(query('sets',{h:'11',length:'3'}).length,0);
assert.equal(query('pairs',{h:'11'}).length,3);
assert(!relevant({h:1,ix:[1,1,1,1,1,3,3]},{tor:'2'},'rows'));
const first=groups.get(1)[0],other=groups.get(1)[1];
const test=[{...first,pair:{[other.q]:2},sets:[[first.q]],degree:1},
 {...other,pair:{[first.q]:2},sets:[[other.q]],degree:2}];
assert.equal([...matches(test,'pairs',{space:'cy'})].length,1);
assert.equal([...matches(test,'pairs',{space:'full'})].length,0);
assert.equal([...matches(test,'pairs',{space:'reduced'})].length,0);
assert.equal([...matches(test,'pairs',{elliptic:'1'})].length,0);
assert.equal([...matches(test,'rows',{section:'0'})].length,1);
assert(relevant({h:7,ix:[65535,3,1,1,1,3,4]},{space:'cy',f:'8',other:'4'},'pairs'));
assert.equal(derived({...first,h:7,rays:4,rank:1,algebra:'A1^3',degree:1}).H_gravitational,254);
assert.equal(derived({...first,h:7,rays:4,rank:1,algebra:'A1^3',degree:2}).H_gravitational,null);
`,ctx);
console.log('Synthetic projection, signature and pair tests passed.');
