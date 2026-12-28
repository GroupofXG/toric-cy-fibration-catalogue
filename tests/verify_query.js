'use strict';
// Run the browser's own decoders on the assembled site, with network disabled.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto'),assert=require('node:assert/strict');
const root=process.argv[2]||'public';
const source=f=>fs.readFileSync(path.join(root,f));
const context={
 self:{'xz-decompress':{},CATALOGUE_MANIFEST:'data/manifest.json'},Blob,Response,URL,TextDecoder,
 crypto:webcrypto,DecompressionStream,console,
 catalogueFetch:async f=>new Response(source(f.split('?')[0]))
};
const test=vm.runInNewContext(['model','reader','ks-codec','joined'].map(x=>source(x+'.js')).join('\n')+String.raw`
let manifest=JSON.parse(core),answer;
function postMessage(x){if(x.kind==='results')answer=x}
async function check(){
 await ks();const n=()=>true,tot=b=>b.reduce((s,c)=>s+c,0);
 assert.equal(blocks.length,2676);
 for(const [kind,mode,a,expected] of [
  ['m','rows',{status:'all'},2264992252],
  ['m','rows',{status:'excluded'},2113784343],
  ['m','rows',{flat:'1'},89022029],
  ['m','rows',{flat:'0'},62185880],
  ['mp','polys',{},473800776],
  ['mp','polys',{status:'ok'},114663768],
  ['n','polys',{nc:'0'},29223],
  ['g','polys',{h:'7'},50376],
  ['x','rows',{h:'7',j:'55',nc:'1..',status:'excluded',f:'1'},637],
  ['xp','polys',{h:'7',j:'55',nc:'1..',status:'excluded',f:'1'},465]
 ])assert.equal(tot(await histogram(kind,mode,a,n)),expected);
 const phys=await physicalCounts({flat:'1'});
 assert.equal(tot([...phys.values()]),89022029);
 for(const [mode,a,count] of [
  ['polys',{cert:'with'},9620],
  ['rows',{status:'all',cert:'with'},71511],
  ['rows',{cert:'with'},17557],
  ['polys',{method:'UNSAT_AT_LEAST_SIGNATURE_NEW_QUOTIENT_FAN_RAY'},9]
 ]){
  await certified({a,mode,offset:0,limit:12});
  assert.equal(answer.hits,count);
 }
}
check()
`,{...context,core:source('data/manifest.json').toString(),assert});
test.then(()=>console.log('Cross-release filter totals and joins verified.')).catch(e=>{console.error(e);process.exitCode=1});
