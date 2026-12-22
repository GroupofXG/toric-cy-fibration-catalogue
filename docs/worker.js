'use strict';
importScripts('config.js','model.js');
let base,manifest;
const cache=new Map();
async function init(){
 if(demo){
  const hs=[...new Set(samples.map(s=>+s.split('\t')[0]))];
  manifest={version:'preview',shards:hs.map(h=>({h,first:1,last:99,bytes:0}))};
 }else{
  base=new URL(self.CATALOGUE_MANIFEST,self.location.href);
  const res=await fetch(base,{cache:'no-cache'});
  if(!res.ok)throw Error('Cannot load the catalogue manifest.');
  manifest=await res.json();
  if(manifest.schema!==1||!manifest.shards || !manifest.shards.length)throw Error('Unsupported catalogue version.');
 }
 postMessage({kind:'ready',version:manifest.version,shards:manifest.shards.map(({h,bytes})=>({h,bytes}))});
}
async function shard(s){
 if(demo)return samples.filter(line=>line.startsWith(s.h+'\t'));
 if(cache.has(s.path))return cache.get(s.path);
 const url=new URL(s.path,base);
 const resp=await fetch(url);
 if(!resp.ok)throw Error('Could not load shard '+s.path+'. Try the search again.');
 const blob=await resp.blob();
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 if(hex!==s.sha256)throw Error('Checksum mismatch in '+s.path+'. Results withheld.');
 const raw=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const lines=raw.trimEnd().split('\n');
 if(lines.length!==s.rows)throw Error('Unexpected row count in '+s.path);
 if(cache.size>=3)cache.delete(cache.keys().next().value);
 cache.set(s.path,lines);
 return lines;
}
async function search({mode,a,id,offset,limit,exact}){
 if(!id && mode==='census' && manifest.counts && Object.keys(a).every(k=>['h','f','sec','flat'].includes(k))){
  const table=new Map();
  let hits=0;
  for(const [h,f,sec,flat,co,nested,n] of manifest.counts){
   if(!match({h,f,sec,flat},{...a}))continue;
   if(!table.has(f))table.set(f,{f,n:0,flat:0,ell:0,co:0,nested:0});
   const c=table.get(f);c.n+=n;c.flat+=flat*n;c.ell+=sec*flat*n;
   c.co+=co*n;c.nested+=nested*n;hits+=n;
  }
  postMessage({kind:'results',rows:[...table.values()].sort((a,b)=>a.f-b.f),hits,more:false});
  return;
 }
 const chunks=manifest.shards.filter(s=>(!a.h||+a.h===s.h)&&(!id||id.slot>=s.first&&id.slot<=s.last));
 let hits=0,idx=0;
 const rows=[],totals=new Map();
 function consume(group){
  if(id){
   if(group[0].slot===id.slot && (id.q===undefined||group.some(r=>r.q===id.q))){
    postMessage({kind:'record',group,id});return true;
   }
   return false;
  }
  for(const x of matches(group,mode,a)){
   if(mode==='census'){
    const f=x.r.f;
    if(!totals.has(f))totals.set(f,{f,n:0,flat:0,ell:0,co:0,nested:0});
    const c=totals.get(f);c.n++;c.flat+=x.r.flat;c.ell+=x.r.sec*x.r.flat;
    c.co+=Number(x.r.masks!=='.');c.nested+=Number(x.r.winds!=='.');
   }else if(hits>=offset && rows.length<limit)rows.push(x);
   hits++;
   if(mode!=='census'&&!exact&&hits>offset+limit){
    postMessage({kind:'results',rows,hits,more:true});return true;
   }
  }
  return false;
 }
 for(const s of chunks){
  postMessage({kind:'progress',i:++idx,n:chunks.length,h:s.h,hits});
  let group=[];
  for(const line of await shard(s)){
   const r=parseRow(line);
   if(id && r.slot!==id.slot)continue;
   if(group.length && r.slot!==group[0].slot){
    if(consume(group))return;
    group=[];
   }
   group.push(r);
  }
  if(group.length&&consume(group))return;
 }
 if(id)return postMessage({kind:'missing'});
 postMessage({kind:'results',rows:mode==='census'?[...totals.values()].sort((a,b)=>a.f-b.f):rows,hits,more:false});
}
const report=e=>postMessage({kind:'error',message:e.message});
onmessage=({data})=>(data.init?init():search(data)).catch(report);
