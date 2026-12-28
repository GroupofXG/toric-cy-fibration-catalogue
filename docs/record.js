'use strict';
let ksWorker,ksTicket=0,ksRegistry,detailState;
const siteTitle=document.title;
const examplesFor={
 P2_K1_q0:['sat','53b62d281ad1f10c0f11e239d1a46ad249c2f3563f664a3bbe7bab08f9418329'],
 P7_K5_q1:['unsat','7378bcc1c89746804e5f079f85c6d5813805b45401a52c2293947feda5a784e3']
};
function closeRecord(){
 detailState?.witness?.terminate();clearTimeout(detailState?.timer);
 detailState=null;ksTicket++;closeProof();document.title=siteTitle;
 document.body.classList.remove('one-record');delete document.body.dataset.section;
}
const sectionNames={projection:'Projection',frst:'FRST evidence',polytope:'Polytope & candidates',compare:'Coexistence',exact:'Exact signatures'};
function sectionLink(k,title){
 return '<a href="#'+(k==='frst'?'certificate':k)+'" data-section="'+k+'">'+(title||sectionNames[k])+'</a>';
}
function useSection(s,key,write=true){
 if(!s||s!==detailState)return;
 if(!s.panels.includes(key))key=s.panels[0];
 if(write&&key==='projection'&&s.r&&s.id.q===undefined){openId(rowID(s.r));return}
 s.panel=key;
 document.body.dataset.section=key;
 document.querySelectorAll('[data-panel]').forEach(el=>el.hidden=el.dataset.panel!==key);
 document.querySelectorAll('.record-tabs [data-section]').forEach(el=>{
  if(el.dataset.section===key)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
 });
 if(write){
  const u=new URL(location.href);u.hash=key==='frst'?'certificate':key;
  history.replaceState(null,'',u);$('detail').scrollIntoView({block:'start'});
 }
 if(key==='polytope')readKS(s);
 if(key==='frst')revealProof(s);
}
function requestedPanel(s){
 const p=userParams(),hash=location.hash.slice(1);
 if(['certificate','proof-body','find-proof'].includes(hash))return 'frst';
 if(s.panels.includes(hash))return hash;
 if(p.has('proof')||p.has('decision'))return 'frst';
 if(p.has('members'))return 'exact';
 if(p.has('contains'))return p.get('contains').split(',').length===2&&s.panels.includes('compare')?'compare':'exact';
 return s.id.q===undefined?'polytope':s.r?'projection':'frst';
}
function changeLabel(q){
 const p=userParams(),s=detailState;
 for(const k of ['proof','decision','contains','members'])p.delete(k);
 p.set('id',s.key+(q===''?'':'_q'+q));
 const hash=q===''?'polytope':s.panel==='frst'?'certificate':'projection';
 history.pushState(null,'','?'+p+'#'+hash);restore();
}
function chooser(s){
 const list=s.geo?.candidates||s.group.map(r=>({q:r.q,F:r.f,realizable:true}));
 const sel=$('record-choice');
 sel.options.length=0;
 sel.add(new Option('Whole polytope',''));
 for(const c of list)sel.add(new Option('q'+c.q+' · F'+c.F+(c.realizable?'':' · excluded'),c.q));
 sel.value=s.id.q??'';
 const pos=sel.selectedIndex;
 sel.onchange=()=>changeLabel(sel.value);
 for(const [name,step] of [['older-q',-1],['newer-q',1]]){
  const b=$(name),item=sel.options[pos+step];
  b.disabled=!item||pos<0;b.onclick=()=>{if(item)changeLabel(item.value)};
 }
 $('label-switch').hidden=!list.length;
}
function snapshot(fields){
 return '<dl class="record-facts">'+fields.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('')+'</dl>';
}
async function ksStart(s){
 if(demo)return;
 try{
  if(!ksRegistry)ksRegistry=await loadKSIndex();
  if(s!==detailState)return;
  const g=ksRegistry.byH.get(s.id.h);
  const i=g?.geometry.findIndex(({row:[,k,n]})=>k<=s.id.slot&&s.id.slot<k+n)??-1;
  if(i<0)throw Error('No polytope at this slot. Check the Hodge number and slot.');
  s.geometry=g.geometry[i];s.candidates=g.candidates[i];s.cert=ksRegistry.certs.get(s.key);s.ready=true;
  if(s.r){proofSummary(s);if(s.panel==='frst')revealProof(s)}
  if(!s.r||s.panel==='polytope'||s.building)readKS(s);
 }catch(e){
  if(s!==detailState)return;
  $('proof-intro').innerHTML='<p role="alert">'+text(e.message)+' <button class="plain" id="retry-ks">Retry</button></p>';
  $('retry-ks').onclick=()=>ksStart(s);
  $('ks-info').textContent=e.message;
 }
}
function readKS(s){
 if(!s.ready||s.geo||s.loading||s!==detailState)return;
 s.loading=true;
 const ticket=++ksTicket;
 function problem(message){
  if(s!==detailState)return;
  s.loading=false;
  const area=s.panel==='frst'?$('build-output'):$('ks-info');
  area.innerHTML='<p role="alert">'+text(message)+' <button class="plain">Try again</button></p>';
  area.querySelector('button').onclick=()=>{area.textContent='Loading…';readKS(s)};
  if(!s.r)$('proof-intro').textContent='Unable to load the candidate record.';
 }
 if(!ksWorker)ksWorker=new Worker('ks-worker.js?v=1.3');
 ksWorker.onerror=()=>{ksWorker.terminate();ksWorker=null;problem('Could not open the geometry reader.')};
 ksWorker.onmessage=({data})=>{
  if(detailState!==s||ticket!==data.ticket)return;
  if(data.error)return problem(data.error);
  s.loading=false;s.geo=data.record;
  const z=s.geo;
  s.candidate=z.candidates.find(c=>c.q===s.id.q);
  if(s.id.q!==undefined&&!s.candidate){
   $('proof-intro').textContent='No q'+s.id.q+' on this polytope. Choose a listed label.';
   $('record-caption').textContent='Unknown candidate';
  }else if(!s.r){
   $('record-caption').innerHTML=caption(s);
   if(s.candidate?.realizable){$('proof-intro').textContent='The core projection could not be retrieved. Reload this record.';return}
   proofSummary(s);if(s.panel==='frst')revealProof(s);
  }
  chooser(s);renderKS(s);
  if(s.building&&!s.witness)buildWitness(s);
 };
 ksWorker.postMessage({ticket,geometry:s.geometry,candidates:s.candidates,slot:s.id.slot});
}
function evidenceURL(id,q){
 const p=userParams();
 for(const k of ['members','contains','decision','proof'])p.delete(k);
 p.set('id',id+'_q'+q);
 return '?'+p+'#certificate';
}
function renderKS(s){
 const z=s.geo,ref={h:z.h11,slot:z.slot};
 const labels=z.candidates.map(c=>[ksLink(ref,c.q),F(c.F),c.realizable?'Realizable':'Excluded',
  !c.realizable?'Inapplicable':causeNames[['none','dual_edge','singular_base','both'].indexOf(c.obstruction)],
  '<a href="'+text(evidenceURL(z.id,c.q))+'">FRST evidence</a>']);
 $('ks-info').innerHTML='<div class="line"><h3>'+s.key+' · KS geometry</h3><div class="tools"><a href="volumes.html?id='+s.key+'">Source files</a><button class="plain" id="save-ks">Export KS record ↓</button></div></div>'+
 snapshot([['Source row',num(z.source_row)],['Vertices',z.n_vertices],['Facets',z.n_facets],['Lattice points',z.n_points],['Dual points',z.n_dual_points]])+
 '<details class="subdata"><summary>Vertex coordinates ('+z.n_vertices+')</summary>'+table(['Index','x₁','x₂','x₃','x₄'],z.vertices.map((v,i)=>[i,...v]))+'</details>'+
 '<h3>Candidate labels</h3><p>'+z.candidate_count+' candidates · '+z.realizable_count+' realizable · '+z.flat_count+' flat</p>'+
 (labels.length?table(['ID','Fiber','Reduced FRST','Flatness / obstruction','Evidence'],labels,s.id.q??-1):'<p>No reflexive fiber polygon is recorded for this polytope.</p>')+
 (s.group.length?'<details class="subdata"><summary>Compare all '+s.group.length+' realizable projections</summary>'+rowsTable(s.group,s.group.indexOf(s.r))+'</details>':'');
 $('save-ks').onclick=()=>saveFile(z.id+'-ks.json',JSON.stringify(z,null,2));
}
function caption(s){
 const r=s.id.q===undefined?null:s.r,c=s.candidate,j=s.r?.j??s.geo?.h21;
 return [j===undefined?'':'(<i>h</i><sup>1,1</sup>, <i>h</i><sup>2,1</sup>) = ('+s.id.h+', '+j+')',
  r?'Fiber '+F(r):c?'Fiber '+F(c.F):'',r?(r.smooth?'Smooth base':'Singular base'):c?'Excluded':'',r?r.rays+' base rays':''].filter(Boolean).join(' &nbsp; · &nbsp; ');
}
function proofSummary(s){
 const r=s.id.q===undefined?null:s.r,z=s.geo,ex=examplesFor[s.name];
 let title,sub,cta='View FRST evidence';
 if(r){
  title='Compatible reduced FRST';
  sub='q'+r.q+' occurs in '+num(r.sets.length)+' of '+num(allSets.length)+' exact signatures.';
 }else if(s.candidate){
  title='No compatible reduced FRST';
  sub='q'+s.id.q+' is excluded. Flatness is inapplicable.';
 }else{
  title=z?.candidate_count===0?'No candidates':'FRST decisions';
  sub=z?.candidate_count===0?'There is no candidate to test.':num(z?.realizable_count??s.group.length)+' realizable projections.';
 }
 let note='';
 if(ex){note=ex[0]==='sat'?'Published witness with heights and cones.':'Published obstruction on a primitive edge.';cta=ex[0]==='sat'?'View witness':'View exclusion proof'}
 else if(s.cert){note=(r?'Published witness available. ':'')+num(s.cert.row[4])+' target-set decisions in the '+text(s.cert.row[2])+' series.';cta=r?'View witness':'Inspect certificate'}
 else if(!s.ready)note='Checking the certificate index…';
 else if(r){note='No archived witness for this label.';cta='Construct a witness'}
 else if(s.candidate)note='Only the exclusion is published for this label.';
 else if(s.group.length)note='Choose a projection to construct its witness.';
 else if(z?.candidate_count)note='No supplementary certificate for this polytope.';
 $('proof-intro').innerHTML='<div><strong>'+title+'</strong><p>'+sub+' <span>'+note+'</span></p></div>'+
  (r||s.cert||ex?'<button type="button" id="evidence-action" class="outline">'+cta+'</button>':'');
 if($('evidence-action'))$('evidence-action').onclick=()=>{
  useSection(s,'frst');

 };
}
function revealProof(s){
 if(s!==detailState||!s.ready||(!s.r&&!s.geo)||s.proofShown)return;
 s.proofShown=true;
 const ex=examplesFor[s.name];
 if(ex){readExample(s,ex);return}
 if(s.cert){
  mountProof(s.cert,{id:s.key,q:s.id.q,positive:!!s.r,inline:true});

 }else if(s.r&&s.id.q!==undefined){
  $('frst-contents').innerHTML='<h3>Construct a compatible triangulation</h3><p>Use the published vertices, projection matrix and base fan to construct a fresh reduced FRST in your browser.</p>';
  $('build-alternative').hidden=false;buildWitness(s);
 }else{
  $('frst-contents').innerHTML='<h3>Published data</h3><p>'+(s.id.q===undefined?'Choose a label to inspect its FRST result.':'The candidate table records the outcome. No individual exclusion argument is included in this release for q'+s.id.q+'.')+'</p>'+sectionLink('polytope','See all candidate decisions');
  if(s.id.q===undefined&&s.group.length)$('frst-contents').insertAdjacentHTML('beforeend',table(['Projection','Fiber','Exact signatures','Evidence'],s.group.map(r=>[link(r),F(r),num(r.sets.length),'<a href="?id='+rowID(r)+'#certificate">Inspect FRST</a>'])));
 }
}
function recordShell(s){
 const r=s.r;
 const panels=s.panels=r?['projection','frst','polytope',...(s.group.length>1?['compare']:[]),'exact']:['polytope','frst'];
 document.title=s.name+' · CY Fibrations';
 return '<div class="line record-main"><div><h2>'+s.name+'</h2><p id="record-caption">'+caption(s)+'</p></div>'+
  '<div class="tools" id="label-switch" hidden><label for="record-choice">Label</label><select id="record-choice"></select><button class="outline" id="older-q">Previous</button><button class="outline" id="newer-q">Next</button></div></div>'+
  '<nav class="record-tabs" aria-label="Record sections">'+panels.map(k=>sectionLink(k)).join('')+'</nav>'+
  '<div id="proof-intro" role="status">Checking FRST status…</div>'+
  '<section data-panel="frst" hidden><div id="frst-contents"></div>'+
  '<div id="build-alternative" hidden><button id="construct">Construct and check FRST</button></div><div id="build-output" aria-live="polite"></div></section>'+
  '<section data-panel="polytope" id="ks-info" hidden>Reading vertices and candidate labels…</section>';
}
function initDetails(s){
 $('construct').onclick=()=>buildWitness(s);
 chooser(s);
 if(s.r)proofSummary(s);
 useSection(s,requestedPanel(s),false);
 ksStart(s);
 scrollTo({top:0,behavior:'instant'});
}
function showKS(id){
 const key=polytope(id.h,id.slot),s=detailState={id,key,name:key+(id.q===undefined?'':'_q'+id.q),group:[]};
 $('detail').innerHTML=recordShell(s);
 initDetails(s);
}
function renderRecord({group,id,source}){
 record=group;
 const params=userParams(),focus=params.has('members')?params.get('members'):params.get('contains');
 const r=selected=group.find(a=>a.q===id.q)||group.find(a=>String(a.q)===(focus||'').split(',')[0])||group[0];
 allSets=signatures(group);
 const key=polyID(r),s=detailState={id,key,name:id.q===undefined?key:rowID(r),r,group};
 const dirs=r.winds,d=derived(r);
 let out=recordShell(s);
 const standard=d.T_standard===null?'':'<p class="hint">Standard 6D count assuming no additional sectors. <a href="guide.html#physics">Assumptions</a></p>';
 out+='<section data-panel="projection" hidden><div class="line"><h3>Geometry and physical data · q'+r.q+'</h3>'+
 '<div class="tools"><button class="plain" id="json">Projection data ↓</button><button class="plain" id="geojson">Copy geometry</button></div></div>'+
 snapshot([['Flatness',causeNames[r.reason]||cond(r)],['Section / index',sectionOf(r)],['Mordell–Weil',mw(r)],['Nonabelian algebra',alg(r)],['K3 directions',r.winds.length],
 ...(d.T_standard===null?[]:[['T / V / H',[d.T_standard,d.V_standard,d.H_gravitational].join(' / ')]])])+standard+fan(r)+
 '<details class="subdata"><summary>K3 directions and companions ('+dirs.length+')</summary>'+
 (dirs.length?table(['Primitive covector','Common CY companions with this direction'],dirs.map(w=>[wind(w),group.filter(b=>b!==r&&pairCode(r,b)<4&&b.winds.some(u=>sigKey(u)===sigKey(w))).map(b=>link(b)).join(' &nbsp; ')||'None'])):'This base has no pair of opposite rays.')+'</details>'+
 '<p class="hint source-line">MW rank '+r.rank+' · Nonabelian rank '+(d.nonabelian_rank??'—')+' &nbsp; '+
 (source?'<a href="'+viewPart(source)+'&amp;column=Projection+ID&amp;find='+polyID(r)+'_q">View source</a> &nbsp; '+partLink(source,'Source TSV ↓'):'')+'</p></section>';
 if(group.length>1)out+='<section data-panel="compare" hidden>'+comparisonForm(group,r)+'</section>';
 out+='<section data-panel="exact" hidden><h3 id="exact">Exact signatures · reduced FRST</h3><p class="hint">'+(r.empty?'The empty set occurs.':'Every reduced phase has at least one projection.')+' '+(single(r)?'The singleton {q'+r.q+'} occurs.':'Every reduced phase containing q'+r.q+' also contains a companion.')+' <a href="guide.html#phase">Conventions</a></p>';
 if(key==='P13_K24217')out+='<p class="scope-note">For the five labels {q2, q5, q7, q9, q10}, the reduced signature is exact. On the common hypersurface q3 and q4 are forced as well. The corresponding set on X has seven members.</p>';
 out+='<form class="tools" id="q-form"><label for="q-match">Show sets</label><select id="q-match"><option value="contains">Containing</option><option value="exact">Equal to</option></select><input id="q-list" aria-label="Projection labels" placeholder="e.g. q0, q2"><button class="outline">Apply</button><button class="plain" type="button" id="q-reset">Show all</button></form><div id="incidence"></div></section>';
 $('detail').innerHTML=out;
 setupCompare(group,r);
 $('q-list').value=focus?focus.split(',').map(q=>'q'+q).join(', '):(focus===null&&id.q!==undefined?'q'+id.q:'');
 $('q-match').value=params.has('members')?'exact':'contains';
 function update(){
  incidence();
  const url=new URL(location.href);url.searchParams.delete('members');url.searchParams.delete('contains');
  const q=$('q-list').value.trim().replace(/[qQ]/g,'').split(/[,\s]+/).join(',');
  if(q||$('q-match').value==='exact')url.searchParams.set($('q-match').value==='exact'?'members':'contains',q);
  history.replaceState(null,'',url);
 }
 $('q-form').onsubmit=e=>{e.preventDefault();update()};
 $('q-reset').onclick=()=>{$('q-list').value='';$('q-match').value='contains';update()};
 incidence();
 $('detail').querySelectorAll('[data-v]').forEach(el=>{
  const i=+el.dataset.v;
  function mark(){
   $('detail').querySelectorAll('[data-v]').forEach(v=>v.classList.toggle('picked',+v.dataset.v===i));
   $('rayinfo').textContent='v'+(i+1)+' = ('+r.fan[i].join(', ')+') · det with next = '+det(r.fan[i],r.fan[(i+1)%r.rays]);
  }
  el.onfocus=el.onmouseenter=el.onclick=mark;
 });
 initDetails(s);
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[data-section]');
 if(!a||!detailState||e.ctrlKey||e.metaKey||e.shiftKey)return;
 e.preventDefault();useSection(detailState,a.dataset.section);
});
window.addEventListener('hashchange',()=>{if(detailState)useSection(detailState,requestedPanel(detailState),false)});
async function readExample(s,[kind,digest]){
 const panel=$('frst-contents');
 panel.textContent='Checking the published example…';
 try{
  const res=await catalogueFetch('examples/'+kind+'.json');
  if(!res.ok)throw Error('Cannot load this example.');
  const ex=JSON.parse(new TextDecoder().decode(await verifiedBytes(await res.arrayBuffer(),digest)));
  if(s!==detailState)return;
  if(ex.id!==s.name)throw Error('Example ID mismatch.');
  const {reduced_points:points,projection:matrix,rays:fan}=ex;
  const tools='<div class="tools"><a href="examples/'+kind+'.json" download>Example JSON ↓</a><a href="tables.html?doc=verify.py">Verifier</a><a href="examples/verify.py" download>verify.py ↓</a></div>';
  let body='';
  if(kind==='sat'){
   body=witnessTables({points,order:points.map((v,i)=>i),heights:ex.heights,cones:ex.cones,matrix,fan,label:'q'+s.id.q});
  }else{
   const [a,b]=ex.segment,im=imagesOf(points,matrix);
   body='<p>Points '+a+' and '+b+' lie on the same edge. Their difference is (3, 4, 2, 3), whose entries have gcd 1. Every fine triangulation must therefore contain this primitive segment.</p>'+
   table(['Point','Coordinates','Projection'],[a,b].map(i=>[i,vec(points[i]),vec(im[i])]))+
   '<p>Base rays in cyclic order &nbsp; '+fan.map(vec).join(' &nbsp; ')+'</p><p>The images are the first and third rays. They are not consecutive, so no base cone contains both. The forced segment rules out a compatible FRST.</p>'+
   '<p>Projection matrix rows &nbsp; '+matrix.map(vec).join(' &nbsp; ')+'</p>'+
   '<details class="subdata"><summary>All reduced points</summary>'+table(['Index','Coordinates'],points.map((p,i)=>[i,vec(p)]))+'</details>';
  }
  panel.innerHTML='<div class="line"><h3>Published '+(kind==='sat'?'FRST witness':'exclusion proof')+'</h3>'+tools+'</div>'+body+
   '<p class="hint">For an independent check, save sat.json, unsat.json and verify.py in one directory and run <code>python verify.py</code>. <a href="volumes.html?view=files#examples">Both examples</a></p>';
 }catch(e){panel.textContent=e.message}
}
function buildWitness(s){
 if(!s.r||s!==detailState||s.witness||s.done||s.id.q===undefined)return;
 const box=$('build-output'),button=$('construct');
 s.building=true;button.disabled=true;
 if(!s.geo){box.textContent='Checking the published polytope vertices…';readKS(s);return}
 box.textContent='Constructing a regular lift and checking its lower faces…';
 const {matrix,fan,q}=s.r,vertices=s.geo.vertices;
 const end=data=>{
  if(s!==detailState)return;
  clearTimeout(s.timer);s.witness?.terminate();s.witness=null;s.building=false;
  if(!data.ok){
   box.innerHTML='<p>'+text(data.reason)+' The catalogue decision is unchanged. '+sectionLink('exact','View the recorded signatures')+'.</p>';
   button.disabled=false;return;
  }
  const {points,cones,volume,heights}=data;
  const match=s.group.filter(r=>baseSectors(points,cones,r.matrix,r.fan).every(i=>i>=0)).map(r=>r.q).sort((a,b)=>a-b);
  const aligns=match.includes(q)&&allSets.some(a=>sigKey(a)===sigKey(match));
  if(!aligns){
   box.textContent='The reconstructed label set does not match a published signature. No witness is displayed.';button.disabled=false;return;
  }
  s.done=true;
  $('proof-intro').querySelector('span').textContent='Browser reconstruction checked.';
  if($('evidence-action'))$('evidence-action').textContent='View reconstruction';
  $('build-alternative').hidden=true;$('frst-contents').replaceChildren();
  const result={id:s.name,source:'Browser reconstruction from public data',type:'reduced FRST',vertices,projection:matrix,base_rays:fan,
   points,heights,cones,normalized_volume:volume,origin_height:0,point_index_base:0,compatible_labels:match};
  box.innerHTML='<div class="line"><h3>Reconstructed reduced FRST</h3><button id="witness-download" class="plain">Witness JSON ↓</button></div>'+
   '<p>Constructed in this browser from the published geometry. The compatible labels are <strong>{'+showQ(match)+'}</strong>. '+
   '<a href="?id='+s.key+'&amp;members='+match.join(',')+'#exact">View this exact signature</a></p>'+
   witnessTables({points,cones,heights,order:points.map((v,i)=>i),matrix,fan,label:'q'+q,verified:{complete:true,volume}});
  $('witness-download').onclick=()=>saveFile(s.name+'-reconstructed-frst.json',JSON.stringify(result,null,2));
 };
 s.witness=new Worker('witness.js?v=1.4');
 s.timer=setTimeout(()=>end({reason:'This construction exceeded the browser time limit.'}),11000);
 s.witness.onmessage=({data})=>end(data);
 s.witness.onerror=e=>{e.preventDefault();end({reason:'The reconstruction worker could not start.'})};
 s.witness.postMessage({vertices,matrix,fan});
}
