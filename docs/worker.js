'use strict';
importScripts('config.js','model.js');
let base,manifest,resume;
const cache=new Map();
async function init(){
 if(demo){
  const hs=[...new Set(fixtures().map(s=>+s.split('\t')[0]))];
  manifest={version:'Synthetic preview',shards:hs.map(h=>({h,first:1,last:99,bytes:0}))};
 }else{
  base=new URL(self.CATALOGUE_MANIFEST,self.location.href);
  const res=await fetch(base,{cache:'no-cache'});
  if(!res.ok)throw Error('Cannot load the catalogue manifest.');
  manifest=await res.json();
  if(manifest.schema!==2||!manifest.shards||!manifest.shards.length)throw Error('Unsupported catalogue version.');
 }
 const {version,shards,totals,tables}=manifest;
 postMessage({kind:'ready',version,shards,totals,tables});
}
async function shard(s){
 if(demo)return fixtures().filter(line=>line.startsWith(s.h+'\t'));
 if(cache.has(s.path))return cache.get(s.path);
 const resp=await fetch(new URL(s.path,base));
 if(!resp.ok)throw Error('Could not load '+s.path+'. Try the search again.');
 const blob=await resp.blob();
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 if(hex!==s.sha256||blob.size!==s.bytes)throw Error('Checksum mismatch in '+s.path+'. Results withheld.');
 const raw=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const lines=raw.trimEnd().split('\n');
 if(lines.shift()!==fields.join('\t')||lines.length!==s.rows)throw Error('Unexpected schema or row count in '+s.path);
 if(cache.size>=4)cache.delete(cache.keys().next().value);
 cache.set(s.path,lines);
 return lines;
}
function add(table,f,n,flat,smooth,co,nested,solo){
 if(!table.has(f))table.set(f,{f,n:0,flat:0,smooth:0,co:0,nested:0,solo:0});
 const c=table.get(f);c.n+=n;c.flat+=flat*n;c.smooth+=smooth*n;
 c.co+=co*n;c.nested+=nested*n;c.solo+=solo*n;
}
async function search({mode,a,id,offset,limit,exact}){
 const totals=new Map(),rows=[];
 let hits=0,idx=0,used=0,checkpoint=24e6;
 function finish(more=false){
  postMessage({kind:'results',rows:mode==='census'?[...totals.values()].sort((a,b)=>a.f-b.f):rows,hits,more});
 }
 if(!id&&mode==='census'&&manifest.counts&&fastCensus(a)){
  for(const [h,f,flat,smooth,co,nested,solo,n] of manifest.counts){
   if((a.h&&+a.h!==h)||(a.f&&+a.f!==f)||(a.flat&&+a.flat!==flat)||(a.smooth&&+a.smooth!==smooth)||(a.solo&&+a.solo!==solo))continue;
   add(totals,f,n,flat,smooth,co,nested,solo);hits+=n;
  }
  return finish();
 }
 const chunks=manifest.shards.filter(s=>relevant(s,a,mode)&&(!id||id.slot>=s.first&&id.slot<=s.last));
 const unfiltered=mode==='rows'&&Object.keys(a).every(k=>k==='h')&&!demo;
 function consume(group,s){
  if(id){
   if(group[0].slot===id.slot&&(id.q===undefined||group.some(r=>r.q===id.q))){
    postMessage({kind:'record',group,id,source:s.path});return true;
   }
   return false;
  }
  for(const x of matches(group,mode,a)){
   if(mode==='census'){
    const r=x.r;
    add(totals,r.f,1,r.flat,r.smooth,+multi(r),+(r.winds.length>0),+single(r));
   }else if(hits>=offset&&rows.length<limit)rows.push(x);
   hits++;
   if(mode!=='census'&&!exact&&hits>offset+limit){
    if(unfiltered){hits=chunks.reduce((n,k)=>n+k.rows,0);finish()}else finish(true);
    return true;
   }
  }
  return false;
 }
 for(const s of chunks){
  idx++;
  if(unfiltered&&hits+s.rows<=offset){hits+=s.rows;continue}
  if(!id&&!exact&&mode!=='census'&&used>=checkpoint){
   postMessage({kind:'paused',hits,used});
   await new Promise(resolve=>{resume=resolve});
   checkpoint=used+48e6;
  }
  used+=s.bytes;
  postMessage({kind:'progress',i:idx,n:chunks.length,h:s.h,hits});
  let group=[];
  for(const line of await shard(s)){
   const cut=line.indexOf('\t')+1;
   const slot=parseInt(line.slice(cut,cut+12),10);
   if(id&&slot!==id.slot)continue;
   if(group.length&&slot!==group[0].slot){
    if(consume(group,s))return;
    group=[];
   }
   if(a.j&&+a.j!==parseInt(line.slice(line.indexOf('\t',cut)+1),10))continue;
   group.push(parseRow(line));
  }
  if(group.length&&consume(group,s))return;
 }
 if(id)return postMessage({kind:'missing'});
 finish();
}
const report=e=>postMessage({kind:'error',message:e.message});
onmessage=({data})=>{
 if(data.resume){if(resume)resume();resume=null;return}
 (data.init?init():search(data)).catch(report);
};
