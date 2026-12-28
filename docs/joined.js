'use strict';
// The two releases share (h11, slot, q). Never join q to a different slot,
// or infer the outcome of a single candidate from a set certificate.
let queryPlan,ksIndex,blocks,certIndex,certGroups;
const decoded=new Map(),decoder=new TextDecoder();
let memory=0;
async function plan(){
 if(!queryPlan){
  const response=await catalogueFetch('query.json?v=1.3');
  if(!response.ok)throw Error('Search index unavailable. Please reload.');
  queryPlan=await response.json();
 }
 return queryPlan;
}
async function unpack(kind,[first,n,name,len,digest]){
 if(decoded.has(name)){
  const b=decoded.get(name);decoded.delete(name);decoded.set(name,b);return b;
 }
 const index=await plan(),ref=index.sha;
 const urls=index.local.includes(kind)?['query/'+name]:[];
 urls.push(rawRoot+ref+'/'+name,publicAPI+name+'?ref='+ref);
 let data,why;
 for(const url of urls){
  try{
   const res=await catalogueFetch(url,{credentials:'omit',referrerPolicy:'no-referrer',
    headers:url.startsWith(publicAPI)?{Accept:'application/vnd.github.raw+json'}:{}});
   if(!res.ok)throw Error('HTTP '+res.status);
   const compressed=await res.arrayBuffer();
   if(compressed.byteLength!==len)throw Error('Unexpected index size');
   const bytes=await verifiedBytes(compressed,digest);
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
   data=new Uint8Array(await new Response(stream).arrayBuffer());
   break;
  }catch(e){why=e.message}
 }
 if(!data)throw Error('Could not load '+name+' ('+why+'). Retry this search.');
 while(decoded.size&&memory+data.length>32e6){
  const k=decoded.keys().next().value;memory-=decoded.get(k).length;decoded.delete(k);
 }
 decoded.set(name,data);memory+=data.length;return data;
}
async function jsonIndex(kind){
 return JSON.parse(decoder.decode(await unpack(kind,(await plan()).files[kind][0])));
}
function indexProgress(label,i,n,hits=0){
 postMessage({kind:'progress',label,i,n,hits});
}
// Each gzip member covers a consecutive run of blocks. Read only those
// needed by the active search, and release the decoded buffers in LRU order.
async function frames(kind,want,read){
 const list=(await plan()).files[kind].filter(([i,n])=>{
  for(let t=i;t<i+n;t++)if(want(t))return true;
  return false;
 });
 for(let j=0;j<list.length;j+=4){
  if(list.length>1)indexProgress('Reading search index',j+1,list.length);
  await Promise.all(list.slice(j,j+4).map(async entry=>{
   const data=await unpack(kind,entry),view=new DataView(data.buffer),[i,n]=entry;
   let p=0;
   for(let k=i;k<i+n;k++){
    const length=view.getUint32(p,true);p+=4;
    const end=p+length;
    if(want(k)){
     function take(){
      let val=0,mul=1;
      for(;;){
       if(p>=end)throw Error('Truncated index.');
       const b=data[p++];val+=(b&127)*mul;if(b<128)return val;mul*=128;
      }
     }
     read(k,take,()=>p<end);
     if(p!==end)throw Error('Incorrect index frame.');
    }
    p=end;
   }
   if(p!==data.length)throw Error('Incorrect index size.');
  }));
 }
}
async function ks(){
 if(!ksIndex){
  ksIndex=await loadKSIndex();blocks=[];
  for(const h of ksIndex.hValues){
   const g=ksIndex.byH.get(h);
   g.blocks=g.geometry.map((geo,i)=>{
    const [,first,n]=geo.row;
    const b={i:blocks.length,h,first,n,geo,cand:g.candidates[i]};
    blocks.push(b);return b;
   });
  }
 }
 return ksIndex;
}
async function certificates(){
 if(!certIndex){
  const [methods,rows]=await jsonIndex('records');
  certIndex=new Map();
  for(const [h,slot,j,v,facets,points,dual,hex,series,sat,items] of rows){
   const codes=(hex.match(/../g)||[]).map(x=>parseInt(x,16));
   const proof={series:['legacy','recovered','supplement'][series],sat,
    decisions:items.reduce((s,x)=>s+x[1],0),items:items.map(([k,n,id])=>[methods[k],n,id])};
   const meta={h,slot,j,v,facets,points,dual,nc:codes.length,nr:codes.filter(c=>c>=16).length,
    nflat:codes.filter(c=>(c>>4)===1).length,proof};
   certIndex.set(polyID(meta),{meta,codes});
  }
 }
 return certIndex;
}
function proofFor(proof,a){
 if(!proof||a.cert&&a.cert!=='with'&&a.cert!==proof.series||!within(proof.decisions,a.decisions))return;
 const items=proof.items.filter(([method])=>!a.method||method===a.method||method.startsWith(a.method+'_'));
 if(!items.length)return;
 return {series:proof.series,decisions:proof.decisions,sat:proof.sat,
  count:items.reduce((s,e)=>s+e[1],0),first:items[0][2],method:items[0][0]};
}
function countsOK(a,nc,nr,nflat){
 return within(nc,a.nc)&&within(nr,a.nr)&&within(nflat,a.nflat)&&within(nr-nflat,a.nn);
}
function geometryOK(a,facets,points,dual){
 return within(facets,a.facets)&&within(points,a.points)&&within(dual,a.dual);
}
function fits(a,z){
 return within(z.h,a.h)&&within(z.j,a.j)&&within(z.v,a.nv)&&countsOK(a,z.nc,z.nr,z.nflat)&&geometryOK(a,z.facets,z.points,z.dual);
}
function eligible(c,f,mask){return (!f||(c&15)+1===f)&&!!(mask&(1<<(c>>4)))}
function matchingLabels(mode,a,meta,codes){
 const list=[],mask=statusMask(mode,a);
 for(let q=0;q<codes.length;q++)if(eligible(codes[q],+a.f,mask))list.push(q);
 if(mode==='polys'){
  if(!list.length&&(a.f||mask!==31))return [];
  return [{meta,matches:list.length,q:list[0],code:codes[list[0]]}];
 }
 return list.map(q=>({meta,q,code:codes[q]}));
}
// Enrich just the visible labels, keeping the slot order and original q.
async function addProjections(rows){
 const requests=new Map();
 for(const row of rows){
  if(!(row.code>=16))continue;
  const {h,slot}=row.meta;
  const part=manifest.shards.find(s=>s.h===h&&s.first<=slot&&slot<=s.last);
  if(!part)throw Error('A realizable candidate is absent from the core index.');
  if(!requests.has(part))requests.set(part,[]);
  requests.get(part).push(row);
 }
 for(const [s,list] of requests){
  const part=await shard(s);
  for(const row of list){
   const {h,j,slot}=row.meta;
   let i=part.slot.indexOf(slot);
   while(i>=0&&i<part.n&&part.slot[i]===slot){
    const r=part.parse(i++);
    if(r.q===row.q){row.r=r;break}
   }
   const r=row.r;
   if(!r||r.h!==h||r.j!==j||r.f!==(row.code&15)+1||r.reason+1!==(row.code>>4))
    throw Error('The projection and candidate records disagree.');
  }
 }
}
function resultCollector({mode,a,offset,limit,exact},joined){
 let hits=0;const rows=[],totals=new Map();
 async function send(more=false){
  if(joined&&mode==='rows'&&rows.length){
   if(certificateFilter(a)){
    for(const x of rows)if(x.code>=16){
     x.r=certGroups.get(polyID(x.meta))?.find(r=>r.q===x.q);
     if(!x.r||x.r.f!==(x.code&15)+1||x.r.reason+1!==(x.code>>4))throw Error('Inconsistent certificate projection.');
    }
   }else await addProjections(rows);
   if(!(statusMask(mode,a)&1))joined=false;
  }
  postMessage({kind:'results',joined,hits,more,rows:mode==='census'?[...totals.values()].sort((a,b)=>a.f-b.f):rows});
 }
 function accept(x){
  if(mode==='census'){
   const r=x.r;add(totals,r.f,1,r.flat,r.smooth,+multi(r),+(r.winds.length>0),+single(r));
  }else if(hits>=offset&&rows.length<limit)rows.push(x);
  hits++;
 }
 return {get hits(){return hits},set hits(n){hits=n},send,accept};
}
async function certified(req){
 const {a,mode}=req,labels=directKS(mode,a),out=resultCollector(req,labels||mode==='polys');
 const proofs=await certificates();
 if((!labels||mode==='rows'&&a.status!=='excluded')&&!certGroups){
  certGroups=new Map();
  for(const lines of await jsonIndex('positives')){
   const group=lines.map(([line,degree,reason,pair])=>Object.assign(parseRow(line),{degree,reason,pair}));
   certGroups.set(polyID(group[0]),group);
  }
 }
 for(const [id,{meta,codes}] of proofs){
  if(!fits(a,meta))continue;
  const proof=proofFor(meta.proof,a);
  if(!proof)continue;
  const data={...meta,proof};
  if(labels){
   for(const x of matchingLabels(mode,a,data,codes))out.accept(x);
  }else{
   const group=certGroups.get(id);if(!group)continue;
   if(mode==='polys'){
    const hits=group.filter(r=>match(r,a));
    if(hits.length)out.accept({meta:data,matches:hits.length,q:hits[0].q,code:codes[hits[0].q]});
   }else for(const x of matches(group,mode,a))out.accept({...x,meta:data});
  }
 }
 await out.send();
}
function metaFor(b,i,g,c){
 const x=g(i,false),y=c(i,false);
 if(x.h21!==y.h21)throw Error('Hodge numbers disagree.');
 const h=b.h,slot=b.first+i;
 return {h,slot,j:x.h21,v:x.n_vertices,facets:x.n_facets,points:x.n_points,dual:x.n_dual_points,
  nc:y.candidate_count,nr:y.realizable_count,nflat:y.flat_count,proof:proofFor(certIndex?.get(polytope(h,slot))?.meta.proof,{})};
}
function codesFor(c,i){
 return c(i).candidates.map(t=>(t.F-1)+16*causes.indexOf(t.obstruction));
}

