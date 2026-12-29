'use strict';
let proofState;
function closeProof(){
 proofState?.worker?.terminate();proofState=null;
 const box=byId('certificate');
 box.hidden=true;box.replaceChildren();
}
function mountProof(block,r){
 const box=byId('certificate');
 const given=/\_q(\d+)$/i.exec(userParams().get('id')||'');
 proofState={block,id:r.id,q:r.q??(given?+given[1]:undefined),positive:r.positive,inline:r.inline};
 box.hidden=false;
 const params=userParams(),id=params.get('decision');
 box.innerHTML='<h2>Supplementary certificate</h2><p>'+fmtInt(block.row[4])+' decisions in the '+block.row[2]+' series. Open the record to inspect target sets and evidence.</p>'+
  '<button id="proof-open">Open certificate · '+displaySize(block.row.at(-2))+'</button>';
 byId('proof-open').onclick=()=>openProof(null,true);
 if(r.inline||params.has('proof')||params.has('decision'))openProof(/^\d+$/.test(id)?+id:null,!r.inline);
}
function openProof(wanted,scroll){
 const s=proofState,box=byId('certificate');
 if(scroll)box.scrollIntoView({block:'start'});
 if(s.worker)return;
 const worker=new Worker('proof-worker.js?v=1.4');
 s.worker=worker;
 if(!s.inline)updateLocation({proof:1});
 box.innerHTML='<h2>Supplementary certificate · '+s.id+'</h2><p role="status">Checking and indexing '+fmtInt(s.block.row[4])+' decisions…</p>';
 function problem(message){
  worker.terminate();s.worker=null;
  box.innerHTML='<p role="alert">'+html(message)+'</p><button id="proof-retry">Retry certificate</button>';
  byId('proof-retry').onclick=()=>openProof(wanted,false);
 }
 worker.onerror=e=>{e.preventDefault();problem('The certificate reader could not start.')};
 worker.onmessage=({data})=>{
  if(s!==proofState)return;
  if(data.type==='error')problem(data.message);
  else if(data.type==='opened')proofHeader(s,data,wanted);
  else if(data.type==='matches')proofList(s,data);
  else if(data.type==='detail')proofDetail(s,data);
  else if(data.type==='save')saveFile(data.name,data.file);
 };
 worker.postMessage({type:'open',block:s.block});
}
const qSet=a=>a.length?a.map(i=>'q'+i).join(', '):'∅';
function proofHeader(s,{meta,sat,m,names,totals,bytes},wanted){
 s.meta=meta;
 const points=(title,list)=>'<details><summary>'+title+' · '+fmtInt(list.length)+'</summary>'+
  renderTable(['Index','x₁','x₂','x₃','x₄'],list.map((p,i)=>[i,...p]),'vertices')+'</details>';
 byId('certificate').innerHTML='<div id="proof-body" aria-live="polite"></div><div class="line"><h3>Decisions for '+s.id+'</h3>'+
  '<button id="proof-save" class="plain">Save full JSON · '+displaySize(bytes)+' ↓</button></div>'+
  '<p>'+meta.series+' · '+fmtInt(meta.candidates.length)+' candidates · '+fmtInt(m)+' decisions ('+fmtInt(sat)+' SAT, '+fmtInt(m-sat)+' UNSAT)</p>'+
  '<p class="hint">Each decision concerns its target set. An excluded exact singleton can still occur as part of a larger signature. '+
  (meta.series==='legacy'?'Some legacy decisions contain only a digest or a status. ':'')+
  '<a href="volumes.html?view=files#proofs">How to read the evidence</a></p>'+
  points('Ordered points',meta.points)+(meta.dual_vertices?points('Dual vertices',meta.dual_vertices):'')+
  '<details><summary>Projection matrices and base fans</summary>'+renderTable(['Label','Fiber','Matrix','Base rays'],meta.candidates.map(([q,f,mat,rays])=>[
  '<a href="?id='+s.id+'_q'+q+'" data-ks>q'+q+'</a>',F(f),'<code>'+html(JSON.stringify(mat))+'</code>','<code>'+html(JSON.stringify(rays))+'</code>']),'wrap-table')+'</details>'+
  '<form class="tools proof-filters" id="find-proof">'+
  '<label>Result <select id="proof-kind"><option value="">All</option><option>SAT</option><option>UNSAT</option></select></label>'+
  '<label>Target contains <select id="proof-q"><option value="">Any</option>'+meta.candidates.map(([j])=>'<option value="'+j+'">q'+j+'</option>').join('')+'</select></label>'+
  '<label class="method-select">Method <select id="proof-route"><option value="">All methods</option>'+names.map((v,i)=>'<option value="'+i+'">'+v+' ('+fmtInt(totals[i])+')</option>').join('')+'</select></label>'+
  '<label>Decision ID <input type="number" min="0" id="proof-search" placeholder="e.g. 0"></label><button class="outline">Find</button><button type="button" class="plain" id="proof-reset">Clear</button></form>'+
  '<div id="matches" aria-live="polite"></div>';
 byId('proof-save').onclick=()=>s.worker.postMessage({type:'save'});
 s.select=(page,id=null,prefer=false)=>{
  byId('proof-body').replaceChildren();
  s.auto=s.inline&&prefer;
  if(!s.auto)updateLocation({decision:null});
  s.worker.postMessage({type:'select',kind:byId('proof-kind').value,label:byId('proof-q').value,route:byId('proof-route').value,page,wanted:id,prefer});
 };
 byId('find-proof').onsubmit=e=>{
  e.preventDefault();const v=byId('proof-search').value;
  s.select(0,v===''?null:+v);
 };
 for(const k of ['proof-kind','proof-q','proof-route'])byId(k).onchange=()=>{byId('proof-search').value='';s.select(0)};
 byId('proof-reset').onclick=()=>{byId('find-proof').reset();s.select(0)};
 if(wanted===null&&s.q!==undefined){
  byId('proof-q').value=String(s.q);
  if(s.positive!==undefined)byId('proof-kind').value=s.positive?'SAT':'UNSAT';
 }
 s.select(0,wanted,true);
}
function proofList(s,{rows,page,step,count,focus,wanted}){
 const missing=focus===null&&wanted!==null;
 byId('matches').innerHTML='<div class="line"><p class="hint">'+fmtInt(count)+' matching decisions</p>'+pager(page,count,step,'matches')+'</div>'+
  (missing?'<p role="alert">Decision '+wanted+' is absent from this selection. Check the filters and the decision ID.</p>':'')+
  (rows.length?renderTable(['Decision ID','Target','Status','Evidence'],rows.map(t=>[
   '<button class="plain" data-decision="'+t.i+'">'+t.id+' ↑</button>',qSet(t.q),proofType(t),t.size===2?'Status only':t.name.startsWith('SAT_')?(t.q.length||s.meta.series!=='legacy'?'Heights and cones':'Digest'):displaySize(t.size)]),'wrap-table'):'');
 wirePager('matches',n=>s.select(n));
 const detail=(i,scroll=false)=>{
  s.scroll=scroll;
  s.worker.postMessage({type:'detail',i});
 };
 for(const btn of byId('matches').querySelectorAll('[data-decision]'))btn.onclick=()=>detail(+btn.dataset.decision,true);
 if(rows.length&&!missing)detail(focus??rows[0].i,!s.inline&&focus!==null);
 if(!rows.length||missing)byId('proof-body').innerHTML='<p>No decision matches these filters. Change the target or clear the decision filters below.</p>';
}
function displayJSON(raw){
 // Indent the original tokens. Short numeric vectors stay on one line.
 let depth=0,output='',i=0;
 const newline=()=>'\n'+'  '.repeat(Math.min(depth,16));
 while(i<raw.length){
  const c=raw[i++];
  if(c==='"'){
   const start=i-1;
   while(i<raw.length){const s=raw[i++];if(s==='"')break;if(s==='\\')i++}
   output+=raw.slice(start,i);
  }else if(c==='['||c==='{'){
   if(c==='['){
    const short=raw.slice(i,i+115).match(/^[-0-9,]*\]/);
    if(short){output+='['+short[0].replaceAll(',',', ');i+=short[0].length;continue}
   }
   if(c==='{'&&raw[i]==='}'){output+='{}';i++;continue}
   depth++;output+=c+newline();
  }else if(c===']'||c==='}'){depth--;output+=newline()+c}
  else if(c===',')output+=','+newline();
  else if(c===':')output+=': ';
  else if(!/\s/.test(c))output+=c;
 }
 return output;
}
function proofDetail(s,{i,id,q,name,count,page,step,body}){
 const box=byId('proof-body');
 for(const btn of byId('matches').querySelectorAll('[data-decision]')){
  if(+btn.dataset.decision===i)btn.setAttribute('aria-current','true');else btn.removeAttribute('aria-current');
 }
 const url='?id='+s.id+(s.q===undefined?'':'_q'+s.q)+'&amp;decision='+id+'#certificate';
 if(!s.auto||s.scroll)updateLocation({decision:id});
 let explanation;
 try{explanation=proofFields(s,q,name,body,count<=step)}
 catch{explanation='<p>The decision is available in its original representation below.</p>'}
 const shown=count>step||!name.startsWith('SAT_')&&count>120;
 box.innerHTML='<div class="line"><h3>Decision '+id+' · target {'+(q.length?qSet(q):'')+'}</h3><div class="tools"><a href="'+url+'">Permalink</a><button id="decision-save" class="plain">Decision JSON ↓</button></div></div>'+
  (s.q!==undefined&&!q.includes(s.q)?'<p class="scope-note">The selected target does not include q'+s.q+'. This decision concerns a different set of labels.</p>':'')+
  explanation+'<p class="hint"><code>'+html(name)+'</code> · <a href="#find-proof">Browse other decisions</a></p>'+
  '<details class="subdata" '+(shown?'open':'')+'><summary>Original decision data · '+displaySize(count)+'</summary>'+
  '<p class="hint">[ID, target, status, evidence] '+(count>step?' · '+fmtInt(page*step+1)+'–'+fmtInt(Math.min((page+1)*step,count))+' of '+fmtInt(count)+' bytes':'')+'</p>'+
  '<button id="proof-format" class="plain" '+(count>step?'hidden':'')+'>Show raw</button>'+
  pager(page,count,step,'evidence')+'<pre class="proof-raw" tabindex="0"></pre></details>';
 // Show the stored digits, even when they are larger than JS safe integers.
 const raw=box.querySelector('pre'),toggle=byId('proof-format');
 const pretty=count<=step?displayJSON(body):body;
 raw.textContent=pretty;
 let formatted=true;
 toggle.onclick=()=>{
  formatted=!formatted;
  raw.textContent=formatted?pretty:body;
  toggle.textContent=formatted?'Show raw':'Indent JSON';
 };
 byId('decision-save').onclick=()=>s.worker.postMessage({type:'save',i});
 wirePager('evidence',n=>s.worker.postMessage({type:'detail',i,page:n}));
 if(s.scroll){box.scrollIntoView({block:'start'});s.scroll=false}
}
