'use strict';
const $=byId,fmt=fmtInt,table=renderTable;
const views=['records','certificates','files'];
const userParams=()=>new URLSearchParams(location.search);
const ksLink=(h,k,q)=>'?id='+polytope(h,k)+(q===undefined?'':'_q'+q);
const F=n=>'F<sub>'+n+'</sub>';
const volumeLink=v=>'<a download href="'+releaseRoot+v.file+'">'+v.file+' ↓</a>';
const reasonNames={dual_edge:'Dual edge on smooth base',singular_base:'Singular base only',both:'Singular base and dual edge'};
let index,worker,ticket=0,current,pageQuery;
function alertUser(s){
 $('problem').hidden=!s;$('problem').textContent=s||'';
}
function visit(url,replace=false){
 history[replace?'replaceState':'pushState'](null,'',url);
 openPage();
}
function setH(h){
 $('h-block').value=h;
 const count=index.byH.get(+h).total;
 $('slot').max=count;
 $('range').textContent='K = 1 – '+fmt(count)+' for h¹¹ = '+h;
}
function parseKey(s){
 const m=/^P([1-9]\d{0,2})_K([1-9]\d{0,8})(?:_q(\d{1,5}))?$/i.exec(s.trim());
 if(!m)return null;
 return {h:+m[1],slot:+m[2],q:m[3]===undefined?null:+m[3]};
}
function navigate(raw){
 const key=parseKey(raw);
 if(!key)return alertUser('Enter a polytope such as P13_K4658 or a candidate such as P7_K5_q1.');
 const {h,slot,q}=key;
 if(!index.byH.has(h)||slot>index.byH.get(h).total)return alertUser('No polytope at this slot. Check the Hodge number and K.');
 visit(ksLink(h,slot,q??undefined));
}
function startWorker(){
 worker=new Worker('ks-worker.js?v=1.2');
 worker.onmessage=({data})=>{
  if(data.ticket!==ticket)return;
  if(data.scanId){
   if(data.scanId!==lastScan)return;
   if(data.error)$('block-hits').textContent=data.error;
   else current.drawScan(data);
   return;
  }
  if(data.error){retry(data.error);return}
  drawRecord(data.record,data.list);
 };
 worker.onerror=e=>{e.preventDefault();worker.terminate();worker=null;retry('The record reader could not start. Reload this page and try again.')};
}
function retry(msg){
 $('result').innerHTML='<p role="alert">'+html(msg)+'</p><button id="retry">Retry record</button> <a href="?view=files">Browse ZIP volumes</a>';
 $('retry').onclick=openPage;
}
function updateLocation(entries){
 const u=new URL(location.href);
 Object.entries(entries).forEach(([k,v])=>v===null||v===''?u.searchParams.delete(k):u.searchParams.set(k,v));
 history.replaceState(null,'',u);pageQuery=location.search;
}
function openPage(){
 pageQuery=location.search;
 const params=userParams(),mode=views.includes(params.get('view'))?params.get('view'):
  (!params.has('id')&&['#files','#proofs','#examples'].includes(location.hash)?'files':'records');
 current=null;ticket++;
 closeProof();
 for(const id of views){
  $(id).hidden=mode!==id;
  if(id===mode)$(id+'-tab').setAttribute('aria-current','page');
  else $(id+'-tab').removeAttribute('aria-current');
 }
 if(mode==='files'){showFiles();return}
 if(mode==='certificates'){listCertificates(params);return}
 $('result').replaceChildren();$('block-table').replaceChildren();alertUser();
 const input=params.get('id')??'P13_K4658',key=parseKey(input);
 $('ksid').value=input;
 if(!key)return alertUser('Enter a polytope or candidate ID. Example: P13_K4658_q5.');
 const {h,slot,q}=key,cohort=index.byH.get(h);
 if(!cohort)return alertUser('This Hodge number is absent from the catalogue.');
 setH(h);$('slot').value=slot;
 if(slot>cohort.total)return alertUser('K must be between 1 and '+fmt(cohort.total)+' for this Hodge number.');
 const find=({row})=>row[1]<=slot&&slot<row[1]+row[2];
 const geometry=cohort.geometry.find(find),candidates=cohort.candidates.find(find);
 const id=polytope(h,slot),cert=index.certs.get(id);
 current={id,h,slot,q,geometry,candidates,cert};
 if(cert&&(params.has('proof')||params.has('decision')))mountProof(cert,{id});
 document.title=id+' · KS records';
 $('result').innerHTML='<div class="loading-note" role="status">Opening '+id+' · checking '+displaySize(geometry.row.at(-2)+candidates.row.at(-2))+' in two compressed blocks…</div>';
 if(!worker)startWorker();
 worker.postMessage({geometry,candidates,slot,ticket});
}
function stepControl(h,k,n,label){
 return n>0&&n<=index.byH.get(h).total?'<a href="'+ksLink(h,n)+'" data-ks>'+label+'</a>':'<span class="muted">'+label+'</span>';
}
function drawRecord(r,list){
 const {h,slot,q,cert,geometry,candidates}=current;
 if(r.id!==current.id)throw Error('Record ID mismatch.');
 current.record=r;
 const bad=q!==null&&!r.candidates[q];
 if(bad)alertUser('No q'+q+' in '+r.id+'. '+(r.candidate_count?'Labels run from q0 to q'+(r.candidate_count-1)+'.':'This polytope has no candidates.'));
 const rows=r.vertices.map((v,i)=>[i+1,...v]);
 const facts=[['Source row',fmt(r.source_row)],['Vertices',r.n_vertices],['Facets',r.n_facets],['Lattice points',fmt(r.n_points)],['Dual points',fmt(r.n_dual_points)]];
 const certLink=cert?'<a id="see-proof" href="?id='+r.id+'&amp;proof=1#certificate">'+fmt(cert.row[4])+' decisions ↓</a>':'';
 $('result').innerHTML='<div class="line record-heading"><h2>'+r.id+' &nbsp; ('+h+', '+r.h21+')</h2>'+
  '<div class="tools">'+stepControl(h,slot,slot-1,'← Previous')+stepControl(h,slot,slot+1,'Next →')+'<a href="#slot-list">Browse block ↓</a><button class="plain" id="ks-save">Export JSON ↓</button></div></div>'+
  '<dl class="facts">'+facts.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
  '<div class="ks-grid"><div><div class="line"><h3>Vertices in N</h3><button id="copy-v" class="plain">Copy</button></div>'+
  table(['Row','x₁','x₂','x₃','x₄'],rows,'vertices')+
  '<p class="hint">Coordinates follow the source ordering. <a href="guide.html#ids">ID conventions</a></p></div>'+
  '<div><div class="line"><h3>Candidate projections</h3>'+certLink+'</div>'+
  '<p class="ks-count">'+fmt(r.candidate_count)+' candidates · '+fmt(r.realizable_count)+' realizable · '+fmt(r.flat_count)+' flat</p>'+
  '<div id="candidates"></div>'+
  '<p><a href="./?id='+r.id+(q===null||bad?'':'_q'+q)+'">Open full record →</a></p>'+
  '</div></div>';
 $('ks-save').onclick=()=>saveFile(r.id+'.json',JSON.stringify(r,null,2));
 $('copy-v').onclick=async e=>{
  const txt=JSON.stringify(r.vertices),el=e.currentTarget;
  try{await navigator.clipboard.writeText(txt);el.textContent='Copied';setTimeout(()=>el.textContent='Copy',1800)}
  catch{const area=document.createElement('textarea');area.readOnly=true;area.value=txt;el.after(area);area.select();area.onblur=()=>area.remove()}
 };
 fillCandidates(r,bad?null:q);
 const sample=r.id==='P7_K5'?['unsat','q1']:r.id==='P2_K1'?['sat','q0']:null;
 if(sample)$('candidates').insertAdjacentHTML('beforeend','<p><a href="tables.html?example='+sample[0]+'">Read the '+sample[0].toUpperCase()+' example for '+sample[1]+' →</a></p>');
 const entries=[geometry,candidates,cert].filter(Boolean);
 $('block-table').innerHTML='<div id="slot-list"></div>'+
 '<details id="source-volumes"><summary>Archive files for '+r.id+'</summary>'+
 table(['Data','Volume','File size','Block size'],entries.map(t=>[
 archiveName[t.kind],volumeLink(t),displaySize(index.files.get(t.file).size),displaySize(t.row.at(-2))]))+
 '<p class="hint">For a single polytope, use <a href="ks_data.py" download>ks_data.py</a> with Python 3.10 or later.</p>'+
 '<pre>python ks_data.py '+r.id+(cert?'\npython ks_data.py '+r.id+' --only certificates':'')+'</pre></details>';
 browseBlock(list);
 if(cert){
  if(!proofState)mountProof(cert,r);
  else if(location.hash==='#certificate'&&userParams().has('proof')&&!userParams().has('decision'))$('certificate').scrollIntoView({block:'start'});
  $('see-proof').onclick=e=>{
   e.preventDefault();openProof(null,true);
  };
 }else if(userParams().has('proof')||userParams().has('decision')){
  $('certificate').hidden=false;
  $('certificate').innerHTML='<p class="scope-note">This slot is outside the 9,620 supplementary cases. <a href="?view=certificates">Browse available certificates</a></p>';
 }
 if(location.hash==='#slot-list')$('block-table').scrollIntoView({block:'start'});
}
let lastScan=0;
function browseBlock(list){
 const {h,slot,geometry}=current,blocks=index.byH.get(h).geometry;
 const [_,first,n]=geometry.row,pos=blocks.indexOf(geometry),params=userParams();
 const step=10,here=Math.floor((slot-first)/step);
 const types=Array.from({length:16},(x,i)=>'<option value="'+(i+1)+'">F'+(i+1)+'</option>').join('');
 const options={any:'All outcomes',empty:'No candidate',excluded:'No compatible FRST',realizable:'Realizable',flat:'Flat',nonflat:'Non-flat',dual:'Dual edge only',singular:'Singular base only',both:'Both obstructions'};
 $('slot-list').innerHTML='<div class="line"><h3>Browse this block</h3><div id="block-neighbors" class="tools"></div></div>'+
  '<p class="hint">h¹¹ = '+h+' · K '+fmt(first)+'–'+fmt(first+n-1)+' · '+fmt(n)+' polytopes. Filters apply within these slots. Counts in the last three columns refer to all labels of the polytope.</p>'+
  '<form class="tools" id="find-block"><label>h²¹ <input type="number" id="block-h21" min="1" max="491" placeholder="Any"></label>'+
  '<label>Fiber <select id="block-f"><option value="">All types</option>'+types+'</select></label>'+
  '<label>Candidate <select id="block-filter">'+Object.entries(options).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></label>'+
  '<button class="outline">Filter block</button><button type="button" class="plain" id="reset-block">Clear</button></form>'+
  '<div id="block-hits" aria-live="polite"></div>';
 const status=$('block-filter'),fiber=$('block-f'),j=$('block-h21');
 status.value=Object.hasOwn(options,params.get('result'))?params.get('result'):'any';
 fiber.value=/^(?:[1-9]|1[0-6])$/.test(params.get('f'))?params.get('f'):'';
 j.value=/^\d{1,3}$/.test(params.get('h21'))?params.get('h21'):'';
 status.onchange=()=>{fiber.disabled=status.value==='empty';if(fiber.disabled)fiber.value=''};
 status.onchange();
 function draw({rows,page,count,labels}){
  const {h21,f,outcome}=current.filters;
  const query=(h21?'&amp;h21='+h21:'')+(f?'&amp;f='+f:'')+(outcome!=='any'?'&amp;result='+outcome:'');
  const link=(b,label)=>b?'<a data-ks href="'+ksLink(h,b.row[1])+query+'#slot-list">'+label+'</a>':'';
  $('block-neighbors').innerHTML=link(blocks[pos-1],'← Previous block')+link(blocks[pos+1],'Next block →');
  const data=rows.map(t=>{
   const focus=t.firstQ>=0?' · q'+t.firstQ:'';
   const target=ksLink(h,t.slot,t.firstQ>=0?t.firstQ:undefined)+query+'&amp;slots='+(page+1);
   return ['<a href="'+target+'" data-ks '+(t.slot===slot?'aria-current="true"':'')+'>'+t.id+focus+'</a>',t.h21,t.n_vertices,t.hits??t.candidate_count,t.candidate_count,t.realizable_count,t.flat_count];
  });
  $('block-hits').innerHTML='<div class="line"><span class="hint">'+fmt(count)+' polytopes'+(labels===undefined?'':' · '+fmt(labels)+' matching candidates')+'</span>'+
   pager(page,count,step,'slots')+'</div>'+(rows.length?table(['Polytope / first match','h²¹','Vertices','Matching','Candidates','Realizable','Flat'],data):'<p>No match in this block. Choose another slot range or clear the filters.</p>');
  wirePager('slots',page=>search(page,current.filters));
 }
 current.drawScan=draw;
 function search(page,filters){
  current.filters=filters;
  updateLocation({h21:filters.h21,f:filters.f,result:filters.outcome==='any'?null:filters.outcome,slots:page+1});
  $('block-hits').textContent='Reading this block…';
  worker.postMessage({ticket,scanId:++lastScan,geometry,candidates:current.candidates,page,step,filters});
 }
 function apply(page){search(page,{h21:j.value,f:fiber.value,outcome:status.value})}
 $('find-block').onsubmit=e=>{e.preventDefault();apply(0)};
 $('reset-block').onclick=()=>{$('find-block').reset();status.onchange();apply(here)};
 if(fiber.value||status.value!=='any'||j.value||params.has('slots'))apply(Math.min(n,Math.max(0,Math.floor(+params.get('slots')||1)-1)));
 else{current.filters={h21:'',f:'',outcome:'any'};draw({rows:list,page:here,count:n})}
}
function fillCandidates(r,focus){
 if(!r.candidate_count){
  $('candidates').innerHTML='<p class="scope-note">No candidate fiber polygon occurs in this polytope.</p>';return;
 }
 const step=14;
 const control=r.candidate_count>step?'<div class="tools"><label for="show-labels">Show</label><select id="show-labels"><option value="">All labels</option><option value="yes">Realizable</option><option value="no">No compatible FRST</option><option value="flat">Flat</option><option value="nonflat">Non-flat</option></select></div>':'';
 $('candidates').innerHTML=control+'<div id="label-page"></div>';
 function draw(page){
  const ft=$('show-labels')?.value||'';
  const items=r.candidates.filter(t=>!ft||({yes:t.realizable,no:!t.realizable,flat:t.flat===true,nonflat:t.flat===false})[ft]);
  const rows=items.slice(page*step,(page+1)*step).map(t=>[
   '<a data-ks href="'+ksLink(r.h11,r.slot,t.q)+'" '+(t.q===focus?'aria-current="true"':'')+'>q'+t.q+'</a>',F(t.F),
   t.realizable?'<a href="./?id='+r.id+'_q'+t.q+'">Yes · open →</a>':'No',
   t.flat===null?'<span class="muted">Inapplicable</span>':t.flat?'<span class="flat">Flat</span>':'<span class="nonflat">Non-flat</span> · '+reasonNames[t.obstruction],
   '<a href="./?id='+r.id+'_q'+t.q+'#certificate">FRST evidence</a>']);
  $('label-page').innerHTML=(rows.length?table(['Label','Fiber','FRST','Flatness / obstruction','Evidence'],rows,'label-table'):'<p>No matching labels.</p>')+pager(page,items.length,step,'cand');
  wirePager('cand',draw);
 }
 if($('show-labels'))$('show-labels').onchange=()=>draw(0);
 draw(Math.floor((focus||0)/step));
 if(r.candidate_count>r.realizable_count)$('candidates').insertAdjacentHTML('beforeend','<p class="hint">No compatible FRST means flatness is inapplicable. Labels precede the realizability test.</p>');
}
function listCertificates(params){
 document.title='Supplementary certificates · CY Fibrations';
 const all=[...index.certs.values()].sort((a,b)=>a.row[0]-b.row[0]||a.row[1]-b.row[1]);
 const groups=[...new Set(all.map(t=>t.row[0]))];
 $('cert-h').innerHTML='<option value="">All</option>'+groups.map(h=>'<option>'+h+'</option>').join('');
 $('cohort').value=params.get('series')||'';
 $('cert-h').value=params.get('h')||'';
 $('cert-find').value=params.get('filter')||'';
 let file=params.get('volume');
 if(!index.files.has(file)||index.files.get(file).kind!=='certificates')file=null;
 const step=18;
 function draw(page){
  const series=$('cohort').value,h=$('cert-h').value,find=$('cert-find').value.trim().toUpperCase();
  const entries=all.filter(({row:r,file:name})=>(!series||series===r[2])&&(!h||+h===r[0])&&(!find||polytope(r[0],r[1]).includes(find))&&(!file||file===name));
  page=Math.max(0,Math.min(page,Math.ceil(entries.length/step)-1));
  updateLocation({series,h,filter:find,volume:file,page:page?page+1:null});
  const rows=entries.slice(page*step,(page+1)*step).map(({row:r,file:name})=>[
   '<a href="./?id='+polytope(r[0],r[1])+'&amp;proof=1#certificate">'+polytope(r[0],r[1])+' →</a>',r[2],fmt(r[3]),fmt(r[4]),displaySize(r[6]),name.replace('certificates-','').replace('.zip','')]);
  $('cert-list').innerHTML='<div class="line"><p class="hint">'+fmt(entries.length)+' of 9,620 records'+(file?' · '+file:'')+'</p>'+pager(page,entries.length,step,'cert')+'</div>'+
   (rows.length?table(['Polytope','Series','Candidates','Decisions','Compressed','Volume'],rows):'<p>No matching records.</p>');
  wirePager('cert',draw);
 }
 $('certificate-filters').onsubmit=e=>{e.preventDefault();draw(0)};
 $('cert-h').onchange=$('cohort').onchange=()=>draw(0);
 $('cert-clear').onclick=()=>{file=null;$('certificate-filters').reset();draw(0)};
 draw(Math.max(0,Math.floor(+params.get('page')||1)-1));
}
function volumeIndex(){
 const container=$('volume-index');
 container.replaceChildren();
 const v=index.files.get(userParams().get('volume'));
 if(!v||v.kind==='certificates')return;
 const step=12,groups=[...new Set(v.blocks.map(r=>r[0]))];
 container.innerHTML='<div class="line"><h3>'+html(v.file)+'</h3><label>h¹¹ <select id="volume-h"><option value="">All</option>'+
  groups.map(h=>'<option>'+h+'</option>').join('')+'</select></label><a href="?view=files" data-ks>All files</a></div>'+
  '<div id="volume-rows"></div>';
 const selector=$('volume-h');
 if(groups.includes(+userParams().get('h')))selector.value=userParams().get('h');
 function view(p){
  const list=v.blocks.filter(r=>!selector.value||r[0]===+selector.value);
  p=Math.max(0,Math.min(p,Math.ceil(list.length/step)-1));
  const lines=list.slice(p*step,(p+1)*step).map(r=>{
   const [h,k,n]=r,z=k+n-1;
   return [h,'<a href="'+ksLink(h,k)+'" data-ks>'+polytope(h,k)+'</a>',
    '<a href="'+ksLink(h,z)+'" data-ks>'+polytope(h,z)+'</a>',fmt(n),displaySize(r.at(-2))];
  });
  updateLocation({page:p?p+1:null,h:selector.value});
  $('volume-rows').innerHTML='<div class="line"><p class="hint">'+fmt(list.length)+' blocks · '+fmt(list.reduce((s,r)=>s+r[2],0))+
   ' polytopes</p>'+pager(p,list.length,step,'vblocks')+'</div>'+table(['h¹¹','First record','Last record','Polytopes','Block size'],lines);
  wirePager('vblocks',view);
 }
 selector.onchange=()=>view(0);
 view((Math.floor(+userParams().get('page'))||1)-1);
}
function otherAssets(){
 const core='https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.0.0/';
 const extra=[
  ['v1.0.0','toric-cy-fibrations-v1.0.0.zip','tables.html?part=h002-0000','Projection rows'],
  ['v1.0.0','fibration-tables-v1.0.0.zip','tables.html','14 core tables'],
  ['v1.0.0','SHA256SUMS.txt','tables.html?doc=archive/SHA256SUMS.txt','Core checksums'],
  ['v1.1.0','supplement-v1.1.0.zip','tables.html?part=h002-0000','Row and pair data'],
  ['v1.1.0','pair_counts.csv','tables.html?table=pair_counts.csv','Pair counts'],
  ['v1.1.0','proof-examples.zip','?view=files#examples','SAT and UNSAT examples'],
  ['v1.1.0','ks-manifest.json','tables.html?doc=ks-manifest.json','KS block index'],
  ['v1.1.0','ks_data.py','tables.html?doc=ks_data.py','KS reader'],
  ['v1.1.0','layers.py','tables.html?doc=layers.py','Pair reader'],
  ['v1.1.0','SHA256SUMS.txt','tables.html?doc=SHA256SUMS.txt','Supplement checksums']
 ];
 $('release-list').innerHTML=table(['Version','Read online','Download'],extra.map(([v,file,url,label])=>[
  v,'<a href="'+url+'">'+label+' →</a>'+(file.startsWith('supplement-')?' · <a href="tables.html?table=census.csv">Paper tables →</a>':''),
  '<a href="'+(v==='v1.0.0'?core:releaseRoot)+file+'">'+file+' ↓</a>']));
}
function showFiles(){
 document.title='Online files · CY Fibrations';
 volumeIndex();otherAssets();
 $('all-files').innerHTML=['geometry','candidates','certificates'].map(k=>{
  const files=[...index.files.values()].filter(t=>t.kind===k);
  const rows=files.map(v=>{
   const [h,x]=v.blocks[0],last=v.blocks.at(-1);
   const url=k==='certificates'?'?view=certificates&amp;volume='+v.file:ksLink(h,x);
   const links=k==='certificates'?'<a href="'+url+'">Browse cases →</a>':'<a href="'+url+'">First record</a> · <a href="?view=files&amp;volume='+v.file+'#volume-index">Blocks</a>';
   return [volumeLink(v),links,h===last[0]?h:h+' – '+last[0],fmt(v.rows),displaySize(v.size)];
  });
  return '<details '+(k==='geometry'?'open':'')+'><summary>'+archiveName[k]+' · '+files.length+' files · '+(files.reduce((n,t)=>n+t.size,0)/1e9).toFixed(3)+' GB</summary>'+
    table(['ZIP download','Online','h¹¹','Polytopes','Size'],rows)+'</details>';
 }).join('');
 if(['#files','#proofs','#examples','#volume-index'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView();
}
async function start(){
 index=await loadKSIndex();
 $('state').hidden=true;
 $('h-block').innerHTML=index.hValues.map(h=>'<option>'+h+'</option>').join('');
 $('h-block').onchange=()=>{setH(+$('h-block').value);$('slot').value=1};
 $('by-id').onsubmit=e=>{e.preventDefault();navigate($('ksid').value)};
 $('by-slot').onsubmit=e=>{e.preventDefault();navigate(polytope(+$('h-block').value,+$('slot').value))};
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[data-ks]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  e.preventDefault();visit(a.href);
  if(!$('records').hidden&&!location.hash&&(a.closest('#block-table')||window.scrollY>$('records').offsetTop))$('records').scrollIntoView({block:'start'});
 });
 window.onpopstate=()=>{if(pageQuery!==location.search)openPage()};
 openPage();
}
start().catch(e=>{$('state').hidden=false;$('state').textContent=e.message});
