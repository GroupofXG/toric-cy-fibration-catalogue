'use strict';
const {XzReadableStream}=self['xz-decompress'];
const causes=[null,'none','dual_edge','singular_base','both'];
const ksCache={};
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
 if(ksCache[kind]?.key===key)return ksCache[kind].ready;
 const ready=(async()=>{
  const raw=await loadBlock(block);
  const stream=new XzReadableStream(new Blob([raw]).stream());
  const content=await new Response(stream).arrayBuffer();
  return (kind==='geometry'?parseGeometry:parseCandidates)(content,row[2]);
 })();
 ksCache[kind]={key,ready};
 try{return await ready}catch(e){if(ksCache[kind]?.key===key)delete ksCache[kind];throw e}
}
