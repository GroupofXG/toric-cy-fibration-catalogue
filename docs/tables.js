'use strict';
const coreBase=new URL('data/manifest.json',location.href);
const parameters=new URLSearchParams(location.search);
const currentPage=()=>Math.max(0,Math.floor(+parameters.get('page')||1)-1);
const stem=s=>s.path.split('/').pop().replace(/\.bin$/,'');
function locationFields(changes){
 for(const [k,v] of Object.entries(changes))v===null||v===''?parameters.delete(k):parameters.set(k,v);
 history.replaceState(null,'','?'+parameters);
}
function groupedSelect(id,groups,onChange){
 const select=byId(id);
 select.innerHTML=groups.map(({name,entries})=>'<optgroup label="'+html(name)+'">'+entries.map(([k,label])=>'<option value="'+html(k)+'">'+html(label)+'</option>').join('')+'</optgroup>').join('');
 select.onchange=()=>onChange(select.value);
 return select;
}
function showStatus(message=''){
 byId('table-status').textContent=message;byId('table-status').hidden=!message;
}
function failTable(e){
 showStatus(e.message||'Could not read the file.');
 byId('table-status').insertAdjacentHTML('beforeend',' <a href="tables.html">Back to the tables</a>');
}
async function textFile(path,hash){
 const response=await catalogueFetch(path);
 if(!response.ok)throw Error('Cannot open '+path+'. Try again in a moment.');
 const bytes=await response.arrayBuffer();
 if(hash)await verifiedBytes(bytes,hash);
 return new TextDecoder().decode(bytes);
}
function parseCSV(raw){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<raw.length;i++){
  const c=raw[i];
  if(c==='"'){
   if(quoted&&raw[i+1]==='"'){field+='"';i++}
   else quoted=!quoted;
  }else if(!quoted&&c===','){row.push(field);field=''}
  else if(!quoted&&(c==='\r'||c==='\n')){
   if(c==='\r'&&raw[i+1]==='\n')i++;
   row.push(field);rows.push(row);field='';row=[];
  }else field+=c;
 }
 if(field.length||row.length)rows.push([...row,field]);
 if(quoted||!rows.length||rows.some(r=>r.length!==rows[0].length))throw Error('Unexpected CSV row.');
 return rows;
}
function showGrid(headers,total,getRow,formatRow,step=25,wire){
 showStatus();byId('grid').hidden=false;
 const selector=byId('filter-column'),textInput=byId('filter-rows'),whole=byId('whole');
 selector.innerHTML='<option value="">All columns</option>'+headers.map((key,i)=>'<option value="'+i+'">'+html(key)+'</option>').join('');
 const param=parameters.get('column');
 if(headers.includes(param))selector.value=headers.indexOf(param);
 textInput.value=parameters.get('find')||'';
 whole.checked=parameters.get('exact')==='1';
 let matches=null;
 function draw(page){
  const count=matches?matches.length:total;
  page=Math.max(0,Math.min(page,Math.ceil(count/step)-1));
  const start=page*step,end=Math.min(start+step,count),rows=[];
  for(let k=start;k<end;k++){
   const i=matches?matches[k]:k;
   rows.push(formatRow(getRow(i),i));
  }
  byId('grid-results').innerHTML='<div class="line"><p class="hint">'+(count?'Rows '+fmtInt(start+1)+'–'+fmtInt(end)+' of '+fmtInt(count):'No matching rows')+
    (matches?' · '+fmtInt(total)+' in file':'')+'</p>'+pager(page,count,step,'rows')+'</div>'+
    (count?renderTable(headers.map(html),rows,'data-grid'):'');
  wirePager('rows',draw);
  if(wire)wire();
  locationFields({page:page?page+1:null});
 }
 function filter(page){
  const x=textInput.value.trim(),find=x.toLowerCase(),col=selector.value,exact=whole.checked;
  const test=v=>exact?String(v).toLowerCase()===find:String(v).toLowerCase().includes(find);
  matches=null;
  if(find){
   matches=[];
   for(let i=0;i<total;i++){
    const row=getRow(i);
    if(col===''?row.some(test):test(row[+col]))matches.push(i);
   }
  }
  locationFields({find:x,column:col===''?null:headers[+col],exact:exact?'1':null});
  draw(page);
 }
 byId('filter-table').onsubmit=e=>{e.preventDefault();filter(0)};
 byId('clear-rows').onclick=()=>{byId('filter-table').reset();filter(0)};
 filter(currentPage());
}
const statsInfo={
 'pair_counts.csv':'Pairs are counted once, at the first criterion they satisfy. first_scope is 0 for reduced FRST, 1 for full FRST only beyond reduced, and 2 for common CY only.',
 'census.csv':'Each row counts realizable projections with a fixed set of attributes. degree = 1 means a rational section. Obstruction codes range from 0 (flat) to 3 (both obstructions).',
 'three_levels.csv':'Counts under reduced FRST, full FRST and common CY, with differences between adjacent criteria.',
 'vector_crosswalk.csv':'Match the paper rank to the atlas vector ID. Blank entries lie outside the reported range. Full FRST and common CY columns concern vectors of size at least two.',
 'full_exact_cells.csv':'Hodge numbers and paper ranks of occupied full FRST cells. See vector_crosswalk.csv for the fiber multiplicities.',
 'reduced_exact_cells.csv':'Distinct polytopes by Hodge number and exact multiplicity vector for reduced FRSTs.',
 'triples.csv':'Counts for triples of fiber types. The suffix X denotes the common CY criterion.'
};
async function showStats(manifest){
 const core=new Map(manifest.tables.map(t=>[t.path.split('/').pop(),t]));
 const file=parameters.get('table')||'fiber_totals.csv';
 byId('stats').hidden=false;
 const sel=groupedSelect('table-select',[
  {name:'Core · reduced FRST',entries:[...core.keys()].map(k=>[k,k])},
  {name:'Paper and comparison tables',entries:Object.keys(statsInfo).map(k=>[k,k])}
 ],x=>location.assign('?table='+encodeURIComponent(x)));
 const t=core.get(file);
 if(!t&&!Object.hasOwn(statsInfo,file))throw Error('Unknown CSV. Choose a table from the list.');
 sel.value=file;
 const path=t?'data/'+t.path:file==='pair_counts.csv'?'data/pair_counts.csv':'paper/'+file;
 byId('scope-info').innerHTML=html(t?'Core statistics, with reduced FRSTs for coexistence.':statsInfo[file])+' <a href="paper.html">Paper results</a> · <a href="guide.html#schema">Field guide</a>';
 byId('csv-file').href=path;
 document.title=file+' · Data tables';
 const rows=parseCSV(await textFile(path,t?.sha256||manifest.extensions[file]||publishedHashes[path]));
 const head=rows.shift();
 showGrid(head,rows.length,i=>rows[i],row=>row.map(html));
}

