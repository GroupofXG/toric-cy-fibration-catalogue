'use strict';
importScripts('network.js?v=1.1.1','config.js?v=1.1.1','model.js?v=1.3','codec.js?v=1.1.1');
importScripts('reader.js?v=1.2','vendor/xz-decompress.js','ks-codec.js?v=1.3','joined.js?v=1.3','original.js?v=1.8');
let base,manifest,resume;
async function extension(path){
 const res=await catalogueFetch(new URL(path,base));
 if(!res.ok)throw Error('Could not read '+path+'. Reload the catalogue.');
 const b=await res.arrayBuffer(),expected=manifest.extensions?.[path];
 if(expected&&await sha256Hex(b)!==expected)throw Error('Checksum mismatch in '+path+'. Reload the catalogue.');
 return new TextDecoder().decode(b);
}
async function getJSON(path){return JSON.parse(await extension(path))}
async function layer(s){
 const [name,digest,n,unpacked]=s.layer;
 const res=await catalogueFetch(new URL('layers/'+name,base));
 if(!res.ok)throw Error('Pair data unavailable for '+name+'. Try again.');
 const b=await res.blob();
 if(b.size!==n||await sha256Hex(await b.arrayBuffer())!==digest)throw Error('Bad layer checksum for '+name);
 const raw=await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const data=new DataView(raw);
 if(raw.byteLength!==unpacked||data.getUint32(0,true)!==0x314c534b||data.getUint32(4,true)!==s.rows)throw Error('Layer alignment error in '+name);
 return data;
}
function attach(t,data){
 let at=t.n+8;
 const start=new Map();
 for(let i=0,j;i<t.n;i=j){
  for(j=i+1;j<t.n&&t.slot[j]===t.slot[i];)j++;
  if(j>i+1){start.set(t.slot[i],at);at+=(j-i)*(j-i-1)}
 }
 if(at!==data.byteLength)throw Error('Pair count does not match the projections.');
 t.parse=i=>{
  const r=parseRow(t.row(i)),d=data.getUint8(8+i);
  r.degree=d&7;r.reason=d>>3;return r;
 };
 t.pairs=group=>{
  let pos=start.get(group[0].slot);
  for(const r of group)r.pair={};
  for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
   const a=group[i],b=group[j];
   a.pair[b.q]=b.pair[a.q]=data.getUint16(pos,true);pos+=2;
  }
 };
 return t;
}
const cache=new Map();
async function init(){
 if(demo){
  const hs=[...new Set(fixtures().map(s=>+s.split('\t')[0]))];
  manifest={version:'Synthetic preview',shards:hs.map(h=>({h,first:1,last:99,bytes:0}))};
 }else{
  base=new URL(self.CATALOGUE_MANIFEST,self.location.href);
  const res=await catalogueFetch(base,{cache:'no-cache'});
  if(!res.ok)throw Error('Cannot load the catalogue manifest.');
  manifest=await res.json();
  if(manifest.version!=='v1.1.0'&&manifest.version!=='v1.0.0')throw Error('Unrecognized core version.');
  const [ls,counts]=await Promise.all([getJSON('layers.json'),getJSON('quick.json')]);
  const byName=new Map(ls.map(r=>[r[0],r]));
  for(const s of manifest.shards){
   s.layer=byName.get(s.path.split('/').pop());
   if(!s.layer)throw Error('Missing projection layer.');
   s.bytesTotal=s.bytes+s.layer[2];
  }
  manifest.version='v1.1.0';manifest.counts=counts;
  if(![2,3].includes(manifest.schema)||!manifest.shards||!manifest.shards.length)throw Error('Unsupported catalogue version.');
 }
 const {version,shards,totals,tables}=manifest;
 postMessage({kind:'ready',version,shards,totals,tables});
}
async function shard(s){
 if(demo)return fixtures().filter(line=>line.startsWith(s.h+'\t'));
 if(cache.has(s.path))return cache.get(s.path);
 const [t,data]=await Promise.all([readPart(s,base),layer(s)]);
 const lines=attach(t,data);
 if(cache.size>=4)cache.delete(cache.keys().next().value);
 cache.set(s.path,lines);
 return lines;
}
function add(table,f,n,flat,smooth,co,nested,solo){
 if(!table.has(f))table.set(f,{f,n:0,flat:0,smooth:0,co:0,nested:0,solo:0});
 const c=table.get(f);c.n+=n;c.flat+=flat*n;c.smooth+=smooth*n;
 c.co+=co*n;c.nested+=nested*n;c.solo+=solo*n;
}
let pairCounts;
async function summarize(mode,a){
 const out=new Map();
 function plus(h,n){if(n)out.set(h,(out.get(h)||0)+n)}
 function selected(f,deg,z){
  return (!a.f||+a.f===f)&&(!a.flat||+a.flat===+(z===0))&&(!a.smooth||+a.smooth===+(z<2))&&
   (!a.section||+a.section===+(deg===1))&&(!a.degree||+a.degree===deg)&&(!a.reason||+a.reason===z);
 }
 if(mode==='pairs'&&fastPairs(a)){
  if(!pairCounts){
   pairCounts=(await extension('pair_counts.csv')).trim().split(/\r?\n/).slice(1).map(l=>l.split(',').map(Number));
  }
  const level=({cy:2,full:1,reduced:0})[a.space]??2;
  const companion=(f,z)=>(!a.other||+a.other===f)&&(!a.both||+a.both===+(z===0));
  for(const [h,f,d,z,g,e,y,w,k,n] of pairCounts){
   if(k>level||!within(h,a.h)||a.k3&&w!==+a.k3||a.elliptic&&(d!==1||e!==1||z||y))continue;
   if(selected(f,d,z)&&companion(g,y)||selected(g,e,y)&&companion(f,z))plus(h,n);
  }
 }else if(mode==='rows'&&fastCensus(a)){
  for(const [h,f,flat,sm,co,nst,solo,n,degree,reason] of manifest.counts)
   if(within(h,a.h)&&(!a.solo||+a.solo===solo)&&selected(f,degree,reason))plus(h,n);
 }else if(mode==='rows'&&!extraFilter(a)){
  if(a.j&&!physicsFilter(a)){
   await ks();const indexed=await histogram('m',mode,a,()=>true);
   for(const b of blocks)plus(b.h,indexed[b.i]);
  }else return physicalCounts(a);
 }else return null;
 return out;
}
// The first page and deep links need only the shards containing the visible rows.
function scanSummary(mode,a){
 const key=({rows:'labels',polys:'poly',sets:'signatures'})[mode];
 if(!key||Object.keys(a).some(k=>k!=='h'))return null;
 const out=new Map();
 out.byShard=new Map();
 for(const s of manifest.shards){
  if(!within(s.h,a.h))continue;
  const n=scanCurrent.byShard.get(s.path)?.[key]||0;
  if(n)out.set(s.h,(out.get(s.h)||0)+n);
  out.byShard.set(s.path,n);
 }
 return out;
}
// Once all originals are published, the core histograms also work for a
// filtered search after removing the separate supplementary series once.
async function completeScanCounts(mode,a){
 if(!['rows','pairs'].includes(mode)||scanCurrent.totals.labels!==manifest.totals.projections-17557)return null;
 const counts=await summarize(mode,a);
 if(!counts)return null;
 const positives=await jsonIndex('positives');
 for(const lines of positives){
  const group=lines.map(([line,degree,reason,pair])=>Object.assign(parseRow(line),{degree,reason,pair}));
  const {h,slot}=group[0];
  if(!within(h,a.h))continue;
  const n=[...matches(group,mode,a)].length;
  if(!n)continue;
  const total=counts.get(h)-n;
  if(total<0||!Number.isSafeInteger(total))throw Error('Invalid scan count.');
  if(total)counts.set(h,total);else counts.delete(h);
  if(counts.byShard?.size){
   const s=manifest.shards.find(s=>s.h===h&&s.first<=slot&&slot<=s.last);
   const previous=counts.byShard.get(s.path);
   if(!Number.isSafeInteger(previous)||previous<n)throw Error('Inconsistent shard total.');
   counts.byShard.set(s.path,previous-n);
  }
 }
 return counts;
}
async function search({mode,a,id,offset,limit,exact,scan}){
 const totals=new Map(),rows=[];
 let hits=0,idx=0,used=0,checkpoint=24e6;
 const lazyMeta=scan&&mode==='polys'&&!extraFilter(a);
 async function finish(more=false){
  if(lazyMeta){
   const opened=new Map();
   for(const item of rows){
    const {h,slot}=item.meta,b=ksIndex.byH.get(h).blocks.find(z=>z.first<=slot&&slot<z.first+z.n);
    if(!opened.has(b))opened.set(b,await Promise.all([openBlock(b.geo),openBlock(b.cand)]));
    const [g,c]=opened.get(b);
    item.meta=metaFor(b,slot-b.first,g,c);
   }
  }
  postMessage({kind:'results',joined:mode==='polys',rows:mode==='census'?[...totals.values()].sort((a,b)=>a.f-b.f):rows,hits,more});
 }
 if(!id&&(!scan||scanCurrent.totals.labels===manifest.totals.projections-17557)&&mode==='census'&&manifest.counts&&fastCensus(a)){
  for(const [h,f,flat,smooth,co,nested,solo,n,degree,reason] of manifest.counts){
   if(!within(h,a.h)||(a.f&&+a.f!==f)||(a.flat&&+a.flat!==flat)||(a.smooth&&+a.smooth!==smooth)||(a.solo&&+a.solo!==solo))continue;
   if(a.section&&+a.section!==Number(degree===1)||a.degree&&+a.degree!==degree||a.reason&&+a.reason!==reason)continue;
   add(totals,f,n,flat,smooth,co,nested,solo);hits+=n;
  }
  if(scan){
   // Start with the published histogram and remove the disjoint supplementary series.
   for(const lines of await jsonIndex('positives')){
    const group=lines.map(([line,degree,reason])=>Object.assign(parseRow(line),{degree,reason}));
    for(const {r} of matches(group,mode,a)){
     add(totals,r.f,-1,r.flat,r.smooth,+multi(r),+(r.winds.length>0),+single(r));
     hits--;
    }
   }
   for(const [f,t] of totals){
    if(t.n<0)throw Error('Inconsistent scan histogram.');
    if(!t.n)totals.delete(f);
   }
  }
  return finish();
 }
 const narrow=!!a.h&&manifest.shards.filter(s=>within(s.h,a.h)).length<=4;
 const summary=scan?(scanSummary(mode,a)||await completeScanCounts(mode,a)):(!demo&&!id&&!(narrow&&mode==='rows'&&!fastCensus(a)))?await summarize(mode,a):null;
 const count=summary?[...summary.values()].reduce((x,y)=>x+y,0):null;
 if(summary&&count<=offset){hits=count;return finish()}
 const join=(!lazyMeta&&!demo&&!id&&(mode==='polys'||extraFilter(a)))?await gates(a):null;
 const filter=!scan&&join&&!narrow&&physicsFilter(a)&&mode!=='sets'?await physicalCounts(a):summary;
 const chunks=manifest.shards.filter(s=>(!scan||scanCurrent.byShard.has(s.path))&&(!filter||filter.has(s.h)&&filter.byShard?.get(s.path)!==0)&&(!join||join.canMatch(s))&&relevant(s,a,mode)&&(!id||id.slot>=s.first&&id.slot<=s.last));
 if(!summary&&chunks.length<=(join?4:9))exact=true;
 const unfiltered=!scan&&mode==='rows'&&Object.keys(a).every(k=>k==='h')&&!demo;
 let active,check;
 function consume(group,s){
  if((id||mode==='pairs')&&active?.pairs)active.pairs(group);
  if(id){
   if(group[0].slot===id.slot&&(id.q===undefined||group.some(r=>r.q===id.q))){
    postMessage({kind:'record',group,id,source:s.path});return true;
   }
   return false;
  }
  if(scan&&(!scanRange(group[0].h,group[0].slot)||scan.has(polyID(group[0]))))return false;
  const meta=check?.(group[0]);
  if(check&&!meta)return false;
  const found=mode==='polys'?group.filter(r=>match(r,a)):[];
  const first=found[0];
  const results=mode!=='polys'?matches(group,mode,a):first?
   [{meta:lazyMeta?{h:first.h,slot:first.slot}:meta,q:first.q,code:(first.f-1)+16*(first.reason+1),matches:found.length}]:[];
  for(const x of results){
   if(scan&&mode==='sets'&&!x.qs.length)continue;
   if(meta)x.meta=meta;
   if(mode==='census'){
    const r=x.r;
    add(totals,r.f,1,r.flat,r.smooth,+multi(r),+(r.winds.length>0),+single(r));
   }else if(hits>=offset&&rows.length<limit)rows.push(x);
   hits++;
   if(summary&&(hits>=count||rows.length===limit)){
    hits=count;finish();return true;
   }
   if(mode!=='census'&&!exact&&hits>offset+limit){
    if(unfiltered){hits=chunks.reduce((n,k)=>n+k.rows,0);finish()}else finish(true);
    return true;
   }
  }
  return false;
 }
 let lastH,skip;
 for(const s of chunks){
  idx++;
  if(summary){
   if(lastH!==s.h){
    lastH=s.h;skip=hits+summary.get(s.h)<=offset;
    if(skip)hits+=summary.get(s.h);
   }
   if(skip)continue;
   const n=summary.byShard?.get(s.path);
   if(n!==undefined&&hits+n<=offset){hits+=n;continue}
  }
  if(!summary&&unfiltered&&hits+s.rows<=offset){hits+=s.rows;continue}
  if(!id&&!exact&&mode!=='census'&&used>=checkpoint){
   postMessage({kind:'paused',hits,used});
   await new Promise(resolve=>{resume=resolve});
   checkpoint=used+48e6;
  }
  used+=(s.bytesTotal||s.bytes)+(join?join.size(s):0);
  postMessage({kind:'progress',i:idx,n:chunks.length,h:s.h,hits});
  let group=[];
  const part=active=await shard(s);
  if(join)check=await join.open(s);
  if(part.row){
   for(let i=0;i<part.n;++i){
    if(id&&part.slot[i]!==id.slot)continue;
    if(!within(part.j[i],a.j))continue;
    if(group.length&&part.slot[i]!==group[0].slot){
     if(consume(group,s))return;
     group=[];
    }
    if(mode==='rows'||mode==='census'){
     if((a.f&&+a.f!==part.f[i])||(a.flat&&+a.flat!==part.flat[i])||(a.rank&&+a.rank!==part.rank[i]))continue;
    }
    group.push(part.parse(i));
   }
  }else for(const line of part){
   const cut=line.indexOf('\t')+1;
   const slot=parseInt(line.slice(cut,cut+12),10);
   if(id&&slot!==id.slot)continue;
   if(group.length&&slot!==group[0].slot){
    if(consume(group,s))return;
    group=[];
   }
   if(!within(parseInt(line.slice(line.indexOf('\t',cut)+1),10),a.j))continue;
   group.push(parseRow(line));
  }
  if(group.length&&consume(group,s))return;
 }
 if(id)return postMessage({kind:'missing'});
 return finish();
}
const report=e=>postMessage({kind:'error',message:e.message});
async function queryWithArchive(data){
 if(demo||data.id||data.a.cert!=='scan')return handle(data);
 const {cert,...a}=data.a;
 if(a.status==='excluded'||a.method||a.decisions)return postMessage({kind:'results',rows:[],hits:0,more:false});
 delete a.status;
 scanCurrent=scanRegistry(data.registry??null,manifest.shards);
 const {certs}=await ks();
 return search({...data,a,scan:certs});
}
onmessage=({data})=>{
 if(data.resume){if(resume)resume();resume=null;return}
 (data.init?init():queryWithArchive(data)).catch(report);
};
