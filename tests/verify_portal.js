'use strict';
// Run on the assembled Pages tree. Reads only local files.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto,createHash}=require('node:crypto'),assert=require('node:assert/strict');
const root=process.argv[2]||'public';
const bytes=f=>fs.readFileSync(path.join(root,f));
const source=f=>bytes(f).toString();
const hash=f=>createHash('sha256').update(bytes(f)).digest('hex');
const config={crypto:webcrypto,console,Response,URL,URLSearchParams,TextDecoder,TextEncoder,Blob,
 location:new URL('https://localhost/'),self:{},importScripts(){},onmessage:null,
 catalogueFetch:async f=>new Response(bytes(f))};
async function run(){
 const client=vm.runInNewContext(source('reader.js')+'\n;({loadKSIndex,readerRevision})',config);
 const index=await client.loadKSIndex();
 assert.match(client.readerRevision,/^[0-9a-f]{40}$/);
 assert.equal(index.files.size,54);
 assert.equal(index.certs.size,9620);
 let n=0,blocks=0;
 for(const v of index.byH.values()){
  assert.equal(v.geometry.length,v.candidates.length);
  let k=1;
  for(let i=0;i<v.geometry.length;i++){
   const row=v.geometry[i].row;
   assert.equal(row[1],k);k+=row[2];
   assert.deepEqual(row.slice(0,3),v.candidates[i].row.slice(0,3));
  }
  assert.equal(k,v.total+1);n+=v.total;blocks+=v.geometry.length;
 }
 assert.equal(n,473800776);assert.equal(blocks,2676);
 assert.equal([...index.certs.values()].reduce((s,c)=>s+c.row[4],0),6768088);
 // Load the table and reference-file definitions without starting the UI.
 const tables=source('tables.js').split('\nloadTables().catch(')[0];
 const lib=vm.runInNewContext(tables+'\n;({publishedHashes,documents,docPaths,parseCSV,statsInfo})',config);
 const manifest=JSON.parse(source('data/manifest.json'));
 for(const [file,wanted] of Object.entries(lib.publishedHashes))assert.equal(hash(file),wanted,file);
 for(const group of lib.documents)for(const [key] of group.entries){
  assert.ok(bytes(lib.docPaths[key]||key).length>0,key);
 }
 const csv=manifest.tables.map(t=>'data/'+t.path).concat(Object.keys(lib.statsInfo).map(f=>f==='pair_counts.csv'?'data/'+f:'paper/'+f));
 assert.equal(new Set(csv).size,21);
 for(const file of csv)assert.ok(lib.parseCSV(source(file)).length>1,file);
 assert.equal(lib.parseCSV('a,b\r\n1,"A,""B"""\r\n')[1][1],'A,"B"');
 const sample='{"id":"P7_K5","series":"test","points":[],"candidates":[[0,1]],"decisions":[[7,[0],"SAT_EXACT_FRST",{"height":99999999999999999999999}],[11,[],"UNSAT_EXACT_PREFLIGHT",{}]]}';
 const messages=[];
 const proof=vm.runInNewContext(source('reader.js')+'\n'+source('proof-worker.js')+'\n'+source('proof-view.js')+
  '\n;({read:b=>state=readIndex(b,{row:[7,5,"test",1,2]}),select,show,displayJSON})',{...config,postMessage:m=>messages.push(m)});
 proof.read(Buffer.from(sample));
 proof.select({kind:'SAT',label:'0',route:'',wanted:7});
 assert.equal(messages[0].count,1);assert.equal(messages[0].focus,0);
 proof.show({i:0});
 assert.ok(proof.displayJSON(messages[1].body).includes('99999999999999999999999'));
 console.log('PASS · 54 volumes, 9,620 certificates, 21 CSVs and all reference files');
}
run().catch(e=>{console.error(e);process.exitCode=1});
