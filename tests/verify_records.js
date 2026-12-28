'use strict';
// Check public browser decoders against the v1.1.0 ZIPs. No network or unzip.
// node tests/verify_records.js public release-dir [partition-number partitions]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {strict:assert}=require('node:assert'),crypto=require('node:crypto'),zlib=require('node:zlib');
const [site,directory,part='0',total='1']=process.argv.slice(2);
const read=x=>fs.readFileSync(path.join(site,x));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const xz=require(path.resolve(site,'vendor/xz-decompress.js'));
const manifest=JSON.parse(read('data/manifest.json'));
const contents=read('data/ks-manifest.json');
assert.equal(sha(contents),manifest.extensions['ks-manifest.json']);
const archive=JSON.parse(contents),layers=JSON.parse(read('data/layers.json'));
const layerMap=new Map(layers.map(v=>[v[0],v]));
const handles=new Map();
function member(file,row){
 if(!handles.has(file))handles.set(file,fs.openSync(path.join(directory,file),'r'));
 const [at,n,digest]=row.slice(-3),data=Buffer.allocUnsafe(n);
 assert.equal(fs.readSync(handles.get(file),data,0,n,at),n);
 assert.equal(sha(data),digest);
 return data;
}
function script(names,code){
 const env={self:{'xz-decompress':xz,CATALOGUE_MANIFEST:'data/manifest.json'},importScripts(){},
  onmessage:null,TextDecoder,TextEncoder,Response,Blob,Error,console,Uint8Array,DataView,Uint32Array};
 return vm.runInNewContext(names.map(n=>read(n+'.js').toString()).join('\n')+'\n'+code,env);
}
const decode=script(['model','codec'],'decodeColumns');
const open=script(['reader','ks-codec','ks-worker'],'loadBlock=b=>b.data; openBlock');
const include=h=>h%(+total)===+part;
function blocks(kind){
 return archive.volumes.filter(v=>v.kind===kind).flatMap(v=>v.blocks.filter(r=>include(r[0])).map(row=>({file:v.file,kind,row})));
}
function layer(s){
 const key=path.basename(s.path);
 const b=read('data/layers/'+key);
 assert.equal(sha(b),layerMap.get(key)[1]);
 const v=zlib.gunzipSync(b);
 assert.equal(v.toString('ascii',0,4),'KSL1');assert.equal(v.readUInt32LE(4),s.rows);
 return v;
}
function projections(s){
 const b=read('data/'+s.path);
 assert.equal(sha(b),s.sha256);
 return decode(zlib.gunzipSync(b),s);
}
async function run(){
 assert.ok(Number.isInteger(+total)&&+total>0&&Number.isInteger(+part)&&+part>=0&&+part<+total);
 const gs=blocks('geometry'),cs=blocks('candidates');
 const parts=manifest.shards.filter(s=>include(s.h));
 assert.equal(gs.length,cs.length);
 let polys=0,n=0,positive=0,flat=0,shard=0,t,cursor=0,extra,s;
 let last=0,hPrev=0,source=0;
 for(let i=0;i<gs.length;i++){
  const g=gs[i],c=cs[i],[h,k,length]=g.row;
  assert.deepEqual(g.row.slice(0,3),c.row.slice(0,3));
  if(h!==hPrev){assert.ok(h>hPrev);last=source=0;hPrev=h}
  assert.equal(k,last+1);
  last+=length;
  const geo=await open({...g,data:member(g.file,g.row)});
  const candidates=await open({...c,data:member(c.file,c.row)});
  for(let j=0;j<length;j++){
   const row=geo(j,j===0||j===length-1),data=candidates(j,false);
   if(row.h21!==data.h21||row.source_row<=source||row.n_vertices<5||row.n_points<row.n_vertices)throw Error('Geometry '+[h,k+j]);
   source=row.source_row;
   if(row.vertices)assert.equal(row.vertices.length,row.n_vertices);
   polys++;n+=data.candidate_count;
   if(!data.realizable_count)continue;
   for(const q of candidates(j,true).candidates){
    if(!q.realizable)continue;
    if(!t||cursor===t.n){s=parts[shard++];t=projections(s);extra=layer(s);cursor=0}
    const z=extra[8+cursor]>>3;
    if(s.h!==h||t.slot[cursor]!==k+j||t.j[cursor]!==row.h21||t.q[cursor]!==q.q||
       t.f[cursor]!==q.F||t.flat[cursor]!==+q.flat||q.obstruction!==['none','dual_edge','singular_base','both'][z])
     throw Error('Projection mismatch '+[h,k+j,q.q,s.path,cursor]);
    cursor++;positive++;flat+=+q.flat;
   }
  }
  if((i+1)%75===0)console.log('verified',part,i+1,polys,n,positive);
 }
 if(t)assert.equal(cursor,t.n);
 assert.equal(shard,parts.length);
 if(+total===1)assert.deepEqual([polys,n,positive,flat],[archive.polytopes,archive.candidates,archive.realizable,manifest.totals.flat]);
 console.log('PASS',JSON.stringify({part,blocks:gs.length,polys,n,positive,flat,shard}));
}
run().catch(e=>{console.error(e);process.exitCode=1});
