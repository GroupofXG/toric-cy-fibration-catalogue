'use strict';
// The code release and data are versioned separately. Only fixed, public blob paths are read.
const readerRevision='c0452daf5afc9481c0203c959be0258fcd1f68a9';
const manifestDigest='1e83287cca2336278e0c842cc52fa958c401f2faf8dd4d64744ec68f0444f4ec';
const releaseRoot='https://github.com/GroupofXG/toric-cy-fibration-catalogue/releases/download/v1.1.0/';
const rawRoot='https://raw.githubusercontent.com/GroupofXG/toric-cy-fibration-catalogue/';
const publicAPI='https://api.github.com/repos/GroupofXG/toric-cy-fibration-catalogue/contents/';
const archiveName={geometry:'Geometry',candidates:'Candidates',certificates:'Certificates'};
const fmtInt=v=>v.toLocaleString('en-US');
const displaySize=n=>n<1000?n+' B':n<1e6?(n/1e3).toFixed(1)+' kB':(n/1e6).toFixed(2)+' MB';
const polytope=(h,k)=>'P'+h+'_K'+k;
const html=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const byId=id=>document.getElementById(id);
function renderTable(head,rows,cls=''){
 return '<div class="scroll '+cls+'" tabindex="0"><table><thead><tr>'+head.map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function saveFile(name,content,type='application/json'){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
async function verifiedBytes(data,sha){
 const hash=await crypto.subtle.digest('SHA-256',data);
 const hex=[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(hex!==sha)throw Error('Checksum mismatch. The data have been withheld. Please reload.');
 return data;
}
async function loadKSIndex(){
 const res=await catalogueFetch('data/ks-manifest.json');
 if(!res.ok)throw Error('Cannot read the block index. Reload to try again.');
 const m=JSON.parse(new TextDecoder().decode(await verifiedBytes(await res.arrayBuffer(),manifestDigest)));
 const byH=new Map(),certs=new Map(),files=new Map();
 for(const vol of m.volumes){
  files.set(vol.file,vol);
  for(const row of vol.blocks){
   const [h,k,n]=row;
   if(!byH.has(h))byH.set(h,{total:0,geometry:[],candidates:[]});
   const item={kind:vol.kind,file:vol.file,row};
   if(vol.kind==='certificates')certs.set(polytope(h,k),item);
   else{
    const group=byH.get(h);
    group[vol.kind].push(item);
    if(vol.kind==='geometry')group.total+=n;
   }
  }
 }
 const hValues=[...byH.keys()].sort((a,b)=>a-b);
 return {byH,certs,files,hValues};
}
async function loadBlock({kind,row}){
 if(!Object.hasOwn(archiveName,kind)||!Number.isSafeInteger(row[0])||!Number.isSafeInteger(row[1]))throw Error('Unknown data block.');
 const name=kind+'/'+String(row[0]).padStart(3,'0')+'/'+row[1]+'.bin';
 async function fetchFrom(url,headers){
  const signal=AbortSignal.timeout?.(url.startsWith(rawRoot)?45000:90000);
  const res=await catalogueFetch(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers,signal});
  if(!res.ok){
   if([403,429].includes(res.status)&&res.headers.get('X-RateLimit-Remaining')==='0'){
    const reset=Number(res.headers.get('X-RateLimit-Reset'))*1000;
    throw Error('GitHub request limit'+(reset>Date.now()?' until '+new Date(reset).toLocaleTimeString():''));
   }
   throw Error('HTTP '+res.status);
  }
  const bytes=await res.arrayBuffer();
  if(bytes.byteLength!==row.at(-2))throw Error('Length mismatch');
  return verifiedBytes(bytes,row.at(-1));
 }
 try{return await fetchFrom(rawRoot+readerRevision+'/'+name,{})}
 catch(err){
  try{return await fetchFrom(publicAPI+name+'?ref='+readerRevision,{Accept:'application/vnd.github.raw+json'})}
  catch(other){
   const detail=err.message===other.message?err.message:err.message+', '+other.message;
   throw Error('Could not verify the '+kind+' block from GitHub ('+detail+'). '+(detail.includes('request limit')?'Wait for the limit to reset, then retry.':'Please retry in a moment.'));
  }
 }
}
function pager(page,count,step,prefix){
 const pages=Math.max(1,Math.ceil(count/step));
 if(pages<2)return '';
 return '<div class="tools reader-pager"><button class="outline" id="'+prefix+'-prev" '+(page?'':'disabled')+'>Previous</button>'+
 '<label>Page <input type="number" value="'+(page+1)+'" min="1" max="'+pages+'" id="'+prefix+'-page"></label>'+
 '<span class="hint">of '+fmtInt(pages)+'</span><button class="outline" id="'+prefix+'-next" '+(page+1<pages?'':'disabled')+'>Next</button></div>';
}
function wirePager(prefix,change){
 const input=byId(prefix+'-page');if(!input)return;
 const move=step=>change(Math.max(0,Math.min(+input.max-1,(Math.floor(+input.value)||1)-1+step)));
 byId(prefix+'-prev').onclick=()=>move(-1);
 byId(prefix+'-next').onclick=()=>move(1);
 input.onchange=()=>move(0);
 input.setAttribute('aria-label','Page number');
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();move(0)}};
}