const publishedHashes={
 "paper/census.csv": "81f1390b8f0a5ec2be6ddd1469f28de1960d8f02cdd60eff55e09db9a2b9e61e",
 "paper/examples.json": "eab6b539c1133abcac9cbfb6366b5705d7c6edea99628f7a405a9325c0a05fd9",
 "paper/full_exact_cells.csv": "64ae365a2d8e1997f82a3d83535f526d20469ab8a4af9c45bd75e41405222284",
 "paper/pair_counts.csv": "d6fc7e14f74dcc33f9a5d5610ab057d0abf8cbbf726c6b7bd8af91cb01dfadaf",
 "paper/reduced_exact_cells.csv": "f73025946a5ad457bfcf869afdf1129a8e9b92af87e1b57c66e9e72ffa565ba5",
 "paper/three_levels.csv": "5e855dfd56c491ee081ef637b1d8881f94e6f983e17666ba07701583b9216fac",
 "paper/triples.csv": "9c1ec207eaf622b4429e2b769a8a7f9653fb461b69333560c80b3af7fd38e83e",
 "paper/vector_crosswalk.csv": "59fbe35413bcdecf4af4530f7d30e37ff662cf700da51a1f6e583f3a8f5a5729",
 "examples/README.txt": "7eb1e5b86e68086b3edf316f1a7688503bbc9bc33e831ecf26eb290a699e876c",
 "examples/sat.json": "53b62d281ad1f10c0f11e239d1a46ad249c2f3563f664a3bbe7bab08f9418329",
 "examples/unsat.json": "7378bcc1c89746804e5f079f85c6d5813805b45401a52c2293947feda5a784e3",
 "examples/verify.py": "82603e3270dc8b09410624730d9ff57a311ac70813178c03f3e006fc04e74c64",
 "archive/catalogue.py": "fe92edd1a7a77a504f86bd3846c3cb6b3b3192b23a8ce6c5929751f870942c40",
 "archive/manifest.json": "93e4d85888927591e5ab47be64c83f86f5321c3edbed16c0fb2aaea0739e320e",
 "archive/README.md": "b90c061464075134d2b69c7420ec67b965fe88716ce3e9a659a1f6d2e488dedd",
 "archive/SHA256SUMS": "872c1a72c787ea2ccacbbf14a2c5e5d7186223f8d54ab712c58a9825a75904fc",
 "archive/SHA256SUMS.txt": "9f7fcb1250dac455e7ef4265bc16e7edb5fdb1008220ac37e2513fd374ca8477",
 "catalogue.py": "e308d4cb451da035cf7a26af0c683cecceda23a71458cc37d8295bef9847ea73",
 "ks_data.py": "db57b119e1bb8f08839ce97295f5678a36a0d2d67fb4864fe4d0cd3153a4b790",
 "layers.py": "7c6338ccbe3bc936d97b984241a477a626e9478bbd95949bb6d6202a385b2d13",
 "LAYER-README.txt": "1b96fced339322360230249510ecbd252108969c0343f13070e59d4e8cb2f9d7",
 "SHA256SUMS.txt": "1b3892845251ba30ff91e58a6a22f3ab086aca11f9994582dc4d393925acf7f4"
};
async function showParts(manifest){
 byId('part-view').hidden=false;
 const requested=(parameters.get('part')||'').replace(/\.(tsv\.gz|tsv|bin)$/,'');
 const parts=manifest.shards,chosen=parts.findIndex(s=>stem(s)===requested);
 const hs=[...new Set(parts.map(s=>s.h))];
 const h=byId('part-h'),part=byId('part-select');
 const go=s=>location.assign('?part='+stem(s));
 h.innerHTML=hs.map(x=>'<option>'+x+'</option>').join('');
 h.onchange=()=>go(parts.find(s=>s.h===+h.value));
 const select=parts[chosen]||parts[0];
 h.value=select.h;
 part.innerHTML=parts.filter(s=>s.h===select.h).map(s=>'<option value="'+stem(s)+'">'+stem(s)+' · K '+fmtInt(s.first)+'–'+fmtInt(s.last)+'</option>').join('');
 part.value=stem(select);
 part.onchange=()=>location.assign('?part='+part.value);
 byId('prev-file').disabled=chosen<=0;byId('next-file').disabled=chosen===parts.length-1;
 byId('prev-file').onclick=()=>go(parts[chosen-1]);
 byId('next-file').onclick=()=>go(parts[chosen+1]);
 byId('save-tsv').disabled=true;
 if(chosen<0)throw Error('Unknown projection file. Choose a Hodge number and slot range.');
 const name=stem(select);
 document.title=name+' · Projection files';
 byId('part-info').textContent='File '+fmtInt(chosen+1)+' of '+fmtInt(parts.length)+' · '+fmtInt(select.rows)+' projections';
 byId('save-layer').href='data/layers/'+name+'.bin';
 const [t,index]=await Promise.all([readPart(select,coreBase),textFile('data/layers.json',manifest.extensions['layers.json'])]);
 const item=JSON.parse(index).find(row=>row[0]===name+'.bin');
 if(!item)throw Error('Missing layer metadata.');
 const res=await catalogueFetch(byId('save-layer').href);
 if(!res.ok)throw Error('The supplemental layer is unavailable. Please try again.');
 const raw=await verifiedBytes(await res.arrayBuffer(),item[1]);
 const layer=new DataView(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 if(layer.byteLength!==item[3]||layer.getUint32(0,true)!==0x314c534b||layer.getUint32(4,true)!==t.n)throw Error('Bad supplemental layer.');
 let at=8+t.n;
 const group=new Map();
 for(let a=0,b;a<t.n;a=b){
  for(b=a+1;b<t.n&&t.slot[b]===t.slot[a];b++);
  if(b-a>1)group.set(t.slot[a],{a,b,at});
  at+=(b-a)*(b-a-1);
 }
 if(layer.byteLength!==at)throw Error('Unexpected number of pairs.');
 const id=i=>polytope(select.h,t.slot[i])+'_q'+t.q[i];
 function row(i){
  const b=layer.getUint8(8+i),g=group.get(t.slot[i]);
  return [id(i),t.j[i],t.f[i],t.flat[i],b&7,causeNames[b>>3],t.rank[i],g?g.b-g.a-1:0];
 }
 function line(a,i){
  return ['<details data-row="'+i+'"><summary>'+a[0]+'</summary></details>',...a.slice(1).map(html)];
 }
 function expand(detail){
  const i=+detail.dataset.row,g=group.get(t.slot[i]),r=t.row(i).split('\t'),p=layer.getUint8(8+i);
  const values=fields.map((name,k)=>[name,'<code>'+html(r[k])+'</code>']);
  const pairs=[];
  if(g){
   for(let j=g.a;j<g.b;j++)if(j!==i){
    const a=Math.min(i,j)-g.a,b=Math.max(i,j)-g.a;
    const offset=a*(2*(g.b-g.a)-a-1)/2+b-a-1;
    const x=layer.getUint16(g.at+2*offset,true),code=x&7;
    const url='./?id='+id(i)+'&amp;contains='+Math.min(t.q[i],t.q[j])+'%2C'+Math.max(t.q[i],t.q[j]);
    pairs.push(['<a href="'+url+'">q'+t.q[j]+' →</a>',code===0?'Yes':'No',code<2?'Yes':'No',code<4?'Yes':'No',x>>3||'—',x]);
   }
  }
  detail.closest('tr').insertAdjacentHTML('afterend','<tr class="row-extra"><td colspan="8"><div class="row-data"><div class="tools"><a href="./?id='+id(i)+'">Projection record →</a><a href="volumes.html?id='+id(i)+'">Vertices &amp; candidates →</a></div>'+
    renderTable(['Original field','Value'],values,'wrap-table')+
    '<p>Supplement · index '+(p&7)+' · '+causeNames[p>>3]+' · row byte '+p+'</p>'+
    (pairs.length?renderTable(['Other label','Reduced','Full','Common CY','Width','Stored word'],pairs):'<p>No other realizable projection.</p>')+
    '<p><a href="?doc=LAYER-README.txt">Supplemental format</a></p></div></td></tr>');
 }
 function wire(){
  for(const d of byId('grid-results').querySelectorAll('details'))d.ontoggle=()=>{
   const tr=d.closest('tr');
   if(d.open&&!tr.nextElementSibling?.classList.contains('row-extra'))expand(d);
   if(tr.nextElementSibling?.classList.contains('row-extra'))tr.nextElementSibling.hidden=!d.open;
   tr.classList.toggle('expanded',d.open);
  };
 }
 byId('save-tsv').disabled=false;
 byId('save-tsv').onclick=async()=>{
  const btn=byId('save-tsv');btn.disabled=true;
  try{
   const bytes=new TextEncoder().encode(columnsToTsv(t));
   await verifiedBytes(bytes,select.tsv_sha256);
   saveFile(name+'.tsv',bytes,'text/tab-separated-values');
  }catch(e){failTable(e)}finally{btn.disabled=false}
 };
 showGrid(['Projection ID','h21','F','Flat','Index','Obstruction','MW rank','Other labels'],t.n,row,line,20,wire);
}

const documents=[
 {name:'Supplement and examples',entries:[
  ['LAYER-README.txt','Supplemental format · LAYER-README.txt'],
  ['ks_data.py','Geometry and certificates · ks_data.py'],['layers.py','Pair reader · layers.py'],
  ['sat.json','SAT · P2_K1_q0'],['unsat.json','UNSAT · P7_K5_q1'],['verify.py','Example verifier · verify.py'],
  ['README.txt','Example notes · README.txt'],['examples.json','Paper examples · examples.json'],
  ['ks-manifest.json','KS blocks · ks-manifest.json'],['quick.json','Census index · quick.json'],
  ['layers.json','Pair index · layers.json'],['SHA256SUMS.txt','v1.1.0 downloads · SHA256SUMS.txt']
 ]},
 {name:'Original core · v1.0.0',entries:[
  ['archive/README.md','Core README.md'],['archive/catalogue.py','Offline reader · catalogue.py'],['archive/manifest.json','Original manifest.json'],
  ['archive/SHA256SUMS','Original checksums · SHA256SUMS'],['archive/SHA256SUMS.txt','v1.0.0 downloads · SHA256SUMS.txt']
 ]},
 {name:'Web edition',entries:[
  ['catalogue.py','Online reader · catalogue.py'],['manifest.json','Web manifest.json'],['SHA256SUMS','Web checksums · SHA256SUMS']
 ]}
];
const docPaths={
 'README.txt':'examples/README.txt','verify.py':'examples/verify.py','sat.json':'examples/sat.json','unsat.json':'examples/unsat.json','examples.json':'paper/examples.json',
 'ks-manifest.json':'data/ks-manifest.json','quick.json':'data/quick.json','layers.json':'data/layers.json','manifest.json':'data/manifest.json','SHA256SUMS':'data/SHA256SUMS'
};
async function showDoc(manifest){
 byId('docs').hidden=false;
 const k=parameters.has('example')?parameters.get('example')+'.json':parameters.get('doc');
 const menu=groupedSelect('doc-select',documents,v=>location.assign('?doc='+encodeURIComponent(v)));
 if(!documents.some(s=>s.entries.some(([name])=>name===k)))throw Error('Unknown file. Please choose a reference file.');
 menu.value=k;
 const path=docPaths[k]||k;
 byId('doc-download').href=path;
 document.title=k+' · Reference files';
 const raw=await textFile(path,manifest.extensions[k]||publishedHashes[path]);
 const size=new TextEncoder().encode(raw).length;
 byId('doc-info').textContent=path+' · '+displaySize(size);
 byId('document').hidden=false;showStatus();
 const text=raw,step=24000;
 let offset=0,lastWord='';
 function draw(page,at=-1,n=0){
  page=Math.max(0,Math.min(page,Math.ceil(text.length/step)-1));
  const start=page*step,end=Math.max(start+step,at+n);
  byId('text-page').innerHTML=pager(page,text.length,step,'doc')+'<pre tabindex="0" class="proof-raw"></pre>';
  const out=byId('text-page').querySelector('pre');
  if(at===-1)out.textContent=text.slice(start,end);
  else{
   const m=document.createElement('mark');
   m.textContent=text.slice(at,at+n);
   out.append(text.slice(start,at),m,text.slice(at+n,end));
   out.scrollTop=Math.max(0,m.getBoundingClientRect().top-out.getBoundingClientRect().top-44);
  }
  wirePager('doc',p=>{offset=p*step;draw(p)});
  locationFields({page:page?page+1:null});
 }
 byId('doc-search').onsubmit=e=>{
  e.preventDefault();
  const word=byId('find-text').value;
  if(word!==lastWord)offset=0;
  let at=text.indexOf(word,offset);
  if(at<0)at=text.indexOf(word);
  if(at<0){byId('search-status').textContent='No exact match.';draw(0);return}
  lastWord=word;offset=at+word.length;
  byId('search-status').textContent='Character '+fmtInt(at+1);
  draw(Math.floor(at/step),at,word.length);
 };
 byId('clear-text').onclick=()=>{
  byId('find-text').value='';offset=0;lastWord='';byId('search-status').textContent='';draw(0);
 };
 draw(currentPage());
}
async function loadTables(){
 const mode=parameters.has('part')?'parts':parameters.has('doc')||parameters.has('example')?'docs':'stats';
 byId(mode+'-tab').setAttribute('aria-current','page');
 const manifest=JSON.parse(await textFile(coreBase));
 if(manifest.version!=='v1.1.0'||manifest.shards.length!==3652||manifest.tables.length!==14)throw Error('Unexpected catalogue version. Please refresh.');
 await ({stats:showStats,parts:showParts,docs:showDoc})[mode](manifest);
}
loadTables().catch(failTable);
