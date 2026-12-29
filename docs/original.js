'use strict';
// A batch contains scans of nonempty exact signatures, not another candidate classification.
const originalPin='57667d8e8ebb6cfac7b83d536516e3af7d6cfe6a';
const originalIndex={"2":{"poly":13,"labels":15,"signatures":13,"cones":117,"supplement":0,"files":[[1,36,"frst-002-00000001.bin",387,"4dda4876342edd0473742b54b385b41bcdf430dae9236e41b7a21ac777950359"]]},"3":{"poly":128,"labels":151,"signatures":147,"cones":1783,"supplement":0,"files":[[1,244,"frst-003-00000001.bin",3643,"ecda5ddc08baa023929033f2d6f209b8a962e370b26cbb78f075d16b5698d820"]]},"4":{"poly":658,"labels":868,"signatures":752,"cones":11938,"supplement":0,"files":[[6,1196,"frst-004-00000006.bin",24419,"0a4cba8950f0063eda00aa82b93ee6b3669057d2b54b0f4dad7b9dc2c1d3b5ef"]]},"5":{"poly":2690,"labels":3823,"signatures":3572,"cones":70944,"supplement":0,"files":[[1,4990,"frst-005-00000001.bin",155114,"0c968391f2870e81d1217223b9724c48907f7fbc627b031de2d7caafa47f655e"]]},"6":{"poly":8769,"labels":13748,"signatures":13866,"cones":332952,"supplement":1,"files":[[1,14696,"frst-006-00000001.bin",642105,"8be08c0810124fa68da7e76c29245be5aa6f01cafa7fbd9dcf16d20b1345af08"],[14698,17101,"frst-006-00014698.bin",114605,"4adde143225cd227830622060db456b6d1866101273b29026224120c537d71d4"]]},"7":{"poly":24632,"labels":40912,"signatures":44796,"cones":1266058,"supplement":54,"files":[[1,11219,"frst-007-00000001.bin",674276,"a43f8ae306150519e5f1f09fb359fc8b5266e00536803e6f1606dba93d4f9e6f"],[11221,22671,"frst-007-00011221.bin",681775,"a6e877488d19092f3c9772226da72478d9a8b35b394a02bac38f10b05a9b1ccc"],[22672,35775,"frst-007-00022672.bin",667979,"dab3f547fa4db11053a6a74ceb8b33e6d009aa6719d25804107f516400b75a25"],[35776,47036,"frst-007-00035776.bin",663252,"46177f2c51655d0ad390d73838bbe7592b690d8cb1a837267ad64db228982df0"],[47037,50376,"frst-007-00047037.bin",210312,"8fe46435cf6d3e12c5d00adbc291dc1f646d49475088bfaf7973d86fce2452c5"]]},"8":{"poly":60411,"labels":103240,"signatures":122139,"cones":3985180,"supplement":22,"files":[[6,8683,"frst-008-00000006.bin",685138,"92a46fc6a4c24e2154481f331149c80988e0f36180a9878cda83cad26c91ad49"],[8685,17711,"frst-008-00008685.bin",679920,"2f8346b6428847e327f29caf5c0983cbce4112ba29e352a3578cbfbf7eb44b7e"],[17712,26774,"frst-008-00017712.bin",678574,"d4c52b4bf42807f4b8e7319878e913acfce31d06cb98b130a5e496c3304812c1"],[26775,36703,"frst-008-00026775.bin",725607,"8389623526a8da7c411a275c4b6451346c3680542e6ab2f13a8cb9aec7426643"],[36704,46179,"frst-008-00036704.bin",645125,"d8e7de15e604fad130274614cabe2075a1daa946b5109924506597c9fedc9ea2"],[46205,55444,"frst-008-00046205.bin",657058,"65abcb716f707e249c55ac557064d1879d831c5c7d7040c84aeb0a3b3cc82e1e"],[55445,65117,"frst-008-00055445.bin",693110,"0272f304693910bd7b1daabbc88d73c378a5a7c55865e24bb08ab44b290542ae"],[65119,75660,"frst-008-00065119.bin",736222,"33ca54c75c6a9b5154fc3b8da4e0bab0904a031321ed06e23a7799251e9e16c3"],[75661,87553,"frst-008-00075661.bin",642089,"d03cc53a7948c60df61dfc8db5d8b32173869605d83dde04f22b25adf6265d40"],[87554,97417,"frst-008-00087554.bin",660909,"2d463f5ab0779490dc25fec63d7a6b1f0dad976f90d1505bd3e5c3d0271b3d3b"],[97420,107113,"frst-008-00097420.bin",689714,"b97f747d610f0f7a735e6a2e97f5910d52c88f2bbb461b2038b82836239e42db"],[107114,117959,"frst-008-00107114.bin",696405,"f2d3031f5d694c18e4a42e1b5726020fb0e9cbf8882b1ffc9c3ebdb1958cc523"],[117960,125773,"frst-008-00117960.bin",631123,"0b7ad0a5911669fa89f9afc05030bcee4167ab319eae33fc04838d91dbd1baf8"],[125774,128165,"frst-008-00125774.bin",192243,"0344e766cdd09d513bb208e3c9344a89e043fc9d161d604609e24ea6a2d7db52"]]},"13":{"poly":18557,"labels":35776,"signatures":51207,"cones":2573876,"supplement":0,"files":[[1,4796,"frst-013-00000001.bin",705450,"7de7a778b287d32c9e106c344c4ff6bb33ce2b2dbe9c530005310e366bdeddfc"],[4799,7946,"frst-013-00004799.bin",626657,"3ef1d73855c75e1e36eece05b558b88d4195a26c5062a3719c349cb6b928b49e"],[7947,12244,"frst-013-00007947.bin",693972,"eee06622c3156cabe30757bbb195058423e6cd7ed34cd7c0c15d61e70ecec5eb"],[12245,17611,"frst-013-00012245.bin",755518,"36238769085eb499dc42f082a4e041544a73b6a14eed15f7916f7f8d4dba397b"],[17613,24249,"frst-013-00017613.bin",766582,"5cc191b69570e443c4d0208c71eed2fe122a4f362055f18fd93ef402ba0853d2"],[24255,26546,"frst-013-00024255.bin",524652,"98369df19af30509700dada10f200fa9f745146fcd11144200429d21864b6ae9"],[26547,29771,"frst-013-00026547.bin",602441,"cfa4d67e92d2d5c1517161383fc0ba080bb2a32499b2d666249988bcff338aaf"],[29774,32463,"frst-013-00029774.bin",591251,"d3495baab135d92446fd65621885f40735748c478fc957e521594588467ab427"],[32464,34024,"frst-013-00032464.bin",198117,"36a2df4d37041d8af1fdf5b43d1d35f97eca89aa731b8b6ba9df9b107d890b93"]]},"28":{"poly":1177,"labels":1191,"signatures":1191,"cones":151370,"supplement":0,"files":[[8354938,8366175,"frst-028-08354938.bin",612280,"a4f4088dc09001557c69c631207551755bd0fb3d19dff5fcb5926cc4cb4eb5e8"]]},"34":{"poly":991,"labels":1146,"signatures":1185,"cones":179891,"supplement":0,"files":[[3795575,3800051,"frst-034-03795575.bin",699860,"4b64e55faa928e52c5fb99769ece0b2a8b3cec9ae884c12e724859e1905a9fdf"]]}};
// The compact ranges drive searches. The small, authenticated volume index
// gives exact member positions only when a record in that volume is opened.
const scanRelease='https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/frst-witnesses-v1/';
const scanRelays={com:'https://gh-proxy.com/',org:'https://gh-proxy.org/'};
const scanVolumes={
 'frst-vol-0001.zip':{index:'0e3aaefdfe637a709c714aba38fc02f76804e25ba2c8b1054bbea2d71d3ecf64',size:219217730,
  ranges:[[29,7109842,8166272],[30,6932622,7754198],[31,6709836,7264604]]}
};
// Each coverage row stays within one core shard. Pre-release files for h=8
// and volume 0001 span several shards, so retain their individual counts.
const firstVolume='frst-vol-0001.zip';
const firstRanges=[
 [8,6,51428,44988,25683,51822],[8,51429,111846,44994,27305,53567],[8,111849,128165,13258,7423,16750],
 [29,7109842,7312394,43980,39346,45080],[29,7312395,7544484,44733,40992,45405],
 [29,7544494,7818012,44976,42249,45278],[29,7818019,8166272,45000,43429,45049],
 [30,6932622,7160936,45000,40660,45916],[30,7160937,7419974,45000,41844,45424],
 [30,7419976,7754198,45000,43226,45073],[31,6709836,6965806,44998,41559,45574],
 [31,6965814,7264604,45000,42767,45227]
];
for(const [h,v] of Object.entries(originalIndex)){
 if(+h!==8)firstRanges.push([+h,v.files[0][0],v.files.at(-1)[1],v.labels,v.poly,v.signatures]);
}
const scanBranch='data/frst-live-v1';
const scanDigest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const scanNumber=x=>Number.isSafeInteger(x)&&x>=0;
function scanRequire(ok){if(!ok)throw Error('Inconsistent FRST release index.')}
function scanRegistry(data,shards){
 const keys=['labels','poly','signatures','cones'],byH=new Map(),byShard=new Map(),volumes=new Map();
 const totals={labels:0,poly:0,signatures:0},sums={labels:0,poly:0,signatures:0,cones:0};
 function append([h,lo,hi,labels,poly,signatures],file){
  if(!labels)return;
  if(!byH.has(h))byH.set(h,[]);
  byH.get(h).push({lo,hi,labels,poly,signatures,file});
  totals.labels+=labels;totals.poly+=poly;totals.signatures+=signatures;
 }
 for(const r of firstRanges)append(r,[29,30,31].includes(r[0])?firstVolume:null);
 if(data!==null){
  scanRequire(data.version===1&&Array.isArray(data.volumes));
  for(const v of data.volumes){
   const f=v.name;
   scanRequire(typeof f==='string'&&/^frst-vol-\d{4}\.zip$/.test(f)&&f>firstVolume&&!volumes.has(f));
   scanRequire(scanDigest(v.index)&&scanDigest(v.sha256)&&scanNumber(v.bytes)&&v.bytes>0&&v.bytes<2**31&&Array.isArray(v.ranges));
   const counts=[0,0,0];
   for(const r of v.ranges){
    scanRequire(Array.isArray(r)&&r.length===6&&r.every(scanNumber));
    const [h,lo,hi,n,p,w]=r;
    scanRequire(h>0&&h<1000&&lo>0&&lo<=hi&&p<=hi-lo+1&&p<=n&&p<=w&&(!n?(!p&&!w):p>0));
    for(let i=0;i<3;i++)counts[i]+=r[i+3];
    append(r,f);
   }
   for(const [i,key] of keys.entries()){
    scanRequire(scanNumber(v[key])&&(i===3||counts[i]===v[key]));
    sums[key]+=v[key];
   }
   volumes.set(f,{index:v.index,sha256:v.sha256,size:v.bytes,live:true});
  }
  for(const key of keys)scanRequire(scanNumber(data[key])&&data[key]===sums[key]);
 }
 const pos=new Map();
 for(const ranges of byH.values())ranges.sort((a,b)=>a.lo-b.lo);
 if(shards){
  for(const s of shards){
   const ranges=byH.get(s.h);
   if(!ranges)continue;
   let i=pos.get(s.h)||0;
   const c={labels:0,poly:0,signatures:0};
   while(i<ranges.length&&ranges[i].lo<=s.last){
    const r=ranges[i];
    scanRequire(r.lo>=s.first&&r.hi<=s.last&&(!i||r.lo>ranges[i-1].hi));
    c.labels+=r.labels;c.poly+=r.poly;c.signatures+=r.signatures;i++;
   }
   scanRequire(c.labels<=s.rows);
   if(c.labels)byShard.set(s.path,c);
   pos.set(s.h,i);
  }
  for(const [h,ranges] of byH)scanRequire(pos.get(h)===ranges.length);
 }
 return {data,byH,byShard,volumes,totals};
}
let scanCurrent=scanRegistry(null),scanPending,scanUntil=0,scanStale=false;
function scanRange(h,slot){
 const list=scanCurrent.byH.get(h);
 if(!list)return;
 let l=0,r=list.length;
 while(l<r){
  const mid=(l+r)>>1,it=list[mid];
  if(slot<it.lo)r=mid;
  else if(slot>it.hi)l=mid+1;
  else return it;
 }
}
async function scanFetch(path,hash){
 const live=!hash;
 const urls=[rawRoot+scanBranch+'/'+path+(live?'?t='+Math.floor(Date.now()/300000):''),
  publicAPI+path+'?ref='+encodeURIComponent(scanBranch)];
 let error;
 for(const url of urls){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),live?4500:12000);
  try{
   const res=await fetch(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal,
    headers:url.startsWith(publicAPI)?{Accept:'application/vnd.github.raw+json'}:{}});
   if(!res.ok)throw Error('Release index unavailable (HTTP '+res.status+').');
   const buf=await res.arrayBuffer();
   if(hash)await verifiedBytes(buf,hash);
   return JSON.parse(new TextDecoder().decode(buf));
  }catch(e){error=e}finally{clearTimeout(timer)}
 }
 throw error;
}
// The main thread shares the same checked snapshot with every search worker.
// A temporary outage leaves the last usable snapshot and the pinned data intact.
const finalRegistryHash='3b242996fcbe4e8cfd26e0ba718ae941e21022210acbfac6392219acaac21cee';
async function completeRegistry(){
 try{
  const res=await fetch('frst-registry.json?v=1.8',{credentials:'omit',signal:AbortSignal.timeout?.(9000)});
  if(res.ok){
   const bytes=await verifiedBytes(await res.arrayBuffer(),finalRegistryHash);
   return JSON.parse(new TextDecoder().decode(bytes));
  }
 }catch{}
 return scanFetch('registry.json',finalRegistryHash);
}
async function refreshScan(shards){
 if(Date.now()<scanUntil)return scanCurrent;
 if(scanPending)return scanPending;
 scanPending=(async()=>{
  try{
   const next=scanRegistry(await completeRegistry(),shards);
   scanRequire(next.totals.labels===151190352&&next.totals.signatures===169978537&&next.totals.poly===114654870);
   for(const [name,vol] of scanCurrent.volumes)scanRequire(next.volumes.get(name)?.index===vol.index);
   scanCurrent=next;
   for(const [name,vol] of next.volumes)scanVolumes[name]=vol;
   scanStale=false;
  }catch{scanStale=true}
  scanUntil=scanStale?Date.now()+30000:Infinity;
  scanPending=null;
  return scanCurrent;
 })();
 return scanPending;
}
const scanMeta=new Map();
async function scanMember(s){
 const file=s.block[2],spec=scanVolumes[file];
 if(!spec)return s.block;
 if(!scanMeta.has(file)){
  let data;
  if(spec.live)data=await scanFetch(file+'.json',spec.index);
  else{
   const r=await catalogueFetch(file+'.json');
   if(!r.ok)throw Error('The release index could not be loaded.');
   data=JSON.parse(new TextDecoder().decode(await verifiedBytes(await r.arrayBuffer(),spec.index)));
  }
  if(spec.sha256)scanRequire(data.sha256===spec.sha256);
  if(data.name!==file||data.bytes!==spec.size)throw Error('Unexpected release volume.');
  scanMeta.set(file,data);
 }
 const {h,slot}=s.id;
 const row=scanMeta.get(file).index[h].files.find(([lo,hi])=>lo<=slot&&slot<=hi);
 if(!row)throw Error('No member for this slot.');
 const [lo,hi,path,offset,n,sha]=row;
 scanRequire(scanNumber(lo)&&scanNumber(hi)&&scanDigest(sha)&&typeof path==='string'&&/^frst-\d{3}-\d{8,9}\.jsonl\.gz$/.test(path));
 if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(n)||offset<0||n<=0||offset+n>spec.size)throw Error('Invalid byte range.');
 return [lo,hi,path,n,sha,file,offset];
}
function preferredSource(){
 try{
  const value=localStorage.getItem('frst-source');
  if(['com','org','local'].includes(value))return value;
 }catch{}
 return 'com';
}
function transferMenu(s){
 const file=s.block[2],url=scanRelease+file;
 if(!Object.hasOwn(scanVolumes,file))return;
 const area=$('frst-transfer');
 area.innerHTML='<div class="tools"><label for="frst-source">Release source</label><select id="frst-source"><option value="com">gh-proxy.com</option><option value="org">gh-proxy.org</option><option value="local">Local ZIP</option></select>'+
  '<input type="file" accept=".zip" aria-label="Choose '+file+'" id="local-scan" hidden><a href="'+url+'">'+file+' ↓</a></div>'+
  '<p class="hint" id="transfer-note"></p>';
 const select=$('frst-source'),local=$('local-scan');
 select.value=preferredSource();
 const update=()=>{
  local.hidden=select.value!=='local';
  $('transfer-note').textContent=local.hidden?'The selected third-party relay receives the public ZIP address and byte range. The browser checks SHA-256 before opening the record.':'Choose the downloaded volume. The file stays in this browser.';
 };
 update();
 select.onchange=()=>{
  try{localStorage.setItem('frst-source',select.value)}catch{}
  update();showOriginal(s);
 };
 local.onchange=()=>showOriginal(s);
}
async function releaseMember(file,start,bytes,hash,source,local){
 const spec=scanVolumes[file],end=start+bytes-1;
 if(!spec)throw Error('Unexpected release name.');
 let raw;
 if(source==='local'){
  if(!local||local.size!==spec.size)throw Error('Choose the matching release ZIP.');
  raw=await local.slice(start,end+1).arrayBuffer();
 }else{
  if(!Object.hasOwn(scanRelays,source))throw Error('Select a release source.');
  const res=await fetch(scanRelays[source]+scanRelease+file,{
   headers:{Range:'bytes='+start+'-'+end,Accept:'application/octet-stream'},mode:'cors',credentials:'omit',
   redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout?.(40000)
  });
  if(res.status!==206||res.headers.get('content-range')!=='bytes '+start+'-'+end+'/'+spec.size||
      (res.headers.has('content-length')&&Number(res.headers.get('content-length'))!==bytes)){
   await res.body?.cancel().catch(()=>{});
   throw Error('The relay did not return the requested range. Select the other relay or use a local ZIP.');
  }
  const src=res.body.getReader(),buf=new Uint8Array(bytes);
  let n=0;
  for(;;){
   const {done,value}=await src.read();
   if(done)break;
   if(n+value.length>bytes){await src.cancel();throw Error('Oversized response.')}
   buf.set(value,n);n+=value.length;
  }
  if(n!==bytes)throw Error('Incomplete range.');
  raw=buf.buffer;
 }
 return verifiedBytes(raw,hash);
}
function originalBlock(s){
 const r=scanRange(s.id.h,s.id.slot);
 if(r?.file)return [r.lo,r.hi,r.file];
 return originalIndex[s.id.h]?.files.find(([lo,hi])=>lo<=s.id.slot&&s.id.slot<=hi);
}
let lastOriginal;
async function originalRows([lo,hi,file,bytes,sum,volume,start],source,local){
 if(lastOriginal?.file===file&&lastOriginal.source===source&&source!=='local')return lastOriginal.rows;
 async function read(url,headers){
  const res=await catalogueFetch(url,{headers,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout?.(35000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  const raw=await res.arrayBuffer();
  if(raw.byteLength!==bytes)throw Error('File length mismatch');
  return verifiedBytes(raw,sum);
 }
 let buf;
 if(volume)buf=await releaseMember(volume,start,bytes,sum,source,local);
 else try{buf=await read(rawRoot+originalPin+'/'+file,{})}
 catch{buf=await read(publicAPI+file+'?ref='+originalPin,{Accept:'application/vnd.github.raw+json'})}
 const text=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const rows=new Map();
 for(const line of text.trimEnd().split('\n')){
  if(!/^[0-9,\[\]"-]+$/.test(line))throw Error('Unexpected witness encoding.');
  const [slot,points,witnesses]=JSON.parse(line);
  if(rows.has(slot)||slot<lo||slot>hi)throw Error('Inconsistent witness index.');
  rows.set(slot,{points,witnesses});
 }
 lastOriginal={file,rows,source};
 return rows;
}
async function showOriginal(s){
 const box=$('frst-contents'),r=s.r,status=$('evidence-status');
 const turn=s.transferTurn=(s.transferTurn||0)+1;
 if(!s.menu){s.menu=true;transferMenu(s)}
 const volume=s.block[2],source=$('frst-source')?.value,local=$('local-scan')?.files?.[0];
 if(source==='local'&&!local){
  status.textContent='Original witness · local ZIP';
  box.innerHTML='<p>Choose '+volume+' above to display the original heights and cones.</p>';return;
 }
 box.innerHTML='<p role="status">Loading original heights and cones for q'+r.q+'…</p>';
 try{
  const member=await scanMember(s);
  if(detailState!==s||turn!==s.transferTurn)return;
  if(source)$('transfer-note').textContent=source==='local'?'Reading '+displaySize(member[3])+' locally. The file stays in this browser.':
   'The selected third-party relay receives the public ZIP address and byte range. Only '+displaySize(member[3])+' of '+displaySize(scanVolumes[volume].size)+' is requested. SHA-256 is checked before decompression.';
  const rows=await originalRows(member,source,local);
  if(detailState!==s||turn!==s.transferTurn)return;
  const {points,witnesses}=rows.get(s.id.slot)||{};
  const valid=new Set(allSets.filter(a=>a.length).map(sigKey));
  if(!witnesses?.length||!points?.length||!points[0].every(x=>x===0)||witnesses.length!==valid.size||
     !witnesses.every(([d,set,H])=>H.length===points.length-1&&valid.delete(sigKey(set))))throw Error('The archived signatures and the projection table disagree.');
  const matches=witnesses.filter(t=>t[1].includes(r.q));
  if(matches.length!==r.sets.length||!matches.length)throw Error('The requested projection is absent from the matching witnesses.');
  const params=userParams(),param=params.get('decision');
  const specified=param!==null&&/^\d+$/.test(param);
  const prefer=specified?witnesses.find(v=>v[0]===+param):null;
  const focus=params.has('members')?matches.find(v=>sigKey(v[1])===params.get('members')):null;
  const first=prefer||focus||matches[0];
  const list=prefer&&!matches.includes(prefer)?[prefer,...matches]:matches;
  status.textContent=num(matches.length)+' original '+(matches.length===1?'witness':'witnesses')+' for q'+r.q;
  const label=item=>'Decision '+item[0]+' · {'+showQ(item[1])+'}';
  box.innerHTML='<div class="line"><h3>Original reduced FRST · q'+r.q+'</h3>'+
   '<div class="tools"><button class="plain" id="witness-download">Witness JSON ↓</button>'+
   '<button class="plain" id="witness-bundle">All '+num(matches.length)+' for q'+r.q+' ↓</button></div></div>'+
   (specified&&!prefer?'<p class="scope-note">This batch has no nonempty witness for decision '+text(param)+'. Showing a witness for q'+r.q+'.</p>':'')+
   '<p class="hint">The scan stored a representative triangulation for each exact signature. A single triangulation can realize several projections.</p>'+
   '<div class="tools witness-choice"><label for="original-choice">Exact signature</label><select id="original-choice">'+
   list.map(t=>'<option value="'+t[0]+'">'+label(t)+'</option>').join('')+'</select><a id="original-link">Link to witness</a></div>'+
   '<div id="original-proof" aria-live="polite"></div>';
  const sel=$('original-choice'),panel=$('original-proof'),order=points.slice(1).map((_,i)=>i+1);
  s.original={source:source?volume:originalPin,block_sha256:member[4],points,witnesses};
  const data=([id,set,h,c])=>({decision:id,compatible_labels:set,heights:h,cones:c});
  const header={id:rowID(r),source:'Original reduced FRST scan',batch:source?volume:originalPin,block_sha256:member[4],points,point_index_base:0,origin_height:0,height_point_indices:order,projection:r.matrix,base_rays:r.fan};
  $('witness-bundle').onclick=()=>saveFile(rowID(r)+'-all-witnesses.json',JSON.stringify({...header,witnesses:matches.map(data)}));
  if(matches.length===1)$('witness-bundle').hidden=true;
  function draw(t,manual){
   const [id,set,heights,cones]=t;
   sel.value=id;
   const canonical='?id='+rowID(r)+'&decision='+id+'#certificate';
   $('original-link').href=canonical;
   if(manual){const u=new URL(location.href);u.searchParams.set('decision',id);u.hash='certificate';history.replaceState(null,'',u)}
   const here=set.includes(r.q),b=here?r:s.group.find(x=>x.q===set[0]);
   const verified=checkCones(points,order,heights,cones);
   const actual=s.group.filter(g=>baseSectors(points,cones,g.matrix,g.fan).every(i=>i>=0)).map(g=>g.q).sort((a,b)=>a-b);
   if(!verified?.complete||sigKey(actual)!==sigKey(set)){
    panel.innerHTML='<p role="alert">The exact check did not reproduce this signature. The arrays have been withheld.</p>';
    $('witness-download').disabled=true;return;
   }
   $('witness-download').disabled=false;
   $('witness-download').onclick=()=>saveFile(rowID(b)+'-decision-'+id+'.json',JSON.stringify({...header,id:rowID(b),projection:b.matrix,base_rays:b.fan,...data(t)}));
   panel.innerHTML=(here?'':'<p class="scope-note">This linked decision does not realize q'+r.q+'. The images below refer to q'+b.q+'.</p>')+
    witnessTables({points,order,heights,cones,matrix:b.matrix,fan:b.fan,label:'q'+b.q,verified});
  }
  sel.onchange=()=>draw(list.find(t=>t[0]===+sel.value),true);
  draw(first,false);
 }catch(e){
  if(detailState!==s||turn!==s.transferTurn)return;
  status.textContent='Original witness unavailable';
  box.innerHTML='<p role="alert">Unable to load the original witness. '+text(e.message)+'</p><button class="outline" id="retry-original">Retry archive</button>';
  $('retry-original').onclick=()=>showOriginal(s);
 }
}
