'use strict';
const $=s=>document.getElementById(s);
const num=n=>n.toLocaleString('en-US');
const size=n=>n<1e6?(n/1000).toFixed(1)+' kB':(n/1e6).toFixed(2)+' MB';
const root='https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.1.0/';
const names={geometry:'Polytope geometry',candidates:'Candidate decisions',certificates:'Certificates'};
const link=v=>'<a href="'+root+v.file+'">'+v.file+' ↓</a>';
const table=(head,rows)=>'<div class="scroll"><table><thead><tr>'+head.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(rr=>'<tr>'+rr.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
async function data(path){
 const r=await catalogueFetch(path);
 if(!r.ok)throw Error('Missing block index. Retry shortly.');
 return r.json();
}
function preview(e,q){
 const reasons={none:'Flat',singular_base:'Singular base only',dual_edge:'Dual edge only',both:'Both obstructions'};
 const selected=e.candidates.filter(t=>q===null||t.q===q);
 return '<details open><summary>'+e.id+' · source row '+num(e.source_row)+' · ('+e.h11+', '+e.h21+')</summary>'+
 '<p class="hint">Vertices in N · '+e.vertices.map(v=>'('+v.join(', ')+')').join(' &nbsp; ')+'</p>'+
 (selected.length?table(['Candidate','Fiber','Realizable','Flatness or obstruction'],selected.map(t=>['q'+t.q,'F'+t.F,
 t.realizable?'<a href="./?id='+e.id+'_q'+t.q+'">Yes · open →</a>':'No',t.realizable?reasons[t.obstruction]:'Inapplicable'])):
 '<p>'+(q===null?'No candidate polygons.':'This slot has no candidate with that label.')+'</p>')+'</details>';
}
async function start(){
 const [{volumes},examples]=await Promise.all([data('data/ks-manifest.json'),data('paper/examples.json')]);
 if(!volumes.every(v=>/^[-a-zA-Z0-9]+\.zip$/.test(v.file)))throw Error('Unrecognized volume.');
 $('all-files').innerHTML=Object.entries(names).map(([kind,name])=>{
  const vv=volumes.filter(x=>x.kind===kind);
  return '<details><summary>'+name+' · '+vv.length+' files · '+(vv.reduce((n,t)=>t.size+n,0)/1e9).toFixed(3)+' GB</summary>'+
  table(['File','Polytopes','Size'],vv.map(v=>[link(v),num(v.rows),size(v.size)]))+'</details>';
 }).join('');
 const params=new URLSearchParams(location.search);
 $('ksid').value=params.get('id')||'P13_K4658';
 function run(push){
  const key=$('ksid').value.trim(),m=/^P([1-9]\d{0,2})_K([1-9]\d{0,8})(?:_q(\d{1,5}))?$/i.exec(key);
  $('offline').textContent='';
  if(!m){$('answer').textContent='Use an ID such as P13_K4658 or P7_K5_q1.';return}
  const h=+m[1],k=+m[2],q=m[3]===undefined?null:+m[3],id='P'+h+'_K'+k;
  const key2=id+(q===null?'':'_q'+q);
  if(push)history.replaceState(null,'','?id='+key2);
  const rows=[];
  for(const v of volumes){
   const cert=v.kind==='certificates';
   const r=v.blocks.find(a=>a[0]===h&&(cert?k===a[1]:a[1]<=k&&k<a[1]+a[2]));
   if(r)rows.push([cert?names[v.kind]+' · '+r[2]:names[v.kind],link(v),size(v.size),size(r.at(-2))]);
  }
  if(!rows.length){$('answer').textContent='No such polytope. Check the Hodge number and the slot.';return}
  const cmd='python ks_data.py '+key2;
  $('offline').textContent=cmd+' --directory .';
  $('answer').innerHTML=table(['Data','ZIP volume','Full file','Reader block'],rows)+
   '<p class="hint">'+(rows.length===2?'No supplementary certificate for this slot. ':'')+'Files are located by polytope. The reader checks the individual q label.</p>'+
   '<pre>'+cmd+(rows.length===3?'\npython ks_data.py '+id+' --only certificates':'')+'</pre>'+
   (examples[id]?preview(examples[id],q):'');
 }
 $('volume-form').onsubmit=e=>{e.preventDefault();run(true)};
 run(false);
}
start().catch(e=>$('answer').textContent=e.message);
