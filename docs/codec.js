'use strict';
// CYF1 contains column streams compressed as a single gzip member.
// Each table reconstructs the exact UTF-8 TSV in the release archive.
function decodeColumns(buffer,s){
 const data=new Uint8Array(buffer),decoder=new TextDecoder();
 let pos=4;
 const check=ok=>{if(!ok)throw Error('Inconsistent data in '+s.path)};
 function integer(){
  let value=0;
  for(let shift=0;shift<=28;shift+=7){
   const b=data[pos++];
   value+=(b&127)*2**shift;
   if(b<128)return value;
  }
  throw Error('Invalid column integer');
 }
 check(decoder.decode(data.subarray(0,4))==='CYF1');
 const n=integer(),h=integer();
 check(n===s.rows&&h===s.h);
 function column(delta=false){
  const a=new Uint32Array(n);
  let total=0;
  for(let i=0;i<n;i++)a[i]=delta?total+=integer():integer();
  return a;
 }
 function dictionary(){
  const len=integer(),start=pos;check(len<=n);
  for(let i=0;i<len;i++){
   const end=data.indexOf(10,pos);check(end>=pos);pos=end+1;
  }
  const values=decoder.decode(data.subarray(start,pos-1)).split('\n');
  check(values.length===len);
  const codes=column();
  for(let i=0;i<n;i++)check(codes[i]<len);
  return {values,codes};
 }
 const slot=column(true),j=column(),q=column(),f=column(),flat=column(),rank=column(),empty=column();
 const torsion=dictionary(),gauge=dictionary(),sets=dictionary(),matrix=dictionary(),fan=dictionary();
 check(pos===data.length&&slot[0]===s.first&&slot[n-1]===s.last);
 const numeric=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0};
 const fans=fan.values.map(JSON.parse),matrices=matrix.values.map(JSON.parse);
 const base=fans.map(rays=>rays.length+'\t'+Number(rays.every((v,i)=>det(v,rays[(i+1)%rays.length])===1)));
 const dirs=new Map();
 function row(i){
  const a=matrix.codes[i],b=fan.codes[i],key=a*fans.length+b;
  if(!dirs.has(key))dirs.set(key,JSON.stringify(covectors(matrices[a],fans[b]).sort(numeric)));
  return [h,slot[i],j[i],q[i],f[i],flat[i],base[b],rank[i],torsion.values[torsion.codes[i]],
          gauge.values[gauge.codes[i]],dirs.get(key),sets.values[sets.codes[i]],empty[i],
          matrix.values[a],fan.values[b]].join('\t');
 }
 return {n,slot,j,q,f,flat,rank,empty,row};
}
function columnsToTsv(table){
 const lines=new Array(table.n+1);
 lines[0]=fields.join('\t');
 for(let i=0;i<table.n;i++)lines[i+1]=table.row(i);
 return lines.join('\n')+'\n';
}
async function sha256Hex(buffer){
 const digest=await crypto.subtle.digest('SHA-256',buffer);
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
async function readPart(s,base){
 const res=await catalogueFetch(new URL(s.path,base));
 if(!res.ok)throw Error('Could not load '+s.path+'. Try the search again.');
 const blob=await res.blob();
 if(blob.size!==s.bytes||await sha256Hex(await blob.arrayBuffer())!==s.sha256)
  throw Error('Checksum mismatch in '+s.path+'. Results withheld.');
 const raw=new Response(blob.stream().pipeThrough(new DecompressionStream('gzip')));
 if(s.tsv_sha256)return decodeColumns(await raw.arrayBuffer(),s);
 const lines=(await raw.text()).trimEnd().split('\n');
 if(lines.shift()!==fields.join('\t')||lines.length!==s.rows)throw Error('Unexpected TSV schema or row count.');
 return lines;
}