// Joint histograms. m and x count original q labels, mp and xp count
// distinct slots using the union of outcome bits for the requested F.
// g and n count slots, including ones with no candidate.
async function histogram(kind,mode,a,allow){
 const f=+a.f||0,mask=statusMask(mode,a);
 const counts=new Float64Array(blocks.length),disjoint=['mp','xp'].includes(kind);
 const extended=['x','xp','n'].includes(kind);
 const bucketed=kind!=='g'&&kind!=='n';
 await frames(kind,i=>allow(i)&&within(blocks[i].h,a.h),(i,take,more)=>{
  let key=0,n=0;
  while(more()){
   key+=take();const total=take();
   let k=key,ok=true;
   if(extended){
    const nc=Math.floor(k/65536)%512,nr=(k>>8)&255,nflat=k&255;
    ok=countsOK(a,nc,nr,nflat);k=Math.floor(k/33554432);
   }else if(kind==='g'){
    ok=geometryOK(a,(k>>20)&255,(k>>10)&1023,k&1023);k=Math.floor(k/268435456);
   }
   ok=ok&&within(k>>7,a.j)&&within(k&127,a.nv);
   if(!bucketed){if(ok)n+=total;continue}
   let buckets=take(),code=0;
   if(disjoint&&!f&&mask===31){if(ok)n+=total;ok=false}
   while(buckets--){
    const c=take(),v=take();if(!ok)continue;
    if(disjoint){code+=c;if((code>>5)===f&&(code&mask))n+=v}
    else if(eligible(c,f,mask))n+=v;
   }
  }
  counts[i]=n;
 });
 return counts;
}
async function pauseForData(hits,used){
 postMessage({kind:'paused',hits,used});
 await new Promise(resolve=>{resume=resolve});
}
async function searchKS(req){
 const {a,mode,offset,limit,exact}=req,poly=mode==='polys',mask=statusMask(mode,a);
 const anySlot=poly&&!a.f&&mask===31,hasCounts=countsFilter(a),geo=geomFilter(a);
 const out=resultCollector(req,true);
 await Promise.all([ks(),certificates()]);
 let bcounts,known=true;
 if(geo){
  bcounts=await histogram('g',mode,a,()=>true);
  known=anySlot&&!hasCounts;
 }
 if(!geo||!known){
  const kind=hasCounts?(anySlot?'n':poly?'xp':'x'):(poly?'mp':'m');
  const bySlot=await histogram(kind,mode,a,i=>!geo||bcounts[i]>0);
  bcounts=bySlot;
 }
 // For a mixed geometry/decision query the two histograms are only
 // necessary conditions. Intersect the actual slots before counting.
 const total=known?bcounts.reduce((x,y)=>x+y,0):null;
 if(known&&offset>=total){out.hits=total;await out.send();return}
 const selected=blocks.filter(b=>bcounts[b.i]>0);
 let used=0,checkpoint=24e6,idx=0;
 for(const b of selected){
  idx++;
  if(known&&out.hits+bcounts[b.i]<=offset){out.hits+=bcounts[b.i];continue}
  if(used>=checkpoint&&!exact){
   await pauseForData(out.hits,used);checkpoint=used+48e6;
  }
  indexProgress('Checking KS blocks',idx,selected.length,out.hits);
  used+=b.geo.row.at(-2)+b.cand.row.at(-2);
  const [g,c]=await Promise.all([openBlock(b.geo),openBlock(b.cand)]);
  const before=out.hits;
  const accepts=s=>!!(mask&(1<<s));
  for(let i=0;i<b.n;i++){
   if(a.j||a.nv||geo){
    const x=g(i,false);
    if(!within(x.h21,a.j)||!within(x.n_vertices,a.nv)||!geometryOK(a,x.n_facets,x.n_points,x.n_dual_points))continue;
   }
   if(hasCounts){
    const y=c(i,false);if(!countsOK(a,y.candidate_count,y.realizable_count,y.flat_count))continue;
   }
   const m=anySlot?1:c.match(i,+a.f,accepts)[0];
   if(!m)continue;
   const n=poly?1:m;
   if(out.hits+n<=offset||out.hits>=offset+limit)out.hits+=n;
   else for(const x of matchingLabels(mode,a,metaFor(b,i,g,c),codesFor(c,i)))out.accept(x);
   if(known&&out.hits>=offset+limit){out.hits=total;await out.send();return}
   if(!known&&!exact&&selected.length>2&&out.hits>offset+limit){await out.send(true);return}
  }
  if(known&&out.hits-before!==bcounts[b.i])throw Error('Index and records disagree. Please reload.');
 }
 if(known&&out.hits!==total)throw Error('Could not verify the match count.');
 await out.send();
}
// A histogram per h11 for common physics searches, per projection shard
// when h21 is constrained. Every key describes ONE projection.
async function physicalCounts(a){
 const aggregate=!a.j;
 const units=aggregate?[...new Set(manifest.shards.map(s=>s.h))]:manifest.shards;
 const byH=new Map(),byShard=new Map();
 const tor=a.tor?['0','2','3','2,2'].indexOf(a.tor):-1;
 await frames(aggregate?'phys':'phy',k=>within(aggregate?units[k]:units[k].h,a.h),(index,take)=>{
  let total=0;
  for(let ng=take();ng;ng--){
   let name='';for(let l=take();l;l--)name+=String.fromCharCode(take());
   const pass=!a.g||name.split('+').includes(a.g.toUpperCase());
   let key=0;
   for(let t=take();t;t--){
    key+=take();const n=take();
    if(!pass)continue;
    const size=(key&63)>>1,solo=key&1;
    if((a.size&&size<+a.size)||(a.solo&&+a.solo!==solo))continue;
    let k=Math.floor(key/64);
    const nk=k&127,rays=(k>>7)&255;
    if((a.rays&&+a.rays!==rays)||(a.nk&&nk<+a.nk))continue;
    k=Math.floor(k/32768);
    if(tor>=0&&(k&3)!==tor||a.rank&&((k>>2)&7)!==+a.rank)continue;
    const degree=(k>>5)&7,z=(k>>8)&3,f=((k>>10)&15)+1;
    if(!within(k>>14,a.j)||a.f&&f!==+a.f||a.flat&&+a.flat!==+(z===0)||a.smooth&&+a.smooth!==+(z<2))continue;
    if(a.reason&&+a.reason!==z||a.section&&+a.section!==+(degree===1)||a.degree&&+a.degree!==degree)continue;
    total+=n;
   }
  }
  const h=aggregate?units[index]:units[index].h;
  if(!aggregate)byShard.set(units[index].path,total);
  if(total)byH.set(h,(byH.get(h)||0)+total);
 });
 byH.byShard=byShard;return byH;
}
async function gates(a){
 await Promise.all([ks(),certificates()]);
 let counts;
 if(geomFilter(a))counts=await histogram('g','polys',a,()=>true);
 if(countsFilter(a))counts=await histogram('n','polys',a,i=>!counts||counts[i]>0);
 const ok=b=>!counts||counts[b.i]>0;
 const ranges=new Map();
 if(a.nv||a.j){
  await frames('run',i=>ok(blocks[i])&&within(blocks[i].h,a.h),(i,take,more)=>{
   let pos=blocks[i].first;const spans=[];
   while(more()){
    const n=take(),key=take();
    if(within(key>>7,a.j)&&within(key&127,a.nv))spans.push([pos,pos+n]);
    pos+=n;
   }
   ranges.set(i,spans);
  });
 }
 const forShard=s=>ksIndex.byH.get(s.h).blocks.filter(b=>ok(b)&&b.first<=s.last&&b.first+b.n>s.first&&
  (!ranges.size||ranges.get(b.i)?.some(([x,y])=>x<=s.last&&y>s.first)));
 return {
  canMatch:s=>forShard(s).length>0,
  size:s=>forShard(s).reduce((n,b)=>n+b.geo.row.at(-2)+b.cand.row.at(-2),0),
  async open(s){
   const map=[];
   for(const b of forShard(s)){
    const [g,c]=await Promise.all([openBlock(b.geo),openBlock(b.cand)]);
    map.push({b,g,c});
   }
   return r=>{
    const m=map.find(({b})=>b.first<=r.slot&&r.slot<b.first+b.n);
    if(!m)return null;
    const info=metaFor(m.b,r.slot-m.b.first,m.g,m.c);
    return fits(a,info)?info:null;
   };
  }
 };
}
async function handle(req){
 const {a,mode}=req;
 if(demo||req.id)return search(req);
 if(mode!=='polys'&&(a.nc&&interval(a.nc)[1]===0||
   !(statusMask(mode,a)&1)&&a.nr&&interval(a.nr)[1]===0)){
  return postMessage({kind:'results',rows:[],hits:0,more:false});
 }
 if(certificateFilter(a))return certified(req);
 if(directKS(mode,a))return searchKS(req);
 return search(req);
}
