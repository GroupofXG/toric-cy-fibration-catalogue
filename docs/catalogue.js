'use strict';
const $=id=>document.getElementById(id),form=$('filters'), num=n=>n.toLocaleString('en-US');
let mode='rows',worker,job,manifestInfo,current,record=[],exportRows=[],page=0;
const size=12;
const text=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const scope={
 rows:'One row per realizable projection. A polytope may occur more than once.',
 pairs:'Each unordered pair occurs once, even if several FRSTs realize it. The main filters apply to the first projection.',
 census:'Counts by fiber polygon for the filtered projections. A projection contributes once, regardless of the number of phases.'
};
const labels={rows:'Search projections',pairs:'Find pairs',census:'Count by fiber'};
for(const key of ['f','other'])for(let i=1;i<=16;i++)form.elements[key].add(new Option('F'+i,i));
function notify(s=''){$('notice').hidden=!s;$('notice').textContent=s;}
function updateMode(m){
 mode=Object.prototype.hasOwnProperty.call(labels,m)?m:'rows';
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 $('scope').textContent=scope[mode];$('submit').textContent=labels[mode];
 $('pair-fields').hidden=mode!=='pairs';
 $('pair-fields').querySelectorAll('select').forEach(s=>s.disabled=mode!=='pairs');
 estimate();
}
function estimate(){
 if(!manifestInfo || demo)return;
 if(mode==='census'&&Object.keys(criteria()).every(k=>['h','f','flat','sec'].includes(k))){
  $('estimate').textContent='Uses the summary index';return;
 }
 const h=form.elements.h.value;
 const b=manifestInfo.shards.filter(x=>!h||x.h===+h).reduce((n,x)=>n+x.bytes,0);
 $('estimate').textContent='Full scan up to '+(b/1e6).toFixed(1)+' MB';
}
const criteria=()=>Object.fromEntries([...new FormData(form)].filter(([k,v])=>v!==''));
function parseId(s){
 const m=demo?/^EX0*([1-9]\d{0,5})(?:_q(\d+))?$/i.exec(s):/^P(\d{1,3})_K(\d{1,9})(?:_q(\d{1,5}))?$/i.exec(s);
 if(!m)return;
 return {h:demo?null:+m[1],slot:+m[demo?1:2],q:m[demo?2:3]===undefined?undefined:+m[demo?2:3]};
}
function resetContent(){
 $('progress').textContent='';$('pageline').hidden=true;$('csv').disabled=true;
 $('table').replaceChildren();$('heading').textContent='Results';$('detail').replaceChildren();notify();
}
function launch(){
 if(worker)worker.terminate();
 worker=new Worker('worker.js');
 worker.onmessage=({data})=>{
  if(data.kind==='ready'){
   if(!manifestInfo){
    manifestInfo=data;
    [...new Set(data.shards.map(s=>s.h))].sort((a,b)=>a-b).forEach(h=>form.elements.h.add(new Option(h,h)));
    if(!demo){
     $('banner').textContent='Catalogue version '+data.version;
     $('id').placeholder='P{h11}_K{slot} or P{h11}_K{slot}_q{q}';
     $('availability').innerHTML='<a href="https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases">Download versioned data and checksums ↗</a>';
    }
    restore();
   }else if(job)worker.postMessage(job);
  }else if(data.kind==='progress'){
   if(!demo&&($('progress').textContent===''||data.i===1||data.i===data.n||data.i%10===0))$('progress').innerHTML='Searching shard '+num(data.i)+' of '+num(data.n)+' · '+num(data.hits)+' matches so far &nbsp; <button class="plain" id="cancel">Stop search</button>';
  }else{
   job=null;
   if(data.kind==='results')renderResults(data);
   if(data.kind==='record')renderRecord(data);
   if(data.kind==='missing')fail(demo?'Example ID not found. Try EX01 or EX01_q2.':'No realizable projection found for this ID. Check the Hodge number, slot and q.');
   if(data.kind==='error')fail(data.message);
  }
 };
 worker.onerror=()=>fail('The search worker could not start. Reload this page over HTTPS or localhost.');
 worker.postMessage({init:true});
}
function fail(message){
 job=null;$('progress').textContent='';$('detail').replaceChildren();notify(message);
}
function run(req){
 const restart=!!job;job=req;resetContent();
 if(!demo&&!req.id&&!req.a.h&&(req.exact||req.mode==='census'&&Object.keys(req.a).some(k=>!['h','f','flat','sec'].includes(k)))){
  const mb=manifestInfo.shards.reduce((a,s)=>a+s.bytes,0)/1e6;
  if(mb>80&&!window.confirm('This full scan can download up to '+Math.ceil(mb)+' MB. Continue?')){
   job=null;if(restart)launch();
   $('progress').textContent='Choose a Hodge number to scan a smaller sample.';return;
  }
 }
 $('record').hidden=!req.id;$('search').hidden=!!req.id;
 if(req.id)$('detail').textContent='Opening record…';
 else $('progress').textContent='Searching…';
 if(restart)launch();else worker.postMessage(req);
}
function restore(){
 const par=new URLSearchParams(location.search);
 form.reset();updateMode(par.get('view'));
 for(const [k,v] of par){
  const el=form.elements.namedItem(k);
  if(!el||el.disabled)continue;
  if(el.type==='select-one'&&![...el.options].some(o=>o.value===v)){
   fail('This filter is unavailable in the current version. Reset the filters.');return;
  }
  el.value=v;
  if(el.closest('details'))$('advanced').open=true;
 }
 estimate();
 page=Math.min(100000000,Math.max(0,parseInt(par.get('page'),10)||0));
 const s=par.get('id');
 $('id').value=s||'';
 if(s){
  const id=parseId(s);
  if(!id){resetContent();$('record').hidden=true;$('search').hidden=false;notify(demo?'The preview accepts example IDs such as EX01.':'Use P{h11}_K{slot}_q{q}.');return}
  run({id,a:id.h?{h:id.h}:{}});return;
 }
 if(!form.checkValidity()){notify('Check the filter values, then run the search.');return}
 run({mode,a:criteria(),offset:page*size,limit:size});
}
function go(params){
 const url=new URL(location.href);url.search=params.toString();url.hash='';
 history.pushState(null,'',url);restore();
}
function query(n=0){
 if(!form.reportValidity())return;
 const p=new URLSearchParams(criteria());
 if(mode!=='rows')p.set('view',mode);
 if(n)p.set('page',n);
 go(p);
}
function openId(s){
 if(!parseId(s)){notify(demo?'Use EX01 or EX01_q2. Only synthetic IDs are available in this preview.':'Use P{h11}_K{slot} with an optional _q{q}.');return}
 const p=new URLSearchParams(location.search);p.set('id',s);go(p);
}
function link(r){
 const p=new URLSearchParams(location.search);p.set('id',rowID(r));
 return '<a data-id="'+rowID(r)+'" href="?'+text(p)+'">'+rowID(r)+'</a>';
}
function table(head,rows,active=-1){
 return '<div class="scroll" tabindex="0" aria-label="Scrollable results"><table><thead><tr>'+head.map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map((row,i)=>'<tr'+(i===active?' class="selected"':'')+'>'+row.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const hodge='<i>h</i><sup>1,1</sup>, <i>h</i><sup>2,1</sup>';
const F=r=>'F<sub>'+r.f+'</sub>';
const cond=r=>r.flat?'<span class="flat">Flat</span>':'<span class="nonflat">Non-flat</span>';
const fmt=x=>x==null||x==='.'?'—':text(x);
const tvh=r=>[r.t,r.v,r.hy].some(t=>t==null)?'—':[r.t,r.v,r.hy].join(', ');
const alg=r=>r.algebra==='0'?'None':fmt(r.algebra).replace(/([A-G])(\d+)/g,'$1<sub>$2</sub>').replace(/\^(\d+)/g,'<sup>$1</sup>').replaceAll('+',' ⊕ ');
const mw=r=>r.rank==null?'—':(r.rank?'ℤ'+(r.rank>1?'<sup>'+r.rank+'</sup>':''):'')+(r.torsion==='0'?(r.rank?'':'0'):r.torsion==='.'?'?':(r.rank?' ⊕ ':'')+r.torsion.split(',').map(n=>'ℤ/'+text(n)).join(' ⊕ '));
const wind=w=>'<span class="winds">('+text(w).replaceAll('/',', ')+')</span>';
const raw=r=>[rowID(r),...fields.map(k=>r[k]==null?'.':r[k])];
function renderResults(data){
 current=data;const {rows,hits,more}=data;
 const unit=mode==='pairs'?'pair':'projection';
 $('heading').textContent=(more?'Matching '+unit+'s':num(hits)+' '+unit+(hits===1?'':'s'))+(demo?' · preview':'');
 $('progress').textContent='';$('csv').disabled=!rows.length;
 if(!rows.length){$('table').innerHTML='<p>No matches on this page. <button class="plain" id="clear">Clear filters</button></p>';return;}
 let head,body;
 if(mode==='rows'){
  head=['Projection',hodge,'Fiber','Flatness','Section','MW','Nonabelian','K3 dirs.','Signatures'];
  body=rows.map(({r})=>[link(r),r.h+', '+r.j,F(r),cond(r),r.sec?'Yes':'No',mw(r),alg(r),list(r.winds).length,list(r.masks).length]);
  exportRows=[['id',...fields],...rows.map(({r})=>raw(r))];
 }else if(mode==='pairs'){
  head=['Projection','Companion','Fibers','Flatness','Common signatures','Shared K3 directions'];
  body=rows.map(({r,b,phases,winds})=>[link(r),link(b),F(r)+' × '+F(b),cond(r)+' / '+cond(b),phases.length,winds.map(wind).join(' · ')||'None']);
  exportRows=[['id','companion','masks','directions'],...rows.map(({r,b,phases,winds})=>[rowID(r),rowID(b),phases.join(','),winds.join(',')])];
 }else{
  head=['Fiber','Total','Flat','Non-flat','Flat with section','In a common phase','With a K3 direction'];
  body=rows.map(r=>['<button class="plain" data-f="'+r.f+'">'+F(r)+'</button>',...[r.n,r.flat,r.n-r.flat,r.ell,r.co,r.nested].map(num)]);
  exportRows=[['fiber','total','flat','nonflat','flat_with_section','coexisting','nested'],...rows.map(r=>[r.f,r.n,r.flat,r.n-r.flat,r.ell,r.co,r.nested])];
 }
 $('table').innerHTML=table(head,body);
 $('pageline').hidden=mode==='census'||(!page&&!more&&hits<=size);
 $('prev').disabled=page===0;$('next').disabled=!more&&hits<=(page+1)*size;
 $('pagenum').textContent='Page '+num(page+1);$('count').hidden=!more;
}
function incidence(group,sets,active){
 const included=group.filter(r=>r.masks!=='.');
 const qLink=x=>link(x).replace('>'+rowID(x)+'</a>','>q'+x.q+'</a>');
 const header=['Exact mask',...included.map(x=>qLink(x)+'<br>'+F(x)),'K3 directions shared by all'];
 const body=sets.map(({m,qs})=>{
  const members=included.filter(x=>qs.includes(x.q));
  const common=list(members[0].winds).filter(w=>members.every(x=>list(x.winds).includes(w)));
  const marks=included.map(x=>{
   if(!qs.includes(x.q))return '<span aria-label="Absent">–</span>';
   const label=rowID(x)+(x.flat?' · flat':' · non-flat');
   return '<a href="?id='+rowID(x)+'" data-id="'+rowID(x)+'" title="'+label+'" aria-label="'+label+'" class="'+(x.flat?'flat':'nonflat')+'">'+(x.flat?'●':'◆')+'</a>';
  });
  return ['<code>0x'+text(m)+'</code>',...marks,common.map(wind).join(' · ')||'None'];
 });
 const selected=sets.filter(({qs})=>qs.includes(active.q)).length;
 return '<p class="hint"><span class="flat">● Flat</span> &nbsp; <span class="nonflat">◆ Non-flat</span> &nbsp; – Absent &nbsp; · &nbsp; '+selected+' of '+sets.length+' signatures contain q'+active.q+'.</p><div class="matrix">'+table(header,body)+'</div>';
}
function renderRecord({group,id}){
 record=group;
 const r=group.find(a=>a.q===id.q)||group[0];
 const sets=[...new Set(group.flatMap(x=>list(x.masks)))].map(m=>({m,qs:bits(m)}));
 const head=['Projection','Fiber','Flatness','Section','Degree','Base rays','MW','Nonabelian','T, V, H'];
 const tab=table(head,group.map(x=>[link(x),F(x),cond(x),x.sec?'Yes':'No',fmt(x.degree),x.rays,mw(x),alg(x),tvh(x)]),group.indexOf(r));
 let html='<div class="line"><h2>'+polyID(r)+' &nbsp; ('+r.h+', '+r.j+')</h2><div class="tools"><button class="plain" id="permalink">Copy record link</button><button class="plain" id="json">Export JSON ↓</button></div></div>';
 html+='<p>'+group.length+' realizable projection'+(group.length===1?'':'s')+' · '+group.filter(x=>x.flat).length+' flat · '+sets.length+' distinct multi-projection signatures</p>'+tab;
 html+='<h3>'+rowID(r)+' &nbsp; · &nbsp; K3 directions</h3>';
 const dirs=list(r.winds);
 html+=dirs.length?table(['Primitive covector','Coexisting projections sharing this direction'],dirs.map(w=>[wind(w),group.filter(b=>b!==r&&list(b.winds).includes(w)&&list(r.masks).some(m=>list(b.masks).includes(m))).map(link).join(' &nbsp; ')||'None'])):'<p>This projection has no ruling from opposite base rays.</p>';
 html+='<h3>Exact signatures on '+polyID(r)+'</h3>';
 html+=sets.length?incidence(group,sets,r):'<p>No common phase with two or more projections.</p>';
 html+='<p class="hint">Each row describes a distinct set of compatible projections. Only sets of size two or larger are listed. Select a symbol to inspect its projection. <a href="guide.html#phase">How to read masks and directions</a></p>';
 $('detail').innerHTML=html;
 $('record').scrollIntoView({block:'start'});
}
function download(name,body,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type}));
 a.download=(demo?'SYNTHETIC-':'')+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
