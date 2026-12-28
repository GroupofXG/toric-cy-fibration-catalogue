'use strict';
importScripts('network.js?v=1.1.1','reader.js?v=1.2');
const decoder=new TextDecoder();
const encoder=new TextEncoder();
let state;
const fail=message=>{throw Error(message)};
function evidenceEnd(b,at){
 // The evidence object can be very large and contain integers beyond
 // Number.MAX_SAFE_INTEGER. Keep it as bytes and index its outside braces.
 let depth=0;
 for(let i=at;i<b.length;i++){
  const c=b[i];
  if(c===123)depth++;
  else if(c===125&&--depth===0)return i+1;
  else if(c===34){
   ++i;
   while(i<b.length&&b[i]!==34){if(b[i]===92)++i;++i}
  }
 }
 fail('Unterminated evidence.');
}
function readIndex(bytes,block){
 const [h,k,series,n,m]=block.row;
 const marker=',"decisions":[';
 const prefix=decoder.decode(bytes.subarray(0,Math.min(bytes.length,2*1024*1024)));
 const end=prefix.indexOf(marker);
 if(end<0)fail('Missing decision list.');
 const meta=JSON.parse(prefix.slice(0,end)+'}');
 if(meta.id!==polytope(h,k)||meta.candidates.length!==n||meta.series!==series)fail('Certificate metadata mismatch.');
 const begin=new Uint32Array(m),stop=new Uint32Array(m),evidence=new Uint32Array(m);
 const index=new Uint32Array(m),status=new Uint16Array(m),names=[],labels=new Map(),totals=[];
 const groups=Math.ceil(n/32),members=new Uint32Array(m*groups);
 let pos=end+marker.length,sat=0;
 for(let i=0;i<m;i++){
  begin[i]=pos;
  if(bytes[pos++]!==91)fail('Bad decision entry.');
  let id=0;
  while(bytes[pos]>=48&&bytes[pos]<=57)id=id*10+bytes[pos++]-48;
  index[i]=id;
  if(bytes[pos++]!==44||bytes[pos++]!==91)fail('Missing target labels.');
  while(bytes[pos]!==93){
   if(bytes[pos]<48||bytes[pos]>57)fail('Unexpected target.');
   let q=0;
   while(bytes[pos]>=48&&bytes[pos]<=57)q=q*10+bytes[pos++]-48;
   if(q>=n)fail('Invalid projection index.');
   members[i*groups+(q>>5)]|=1<<(q&31);
   if(bytes[pos]===44)pos++;
  }
  pos++;
  if(bytes[pos++]!==44||bytes[pos++]!==34)fail('Missing status.');
  const a=pos;pos=bytes.indexOf(34,a);
  if(pos<0)fail('Invalid decision status.');
  const key=decoder.decode(bytes.subarray(a,pos));
  if(!labels.has(key)){
   if(!/^(?:UN)?SAT_[A-Z0-9_]+$/.test(key))fail('Unknown decision status.');
   labels.set(key,names.length);names.push(key);totals.push(0);
  }
  status[i]=labels.get(key);totals[status[i]]++;
  if(key.startsWith('SAT_'))sat++;
  pos+=2;
  if(bytes[pos]!==123)fail('Missing evidence field.');
  evidence[i]=pos;
  pos=evidenceEnd(bytes,pos);
  if(bytes[pos++]!==93)fail('Missing decision terminator.');
  stop[i]=pos;
  if(bytes[pos++]!==(i+1<m?44:93))fail('Decision count mismatch.');
 }
 if(bytes[pos]!==125)fail('Unexpected record terminator.');
 return {meta,bytes,begin,stop,index,evidence,status,names,totals,members,groups,sat,m};
}
function target(i){
 const s=state,part=decoder.decode(s.bytes.subarray(s.begin[i],s.evidence[i]));
 return JSON.parse(part+'{}]')[1];
}
async function open(block){
 const raw=await loadBlock(block);
 const expected=new DataView(raw).getUint32(raw.byteLength-4,true);
 if(!expected||expected>250000000)fail('Unexpected certificate size.');
 const b=new Uint8Array(expected);
 const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
 const reader=stream.getReader();
 let size=0;
 while(true){
  const {value,done}=await reader.read();
  if(done)break;
  b.set(value,size);size+=value.length;
 }
 if(size!==expected)fail('Incomplete certificate.');
 state=readIndex(b,block);
 const {meta,sat,m,names,totals}=state;
 postMessage({type:'opened',meta,sat,m,names,totals,bytes:size});
}
function select({kind,label,route,page=0,wanted=null,step=12,prefer=false}){
 const s=state,q=label===''?-1:Number(label),hits=[];
 const permitted=s.names.map((n,j)=>(route===''||+route===j)&&(!kind||n.startsWith(kind+'_')));
 for(let i=0;i<s.m;i++){
  if(!permitted[s.status[i]])continue;
  if(q>=0&&!(s.members[i*s.groups+(q>>5)]&(1<<(q&31))))continue;
  hits.push(i);
 }
 let focus=wanted===null?-1:hits.findIndex(i=>s.index[i]===wanted);
 if(prefer&&wanted===null&&!page){
  // Empty target 0 often has only a digest. Prefer a stored nonempty witness.
  const j=hits.findIndex(i=>s.names[s.status[i]].startsWith('SAT_')&&s.bytes[s.begin[i]+String(s.index[i]).length+3]!==93);
  if(j!==-1)focus=j;
 }
 if(focus!==-1)page=Math.floor(focus/step);
 page=Math.max(0,Math.min(page,Math.ceil(hits.length/step)-1));
 const rows=hits.slice(page*step,page*step+step).map(i=>({
  i,id:s.index[i],q:target(i),name:s.names[s.status[i]],size:s.stop[i]-1-s.evidence[i]}));
 postMessage({type:'matches',page,step,rows,count:hits.length,focus:focus===-1?null:hits[focus],wanted});
}
function show({i,page=0,step=48000}){
 const s=state;
 if(!Number.isInteger(i)||i<0||i>=s.m)fail('Unknown decision.');
 const count=s.stop[i]-s.begin[i];
 if(s.names[s.status[i]].startsWith('SAT_'))step=Math.max(step,1024*1024);
 page=Math.max(0,Math.min(page,Math.ceil(count/step)-1));
 const start=s.begin[i]+page*step;
 const body=decoder.decode(s.bytes.subarray(start,Math.min(start+step,s.stop[i])));
 postMessage({type:'detail',i,id:s.index[i],q:target(i),name:s.names[s.status[i]],count,page,step,body});
}
function save(i){
 const s=state,all=i===undefined;
 const b=all?s.bytes:s.bytes.subarray(s.begin[i],s.stop[i]);
 postMessage({type:'save',name:s.meta.id+(all?'_certificate':'_decision_'+s.index[i])+'.json',file:new Blob([b],{type:'application/json'})});
}
onmessage=async({data})=>{
 try{
  if(data.type==='open')return await open(data.block);
  if(data.type==='select')select(data);
  if(data.type==='detail')show(data);
  if(data.type==='save')save(data.i);
 }catch(e){postMessage({type:'error',message:e.message})}
};
