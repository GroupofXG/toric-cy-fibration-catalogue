'use strict';
const $=id=>document.getElementById(id),form=$('filters'),num=n=>n.toLocaleString('en-US');
let workerReady=false;
let mode='rows',worker,job,info,current,record=[],exportRows=[],page=0,selected,allSets=[];
const size=12;
const text=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const scope={
 rows:'One row per projection. To include excluded candidates, change FRST realization.',
 polys:'One row per polytope. Fiber and physics filters apply to the same candidate. Leave them blank to include polytopes without candidates.',
 pairs:'Each unordered pair appears once. Choose the common geometry, then specify the two projections.',
 sets:'Each row is an exact signature of a reduced FRST. Repeat a fiber type to require distinct embeddings of that type.',
 census:'Counts by fiber polygon. Select a fiber in the results to inspect its projections.'
};
const labels={rows:'Search projections',polys:'Search polytopes',pairs:'Find pairs',sets:'Find signatures',census:'Count by fiber'};
for(const key of ['f','other'])for(let i=1;i<=16;i++)form.elements[key].add(new Option('F'+i,i));
function notify(s=''){
 $('notice').hidden=!s;$('notice').textContent=s;
 if(s&&$('notice').getBoundingClientRect().top<0)$('notice').scrollIntoView({block:'center'});
}
const criteria=()=>Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]).filter(([k,v])=>v!==''));
const userParams=()=>new URLSearchParams(location.search);
function updateLocation(changes){
 const u=new URL(location.href);
 for(const [k,v] of Object.entries(changes))v===null?u.searchParams.delete(k):u.searchParams.set(k,v);
 history.replaceState(null,'',u);
}
function updateMode(m){
 mode=Object.prototype.hasOwnProperty.call(labels,m)?m:'rows';
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 $('scope').textContent=scope[mode];$('submit').textContent=labels[mode];
 for(const [selector,show] of [['#pair-fields',mode==='pairs'],['.set-field,#set-fields',mode==='sets'],['.map-field,#advanced,#physics',mode!=='sets'],['.status-field',mode==='rows'||mode==='polys']]){
  document.querySelectorAll(selector).forEach(el=>{
   el.hidden=!show;el.querySelectorAll('input,select').forEach(s=>s.disabled=!show);
  });
 }
 const opts=form.elements.status.options;
 opts[0].textContent=mode==='polys'?'Any':'Realizable only';
 opts[1].hidden=mode==='polys';opts[3].hidden=mode!=='polys';
 searchUI.modeChanged();
 estimate();
}
const bytes=n=>n<1e6?Math.ceil(n/1e3)+' kB':n<1e9?(n/1e6).toFixed(1)+' MB':(n/1e9).toFixed(2)+' GB';
const volume=(a,m)=>info.shards.filter(s=>relevant(s,a,m)).reduce((b,s)=>b+(s.bytesTotal||s.bytes),0);
function estimate(){
 searchUI.countGroups();
 if(!info||demo)return;
 const a=criteria(),proof=certificateFilter(a),joined=directKS(mode,a);
 if(mode==='rows')$('submit').textContent=['all','excluded'].includes(a.status)&&!mapFilter(a)?'Search candidates':'Search projections';
 const simple=mode==='rows'||mode==='polys';
 const slotOnly=mode==='polys'&&!a.f&&statusMask(mode,a)===31&&!countsFilter(a);
 const indexed=proof||(simple&&(joined?(!geomFilter(a)||slotOnly):!extraFilter(a)&&mode==='rows'))||
   (mode==='census'&&fastCensus(a))||(mode==='pairs'&&fastPairs(a));
 $('estimate').textContent=a.cert==='scan'?(!scanUntil?'Checking new witness volumes…':
  (scanStale?'Live index unavailable. Last checked coverage · ':'Original FRST archive · ')+num(scanCurrent.totals.labels)+' projections on '+num(scanCurrent.totals.poly)+' polytopes · '+num(scanCurrent.totals.signatures)+' witnesses'):proof?'Searches 9,620 polytopes with certificates':indexed?
  'Indexed count · results load by page':'Checks records in batches · narrow the Hodge range to reduce transfers';
 if(mode==='rows'&&(a.nc&&interval(a.nc)[1]===0||a.nr&&interval(a.nr)[1]===0&&!a.status))$('estimate').textContent='Choose Polytopes above to include slots with no realizable projection.';
 if(a.status==='all'&&mapFilter(a))$('estimate').textContent='Map properties apply only to realizable projections.';
 if(a.status==='excluded')$('estimate').textContent='Excluded candidates have no flatness or map data.';
 if(a.cert==='scan'&&scanUntil)$('estimate').textContent=(scanStale?'Cached archive · ':'Original archive · ')+num(scanCurrent.totals.labels)+' projections';
 if(a.g)$('estimate').textContent='Gauge factors select flat projections only.';
 if(!statusMask(mode,a))$('estimate').textContent=a.status==='excluded'?'Clear the map filters to search excluded candidates.':'Incompatible flatness, base or obstruction filters.';
}
function parseId(s){
 const m=demo?/^EX0*([1-9]\d{0,5})(?:_q(\d+))?$/i.exec(s):/^P([1-9]\d{0,2})_K([1-9]\d{0,8})(?:_q(\d{1,5}))?$/i.exec(s);
 if(m)return {h:demo?null:+m[1],slot:+m[demo?1:2],q:m[demo?2:3]===undefined?undefined:+m[demo?2:3]};
}
function clearDetail(){
 const cert=$('certificate');
 if(cert&&$('detail').contains(cert))$('record').appendChild(cert);
 $('detail').replaceChildren();
}
function resetContent(){
 $('progress').textContent='';$('pageline').hidden=true;$('csv').disabled=true;
 $('table').replaceChildren();$('heading').textContent='Results';clearDetail();notify();
}
const relative=path=>new URL(path,new URL(self.CATALOGUE_MANIFEST,location.href)).href;
function viewPart(path){return 'tables.html?part='+encodeURIComponent(path.split('/').pop().split('.')[0])}
function partLink(path,label){
 const s=info.shards.find(x=>x.path===path);
 if(!s)return '';
 if(!s.tsv_sha256)return '<a href="'+text(relative(path))+'" download>'+text(label||path.split('/').pop())+'</a>';
 const name=path.split('/').pop().replace(/\.bin$/,'.tsv');
 return '<button class="plain" data-source="'+text(path)+'">'+text(label||name+' ↓')+'</button>';
}
async function downloadPart(b){
 const part=info.shards.find(s=>s.path===b.dataset.source);
 if(!part||b.disabled)return;
 const label=b.textContent;
 b.disabled=true;b.textContent='Verifying…';
 try{
  const table=await readPart(part,new URL(self.CATALOGUE_MANIFEST,location.href));
  const data=new TextEncoder().encode(columnsToTsv(table));
  if(await sha256Hex(data)!==part.tsv_sha256)throw Error('Reconstructed TSV does not match the release.');
  download(part.path.split('/').pop().replace(/\.bin$/,'.tsv'),data,'text/tab-separated-values');
  b.textContent='Verified ↓';
 }catch(e){b.textContent='Retry download';notify(e.message)}
 finally{b.disabled=false;setTimeout(()=>{b.textContent=label},2200)}
}
function setup(data){
 info=data;
 const hs=[...new Set(data.shards.map(s=>s.h))].sort((a,b)=>a-b);
 
 if(demo){
  $('banner').innerHTML='<strong>Interface preview</strong> All examples are synthetic. <a href="?id=EX01_q2">Inspect a sample fan →</a>';
  $('id').placeholder='Try EX01 or EX01_q2';
  $('availability').innerHTML='<p>These invented examples demonstrate the search. Research data have not been released.</p>';
 }else{
  const t=data.totals;
  $('banner').innerHTML='<a href="?view=polys">473,800,776 polytopes</a> · <a href="?status=all">2,264,992,252 candidates</a> · <a href="./">'+num(t.projections)+' realizable projections</a> · <a href="?view=polys&amp;cert=with">9,620 polytopes with supplementary certificates</a>';
  for(const node of [...$('banner').childNodes])if(node.nodeType===3)node.remove();
  const archived=document.createElement('a');
  archived.href='?cert=scan';archived.id='archive-info';archived.textContent='Original FRST witnesses';
  $('evidence').querySelector('p').prepend(archived,' · ');
  $('id').placeholder='P13_K4658 or P13_K4658_q5';
  const sum=data.shards.reduce((n,s)=>n+s.bytes,0);
  const release='https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.0.0/';
  const bulk=data.version?
    '<p class="downloads"><a href="'+release+'toric-cy-fibrations-v1.0.0.zip">Core projections · ZIP, 2.11 GB ↓</a><a href="'+release+'fibration-tables-v1.0.0.zip">Core tables · ZIP, 1.39 MB ↓</a><a href="'+release+'SHA256SUMS.txt">ZIP checksums</a></p>':'';
  $('availability').innerHTML='<p>'+num(t.polytopes)+' polytopes with a realizable projection. Each file keeps all labels of a polytope together. The search index has '+num(data.shards.length)+' parts ('+bytes(sum)+' in total). Each file can be read online or saved for local use.</p>'+bulk+
    '<details><summary>Core tables · reduced FRST · CSV</summary><div id="tables">'+data.tables.map(t=>'<span><a href="tables.html?table='+encodeURIComponent(t.path.split('/').pop())+'">'+text(t.path.split('/').pop())+'</a> <a download aria-label="Download '+text(t.path.split('/').pop())+'" href="'+text(relative(t.path))+'">↓</a></span>').join('')+'</div></details>'+
    '<details><summary>Original 16 columns by Hodge number · TSV</summary><p><label for="volume">Select h<sup>1,1</sup> </label><select id="volume">'+hs.map(h=>'<option>'+h+'</option>').join('')+'</select></p><div id="parts"></div></details>'+
    '<p><a href="'+text(self.CATALOGUE_MANIFEST)+'" download>Index manifest</a> &nbsp; · &nbsp; <a href="'+text(relative('SHA256SUMS'))+'" download>Index checksums</a> &nbsp; · &nbsp; <a href="guide.html#schema">Column definitions</a></p>';
  $('volume').onchange=()=>{
   const parts=info.shards.filter(s=>s.h===+$('volume').value);
   $('parts').innerHTML=table(['File','Online','Slots','Projections','Transfer'],parts.map(s=>[partLink(s.path),'<a href="'+viewPart(s.path)+'">Browse →</a>',num(s.first)+' – '+num(s.last),num(s.rows),bytes(s.bytes)]));
  };
  $('volume').onchange();
  readScanIndex();
 }
 if(searchUI.edited())estimate();else restore();
}
async function readScanIndex(){
 const snapshot=await refreshScan(info.shards);
 const {labels,poly,signatures}=snapshot.totals;
 const link=$('archive-info');
 if(link){
  link.textContent=num(labels)+' projections with original witnesses'+(scanStale?' (cached)':'');
  link.title=num(poly)+' polytopes · '+num(signatures)+' nonempty exact signatures';
 }
 estimate();
 return snapshot;
}
async function sendJob(req){
 if(!workerReady){
  if(!req.id)$('progress').textContent='Reading the catalogue index…';
  return;
 }
 const target=worker;
 if(!demo&&!req.id&&req.a.cert==='scan'){
  const snapshot=await readScanIndex();
  if(target!==worker||req!==job)return;
  const extra=Object.keys(req.a).some(k=>!['h','status','cert'].includes(k));
  const {cert,status,...filters}=req.a;
  const small=snapshot.totals.labels===info.totals.projections-17557&&
    (['census','rows'].includes(req.mode)&&fastCensus(filters)||req.mode==='pairs'&&fastPairs(filters));
  if(!small&&(req.mode==='census'||req.exact&&extra)){
   const n=info.shards.filter(s=>snapshot.byShard.has(s.path)&&relevant(s,req.a,req.mode)).reduce((n,s)=>n+s.bytesTotal,0);
   if(n>80e6&&!window.confirm('This count can download '+bytes(n)+' of projection data. Continue?')){
    job=null;$('progress').textContent='Choose a Hodge number to reduce the download.';return;
   }
  }
  target.postMessage({...req,registry:snapshot.data});
 }else target.postMessage(req);
}
function launch(){
 workerReady=false;
 if(worker)worker.terminate();
 worker=new Worker('worker.js?v=1.8');
 worker.onmessage=({data})=>{
  if(data.kind==='ready'){
   workerReady=true;
   if(!info)setup(data);else if(job)sendJob(job);
  }else if(data.kind==='paused'){
   $('progress').innerHTML=num(data.hits)+' matches so far · '+bytes(data.used)+' read. <button id="resume" class="outline">Continue search</button> &nbsp; <button class="plain" id="cancel">Stop</button>';
   $('resume').onclick=()=>worker.postMessage({resume:true});
  }else if(data.kind==='progress'){
   if(!demo&&($('progress').textContent===''||data.i===1||data.i===data.n||data.i%5===0))$('progress').innerHTML=text(data.label||'File')+' '+num(data.i)+' of '+num(data.n)+(data.label==='Reading search index'?'':' · '+num(data.hits)+' matches so far')+' &nbsp; <button class="plain" id="cancel">Stop search</button>';
  }else{
   job=null;
   if(data.kind==='results'){
    renderResults(data);searchUI.finished(data);
    if(scanStale&&criteria().cert==='scan')notify('The latest release list could not be checked. Results use the last available volumes. Reload to retry.');
   }
   if(data.kind==='record')renderRecord(data);
    if(data.kind==='missing'){
     const candidate=new URLSearchParams(location.search).get('id');
     if(!demo&&candidate&&parseId(candidate)){
      showKS(parseId(candidate),true);return;
     }
     fail(demo?'Example ID not found. Try EX01 or EX01_q2.':'No realizable projection found for this ID.');
     if(!demo)$('detail').innerHTML='<p>Check the slot and the original candidate label. The compact table also includes rejected candidates and polytopes with no projection.</p><p><a href="volumes.html?id='+encodeURIComponent($('id').value.trim())+'">Look up this ID in the KS files →</a></p>';
    }
   if(data.kind==='error')fail(data.message);
  }
 };
 worker.onerror=()=>fail('The search worker could not start. Open the page over HTTPS or localhost.');
 worker.postMessage({init:true});
}
function fail(message){
 job=null;$('progress').textContent='';clearDetail();notify(message);
}
function run(req){
 const restart=!!job;job=req;resetContent();searchUI.begin();if(!req.id)searchUI.applied();closeRecord();selected=null;record=[];current=null;
 document.body.classList.toggle('one-record',!!req.id);
 $('record').hidden=!req.id;$('search').hidden=!!req.id;
 if(!demo&&!req.id&&!certificateFilter(req.a)&&(req.exact||req.mode==='census'&&!fastCensus(req.a))){
  const meta=directKS(req.mode,req.a)||extraFilter(req.a);
  const amount=volume(req.a,req.mode)+(meta?9.51e9:0);
  if(amount>80e6&&!window.confirm('This count can download up to '+bytes(amount)+'. Continue?')){
   job=null;if(restart)launch();
   $('progress').textContent='Choose a Hodge number to reduce the download.';return;
  }
 }
 if(req.id)$('detail').textContent='Opening record…';
 else $('progress').textContent='Searching…';
 if(restart&&workerReady)launch();else sendJob(req);
}
function validate(){
 searchUI.clearAlert();
 const a=criteria(),bad=searchUI.flag;
 if(a.cert==='scan'&&(a.method||a.decisions||a.status==='excluded')){
  return bad('Original witnesses require realizable projections. Clear the supplementary decision filters or change the evidence source.','cert');
 }
 for(const el of form.querySelectorAll('input[data-range]')){
  const s=a[el.name];if(!s)continue;
  if(!/^(?:\d+(?:\.\.\d*)?|\.\.\d+)$/.test(s)||interval(s)[1]<interval(s)[0]){
   return bad('Enter a nonnegative integer or an increasing range such as 7..12, ..12 or 7..',el.name);
  }
 }
 if(!statusMask(mode,a)){
  return bad(a.status==='excluded'?'Excluded candidates have no map data. Clear the map filters or change FRST realization.':'Check the selected flatness, base and obstruction.',a.status==='excluded'?'status':a.reason?'reason':'flat');
 }
 if(a.g&&!(statusMask(mode,a)&2))return bad('Gauge algebras are tabulated only for flat projections.','g');
 if(a.degree&&a.section&&+(+a.degree===1)!==+a.section)return bad('A rational section has index 1. Check the section and index.','degree');
 if(a.elliptic&&(a.flat==='0'||a.both==='0'||a.section==='0'||a.smooth==='0'||a.reason||+a.degree>1)){
  return bad('Both projections must be flat with a section. Check the pair filters.','elliptic');
 }
 if(mode==='sets'&&a.fibers&&!/^\s*[fF]?(?:1[0-6]|[1-9])(?:[,\s]+[fF]?(?:1[0-6]|[1-9]))*\s*$/.test(a.fibers)){
  return bad('Enter fiber types from F1 to F16, separated by spaces or commas.','fibers');
 }
 if(mode==='sets'&&a.relation==='exact'&&!a.fibers)return bad('Enter a fiber type. For the empty signature, leave types blank, choose Contains and set size to 0.','fibers');
 if(mode==='sets'&&a.length!==undefined){
  const n=fiberList(a).length;
  if(n>+a.length||a.relation==='exact'&&n!==+a.length)return bad('Check the signature size against the number of requested fibers.','length');
  if(+a.length===0&&(a.allflat||a.common))return bad('The empty signature has no members. Clear the member conditions.','length');
 }
 return true;
}
function restore(){
 const par=new URLSearchParams(location.search);
 form.reset();updateMode(par.get('view'));resetContent();
 const ignored=[];
 for(const [k,v] of par){
  const el=form.elements.namedItem(k);if(!el||!el.name)continue;
  if(el.disabled){if(v&&!(k==='space'&&v==='cy'))ignored.push(k);continue}
  if(el.type==='select-one'&&![...el.options].some(o=>o.value===v))return fail('This filter is unavailable in this version. Reset the filters.');
  if(el.type==='checkbox')el.checked=v==='1';else el.value=v;
  if(k==='status'&&el.selectedOptions[0]?.hidden)el.value='';
  if(el.closest('details')&&v)el.closest('details').open=true;
 }
 estimate();page=Math.min(250000000,Math.max(0,parseInt(par.get('page'),10)||0));
 searchUI.begin();
 const s=par.get('id');
 if(!info||document.activeElement!==$('id'))$('id').value=s||'';
 if(!info){
  if(!s)searchUI.applied();
  else $('banner').textContent='Opening '+s+'…';
  $('progress').textContent='Reading the catalogue index…';
  return;
 }
 if(s){
  const id=parseId(s);
  if(!id){closeRecord();$('record').hidden=true;$('search').hidden=false;return notify(demo?'Use EX01 or EX01_q2.':'Use P{h11}_K{slot}_q{q}.')}
  run({id,a:id.h?{h:id.h}:{}});return;
 }
 if(ignored.length){
  closeRecord();$('record').hidden=true;$('search').hidden=false;
  if(job){job=null;if(workerReady)launch()}
  return searchUI.flag('This view cannot use '+ignored.join(', ')+'. The unavailable fields were omitted. Review the filters and search again.');
 }
 if(!form.checkValidity())return searchUI.flag('Check the filter values, then run the search.',form.querySelector(':invalid')?.name);
 if(validate())run({mode,a:criteria(),offset:page*size,limit:size});
}
function go(params){
 const url=new URL(location.href);url.search=params.toString();url.hash='';
 history.pushState(null,'',url);restore();
}
function query(n=0){
 if(!form.reportValidity()||!validate())return false;
 const p=new URLSearchParams(criteria());
 if(mode!=='rows')p.set('view',mode);
 if(n)p.set('page',n);
 go(p);return true;
}
function openId(s,qs){
 if(!parseId(s))return notify(demo?'Use EX01 or EX01_q2. All preview IDs start with EX.':'Use P{h11}_K{slot} with an optional _q{q}.');
 const p=new URLSearchParams(location.search);p.set('id',s);p.delete('proof');p.delete('decision');
 p.delete('contains');if(qs!==undefined)p.set('members',qs);else p.delete('members');
 go(p);
}
function link(r,qs,short){
 const p=new URLSearchParams(location.search),key=qs!==undefined?polyID(r):rowID(r);
 p.set('id',key);p.delete('proof');p.delete('decision');p.delete('members');p.delete('contains');if(qs!==undefined)p.set('members',qs.join(','));
 return '<a data-id="'+key+'" '+(qs!==undefined?'data-members="'+qs.join(',')+'"':'')+' href="?'+text(p)+'">'+(short?'q'+r.q:key)+'</a>';
}
function table(head,rows,active=-1){
 return '<div class="scroll" tabindex="0" aria-label="Scrollable results"><table><thead><tr>'+head.map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map((row,i)=>'<tr'+(i===active?' class="selected"':'')+'>'+row.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const hodge='<i>h</i><sup>1,1</sup>, <i>h</i><sup>2,1</sup>';
const F=r=>'F<sub>'+(typeof r==='number'?r:r.f)+'</sub>';
const cond=r=>r.flat?'<span class="flat">Flat</span>':'<span class="nonflat">Non-flat</span>';
const baseLabel=r=>r.smooth?'Smooth':'Singular';
const alg=r=>r.algebra===null?'—':r.algebra==='0'?'None':text(r.algebra).replace(/([A-G])(\d+)/g,'$1<sub>$2</sub>').replace(/\^(\d+)/g,'<sup>$1</sup>').replaceAll('+',' ⊕ ');
const mw=r=>[(r.rank?'ℤ'+(r.rank>1?'<sup>'+r.rank+'</sup>':''):''),...r.torsion.map(n=>'ℤ/'+text(n))].filter(Boolean).join(' ⊕ ')||'0';
const wind=w=>'<span class="winds">('+w.join(', ')+')</span>';
function rowsTable(data,active=-1,geom=[]){
 const scan=userParams().get('cert')==='scan',hasGeo=geom.some(Boolean);
 const head=['Projection',hodge,'Fiber','Flatness','FRST evidence','Base','Section / index','MW','Nonabelian','K3 dirs.','Rays','Signatures',...(hasGeo?['Vertices','Realizable']:[])];
 const rows=data.map((r,i)=>{
  const z=geom[i],id=rowID(r);
  const proof=!scan&&z?.proof?proofLink(z,r.q):'<a href="'+searchUI.evidenceURL(id)+'">'+(scan?num(r.sets.length)+(r.sets.length===1?' witness':' witnesses'):'View proof')+'</a>';
  return [link(r),r.h+', '+r.j,F(r),cond(r),proof,baseLabel(r),sectionOf(r),mw(r),alg(r),r.winds.length,r.rays,num(r.sets.length),...(hasGeo?[z?.v??'—',z?.nr??'—']:[])];
 });
 return table(head,rows,active);
}
function pairUrl(r,b){
 const p=new URLSearchParams(location.search);
 p.delete('members');p.delete('proof');p.delete('decision');p.set('id',polyID(r));p.set('contains',[r.q,b.q].join(','));return '?'+p;
}
function proofLink(z,q){
 if(userParams().get('cert')==='scan'&&z){
  const id=polyID(z)+(q===undefined?'':'_q'+q);
  return '<a href="'+searchUI.evidenceURL(id)+'">Original FRST</a>';
 }
 if(!z?.proof)return '—';
 const p=userParams();p.set('id',polyID(z));
 for(const key of ['members','contains','proof'])p.delete(key);
 if(p.has('method')&&!['SAT','SAT_EXACT_FRST'].includes(p.get('method')))p.set('decision',z.proof.first);
 else{
  p.delete('decision');p.set('proof',1);
  if(q!==undefined&&!p.has('method'))p.set('id',polyID(z)+'_q'+q);
 }
 const selected=p.has('method'),n=selected?z.proof.count:z.proof.decisions;
 return '<a href="?'+text(p)+'#certificate" title="'+(selected?text(z.proof.method):'Decisions for this polytope')+'">'+num(n)+(selected?' of '+num(z.proof.decisions):' decisions')+' ↗</a>';
}
function ksLink(z,q,short=false){
 const id=polyID(z)+(q===undefined?'':'_q'+q);
 const p=userParams();p.set('id',id);
 for(const k of ['decision','proof','members','contains'])p.delete(k);
 return '<a data-id="'+id+'" href="?'+text(p)+'"'+(short?' title="'+id+'"':'')+'>'+(short?'q'+q:id)+'</a>';
}
const verdict=code=>code===undefined?'—':code<16?'<span class="excluded">Excluded</span>':
 code<32?'<span class="flat">Flat</span>':'<span class="nonflat">Non-flat · '+causeNames[(code>>4)-1]+'</span>';
function ksColumns(z){
 const p=z.proof;
 return {vertices:z.v,facets:z.facets,lattice_points:z.points,dual_points:z.dual,candidates:z.nc,realizable:z.nr,flat_projections:z.nflat,nonflat_projections:z.nr-z.nflat,
  certificate_series:p?.series,decision_count:p?.decisions,matching_decisions:p?.count,first_decision:p?.first,first_method:p?.method};
}
function ksTable(rows){
 const poly=mode==='polys',showMaps=!poly&&criteria().status==='all',showProof=certificateFilter(criteria())||rows.some(r=>r.meta.proof);
 const head=[poly?'Polytope':'Candidate',hodge,...(poly?['Matches','First match']:[]),'Fiber',poly?'First outcome':'Outcome',...(showProof?['Certificate']:[]),...(showMaps?['Section / index','MW','Nonabelian','K3 dirs.']:[]),
  'Vertices','Facets','Points','Dual points','Candidates','Realizable','Flat','Non-flat'];
 const body=rows.map(({meta:z,q,code,matches,r})=>[ksLink(z,poly?undefined:q),z.h+', '+z.j,
  ...(poly?[matches,q===undefined?'—':ksLink(z,q,true)]:[]),
  code===undefined?'—':F((code&15)+1),verdict(code),...(showProof?[proofLink(z,poly?undefined:q)]:[]),...(showMaps?[r?sectionOf(r):'—',r?mw(r):'—',r?alg(r):'—',r?r.winds.length:'—']:[]),z.v,z.facets,z.points,z.dual,z.nc,z.nr,z.nflat,z.nr-z.nflat]);
 const raw=rows.map(({meta:z,q,code,matches,r})=>({id:polyID(z)+(poly?'':'_q'+q),h11:z.h,h21:z.j,...(poly?{matching_candidates:matches,first_q:q}:{q}),
  [poly?'first_F':'F']:code===undefined?null:(code&15)+1,[poly?'first_outcome':'outcome']:code===undefined?null:['excluded','flat','dual_edge','singular_base','both'][code>>4],...ksColumns(z),...(showMaps?{projection:r?toJSON(r):null}:{})}));
 exportRows=[Object.keys(raw[0]),...raw.map(r=>Object.values(r))];
 return table(head,body)+'<p class="hint">'+(poly?'Matches counts the labels passing the filters. The first match is shown. ':'')+
  'The last four counts refer to the whole polytope. '+(showProof?'Open a certificate to inspect its target sets. ':'')+
  'Select an ID for coordinates and all labels.</p>';
}
function searchPager(hits,more){
 const total=Math.ceil(hits/size);
 $('pageline').hidden=mode==='census'||(!page&&!more&&hits<=size);
 $('prev').disabled=page===0;$('next').disabled=!more&&hits<=(page+1)*size;
 $('count').hidden=!more;
 if(more){$('pagenum').textContent='Page '+num(page+1);return}
 $('pagenum').innerHTML='<label>Page <input id="jump" type="number" min="1" max="'+total+'" value="'+(page+1)+'"></label> of '+num(total);
 const jump=$('jump');
 jump.onkeydown=e=>{
  if(e.key==='Enter'&&jump.value&&jump.reportValidity()){
   e.preventDefault();query(+jump.value-1);$('results').scrollIntoView();
  }
 };
 jump.title='Press Enter to go to this page';
}
function renderResults(data){
 $('share').disabled=false;current=data;const {rows,hits,more}=data;
 const a=criteria();
 const unit=mode==='polys'?'polytope':mode==='pairs'?'pair':mode==='sets'?'signature':
  (mode==='rows'&&a.status==='excluded'?'excluded candidate':mode==='rows'&&a.status==='all'&&a.cert!=='scan'&&!mapFilter(a)?'candidate':'projection');
 $('heading').textContent=(more?'Matching '+unit+'s':num(hits)+' '+unit+(hits===1?'':'s'))+(demo?' · preview':'');
 $('progress').textContent='';$('csv').disabled=!rows.length;
 if(!rows.length){
  $('table').innerHTML=page&&hits?'<p>Page outside these results. <button id="first-page" class="plain">Go to page 1</button></p>':
   '<p>No matches. Check the selected ranges and conditions, or <button class="plain" id="clear">clear the filters</button>.</p>';
  if(!hits&&mode==='rows'&&(a.nc||a.nr||a.nflat||a.nn)){
   const p=userParams();p.delete('page');p.set('view','polys');
   $('table').insertAdjacentHTML('beforeend','<p>Looking for slots with no matching projection? <a href="?'+text(p)+'">Search these conditions by polytope</a>.</p>');
  }
  if($('first-page'))$('first-page').onclick=()=>query();return;
 }
 if(data.joined){$('table').innerHTML=ksTable(rows);searchPager(hits,more);return}
 let head,body;
 if(mode==='rows'){
  $('table').innerHTML=rowsTable(rows.map(x=>x.r),-1,rows.map(x=>x.meta));
  exportRows=[['id',...Object.keys(toJSON(rows[0].r))],...rows.map(({r})=>[rowID(r),...Object.values(toJSON(r))])];
 }else if(mode==='pairs'){
  head=['Projection','Companion','Fibers','Flatness','Common CY','Full FRST','Reduced FRST','Shared K3'];
  body=rows.map(({r,b,phases,winds,status})=>[link(r),link(b),F(r)+' × '+F(b),cond(r)+' / '+cond(b),'<a href="'+text(pairUrl(r,b))+'">Yes · compare →</a>',yes(status<2),yes(status===0),winds.map(wind).join(' · ')||'None']);
  exportRows=[['id','companion',...Object.keys(pairData(rows[0].r,rows[0].b)),'reduced_signatures'],...rows.map(({r,b,phases})=>[rowID(r),rowID(b),...Object.values(pairData(r,b)),phases])];
 }else if(mode==='sets'){
  head=['Polytope',hodge,'Reduced signature','Fiber types','Flat maps','Shared K3'];
  body=rows.map(({r,qs,fs,nflat,winds})=>[link(r,qs),r.h+', '+r.j,showQ(qs),fs.map(f=>F({f})).join(' · ')||'—',nflat,qs.length<2?'—':winds.map(wind).join(' · ')||'None']);
  exportRows=[['polytope','h11','h21','reduced_signature','fibers','flat_maps','shared_k3'],...rows.map(({r,qs,fs,nflat,winds})=>[polyID(r),r.h,r.j,qs,fs,nflat,winds])];
 }else{
  head=['Fiber','Total','Flat','Non-flat','Smooth base','Reduced singleton','Reduced companion','With K3 ruling'];
  body=rows.map(r=>['<button class="plain" data-f="'+r.f+'">'+F(r)+'</button>',...[r.n,r.flat,r.n-r.flat,r.smooth,r.solo,r.co,r.nested].map(num)]);
  exportRows=[['fiber','total','flat','nonflat','smooth_base','reduced_singleton','reduced_companion','nested'],...rows.map(r=>[r.f,r.n,r.flat,r.n-r.flat,r.smooth,r.solo,r.co,r.nested])];
 }
 if(rows[0].meta&&mode!=='census'){
  exportRows[0].push(...Object.keys(ksColumns(rows[0].meta)));
  rows.forEach((row,i)=>exportRows[i+1].push(...Object.values(ksColumns(row.meta))));
  if(mode!=='rows'){
   head.push('Vertices','Realizable','Certificate');
   body.forEach((cells,i)=>{const z=rows[i].meta;cells.push(z.v,z.nr,proofLink(z))});
  }
 }
 if(mode!=='rows')$('table').innerHTML=table(head,body);
 if(more)$('progress').textContent='First matches shown. Count all matches for an exact total.';
 searchPager(hits,more);
}
function matrix(r){
 return '<span class="math">π<sub>'+r.q+'</sub> = </span><span class="array">'+r.matrix.flat().map(x=>'<span>'+x+'</span>').join('')+'</span>';
}
function fan(r){
 const rays=r.fan;
 const half=118,mid=150,unit=half/Math.max(...rays.flat().map(Math.abs));
 const pt=([x,y])=>[mid+x*unit,mid-y*unit].join(',');
 let axes='',cones='',arrows='',heads='',labels='';
 const step=Math.max(1,Math.ceil(18/unit));
 for(let i=-Math.floor(half/(unit*step));i<=Math.floor(half/(unit*step));i++){
  const x=mid+i*unit*step;
  axes+='<path stroke="'+(i?'#e2eaee':'#a8b9c2')+'" stroke-width="'+(i?.7:1)+'" d="M'+x+' 17V283 M17 '+x+'H283"/>';
 }
 const rows=rays.map(([x,y],i)=>{
  const d=det([x,y],rays[(i+1)%rays.length]);
  const idx=i+1,key='v'+idx,p=pt([x,y]),next=pt(rays[idx%rays.length]);
  const norm=Math.hypot(x,y),dense=rays.length>12;
  const a=mid+x*132/norm,b=mid-y*132/norm;
  const title='<title>'+key+' = ('+x+', '+y+')</title>';
  if(d>1)cones+='<path fill="#fbe5c9" d="M150 150 L'+p+' L'+next+' Z"/>';
  arrows+='<path d="M150 150 L'+p+'" stroke="#14636d" stroke-width="1.6"/>';
  heads+='<circle class="tip" data-v="'+i+'" cx="'+(mid+x*unit)+'" cy="'+(mid-y*unit)+'" r="'+(dense?2.6:3.9)+'">'+title+'</circle>';
  const spaced=rays.every(([u,v],j)=>i===j||(u*x+v*y)/(norm*Math.hypot(u,v))<.985);
  if(!dense&&spaced)labels+='<text x="'+a+'" y="'+(b+4)+'" text-anchor="middle" fill="#17474e" font-size="12">'+key+'</text>';
  return ['<button class="plain ray" data-v="'+i+'"><i>v</i><sub>'+idx+'</sub></button>','('+x+', '+y+')',d>1?'<strong class="nonflat">'+d+'</strong>':d];
 });
 const svg='<svg role="img" viewBox="0 0 300 300" aria-label="Base fan in integral lattice coordinates">'+cones+axes+arrows+heads+labels+'<circle cx="150" cy="150" r="3" fill="#172f47"/></svg>';
 return '<div class="geom"><div><h3>Projection matrix</h3><div class="formula">'+matrix(r)+'</div><div class="tools"><button class="plain" id="copyM">Copy matrix</button><button class="plain" id="tex">Copy LaTeX</button></div><p class="hint">The fiber plane is the kernel of this matrix.</p></div><div><h3>Base fan · '+surface(r)+'</h3>'+svg+'<div class="hint" id="rayinfo">Grid spacing '+step+(r.smooth?'':' · Shading marks a singular cone')+'</div></div><div><h3>Primitive rays</h3>'+table(['Ray','Coordinates','det with next'],rows)+'<button class="plain" id="copyR">Copy rays</button>'+(r.smooth?'<p class="hint">Cyclic self-intersections<br>'+text(derived(r).self_intersections.join(', '))+'</p>':'')+'</div></div>';
}
function linkSignatures(s){
 if(!s?.original)return;
 const bySet=s.decisionBySet??=new Map(s.original.witnesses.map(t=>[sigKey(t[1]),t[0]]));
 const cells=$('incidence').querySelectorAll('[data-signature]');
 if(!cells.length)return;
 for(const cell of cells){
  const key=cell.dataset.signature,tag=cell.querySelector('a');
  if(!key||tag)continue;
  const qs=key.split(',').map(Number),id=bySet.get(sigKey(qs));
  if(id===undefined)continue;
  const here=qs.includes(s.r.q),q=here?s.r.q:qs[0];
  const a=document.createElement('a');
  a.href='?id='+s.key+'_q'+q+'&decision='+id+'#certificate';
  a.textContent=cell.textContent;
  a.title='Original FRST · Decision '+id;
  a.setAttribute('aria-label','View original FRST for '+a.textContent);
  a.onclick=e=>{
   const sel=$('original-choice');
   if(!here||e.metaKey||e.ctrlKey||e.shiftKey||!sel||![...sel.options].some(v=>+v.value===id))return;
   e.preventDefault();
   sel.value=id;
   sel.dispatchEvent(new Event('change'));
   useSection(s,'frst');
  };
  cell.replaceChildren(a);
 }
 const heading=$('incidence').querySelector('th');
 if(heading&&$('incidence').querySelector('[data-signature] a')){
  heading.textContent='Signature / FRST';
  heading.title='Select a signature to see its original FRST';
 }
}
function incidence(){
 const input=$('q-list'),raw=input.value.trim();
 if(raw&&!/^[qQ]?\d+(?:[,\s]+[qQ]?\d+)*$/.test(raw)){$('incidence').textContent='Enter labels such as q0, q2.';return}
 const want=[...new Set(raw?raw.split(/[,\s]+/).map(v=>+v.replace(/^q/i,'')):[])];
 if(want.some(q=>!record.some(r=>r.q===q))){$('incidence').textContent='One of these labels is absent from this record.';return}
 const exact=$('q-match').value==='exact';
 const chosen=allSets.filter(qs=>(!exact||want.length===qs.length)&&want.every(q=>qs.includes(q)));
 const n=chosen.length;
 const header=['Signature',...record.map(x=>link(x,undefined,true)+'<br>'+F(x)),'Shared K3'];
  const two=want.length===2?want.map(q=>record.find(r=>r.q===q)):null;
  if(two)compare(...two);
  if(!n){
   const suffix=two?' '+comparisonText(...two):' Use Coexisting pairs to test two labels on a common CY.';
   $('incidence').innerHTML='<p class="hint">No exact reduced FRST signature matches this selection.'+suffix+'</p>';return;
  }
 let at=0;
 function draw(){
  const body=chosen.slice(at,at+60).map(qs=>{
   const members=record.filter(x=>qs.includes(x.q));
   const marks=record.map(x=>qs.includes(x.q)?'<a href="?id='+rowID(x)+'" data-id="'+rowID(x)+'" title="'+rowID(x)+'" class="'+(x.flat?'flat':'nonflat')+'">'+(x.flat?'●':'◆')+'</a>':'<span aria-label="Absent">–</span>');
   return ['<span data-signature="'+qs.join(',')+'">'+showQ(qs)+'</span>',...marks,qs.length<2?'—':shared(members).map(wind).join(' · ')||'None'];
  });
  $('incidence').innerHTML='<div class="line"><span class="hint">'+num(n)+' of '+num(allSets.length)+' signatures · <span class="flat">● Flat</span> &nbsp; <span class="nonflat">◆ Non-flat</span> &nbsp; – Absent</span>'+(n>60?'<div class="tools"><button id="s-prev" class="plain">Previous</button>'+num(at+1)+'–'+num(Math.min(n,at+60))+'<button id="s-next" class="plain">Next</button></div>':'')+'</div><div class="matrix">'+table(header,body)+'</div>';
  linkSignatures(detailState);
  if(n>60){
   $('s-prev').disabled=at===0;$('s-next').disabled=at+60>=n;
   $('s-prev').onclick=()=>{at-=60;draw()};$('s-next').onclick=()=>{at+=60;draw()};
  }
 }
 draw();
}
function download(name,body,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type}));
 a.download=(demo?'SYNTHETIC-':'')+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
