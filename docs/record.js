'use strict';
let ksWorker,ksTicket=0,ksRegistry,detailState;
const siteTitle=document.title;
const examplesFor={
 P2_K1_q0:['sat','53b62d281ad1f10c0f11e239d1a46ad249c2f3563f664a3bbe7bab08f9418329'],
 P7_K5_q1:['unsat','7378bcc1c89746804e5f079f85c6d5813805b45401a52c2293947feda5a784e3']
};
function closeRecord(){
 detailState?.witness?.terminate();clearTimeout(detailState?.timer);
 detailState?.stopJump?.();detailState?.untrack?.();detailState=null;ksTicket++;closeProof();document.title=siteTitle;
 document.body.classList.remove('one-record');delete document.body.dataset.section;
}
const sectionNames={overview:'Summary',frst:'FRST evidence',projection:'Geometry & K3',exact:'Exact signatures',compare:'Coexistence',candidates:'Candidates',polytope:'KS polytope'};
function sectionLink(k,title){
 return '<a href="#'+(k==='frst'?'certificate':k)+'" data-section="'+k+'">'+(title||sectionNames[k])+'</a>';
}
// Deep links remain in the same document, even while the tables above them load.
function useSection(s,key,write=true){
 if(!s||s!==detailState||!s.panels.includes(key))return;
 s.stopJump?.();
 const el=document.querySelector('[data-panel="'+key+'"]');
 if(!el||el.hidden)return;
 if(write){
  const u=new URL(location.href);u.hash=key==='frst'?'certificate':key;
  history.replaceState(null,'',u);
 }
 const align=()=>{
  if(detailState!==s)return;
  const target=!write&&['#proof-body','#find-proof'].includes(location.hash)&&$(location.hash.slice(1));
  (target||el).scrollIntoView({block:'start',behavior:'instant'});
 };
 const events=['wheel','touchstart','pointerdown','keydown'];
 const watch=new ResizeObserver(align);
 const stop=()=>{
  watch.disconnect();clearTimeout(timer);
  for(const name of events)window.removeEventListener(name,stop,true);
 };
 const timer=setTimeout(stop,25000);
 for(const name of events)window.addEventListener(name,stop,{capture:true,passive:true});
 s.stopJump=stop;watch.observe($('detail'));align();
}
function requestedPanel(s){
 const p=userParams(),hash=location.hash.slice(1);
 if(hash==='record')return null;
 if(['certificate','proof-body','find-proof'].includes(hash))return 'frst';
 if(s.panels.includes(hash))return hash;
 if(p.has('proof')||p.has('decision'))return 'frst';
 if(p.has('members'))return 'exact';
 if(p.has('contains'))return p.get('contains').split(',').length===2&&s.panels.includes('compare')?'compare':'exact';
 return null;
}
function changeLabel(q){
 const p=userParams(),s=detailState;
 for(const k of ['proof','decision','contains','members'])p.delete(k);
 p.set('id',s.key+(q===''?'':'_q'+q));
 history.pushState(null,'','?'+p);restore();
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
  if(s.r&&!s.cert){
   s.block=originalBlock(s);
   if(!s.block){
    await readScanIndex();
    if(s!==detailState)return;
    s.block=originalBlock(s);
   }
  }
  if(s.r){proofSummary(s);revealProof(s)}
  if(!s.geo)$('candidate-data').textContent='Reading candidate labels…';
  readKS(s);
 }catch(e){
  if(s!==detailState)return;
  $('proof-intro').innerHTML='<p role="alert">'+text(e.message)+' <button class="plain" id="retry-ks">Retry</button></p>';
  $('retry-ks').onclick=()=>ksStart(s);
  $('ks-info').textContent=e.message;
  $('candidate-data').textContent=e.message;
  if(!s.r||s.id.q===undefined)$('overview-data').textContent='Summary unavailable.';
 }
}
function readKS(s){
 if(!s.ready||s.geo||s.loading||s!==detailState)return;
 s.loading=true;
 const ticket=++ksTicket;
 function problem(message){
  if(s!==detailState)return;
  s.loading=false;
  const area=$('ks-info');
  area.innerHTML='<p role="alert">'+text(message)+' <button class="plain">Try again</button></p>';
  area.querySelector('button').onclick=()=>{area.textContent='Loading…';readKS(s)};
  $('candidate-data').innerHTML=sectionLink('polytope','Retry loading the candidate record');
  if(!s.r||s.id.q===undefined)$('overview-data').textContent='Summary unavailable.';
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
   proofSummary(s);revealProof(s);
  }
  chooser(s);renderKS(s);
  if(s.building&&!s.witness)buildWitness(s);
 };
 ksWorker.postMessage({ticket,geometry:s.geometry,candidates:s.candidates,slot:s.id.slot});
}
function candidatesSummary(s){
 const z=s.geo;
 if(!z)return;
 const links=(k,n)=>sectionLink(k,num(n));
 const fields=[['Candidates',links('candidates',z.candidate_count)],['Realizable',num(z.realizable_count)],['Excluded',num(z.candidate_count-z.realizable_count)],['Flat',num(z.flat_count)],['Non-flat',num(z.realizable_count-z.flat_count)]];
 if(s.r)fields.push(['Exact signatures',links('exact',allSets.length)]);
 return snapshot(fields);
}
function renderKS(s){
 const z=s.geo,byLabel=new Map(s.group.map(r=>[r.q,r]));
 const full=byLabel.size>0,hasObstruction=z.candidates.some(c=>c.realizable&&!c.flat);
 const rows=z.candidates.map(c=>{
  const t=byLabel.get(c.q);
  const code=['none','dual_edge','singular_base','both'].indexOf(c.obstruction);
  const mark=c.realizable?cond(t||c):'—';
  const compact=ksLink({h:z.h11,slot:z.slot},c.q,true);
  return [compact,F(c.F),c.realizable?'Yes':'No',mark,
   ...(full?[t?surface(t):'—',t?mw(t):'—',t?alg(t):'—',t?num(t.sets.length):'—']:[]),
   ...(hasObstruction?[c.realizable&&code>0?causeNames[code]:'—']:[])];
 });
 const head=['Label','Fiber','FRST','Flatness',...(full?['Base','MW','Nonabelian','Signatures']:[]),...(hasObstruction?['Obstruction']:[])];
 const current=z.candidates.findIndex(c=>c.q===s.id.q);
 const active=s.id.q===undefined;
 const host=$('candidate-data');
 host.innerHTML=(active?'':'<p class="local-counts"><a href="?id='+s.key+'" data-id="'+s.key+'">'+s.key+'</a> · '+num(z.candidate_count)+(z.candidate_count===1?' candidate':' candidates')+' · '+num(z.realizable_count)+' realizable · '+num(z.flat_count)+' flat</p>')+
  (rows.length?table(head,rows,current):'<p>No reflexive fiber polygon is recorded for this polytope.</p>');
 const badge=document.querySelector('.record-links a[data-section="candidates"] small');
 if(badge)badge.textContent=num(z.candidate_count);
 if(current>=0){
  const view=host.querySelector('.scroll'),row=view.querySelector('tr.selected');
  const top=row.getBoundingClientRect().top-view.getBoundingClientRect().top;
  if(top+row.offsetHeight>view.clientHeight)view.scrollTop=top-view.clientHeight/2;
 }
 $('ks-info').innerHTML='<div class="line"><h3>'+s.key+'</h3><div class="tools"><a href="volumes.html?id='+s.key+'">Source files</a><button class="plain" id="save-ks">KS record ↓</button></div></div>'+
 snapshot([['Source row',num(z.source_row)],['Vertices',z.n_vertices],['Facets',z.n_facets],['Lattice points',z.n_points],['Dual points',z.n_dual_points]])+
 '<h4>Vertex coordinates</h4>'+table(['Vertex','x₁','x₂','x₃','x₄'],z.vertices.map((v,i)=>[i,...v]));
 $('save-ks').onclick=()=>saveFile(z.id+'-ks.json',JSON.stringify(z,null,2));
 if(active){
  $('overview-data').innerHTML=candidatesSummary(s);
  if(s.r) $('overview-data').querySelector('a[data-section="exact"]').href='?id='+s.key+'#exact';
 }
 if(!s.r&&(!s.cert||(!s.candidate&&s.id.q!==undefined))&&!examplesFor[s.name]){
  $('frst-block').hidden=true;
  if(requestedPanel(s)==='frst')useSection(s,'overview',false);
  document.querySelector('.record-links a[data-section="frst"]').hidden=true;
  $('jump-section').querySelector('option[value="frst"]').disabled=true;
 }
 if(!s.r&&s.id.q!==undefined&&!s.candidate){
  $('proof-intro').replaceChildren();
  $('overview-data').innerHTML='<p role="alert">No q'+s.id.q+' on this polytope. Choose a label below.</p>';
 }
 if(!s.r&&active&&!s.cert)$('proof-intro').replaceChildren();
 if(s.r&&!demo)$('json').disabled=false;
 s.track?.();
}
function caption(s){
 const r=s.id.q===undefined?null:s.r,c=s.candidate,j=s.r?.j??s.geo?.h21;
 return [j===undefined?'':'<span>('+hodge+') = ('+(s.id.h??s.r?.h)+', '+j+')</span>',
  r?'<span>Fiber '+F(r)+'</span>':c?'<span>Fiber '+F(c.F)+'</span>':'',
  r?'<span>Base '+(derived(r).base_surface?surface(r)+' · ':'')+baseLabel(r).toLowerCase()+' · '+r.rays+' rays</span>':'',
  s.id.q===undefined?'<span>Whole polytope</span>':''].filter(Boolean).join('');
}
function proofSummary(s){
 const r=s.r,whole=s.id.q===undefined;
 const badge=$('proof-intro');
 if(r){
  if(!$('evidence-status')){
   badge.innerHTML='<a href="#certificate" data-section="frst" id="evidence-status"></a> <span class="sig-link"></span>';
  }
  $('evidence-status').textContent=s.cert?'Supplementary certificate':!s.ready?'Checking FRST archive…':s.block?'Original FRST witnesses':'Checking reconstruction…';
  badge.querySelector('.sig-link').innerHTML=sectionLink('exact','Signatures for q'+r.q+' ('+num(r.sets.length)+' of '+num(allSets.length)+')');
  badge.querySelector('.sig-link a').href='?id='+rowID(r)+'#exact';
 }else if(s.candidate){
  $('overview-data').innerHTML='<p class="excluded-summary"><strong>Excluded</strong> No compatible reduced FRST for q'+s.id.q+'. Flatness does not apply.</p>';
  badge.innerHTML=s.cert||examplesFor[s.name]?sectionLink('frst',s.cert?'Supplementary certificate':'Primitive edge obstruction'):'<span>Catalogue decision only. No separate exclusion proof is archived.</span>';
 }else if(whole&&s.cert)badge.innerHTML=sectionLink('frst','Supplementary certificate');
 else badge.replaceChildren();
 if(s.cert)$('title-frst').textContent='Supplementary certificate'+(r&&whole?' · q'+r.q:'');
}

