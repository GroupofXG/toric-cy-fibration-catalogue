'use strict';
importScripts('network.js?v=1.1.1','reader.js?v=1.2','vendor/xz-decompress.js');
const {XzReadableStream}=self['xz-decompress'];
const causes=[null,'none','dual_edge','singular_base','both'];
const cache={};
function parseGeometry(buffer,n){
 const dv=new DataView(buffer),bytes=new Uint8Array(buffer);
 if(dv.getUint32(0,true)!==0x3147534b||dv.getUint32(4,true)!==n)throw Error('Invalid geometry header.');
 const nv=8+6*n,coords=8+12*n;
 const sourceRows=new Uint32Array(n),start=new Uint32Array(n+1),escapes=new Uint32Array(n+1);
 let source=0,offset=coords,miss=0;
 for(let i=0;i<n;i++){
  sourceRows[i]=source+=dv.getUint32(8+4*i,true);
  start[i]=offset;escapes[i]=miss;
  const end=offset+4*bytes[nv+i];
  while(offset<end)if(bytes[offset++]===128)miss++;
 }
 start[n]=offset;
 if(offset+2*miss!==bytes.length)throw Error('Inconsistent vertex count.');
 return (i,withVertices=true)=>{
  const info={h21:dv.getUint16(8+4*n+2*i,true),source_row:sourceRows[i],
   n_facets:bytes[8+7*n+i],n_points:dv.getUint16(8+8*n+2*i,true),
   n_dual_points:dv.getUint16(8+10*n+2*i,true),n_vertices:bytes[nv+i]};
  if(!withVertices)return info;
  info.vertices=[];
  let p=offset+escapes[i]*2;
  for(let k=start[i];k<start[i+1];){
   const v=[];
   for(let j=0;j<4;j++){
    let x=dv.getInt8(k++);
    if(x===-128){x=dv.getInt16(p,true);p+=2}
    v.push(x);
   }
   info.vertices.push(v);
  }
  return info;
 };
}
function parseCandidates(buffer,n){
 const dv=new DataView(buffer),bytes=new Uint8Array(buffer),start=new Uint32Array(n+1);
 if(dv.getUint32(0,true)!==0x3143534b||dv.getUint32(4,true)!==n)throw Error('Invalid candidate header.');
 start[0]=8+4*n;
 for(let i=0;i<n;i++)start[i+1]=start[i]+dv.getUint16(8+2*n+2*i,true);
 if(start[n]!==bytes.length)throw Error('Inconsistent candidate count.');
 const get=(i,withLabels=true)=>{
  const a={h21:dv.getUint16(8+2*i,true),candidate_count:start[i+1]-start[i],realizable_count:0,flat_count:0};
  if(withLabels)a.candidates=[];
  for(let j=start[i];j<start[i+1];j++){
   const code=bytes[j],s=code>>4;
   if(s>4)throw Error('Unknown decision code.');
   a.realizable_count+=+(s>0);a.flat_count+=+(s===1);
   if(withLabels)a.candidates.push({q:j-start[i],F:(code&15)+1,realizable:s>0,flat:s? s===1:null,obstruction:causes[s]});
  }
  return a;
 };
 get.match=(i,f,match)=>{
  let m=0,q=-1;
  for(let j=start[i];j<start[i+1];j++){
   const code=bytes[j];
   if((!f||(code&15)+1===f)&&match(code>>4)){
    if(!m)q=j-start[i];m++;
   }
  }
  return [m,q];
 };
 return get;
}
async function openBlock(block){
 const {kind,row}=block,key=row.at(-1);
 if(cache[kind]?.key===key)return cache[kind].ready;
 const ready=(async()=>{
  const raw=await loadBlock(block);
  const stream=new XzReadableStream(new Blob([raw]).stream());
  const content=await new Response(stream).arrayBuffer();
  return (kind==='geometry'?parseGeometry:parseCandidates)(content,row[2]);
 })();
 cache[kind]={key,ready};
 try{return await ready}catch(e){if(cache[kind]?.key===key)delete cache[kind];throw e}
}
async function query({geometry,candidates,slot,ticket}){
 const [h,first,n]=geometry.row;
 if(!candidates.row.slice(0,3).every((v,i)=>v===geometry.row[i])||slot<first||slot>=first+n)
  throw Error('Slot outside the selected block.');
 const [g,c]=await Promise.all([openBlock(geometry),openBlock(candidates)]);
 function result(k,all){
  const geo=g(k-first,all),labels=c(k-first,all);
  if(geo.h21!==labels.h21)throw Error('Hodge numbers disagree.');
  return {id:polytope(h,k),h11:h,slot:k,...geo,...labels};
 }
 const list=[],begin=first+Math.floor((slot-first)/10)*10;
 for(let k=begin;k<Math.min(first+n,begin+10);k++)list.push(result(k,false));
 postMessage({ticket,record:result(slot,true),list});
}
const matchStatus={
 any:s=>true,realizable:s=>s!==0,excluded:s=>s===0,flat:s=>s===1,
 nonflat:s=>s>=2,dual:s=>s===2,singular:s=>s===3,both:s=>s===4
};
async function scan({geometry,candidates,filters,page,step,ticket,scanId}){
 const [g,c]=await Promise.all([openBlock(geometry),openBlock(candidates)]);
 const [h,k,n]=geometry.row;
 const {h21,f,outcome}=filters;
 const match=matchStatus[outcome];
 const ids=new Uint32Array(n),first=new Int32Array(n),counts=new Uint16Array(n);
 let count=0,labels=0;
 for(let i=0;i<n;i++){
  if(h21!==''&&g(i,false).h21!==+h21)continue;
  const a=c(i,false);
  let hits=0,q=-1;
  if(outcome==='empty'){
   if(a.candidate_count)continue;
  }else if(f||outcome!=='any'){
   const [m,offset]=c.match(i,+f,match);
   if(!m)continue;
   hits=m;q=offset;
  }else hits=a.candidate_count;
  ids[count]=i;first[count]=q;counts[count]=hits;count++;labels+=hits;
 }
 page=Math.max(0,Math.min(page,Math.ceil(count/step)-1));
 const rows=[];
 for(let j=page*step;j<Math.min(count,(page+1)*step);j++){
  const i=ids[j],geo=g(i,false),a=c(i,false);
  if(geo.h21!==a.h21)throw Error('Hodge numbers disagree.');
  rows.push({id:polytope(h,k+i),slot:k+i,...geo,...a,firstQ:first[j],hits:counts[j]});
 }
 postMessage({ticket,scanId,rows,count,labels,page,step});
}
onmessage=e=>(e.data.scanId?scan:query)(e.data).catch(err=>postMessage({ticket:e.data.ticket,scanId:e.data.scanId,error:err.message}));
