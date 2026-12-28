'use strict';
importScripts('network.js?v=1.1.1','reader.js?v=1.2','vendor/xz-decompress.js');
importScripts('ks-codec.js?v=1.3');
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