function revealProof(s){
 if(s!==detailState||!s.ready||(!s.r&&!s.geo)||s.proofShown)return;
 s.proofShown=true;
 const ex=examplesFor[s.name];
 if(s.cert){
  mountProof(s.cert,{id:s.key,q:s.r?.q??s.id.q,positive:!!s.r,inline:true});
 }else if(s.r&&s.block){
  showOriginal(s);
 }else if(ex){
  readExample(s,ex);
 }else if(s.r){
  $('frst-contents').innerHTML='<h3>Reduced FRST · q'+s.r.q+'</h3><p>'+(scanStale?'The current release list could not be checked. Reload to retry.':'The archive index did not locate this projection.')+' A new witness is being constructed from the public geometry.</p>';
  buildWitness(s);
 }else{
  $('frst-contents').innerHTML='<h3>FRST decision</h3><p>'+(s.id.q===undefined?(s.geo.candidate_count?'All candidates are excluded.':'No candidate to test.'):'The candidate table records the exclusion of q'+s.id.q+'. No separate obstruction proof is included in this release.')+'</p>';
 }
}
function projectionFacts(r){
 const d=derived(r);
 const rank=n=>n==null?'':' <small>rank '+n+'</small>';
 const cells=rows=>'<dl class="data-list">'+rows.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
 const detail=r.flat?'':' <span class="obstruction">'+causeNames[r.reason]+'</span>';
 return '<div class="facts-pair">'+cells([
  ['Reduced FRST','<strong class="flat">Realizable</strong>'],
  ['Flatness',cond(r)+detail],
  ['Section / index',sectionOf(r)],
  ['K3 directions',sectionLink('projection',num(r.winds.length))]
 ])+cells([
  ['Mordell–Weil',mw(r)+rank(r.rank)],
  ['Nonabelian algebra',r.algebra===null?'<span class="obstruction">Not tabulated</span>':alg(r)+rank(d.nonabelian_rank)],
  ...(d.T_standard===null?[]:[['Standard T / V / H',[d.T_standard,d.V_standard,d.H_gravitational].join(' / ')+' <a class="note-link" href="guide.html#physics">Assumptions</a>']])
 ])+'</div>';
}
function recordShell(s){
 const r=s.r,whole=s.id.q===undefined;
 const pair=s.group.length>1?['compare']:[];
 s.panels=r?(whole?['overview','candidates','exact',...pair,'projection','frst','polytope']:['overview','frst','projection','exact',...pair,'candidates','polytope']):['overview','frst','candidates','polytope'];
 document.title=s.name+' · CY Fibrations';
 return '<div class="line record-main"><div><h2>'+s.name+'</h2><p id="record-caption">'+caption(s)+'</p></div>'+
  '<div class="tools" id="label-switch" hidden><label for="record-choice">View</label><button title="Previous label" aria-label="Previous label" class="outline" id="older-q">‹</button><select id="record-choice"></select><button title="Next label" aria-label="Next label" class="outline" id="newer-q">›</button></div></div>'+
  '<section data-panel="overview"><div id="overview-data">'+(r&&!whole?projectionFacts(r):'Reading catalogue…')+'</div>'+
  '<div id="proof-intro" role="status">'+(r&&!whole?'Checking FRST status…':'')+'</div></section>'+
  '<section data-panel="frst" id="frst-block"><div id="frst-contents"></div>'+
  '<div id="build-alternative" hidden><button id="construct">Construct and check FRST</button></div><div id="build-output" aria-live="polite"></div><div id="frst-transfer"></div></section>'+
  '<section data-panel="candidates"><div id="candidate-data">Reading candidate labels…</div></section>'+
  '<section data-panel="polytope"><div id="ks-info">Reading vertices…</div></section>';
}
function initDetails(s){
 $('construct').onclick=()=>buildWitness(s);
 const top=$('detail'),proof=$('frst-block'),whole=s.id.q===undefined,r=s.r;
 proof.appendChild($('certificate'));
 const title=k=>k==='overview'?(whole?'Polytope summary':r?'Projection summary':'Candidate summary'):
  k==='frst'&&!r?'FRST decision':sectionNames[k];
 const sub=k=>r&&whole&&['frst','projection'].includes(k)?' · q'+r.q:'';
 const count=k=>k==='exact'?num(allSets.length):'';
 const linkTo=k=>sectionLink(k,'<span>'+title(k)+sub(k)+'</span><small>'+count(k)+'</small>');
 top.insertAdjacentHTML('beforeend','<div class="record-layout"><nav class="record-links" aria-label="On this record">'+
  '<div class="record-index">'+s.panels.map(linkTo).join('')+'</div>'+
  '<select id="jump-section" aria-label="Jump to section">'+s.panels.map(k=>'<option value="'+k+'">'+title(k)+sub(k)+'</option>').join('')+'</select>'+
  '<a href="#record" data-up>Back to top ↑</a></nav><div class="record-sheet"></div></div>');
 const main=top.querySelector('.record-sheet'),nav=top.querySelector('.record-links'),jump=$('jump-section');
 const tabs=[...nav.querySelectorAll('a[data-section]')];
 const sections=s.panels.map(k=>{
  const el=top.querySelector('[data-panel="'+k+'"]');
  const actions=k==='overview'&&r?'<button class="plain" id="json" '+(demo?'':'disabled')+'>Record JSON ↓</button>':
   k==='projection'?'<button class="plain" id="geojson">Copy geometry</button>':'';
  el.insertAdjacentHTML('afterbegin','<div class="panel-title"><h2 id="title-'+k+'">'+title(k)+sub(k)+'</h2>'+actions+'</div>');
  el.setAttribute('aria-labelledby','title-'+k);
  main.appendChild(el);
  return el;
 });
 if(whole&&r)proof.querySelector('.panel-title').after($('proof-intro'));
 jump.onchange=()=>useSection(s,jump.value);
 let frame=0,active=-1;
 function update(){
  frame=0;
  if(s!==detailState)return;
  let i=0;
  const end=scrollY>0&&scrollY+innerHeight>=document.documentElement.scrollHeight-3;
  sections.forEach((el,j)=>{if(!el.hidden&&(end||el.getBoundingClientRect().top<115))i=j});
  if(active===i)return;
  active=i;
  tabs.forEach((a,j)=>{if(i===j)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
  jump.value=s.panels[i];
 }
 s.track=()=>{if(!frame)frame=requestAnimationFrame(update)};
 function overflowNotes(){
  for(const box of main.querySelectorAll('#candidate-data .scroll,.matrix .scroll,.witness-scroll,.companions .scroll,#comparison .scroll')){
   const wide=box.scrollWidth>box.clientWidth+1;
   let note=box.previousElementSibling;
   if(!note?.classList.contains('scroll-note')){
    if(!wide)continue;
    note=document.createElement('div');
    note.className='scroll-note';
    note.textContent='Scroll horizontally for more columns ↔';
    box.before(note);
   }
   note.hidden=!wide;
  }
 }
 const watcher=new ResizeObserver(()=>{s.track();overflowNotes()});
 const changes=new MutationObserver(()=>{overflowNotes();s.track()});
 changes.observe(main,{childList:true,subtree:true});
 watcher.observe(main);
 window.addEventListener('scroll',s.track,{passive:true});
 s.untrack=()=>{watcher.disconnect();changes.disconnect();window.removeEventListener('scroll',s.track);cancelAnimationFrame(frame)};
 chooser(s);
 if(demo){
  for(const k of ['frst','polytope','candidates']){
   const j=s.panels.indexOf(k);
   if(j<0)continue;
   tabs[j].hidden=sections[j].hidden=true;jump.options[j].disabled=true;
  }
  if(r&&whole)$('overview-data').innerHTML=snapshot([['Projections',s.group.length],['Exact signatures',allSets.length]]);
  $('proof-intro').replaceChildren();
 }else if(r)proofSummary(s);
 scrollTo({top:0,behavior:'instant'});
 useSection(s,requestedPanel(s),false);
 ksStart(s);
 update();
}


// A cone selects its generators within the adjacent table, in archived point order.
document.addEventListener('click',e=>{
 const pick=e.target.closest('#record .cone-pick,#record .all-points');
 if(!pick)return;
 const grid=pick.closest('.witness-grid'),left=grid.firstElementChild;
 const old=grid.querySelector('.cone-pick[aria-pressed="true"]');
 const reset=pick===old||pick.classList.contains('all-points');
 if(old)old.setAttribute('aria-pressed','false');
 if(!reset)pick.setAttribute('aria-pressed','true');
 const indices=reset?null:new Set(pick.dataset.vertices.split(',').map(Number));
 const view=left.querySelector('.scroll');
 const rows=view.querySelectorAll('tbody tr');
 rows.forEach((tr,i)=>{tr.hidden=!!indices&&!indices.has(i)});
 const all=left.querySelector('.all-points');
 all.hidden=reset;
 left.querySelector('.point-title').textContent=reset?'Lattice points and heights':'Cone '+pick.textContent+' · generators';
 view.scrollTop=0;
 if(!reset&&matchMedia('(max-width:760px)').matches)left.scrollIntoView({block:'start'});
});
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
 const dirs=r.winds;
 let out=recordShell(s);
 out+='<section data-panel="projection">'+(id.q===undefined?'<p class="focus-label">Viewing '+link(r)+' · Fiber '+F(r)+' · '+surface(r)+' · '+r.rays+' base rays</p>'+projectionFacts(r):'')+
 fan(r)+'<div class="companions"><h4>K3 directions and companions</h4>'+
 (dirs.length?table(['Primitive covector','Companions on a common CY'],dirs.map(w=>[wind(w),group.filter(b=>b!==r&&pairCode(r,b)<4&&b.winds.some(u=>sigKey(u)===sigKey(w))).map(b=>link(b,undefined,true)).join(' ')||'None'])):'This base has no pair of opposite rays.')+'</div>'+
 (source?'<p class="hint source-line"><a href="'+viewPart(source)+'&amp;column=Projection+ID&amp;find='+polyID(r)+'_q">View source</a> &nbsp; '+partLink(source,'Source TSV ↓')+'</p>':'')+'</section>';

 if(group.length>1)out+='<section data-panel="compare">'+comparisonForm(group,r)+'</section>';
 out+='<section data-panel="exact"><p class="hint" id="exact">Each row gives the full set of projections realized by one reduced FRST. '+(r.empty?'The empty set occurs.':'Every reduced phase has at least one projection.')+' '+(single(r)?'The singleton {q'+r.q+'} occurs.':'Every reduced phase containing q'+r.q+' also contains a companion.')+' <a href="guide.html#phase">Conventions</a></p>';
 if(key==='P13_K24217')out+='<p class="scope-note">For the five labels {q2, q5, q7, q9, q10}, the reduced signature is exact. On the common hypersurface q3 and q4 are forced as well. The corresponding set on X has seven members.</p>';
 out+='<form class="tools" id="q-form"><label for="q-match">Show sets</label><select id="q-match"><option value="contains">Containing</option><option value="exact">Equal to</option></select><input id="q-list" aria-label="Projection labels" placeholder="e.g. q0, q2"><button class="outline">Apply</button><button class="plain" type="button" id="q-reset">Show all</button></form><div id="incidence"></div></section>';
 $('detail').innerHTML=out;
 setupCompare(group,r);
 $('q-list').value=focus?focus.split(',').map(q=>'q'+q).join(', '):(focus===null&&id.q!==undefined?'q'+id.q:'');
 $('q-match').value=params.has('members')?'exact':'contains';
 function update(){
  incidence();
  const url=new URL(location.href);url.hash=document.activeElement?.closest('#compare-form')?'compare':'exact';url.searchParams.delete('members');url.searchParams.delete('contains');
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
 if(e.target.closest('a[data-up]')&&detailState&&!e.ctrlKey&&!e.metaKey){
  e.preventDefault();detailState.stopJump?.();const u=new URL(location.href);u.hash='record';history.replaceState(null,'',u);$('record').scrollIntoView({block:'start'});return;
 }
 const a=e.target.closest('a[data-section]');
 if(!a||!detailState||e.ctrlKey||e.metaKey||e.shiftKey)return;
 e.preventDefault();
 if(a.dataset.section==='exact'&&a.closest('#proof-intro,#overview-data')){
  $('q-match').value='contains';
  $('q-list').value=a.closest('#proof-intro')?'q'+detailState.r.q:'';
  $('q-form').requestSubmit();
 }
 useSection(detailState,a.dataset.section);
});
window.addEventListener('hashchange',()=>{if(detailState&&location.hash!=='#record')useSection(detailState,requestedPanel(detailState),false)});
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
 if(!s.r||s!==detailState||s.witness||s.done)return;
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
   button.disabled=false;$('build-alternative').hidden=false;$('evidence-status').textContent='Catalogue decision only';return;
  }
  const {points,cones,volume,heights}=data;
  const match=s.group.filter(r=>baseSectors(points,cones,r.matrix,r.fan).every(i=>i>=0)).map(r=>r.q).sort((a,b)=>a-b);
  const aligns=match.includes(q)&&allSets.some(a=>sigKey(a)===sigKey(match));
  if(!aligns){
   $('build-alternative').hidden=false;box.textContent='The reconstructed label set does not match a published signature. No witness is displayed.';button.disabled=false;return;
  }
  s.done=true;
  $('evidence-status').textContent='Checked browser reconstruction';
  $('build-alternative').hidden=true;$('frst-contents').replaceChildren();
  const result={id:rowID(s.r),source:'Browser reconstruction from public data',type:'reduced FRST',vertices,projection:matrix,base_rays:fan,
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