async function copy(b){
 const old=b.textContent;
 try{await navigator.clipboard.writeText(location.href);b.textContent='Link copied';setTimeout(()=>b.textContent=old,1700)}
 catch{notify('Copy the link from the browser address bar.')}
}
form.onsubmit=e=>{e.preventDefault();query()};
$('reset-filters').onclick=()=>{$('advanced').open=false;go(new URLSearchParams(mode==='rows'?{}:{view:mode}))};
form.oninput=()=>{
 estimate();
 if(!job&&current){$('pageline').hidden=true;$('progress').textContent='Filters changed. Run the search to update these results.'}
};
$('lookup').onsubmit=e=>{e.preventDefault();openId($('id').value.trim())};
$('prev').onclick=()=>{query(Math.max(0,page-1));$('results').scrollIntoView()};
$('next').onclick=()=>{query(page+1);$('results').scrollIntoView()};
$('count').onclick=()=>run({mode,a:criteria(),offset:page*size,limit:size,exact:true});
$('back').onclick=()=>{const p=new URLSearchParams(location.search);p.delete('id');go(p)};
$('csv').onclick=()=>download(mode+'.csv',exportRows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n','text/csv');
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a');if(!b)return;
 if(b.dataset.mode){updateMode(b.dataset.mode);query()}
 if(b.dataset.f){form.elements.f.value=b.dataset.f;updateMode('rows');query()}
 if(b.dataset.id&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();openId(b.dataset.id)}
 if(b.id==='clear')go(new URLSearchParams());
 if(b.id==='cancel'){job=null;launch();$('progress').textContent='Search stopped. Narrow the filters or search again.'}
 if(['share','permalink'].includes(b.id))copy(b);
 if(b.id==='json')download(polyID(record[0])+'.json',JSON.stringify({version:manifestInfo.version,synthetic:demo,projections:record},null,2),'application/json');
});
window.onpopstate=restore;
launch();
