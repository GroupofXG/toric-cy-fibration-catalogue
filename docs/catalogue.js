'use strict';
const $=id=>document.getElementById(id),form=$('filters'),num=n=>n.toLocaleString('en-US');
let mode='rows',worker,job,info,current,record=[],exportRows=[],page=0,selected,allSets=[];
const size=12;
const text=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const scope={
 rows:'One row per realizable projection. Open an ID for its section, gauge algebra, matrix, base fan and companions.',
 pairs:'Choose the coexistence criterion below. Each unordered pair is counted once. The top filters apply to one projection, the companion filters to the other.',
 sets:'Reduced FRST only. Each row gives the complete set of compatible labels for one or more reduced triangulations. Repeat a type to require two embeddings.',
 census:'Each matching projection contributes once. Select a fiber polygon in the table to inspect its projections.'
};
const labels={rows:'Search projections',pairs:'Find pairs',sets:'Find signatures',census:'Count by fiber'};
for(const key of ['f','other'])for(let i=1;i<=16;i++)form.elements[key].add(new Option('F'+i,i));
function notify(s=''){$('notice').hidden=!s;$('notice').textContent=s}
const criteria=()=>Object.fromEntries([...new FormData(form)].filter(([k,v])=>v!==''));
function updateMode(m){
 mode=Object.prototype.hasOwnProperty.call(labels,m)?m:'rows';
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 $('scope').textContent=scope[mode];$('submit').textContent=labels[mode];
 for(const [selector,show] of [['#pair-fields',mode==='pairs'],['.set-field,#set-fields',mode==='sets'],['.map-field,#advanced',mode!=='sets']]){
  document.querySelectorAll(selector).forEach(el=>{
   el.hidden=!show;el.querySelectorAll('input,select').forEach(s=>s.disabled=!show);
  });
 }
 estimate();
}
const bytes=n=>n<1e6?Math.ceil(n/1e3)+' kB':n<1e9?(n/1e6).toFixed(1)+' MB':(n/1e9).toFixed(2)+' GB';
const volume=(a,m)=>info.shards.filter(s=>relevant(s,a,m)).reduce((b,s)=>b+(s.bytesTotal||s.bytes),0);
function estimate(){
 if(!info||demo)return;
 const a=criteria();
 $('estimate').textContent=mode==='census'&&fastCensus(a)?'Uses the summary index':mode==='pairs'&&fastPairs(a)||mode==='rows'&&fastCensus(a)?'Indexed count · results load by page':'Full scan up to '+bytes(volume(a,mode));
}
function parseId(s){
 const m=demo?/^EX0*([1-9]\d{0,5})(?:_q(\d+))?$/i.exec(s):/^P([1-9]\d{0,2})_K([1-9]\d{0,8})(?:_q(\d{1,5}))?$/i.exec(s);
 if(m)return {h:demo?null:+m[1],slot:+m[demo?1:2],q:m[demo?2:3]===undefined?undefined:+m[demo?2:3]};
}
function resetContent(){
 $('progress').textContent='';$('pageline').hidden=true;$('csv').disabled=true;
 $('table').replaceChildren();$('heading').textContent='Results';$('detail').replaceChildren();notify();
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
 hs.forEach(h=>form.elements.h.add(new Option(h,h)));
 if(demo){
  $('banner').innerHTML='<strong>Interface preview</strong> All examples are synthetic. <a href="?id=EX01_q2">Inspect a sample fan →</a>';
  $('id').placeholder='Try EX01 or EX01_q2';
  $('availability').innerHTML='<p>These invented examples demonstrate the search. Research data have not been released.</p>';
 }else{
  const t=data.totals;
  $('banner').innerHTML='<strong>'+text(data.version)+'</strong> '+num(t.projections)+' projections · '+num(t.flat)+' flat · '+num(t.projections-t.flat)+' non-flat'+(self.CATALOGUE_EXAMPLE?' <a href="?id='+encodeURIComponent(self.CATALOGUE_EXAMPLE)+'">Example →</a>':'');
  $('id').placeholder=self.CATALOGUE_EXAMPLE||'P{h11}_K{slot} or P{h11}_K{slot}_q{q}';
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
 }
 restore();
}
function launch(){
 if(worker)worker.terminate();
 worker=new Worker('worker.js?v=1.1.1');
 worker.onmessage=({data})=>{
  if(data.kind==='ready'){
   if(!info)setup(data);else if(job)worker.postMessage(job);
  }else if(data.kind==='paused'){
   $('progress').innerHTML=num(data.hits)+' matches so far · '+bytes(data.used)+' read. <button id="resume" class="outline">Continue search</button> &nbsp; <button class="plain" id="cancel">Stop</button>';
   $('resume').onclick=()=>worker.postMessage({resume:true});
  }else if(data.kind==='progress'){
   if(!demo&&($('progress').textContent===''||data.i===1||data.i===data.n||data.i%5===0))$('progress').innerHTML='File '+num(data.i)+' of '+num(data.n)+' · '+num(data.hits)+' matches so far &nbsp; <button class="plain" id="cancel">Stop search</button>';
  }else{
   job=null;
   if(data.kind==='results')renderResults(data);
   if(data.kind==='record')renderRecord(data);
    if(data.kind==='missing'){
     const candidate=new URLSearchParams(location.search).get('id');
     if(!demo&&candidate&&parseId(candidate)){
      location.replace('volumes.html?id='+encodeURIComponent(candidate));return;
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
 job=null;$('progress').textContent='';$('detail').replaceChildren();notify(message);
}
function run(req){
 const restart=!!job;job=req;resetContent();
 $('record').hidden=!req.id;$('search').hidden=!!req.id;
 if(!demo&&!req.id&&(req.exact||req.mode==='census'&&!fastCensus(req.a))){
  const amount=volume(req.a,req.mode);
  if(amount>80e6&&!window.confirm('This count can download up to '+bytes(amount)+'. Continue?')){
   job=null;if(restart)launch();
   $('progress').textContent='Choose a Hodge number to reduce the download.';return;
  }
 }
 if(req.id)$('detail').textContent='Opening record…';
 else $('progress').textContent='Searching…';
 if(restart)launch();else worker.postMessage(req);
}
function validate(){
 const a=criteria();
 if(mode==='sets'&&a.fibers&&(!/^\s*[fF]?(?:1[0-6]|[1-9])(?:[,\s]+[fF]?(?:1[0-6]|[1-9]))*\s*$/.test(a.fibers))){
  notify('Enter fiber types from F1 to F16, separated by spaces or commas.');return false;
 }
 if(mode==='sets'&&a.relation==='exact'&&!a.fibers){notify('Enter at least one fiber type. For the empty signature, omit the types and enter size 0.');return false}
 return true;
}
function restore(){
 if(!info)return;
 const par=new URLSearchParams(location.search);
 form.reset();updateMode(par.get('view'));resetContent();
 for(const [k,v] of par){
  const el=form.elements.namedItem(k);if(!el||el.disabled||!el.name)continue;
  if(el.type==='select-one'&&![...el.options].some(o=>o.value===v))return fail('This filter is unavailable in this version. Reset the filters.');
  if(el.type==='checkbox')el.checked=v==='1';else el.value=v;
  if(el.closest('details'))$('advanced').open=true;
 }
 estimate();page=Math.min(100000000,Math.max(0,parseInt(par.get('page'),10)||0));
 const s=par.get('id');$('id').value=s||'';
 if(s){
  const id=parseId(s);
  if(!id){$('record').hidden=true;$('search').hidden=false;return notify(demo?'Use EX01 or EX01_q2.':'Use P{h11}_K{slot}_q{q}.')}
  run({id,a:id.h?{h:id.h}:{}});return;
 }
 if(!form.checkValidity())return notify('Check the filter values, then run the search.');
 if(validate())run({mode,a:criteria(),offset:page*size,limit:size});
}
function go(params){
 const url=new URL(location.href);url.search=params.toString();url.hash='';
 history.pushState(null,'',url);restore();
}
function query(n=0){
 if(!form.reportValidity()||!validate())return;
 const p=new URLSearchParams(criteria());
 if(mode!=='rows')p.set('view',mode);
 if(n)p.set('page',n);
 go(p);
}
function openId(s,qs){
 if(!parseId(s))return notify(demo?'Use EX01 or EX01_q2. All preview IDs start with EX.':'Use P{h11}_K{slot} with an optional _q{q}.');
 const p=new URLSearchParams(location.search);p.set('id',s);
 p.delete('contains');if(qs!==undefined)p.set('members',qs);else p.delete('members');
 go(p);
}
function link(r,qs,short){
 const p=new URLSearchParams(location.search),key=qs!==undefined?polyID(r):rowID(r);
 p.set('id',key);p.delete('members');p.delete('contains');if(qs!==undefined)p.set('members',qs.join(','));
 return '<a data-id="'+key+'" '+(qs!==undefined?'data-members="'+qs.join(',')+'"':'')+' href="?'+text(p)+'">'+(short?'q'+r.q:key)+'</a>';
}
function table(head,rows,active=-1){
 return '<div class="scroll" tabindex="0" aria-label="Scrollable results"><table><thead><tr>'+head.map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map((row,i)=>'<tr'+(i===active?' class="selected"':'')+'>'+row.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const hodge='<i>h</i><sup>1,1</sup>, <i>h</i><sup>2,1</sup>';
const F=r=>'F<sub>'+r.f+'</sub>';
const cond=r=>r.flat?'<span class="flat">Flat</span>':'<span class="nonflat">Non-flat</span>';
const baseLabel=r=>r.smooth?'Smooth':'Singular';
const alg=r=>r.algebra===null?'—':r.algebra==='0'?'None':text(r.algebra).replace(/([A-G])(\d+)/g,'$1<sub>$2</sub>').replace(/\^(\d+)/g,'<sup>$1</sup>').replaceAll('+',' ⊕ ');
const mw=r=>[(r.rank?'ℤ'+(r.rank>1?'<sup>'+r.rank+'</sup>':''):''),...r.torsion.map(n=>'ℤ/'+text(n))].filter(Boolean).join(' ⊕ ')||'0';
const wind=w=>'<span class="winds">('+w.join(', ')+')</span>';
const rowsTable=(data,active=-1)=>table(['Projection',hodge,'Fiber','Flatness','Section','Base','Rays','MW','Nonabelian','K3 dirs.','Reduced sets'],data.map(r=>[link(r),r.h+', '+r.j,F(r),cond(r),sectionOf(r),baseLabel(r),r.rays,mw(r),alg(r),r.winds.length,num(r.sets.length)]),active);
function pairUrl(r,b){
 const p=new URLSearchParams(location.search);
 p.delete('members');p.set('id',polyID(r));p.set('contains',[r.q,b.q].join(','));return '?'+p;
}
function renderResults(data){
 $('share').disabled=false;current=data;const {rows,hits,more}=data;
 const unit=mode==='pairs'?'pair':mode==='sets'?'signature':'projection';
 $('heading').textContent=(more?'Matching '+unit+'s':num(hits)+' '+unit+(hits===1?'':'s'))+(demo?' · preview':'');
 $('progress').textContent='';$('csv').disabled=!rows.length;
 if(!rows.length){$('table').innerHTML='<p>No matches on this page. <button class="plain" id="clear">Clear filters</button></p>';return}
 let head,body;
 if(mode==='rows'){
  $('table').innerHTML=rowsTable(rows.map(x=>x.r));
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
 if(mode!=='rows')$('table').innerHTML=table(head,body);
 $('pageline').hidden=mode==='census'||(!page&&!more&&hits<=size);
 $('prev').disabled=page===0;$('next').disabled=!more&&hits<=(page+1)*size;
 $('pagenum').textContent='Page '+num(page+1)+(more?'':' of '+num(Math.ceil(hits/size)));$('count').hidden=!more;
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
 return '<div class="geom"><div><h3>Projection matrix</h3><div class="formula">'+matrix(r)+'</div><div class="tools"><button class="plain" id="copyM">Copy matrix</button><button class="plain" id="tex">Copy LaTeX</button></div><p class="hint">The fiber plane is the kernel of this matrix.</p><p><a href="volumes.html?id='+rowID(r)+'">Candidate decisions →</a></p></div><div><h3>Base fan · '+surface(r)+'</h3>'+svg+'<div class="hint" id="rayinfo">Grid spacing '+step+(r.smooth?'':' · Shading marks a singular cone')+'</div></div><div><h3>Primitive rays</h3>'+table(['Ray','Coordinates','det with next'],rows)+'<button class="plain" id="copyR">Copy rays</button>'+(r.smooth?'<p class="hint">Cyclic self-intersections<br>'+text(derived(r).self_intersections.join(', '))+'</p>':'')+'</div></div>';
}
function incidence(){
 const input=$('q-list'),raw=input.value.trim();
 if(raw&&!/^[qQ]?\d+(?:[,\s]+[qQ]?\d+)*$/.test(raw)){$('incidence').textContent='Enter labels such as q0, q2.';return}
 const want=[...new Set(raw?raw.split(/[,\s]+/).map(v=>+v.replace(/^q/i,'')):[])];
 if(want.some(q=>!record.some(r=>r.q===q))){$('incidence').textContent='One of these labels is absent from this record.';return}
 const exact=$('q-match').value==='exact';
 const chosen=allSets.filter(qs=>(!exact||want.length===qs.length)&&want.every(q=>qs.includes(q)));
 const n=chosen.length;
 const header=['Reduced signature',...record.map(x=>link(x,undefined,true)+'<br>'+F(x)),'Shared K3 directions'];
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
   return [showQ(qs),...marks,qs.length<2?'—':shared(members).map(wind).join(' · ')||'None'];
  });
  $('incidence').innerHTML='<div class="line"><span class="hint">'+num(n)+' of '+num(allSets.length)+' signatures · <span class="flat">● Flat</span> &nbsp; <span class="nonflat">◆ Non-flat</span> &nbsp; – Absent</span>'+(n>60?'<div class="tools"><button id="s-prev" class="plain">Previous</button>'+num(at+1)+'–'+num(Math.min(n,at+60))+'<button id="s-next" class="plain">Next</button></div>':'')+'</div><div class="matrix">'+table(header,body)+'</div>';
  if(n>60){
   $('s-prev').disabled=at===0;$('s-next').disabled=at+60>=n;
   $('s-prev').onclick=()=>{at-=60;draw()};$('s-next').onclick=()=>{at+=60;draw()};
  }
 }
 draw();
}
function renderRecord({group,id,source}){
 record=group;
 const params=new URLSearchParams(location.search),focus=params.has('members')?params.get('members'):params.get('contains');
 const r=selected=group.find(a=>a.q===id.q)||group.find(a=>String(a.q)===(focus||'').split(',')[0])||group[0];
 allSets=signatures(group);
 const dirs=r.winds;
 let html='<div class="line"><h2>'+polyID(r)+' &nbsp; ('+r.h+', '+r.j+')</h2><div class="tools">'+(demo?'':'<a href="volumes.html?id='+rowID(r)+'">Vertices &amp; candidates →</a>')+'<button class="plain" id="permalink">Copy record link</button><button class="plain" id="json">Export JSON ↓</button></div></div>';
 html+='<p>'+group.length+' realizable projection'+(group.length===1?'':'s')+' · '+group.filter(x=>x.flat).length+' flat · '+num(allSets.length)+' exact reduced signature'+(allSets.length===1?'':'s')+'</p>'+rowsTable(group,group.indexOf(r));
 html+='<div class="line sel"><h3>'+rowID(r)+' &nbsp; · &nbsp; '+F(r)+'</h3><div class="tools"><button class="plain" id="geojson">Copy geometry as JSON</button>'+(source?'<a href="'+viewPart(source)+'&amp;column=Projection+ID&amp;find='+polyID(r)+'_q">View source</a>'+partLink(source,'Source TSV ↓'):'')+'</div></div>'+facts(r)+fan(r);
 html+=comparisonForm(group,r)+'<h3>K3 directions of q'+r.q+'</h3>';
 html+=dirs.length?table(['Primitive covector','Common CY companions with this direction'],dirs.map(w=>[wind(w),group.filter(b=>b!==r&&b.winds.some(u=>sigKey(u)===sigKey(w))&&pairCode(r,b)<4).map(b=>link(b)).join(' &nbsp; ')||'None'])):'<p>This base has no pair of opposite rays.</p>';
 html+='<h3 id="exact">Exact signatures · reduced FRST · '+polyID(r)+'</h3><p class="hint">'+(r.empty?'The empty set occurs.':'Every reduced phase has at least one projection.')+' '+(single(r)?'The singleton {q'+r.q+'} occurs.':'Every reduced phase containing q'+r.q+' also contains a companion.')+' <a href="guide.html#phase">Conventions</a></p>';
 if(polyID(r)==='P13_K24217')html+='<p class="scope-note">For the five labels {q2, q5, q7, q9, q10}, the reduced signature is exact. On the common hypersurface q3 and q4 are forced as well. The corresponding set on X has seven members.</p>';
  html+='<form class="tools" id="q-form"><label for="q-match">Show sets</label><select id="q-match"><option value="contains">Containing</option><option value="exact">Equal to</option></select><input id="q-list" aria-label="Projection labels" placeholder="e.g. q0, q2"><button class="outline">Apply</button><button class="plain" type="button" id="q-reset">Show all</button></form><div id="incidence"></div>';
 $('detail').innerHTML=html;
  setupCompare(group,r);
 $('q-list').value=focus?focus.split(',').map(q=>'q'+q).join(', '):'';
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
 $('record').scrollIntoView({block:'start'});
 if(focus!==null)$(params.has('contains')&&focus.split(',').length===2&&$('compare')?'compare':'exact').scrollIntoView({block:'start'});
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
 $('advanced').open=false;go(new URLSearchParams(mode==='rows'?{}:{view:mode}));
}
form.onsubmit=e=>{e.preventDefault();query()};
$('reset-filters').onclick=reset;
form.oninput=()=>{
 estimate();
 if(current||job){if(job){job=null;launch()}$('pageline').hidden=true;$('progress').textContent='Filters changed. Run the search to update these results.';$('csv').disabled=$('share').disabled=true}
};
$('lookup').onsubmit=e=>{e.preventDefault();openId($('id').value.trim())};
$('prev').onclick=()=>{query(Math.max(0,page-1));$('results').scrollIntoView()};
$('next').onclick=()=>{query(page+1);$('results').scrollIntoView()};
$('count').onclick=()=>run({mode,a:criteria(),offset:page*size,limit:size,exact:true});
$('back').onclick=()=>{const p=new URLSearchParams(location.search);for(const k of ['id','members','contains'])p.delete(k);go(p)};
const csvValue=v=>'"'+String(v==null?'':typeof v==='object'?JSON.stringify(v):v).replaceAll('"','""')+'"';
$('csv').onclick=()=>download(mode+'.csv',exportRows.map(row=>row.map(csvValue).join(',')).join('\r\n')+'\r\n','text/csv');
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a');if(!b||!info)return;
 if(b.dataset.source){downloadPart(b);return}
 if(b.dataset.mode){updateMode(b.dataset.mode);query()}
 if(b.dataset.f){form.elements.f.value=b.dataset.f;updateMode('rows');query()}
 if(b.dataset.id&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();openId(b.dataset.id,b.dataset.members)}
 if(b.id==='clear')reset();
 if(b.id==='cancel'){job=null;launch();$('progress').textContent='Search stopped. Narrow the filters or search again.'}
 if(['share','permalink'].includes(b.id))copy(b,location.href);
 if(!selected)return;
 const r=selected;
 if(b.id==='copyM')copy(b,JSON.stringify(r.matrix));
 if(b.id==='copyR')copy(b,JSON.stringify(r.fan));
 if(b.id==='tex')copy(b,'\\begin{pmatrix}'+r.matrix.map(row=>row.join(' & ')).join(' \\\\ ')+'\\end{pmatrix}');
 if(b.id==='geojson')copy(b,JSON.stringify({synthetic:demo,id:rowID(r),projection_matrix:r.matrix,base_rays:r.fan}));
 if(b.id==='json')download(polyID(r)+'.json',JSON.stringify({version:info.version,synthetic:demo,signature_scope:"reduced_FRST",pairs:allPairs(),id:polyID(r),selected:rowID(r),exact_signatures:allSets,projections:record.map(toJSON)},null,2),'application/json');
});
window.onpopstate=restore;
const yes=v=>v?'<span class="flat">Yes</span>':'No';
const sectionOf=r=>r.degree===undefined?'—':r.degree===1?'Yes · 1':'No · '+r.degree;
const surface=r=>{
 const n=derived(r).base_surface;
 return n==='P2'?'ℙ²':n?'𝔽<sub>'+n.slice(1)+'</sub>':baseLabel(r);
};
function facts(r){
 const d=derived(r),data=[
  ['Rational section',d.section===null?'—':yes(d.section)],['Index',r.degree??'—'],
  ['Flatness',causeNames[r.reason]||cond(r)],['MW rank',r.rank],['Nonabelian rank',d.nonabelian_rank??'—']
 ];
 if(d.T_standard!==null)data.push(['T / V / H',d.T_standard+' / '+d.V_standard+' / '+d.H_gravitational]);
 return '<dl class="facts">'+data.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
 (d.T_standard!==null?'<p class="hint">Standard 6D supergravity count. H follows from the gravitational anomaly assuming no extra sectors. <a href="guide.html#physics">Assumptions</a></p>':'');
}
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
 return '<div class="line sel" id="compare"><h3>Compare projections</h3><form class="tools" id="compare-form"><select aria-label="First projection" id="qi">'+options+'</select><span>and</span><select aria-label="Second projection" id="qj">'+options+'</select><button class="outline">Compare</button></form></div><div id="comparison" aria-live="polite"></div>';
}
function compare(r,b){
 if(!$('comparison'))return;
 if(!r||!b||r===b){$('comparison').innerHTML='<p>Choose two different labels.</p>';return}
 $('qi').value=r.q;$('qj').value=b.q;
 const a=pairData(r,b),cross=a.K3_intersection;
 let html='<p class="scope-note"><strong>q'+r.q+' and q'+b.q+'.</strong> '+comparisonText(r,b)+'</p>';
 html+=table(['Common CY','Full FRST','Reduced FRST','dim (Lᵢ ∩ Lⱼ)','hᵢⱼ','Shared K3 direction','(Cᵢ · Cⱼ) on S'],
 [[yes(a.common_CY),yes(a.full_FRST),yes(a.reduced_FRST),a.kernel_intersection_dimension,a.h_ij??'—',a.shared_K3.map(wind).join(' · ')||'None',cross??'—']]);
 if(cross)html+='<p class="hint">K3 intersection = '+a.h_ij+' × '+a.polar_width+' = '+cross+(a.full_FRST?' = ':' &gt; ')+2*a.h_ij+' = 2hᵢⱼ. <a href="guide.html#intersection">Intersection criterion</a></p>';
 if(a.ruling_divisors.length){
  html+='<p class="hint">Ruling fibers in base ray order · '+a.ruling_divisors.map(t=>'Q<sub>'+r.q+'</sub> = '+wind(t.Q_i)+', Q<sub>'+b.q+'</sub> = '+wind(t.Q_j)).join(' · ')+' <a href="guide.html#intersection">Basis</a></p>';
 }
 html+=table(['Projection',link(r),link(b)],[
  ['Fiber',F(r),F(b)],['Base',surface(r),surface(b)],['Flatness',causeNames[r.reason]||cond(r),causeNames[b.reason]||cond(b)],
  ['Section / index',sectionOf(r),sectionOf(b)],['Mordell–Weil',mw(r),mw(b)],['Nonabelian algebra',alg(r),alg(b)],
  ['Standard T / V / H',...[r,b].map(v=>{const d=derived(v);return d.T_standard===null?'—':[d.T_standard,d.V_standard,d.H_gravitational].join(' / ')})]]);
 if(a.paper_lifts)html+='<p class="scope-note">The four simple factors have level one on the shared string, and the abelian level is 3/2. The difference b<sub>B₃</sub> − b<sub>D₄</sub> is 2Q₃ for q3 and zero for q5. <a href="paper.html#lifts">Compare the divisor classes →</a></p>';
 $('comparison').innerHTML=html+'<p class="hint"><a href="guide.html#phase">Definitions</a> &nbsp; · &nbsp; <a href="'+text(pairUrl(r,b))+'">Link to this pair</a> &nbsp; · &nbsp; <a href="#exact">Reduced signatures ↓</a></p>';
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
launch();
