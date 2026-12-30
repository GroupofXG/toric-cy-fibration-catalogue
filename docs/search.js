// Keep search controls and the submitted URL tied to the same set of named fields.
const searchUI=(()=>{
 const names={h:'h¹¹',j:'h²¹',f:'Fiber polygon',status:'FRST realization',flat:'Flatness',smooth:'Base fan',fibers:'Fiber types',relation:'Type matching',length:'Signature size',nv:'Vertices',nr:'Realizable projections',cert:'FRST evidence',allflat:'All members flat',common:'Shared K3 direction',space:'Coexistence',other:'Companion fiber',both:'Companion flatness',k3:'Shared K3',elliptic:'Both flat with a section',facets:'Facets',points:'Lattice points',dual:'Dual lattice points',nc:'Candidates',nflat:'Flat projections',nn:'Non-flat projections',section:'Rational section',reason:'Non-flat obstruction',degree:'Multisection index',rays:'Base rays',nk:'Min. K3 directions',size:'Min. reduced signature size',solo:'Reduced singleton',rank:'MW rank',tor:'MW torsion',g:'Gauge factor',method:'Decision method',decisions:'Decisions per certificate'};
 const field=k=>form.elements.namedItem(k);
 const groups=()=>[...form.querySelectorAll('.filter-group:not([hidden])')];
 const controls=()=>[...form.querySelectorAll('[name]:enabled')];
 const labelsForPairs={f:'First fiber',flat:'First flatness',smooth:'First base fan',size:'Min. joint signature size'};
 const label=k=>mode==='pairs'&&labelsForPairs[k]||names[k];
 const choices={
  rows:[['Excluded F₁ candidates','h=7&j=55&f=1&status=excluded'],['Flat maps with MW rank 2','h=7..13&rank=2&flat=1'],['Dual edge on a smooth base','h=6&reason=1'],['Ten FRST witnesses for q5','id=P13_K4658_q5#certificate'],['Exclusion proof','id=P7_K5_q1#certificate']],
  polys:[['Candidates but no realization','view=polys&nr=0&nc=1..'],['Flat and non-flat maps','view=polys&nflat=1..&nn=1..'],['New quotient fan ray','view=polys&method=UNSAT_AT_LEAST_SIGNATURE_NEW_QUOTIENT_FAN_RAY']],
  sets:[['Two F₈ fibers','view=sets&h=13&fibers=F8,F8'],['All flat, shared K3','view=sets&h=13&common=1&allflat=1'],['Empty signature','view=sets&length=0']],
  pairs:[['Elliptic pairs with a common K3','view=pairs&k3=1&elliptic=1'],['Common reduced FRST','view=pairs&space=reduced&h=7'],['Two F₈ fibers','view=pairs&h=13&f=8&other=8']],
  census:[['Smooth bases','view=census&smooth=1'],['Flat maps with a section','view=census&flat=1&section=1'],['Dual edge obstruction','view=census&reason=1']]
 };
 let cache={},dirty=false;
 function clearAlert(){
  $('filter-alert').hidden=true;$('filter-alert').replaceChildren();
  form.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
 }
 function focusFilter(k){
  const el=field(k);if(!el||el.disabled)return;
  const section=el.closest('details');
  if(section)section.open=true;
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'center'});
 }
 function flag(message,k){
  const box=$('filter-alert');
  box.textContent=message;box.hidden=false;
  const el=k&&field(k);
  if(el&&!el.disabled){
   const group=el.closest('details');if(group)group.open=true;
   el.setAttribute('aria-invalid','true');
   const a=document.createElement('button');
   a.type='button';a.className='plain';a.textContent='Edit '+label(k);a.onclick=()=>focusFilter(k);
   box.append(' ',a);
  }
  box.scrollIntoView({block:'center'});return false;
 }
 function countGroups(){
  const a=criteria();
  for(const g of groups()){
   const n=[...g.querySelectorAll('[name]')].filter(el=>a[el.name]!==undefined).length;
   const t=g.querySelector('.group-count');
   t.hidden=!n;t.textContent=n?n+' active':'';
  }
  $('open-groups').textContent=groups().every(g=>g.open)?'Collapse all':'Expand all';
 }
 function modeChanged(){
  form.dataset.view=mode;
  for(const [id,k] of [['f','f'],['flat','flat'],['base','smooth'],['size','size']])$(id+'-label').textContent=label(k);
  $('map-help').textContent=mode==='pairs'?'Base, section, K3 direction count and gauge filters apply to the first projection. A joint signature must contain both labels.':'The signature size refers to a reduced FRST containing this projection.';
  $('examples').innerHTML='<span>Examples</span>'+choices[mode].map(([t,q])=>'<a href="?'+text(q)+'">'+t+'</a>').join('');
  const jump=$('filter-jump');
  jump.replaceChildren(jump.options[0]);
  const tree=new Map();
  for(const el of controls()){
   const name=el.closest('details')?.querySelector('.group-title').textContent||'Main filters';
   if(!tree.has(name)){
    const group=document.createElement('optgroup');
    group.label=name;tree.set(name,group);jump.append(group);
   }
   tree.get(name).append(new Option(label(el.name),el.name));
  }
  countGroups();clearAlert();
 }
 function applied(){
  const a=criteria(),box=$('applied');box.replaceChildren();
  for(const el of controls()){
   const key=el.name,value=a[key];
   if(!value||(key==='space'&&value==='cy'))continue;
   const val=el.tagName==='SELECT'?el.selectedOptions[0].textContent:value;
   const t=label(key)+(el.type==='checkbox'?'':' '+val);
   const b=document.createElement('button');
   b.type='button';b.className='active-filter';b.textContent=t+' ×';
   b.title='Remove '+t;b.setAttribute('aria-label',b.title);
   b.onclick=()=>{
    if(el.type==='checkbox')el.checked=false;else el.value=el.tagName==='SELECT'?el.options[0].value:'';
    if(key==='fibers')field('relation').value='';
    clearAlert();estimate();countGroups();query();
   };
   box.append(b);
  }
  box.hidden=!box.children.length;
 }

 function begin(){
  dirty=false;countGroups();
  $('shown').textContent='';$('wide-hint').hidden=true;$('share').disabled=true;
  $('applied').hidden=true;
 }
 function changed(){
  clearAlert();countGroups();
  if(!dirty){
   dirty=true;$('table').replaceChildren();$('heading').textContent='Results';
   $('shown').textContent='';$('wide-hint').hidden=true;$('applied').hidden=true;
   $('pageline').hidden=true;$('csv').disabled=$('share').disabled=true;
   $('progress').textContent='Filters changed. Run the search to see the new results.';
  }
 }
 function wide(){
  const t=$('table').querySelector('.scroll');
  $('wide-hint').hidden=!t||t.scrollWidth<=t.clientWidth+1;
 }
 function finished({rows,hits,more}){
  if(!rows.length)return;
  const start=page*size+1,end=start+rows.length-1;
  $('shown').textContent=mode==='census'?'Select a fiber type to see the matching projections.':
   'Showing '+num(start)+'–'+num(end)+(more?' · Total pending': ' of '+num(hits));
  if(more)$('progress').textContent='Use “Count all matches” below for an exact total.';
  wide();
  const columns={'Section / index':'Rational section and multisection index','MW':'Mordell–Weil group','Nonabelian':'Codimension-one Jacobian algebra. None denotes the trivial algebra. A dash indicates no value.','Signatures':'Number of exact reduced signatures containing this projection','K3 dirs.':'Number of primitive K3 directions','Reduced FRST':'Both projections occur in one reduced FRST','Common CY':'The pair coexists on one resolved threefold'};
  for(const th of $('table').querySelectorAll('thead th'))if(Object.hasOwn(columns,th.textContent))th.title=columns[th.textContent];
  if(mode==='rows'&&$('table').querySelector('thead')?.textContent.includes('Nonabelian')){
   $('table').insertAdjacentHTML('beforeend','<p class="hint legend">MW = Mordell–Weil group. In the nonabelian column, “None” denotes the trivial algebra and “—” means no value is tabulated. <a href="guide.html#physics">Conventions</a></p>');
  }
 }
 function setMode(to){
  if(mode===to)return;
  const from=mode;
  // Save values for controls absent in the destination. Only visible criteria go into the query.
  const active=new Set();
  for(const el of controls()){
   active.add(el.name);
   const key=el.name==='status'?'status_'+mode:el.name;
   cache[key]=el.type==='checkbox'?el.checked:el.value;
  }
  updateMode(to);
  for(const el of controls()){
   const k=el.name;
   if(k==='status'){
    const prior=cache['status_'+from];
    el.value=prior==='excluded'?'excluded':cache['status_'+to]||'';
   }else if(!active.has(k)){
    if(el.type==='checkbox')el.checked=!!cache[k];
    else if(cache[k]!==undefined)el.value=cache[k];
   }
   if(el.closest('details')&&el.value&&el.type!=='checkbox')el.closest('details').open=true;
  }
  modeChanged();estimate();
  form.oninput();
  query();
 }
 function init(){
  $('filter-jump').onchange=e=>{const k=e.target.value;e.target.value='';if(k)focusFilter(k)};
  $('open-groups').onclick=()=>{
   const open=groups().some(g=>!g.open);
   for(const g of groups())g.open=open;
   countGroups();
  };
  for(const g of form.querySelectorAll('.filter-group'))g.ontoggle=countGroups;
  $('refine').onclick=()=>{
   document.querySelector('.modes').scrollIntoView({block:'start'});
   field('h').focus({preventScroll:true});
  };
  form.addEventListener('invalid',e=>{
   const group=e.target.closest('details');if(group)group.open=true;
  },true);
  new ResizeObserver(wide).observe($('table'));
 }
 function evidenceURL(id){
  const p=userParams();
  for(const k of ['decision','proof','members','contains'])p.delete(k);
  p.set('id',id);
  return '?'+text(p)+'#certificate';
 }
 return {init,flag,clearAlert,modeChanged,countGroups,begin,applied,finished,changed,setMode,evidenceURL,
  edited:()=>dirty,reset:()=>{cache={}},focusFilter};
})();
