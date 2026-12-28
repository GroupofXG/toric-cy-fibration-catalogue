'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert').strict;
async function test(list,expected){
 let n=0;
 const ctx=vm.createContext({setTimeout:f=>f(),fetch:async (u,opt)=>{
  const status=list[n++];
  if(n>1)assert.equal(opt.cache,'reload');
  if(!status)throw new TypeError('Disconnected');
  return {status,headers:{get:()=>null}};
 }});
 const fetchData=vm.runInContext(fs.readFileSync('docs/network.js','utf8')+'\ncatalogueFetch',ctx);
 const r=await fetchData('data/manifest.json');
 assert.equal(r.status,expected);assert.equal(n,list.length);
}
(async()=>{
 await test([503,200],200);
 await test([0,502,200],200);
 await test([404],404);
 await test([503,503,503],503);
 console.log('Retry and failure handling passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
