'use strict';
const $=s=>document.getElementById(s);
const types=['a','b','c'].map($);
const num=n=>n.toLocaleString('en-US');
const fmt=(n,i)=>n===0?'':(n>1?n+' × ':'')+'F<sub>'+(i+1)+'</sub>';
async function rows(file){
 const data=await catalogueFetch('paper/'+file+'.csv');
 if(!data.ok)throw Error('Data unavailable. Reload this page.');
 return (await data.text()).trim().split(/\r?\n/).slice(1).map(l=>l.split(',').map(x=>x===''?null:Number(x)));
}
function replace(keys){
 const url=new URL(location.href);
 Object.entries(keys).forEach(([k,v])=>v?url.searchParams.set(k,v):url.searchParams.delete(k));
 history.replaceState(null,'',url);
}
async function init(){
 const par=new URLSearchParams(location.search);
 const preset=(par.get('types')||'').split(',');
 types.forEach((el,j)=>{
  el.add(new Option('Any',''));
  for(let i=1;i<=16;i++)el.add(new Option('F'+i,i));
  if(+preset[j]>=1&&+preset[j]<=16)el.value=+preset[j];
 });
 for(const key of ['subset','level','by'])if(par.has(key)&&[...$(key).options].some(o=>o.value===par.get(key)))$(key).value=par.get(key);
 if(+par.get('key')>0)$('key').value=+par.get('key');
 const triples=await rows('triples');
 function draw(save){
  const want=types.map(el=>+el.value).filter(Boolean);
  const level=$('level').value,sub=+$('subset').value,at=3+3*sub;
  const out=[];
  for(const row of triples){
   const fs=row.slice(0,3),[r,f,c]=row.slice(at,at+3);
   if(!want.every(i=>fs.includes(i))||new Set(want).size!==want.length)continue;
   if(level&&level!==(r?'reduced':f?'full':c?'cy':'none'))continue;
   out.push('<tr><td>'+fs.map(i=>fmt(1,i-1)).join(' · ')+'</td>'+[c,f,r].map(n=>'<td>'+num(n)+'</td>').join('')+'</tr>');
  }
  $('count').textContent=new Set(want).size!==want.length?'Choose distinct types.':out.length+' of 560 triples';
  $('matches').innerHTML=out.join('')||'<tr><td colspan="4">No matching triples</td></tr>';
  $('matches').closest('.scroll').scrollTop=0;
  if(save)replace({types:want.join(','),subset:sub,level});
 }
 $('types').onchange=()=>draw(true);
 $('all').onclick=()=>{$('types').reset();draw(true)};
 $('absent').onclick=()=>{$('types').reset();$('level').value='none';draw(true)};
 draw(false);
 const vectors=await rows('vector_crosswalk');
 function show(save){
  const by=+$('by').value,k=+$('key').value;
  const list=vectors.filter(r=>r[by]===k);
  if(save)replace({key:k,by:String(by)});
  $('vector').innerHTML=list.map(r=>'<p class="scope-note"><strong>'+r.slice(4,20).map(fmt).filter(Boolean).join(' + ')+'</strong> &nbsp;·&nbsp; Paper rank '+num(r[0])+' &nbsp;·&nbsp; Vector ID '+(r[1]??'—')+' &nbsp;·&nbsp; Color rank '+(r[2]??'—')+'<br>Exact occurrence &nbsp; '+['Common CY','Full FRST','Reduced FRST'].map((label,i)=>label+' '+['no','yes','n/a'][r[22-i]??2]).join(' · ')+'</p>').join('')||'<p>No entry for this numbering system.</p>';
 }
 $('lookup-rank').onsubmit=e=>{e.preventDefault();show(true)};
 show(false);
}
init().catch(e=>$('count').textContent=e.message);