async function copy(b,value){
 const old=b.textContent;
 try{await navigator.clipboard.writeText(value);b.textContent='Copied';setTimeout(()=>b.textContent=old,1400)}
 catch{const el=document.createElement('textarea');el.readOnly=true;el.value=value;b.after(el);el.focus();el.select();el.onblur=()=>el.remove()}
}
function reset(){
 searchUI.reset();
 form.querySelectorAll('details').forEach(x=>x.open=false);go(new URLSearchParams(mode==='rows'?{}:{view:mode}));
}
form.onsubmit=e=>{e.preventDefault();if(query())$('results').scrollIntoView({block:'start'})};
$('reset-filters').onclick=reset;
form.oninput=e=>{
 if(e?.target===$('filter-jump'))return;
 if(job){job=null;if(workerReady)launch()}
 current=null;notify();estimate();searchUI.changed();
};
$('lookup').onsubmit=e=>{e.preventDefault();openId($('id').value.trim())};
$('prev').onclick=()=>{query(Math.max(0,page-1));$('results').scrollIntoView()};
$('next').onclick=()=>{query(page+1);$('results').scrollIntoView()};
$('count').onclick=()=>run({mode,a:criteria(),offset:page*size,limit:size,exact:true});
$('lookup-more').onclick=()=>{
 const p=userParams();for(const k of ['id','members','contains','proof','decision'])p.delete(k);
 go(p);$('id').focus();$('lookup').scrollIntoView({block:'center'});
};
$('back').onclick=()=>{const p=new URLSearchParams(location.search);for(const k of ['id','members','contains','proof','decision'])p.delete(k);go(p);$('results').scrollIntoView({block:'start'})};
const csvValue=v=>'"'+String(v==null?'':typeof v==='object'?JSON.stringify(v):v).replaceAll('"','""')+'"';
$('csv').onclick=()=>download(mode+'.csv',exportRows.map(row=>row.map(csvValue).join(',')).join('\r\n')+'\r\n','text/csv');
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a');if(!b)return;
 if(b.dataset.mode){searchUI.setMode(b.dataset.mode);return}
 if(!info)return;
 if(b.dataset.source){downloadPart(b);return}
 // Open archive links within the current catalogue so the worker and its index stay warm.
 if(b.closest('#table')&&b.tagName==='A'&&b.hash==='#certificate'&&
    b.origin===location.origin&&b.pathname===location.pathname&&
    !e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
  e.preventDefault();history.pushState(null,'',b.href);restore();return;
 }
 if(b.dataset.f){form.elements.f.value=b.dataset.f;form.elements.status.value='';updateMode('rows');query();$('results').scrollIntoView()}
 if(b.dataset.id&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();openId(b.dataset.id,b.dataset.members)}
 if(b.id==='clear')reset();
 if(b.id==='copy-id')copy(b,detailState.name);
 if(b.id==='cancel'){job=null;launch();$('progress').textContent='Search stopped. Narrow the filters or search again.'}
 if(['share','permalink'].includes(b.id))copy(b,location.href);
 if(!selected)return;
 const r=selected;
 if(b.id==='copyM')copy(b,JSON.stringify(r.matrix));
 if(b.id==='copyR')copy(b,JSON.stringify(r.fan));
 if(b.id==='tex')copy(b,'\\begin{pmatrix}'+r.matrix.map(row=>row.join(' & ')).join(' \\\\ ')+'\\end{pmatrix}');
 if(b.id==='geojson')copy(b,JSON.stringify({synthetic:demo,id:rowID(r),projection_matrix:r.matrix,base_rays:r.fan}));
 if(b.id==='json')download(polyID(r)+'.json',JSON.stringify({version:info.version,synthetic:demo,polytope:detailState.geo,original_FRST:detailState.original?{format:'Each witness is [decision, exact_signature, heights_for_points_1_to_n, maximal_cones]. Point 0 is the origin at height zero.',...detailState.original}:undefined,signature_scope:"reduced_FRST",pairs:allPairs(),id:polyID(r),selected:rowID(r),exact_signatures:allSets,projections:record.map(toJSON)},null,2),'application/json');
});
window.onpopstate=restore;
const yes=v=>v?'<span class="flat">Yes</span>':'No';
const sectionOf=r=>r.degree===undefined?'—':r.degree===1?'Yes · 1':'No · '+r.degree;
const surface=r=>{
 const n=derived(r).base_surface;
 return n==='P2'?'ℙ²':n?'𝔽<sub>'+n.slice(1)+'</sub>':baseLabel(r);
};
function allPairs(){
 return record.flatMap((r,i)=>record.slice(i+1).map(b=>({q_i:r.q,q_j:b.q,...pairData(r,b)})));
}
function comparisonText(r,b){
 const s=pairCode(r,b);
 return ['The pair coexists under all three criteria.','The pair coexists on a common CY and a full FRST, but has no common reduced FRST.',
 'The pair coexists on a common CY only. Neither ambient triangulation realizes both projections.',
 'The pair coexists on a common CY only. Neither ambient triangulation realizes both projections.',
 'The two projections have no common CY phase in this catalogue.'][s];
}
function comparisonForm(group,r){
 if(group.length<2)return '';
 const options=group.map(t=>'<option value="'+t.q+'">q'+t.q+' · F'+t.f+'</option>').join('');
 return '<div class="line sel" id="compare"><form class="tools" id="compare-form"><select aria-label="First projection" id="qi">'+options+'</select><span>and</span><select aria-label="Second projection" id="qj">'+options+'</select><button class="outline">Compare</button></form></div><div id="comparison" aria-live="polite"></div>';
}
function compare(r,b){
 if(!$('comparison'))return;
 if(!r||!b||r===b){$('comparison').innerHTML='<p>Choose two different labels.</p>';return}
 $('qi').value=r.q;$('qj').value=b.q;
 const a=pairData(r,b),cross=a.K3_intersection;
 let html='<p class="scope-note"><strong>q'+r.q+' and q'+b.q+'.</strong> '+comparisonText(r,b)+'</p>';
 html+=snapshot([['Common CY',yes(a.common_CY)],['Full FRST',yes(a.full_FRST)],['Reduced FRST',yes(a.reduced_FRST)],['dim (Lᵢ ∩ Lⱼ)',a.kernel_intersection_dimension],['hᵢⱼ',a.h_ij??'—'],['Shared K3 direction',a.shared_K3.map(wind).join(' · ')||'None'],['(Cᵢ · Cⱼ) on S',cross??'—']]);
 if(cross)html+='<p class="hint">K3 intersection = '+a.h_ij+' × '+a.polar_width+' = '+cross+(a.full_FRST?' = ':' &gt; ')+2*a.h_ij+' = 2hᵢⱼ. <a href="guide.html#intersection">Intersection criterion</a></p>';
 if(a.ruling_divisors.length){
  html+='<p class="hint">Ruling fibers in base ray order · '+a.ruling_divisors.map(t=>'Q<sub>'+r.q+'</sub> = '+wind(t.Q_i)+', Q<sub>'+b.q+'</sub> = '+wind(t.Q_j)).join(' · ')+' <a href="guide.html#intersection">Basis</a></p>';
 }
 html+=table(['Projection',link(r,undefined,true),link(b,undefined,true)],[
  ['Fiber',F(r),F(b)],['Base',surface(r),surface(b)],['Flatness',cond(r),cond(b)],...(!r.flat||!b.flat?[['Obstruction',...[r,b].map(v=>v.flat?'—':causeNames[v.reason])]]:[]),
  ['Section / index',sectionOf(r),sectionOf(b)],['Mordell–Weil',mw(r),mw(b)],['Nonabelian algebra',alg(r),alg(b)],
  ['Standard T / V / H',...[r,b].map(v=>{const d=derived(v);return d.T_standard===null?'—':[d.T_standard,d.V_standard,d.H_gravitational].join(' / ')})]]);
 if(a.paper_lifts)html+='<p class="scope-note">The four simple factors have level one on the shared string, and the abelian level is 3/2. The difference b<sub>B₃</sub> − b<sub>D₄</sub> is 2Q₃ for q3 and zero for q5. <a href="paper.html#lifts">Compare the divisor classes →</a></p>';
 $('comparison').innerHTML=html+'<p class="hint"><a href="guide.html#phase">Definitions</a> &nbsp; · &nbsp; <a href="'+text(pairUrl(r,b))+'">Link to this pair</a> &nbsp; · &nbsp; <a href="#exact" data-section="exact">Reduced signatures</a></p>';
}
function setupCompare(group,r){
 if(group.length<2)return;
 const b=group.find(t=>t!==r&&pairCode(r,t)<4)||group.find(t=>t!==r);
 compare(r,b);
 $('compare-form').onsubmit=e=>{
  e.preventDefault();
  const a=group.find(t=>t.q===+$('qi').value),b=group.find(t=>t.q===+$('qj').value);
  if(a===b){compare(a,b);return}
  $('q-list').value=showQ([a.q,b.q]);$('q-match').value='contains';$('q-form').requestSubmit();
 };
}
searchUI.init();
restore();
if(location.search&&!userParams().has('id')&&!location.hash&&$('filter-alert').hidden){
 $('results').scrollIntoView({block:'start'});
}
launch();
