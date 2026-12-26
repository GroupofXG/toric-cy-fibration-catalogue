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
`,ctx);
console.log('Synthetic projection, signature and pair tests passed.');
