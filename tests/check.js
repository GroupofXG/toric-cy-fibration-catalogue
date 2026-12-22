'use strict';
const fs=require('fs'), vm=require('vm'),assert=require('assert').strict;
const ctx=vm.createContext({self:{CATALOGUE_MANIFEST:null},assert});
const script=fs.readFileSync('docs/model.js','utf8');
vm.runInContext(script+String.raw`
const groups=new Map();
for(const line of samples){
 const r=parseRow(line);
 if(!groups.has(r.slot))groups.set(r.slot,[]);
 groups.get(r.slot).push(r);
 if(r.flat)assert.equal(r.hy-r.v+29*r.t,273);
}
const query=(mode,a)=>Array.from(groups.values()).flatMap(group=>[...matches(group,mode,a)]);
assert.equal(query('rows',{}).length,samples.length);
assert.equal(query('pairs',{}).length,9);
assert.equal(query('pairs',{k3:'1'}).length,6);
assert.equal(query('pairs',{f:'10',other:'8',size:'3'}).length,1);
assert.equal(query('rows',{g:'A1'}).length,7);
assert.equal(query('rows',{g:'A12'}).length,0);
assert.equal(bits('8000000000000000001').join(','),'0,75');
`,ctx);
console.log('Synthetic search tests passed.');
