'use strict';
// All displayed indices refer to the original file. Never round a lift to double.
const vec=a=>'('+a.map(x=>html(x)).join(', ')+')';
function imagesOf(points,matrix){
 return points.map(p=>matrix.map(row=>row.reduce((sum,x,i)=>sum+x*p[i],0)));
}
function baseSectors(points,cones,matrix,fan){
 const proj=imagesOf(points,matrix),cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
 return cones.map(indices=>fan.findIndex((ray,i)=>{
  const next=fan[(i+1)%fan.length];
  return indices.every(t=>cross(ray,proj[t])>=0&&cross(proj[t],next)>=0);
 }));
}
function checkCones(points,order,heights,cones){
 // Cramer's rule in integer arithmetic, with the origin at height zero.
 const V=points.map(p=>p.map(BigInt)),H=[],used=new Set(),walls=new Map();
 order.forEach((v,i)=>H[v]=BigInt(heights[i]));
 const dot=(a,b)=>a.reduce((sum,x,k)=>sum+x*b[k],0n);
 function det(m){
  if(m.length===2)return m[0][0]*m[1][1]-m[0][1]*m[1][0];
  return m[0].reduce((sum,x,i)=>sum+(i%2?-x:x)*det(m.slice(1).map(r=>r.filter((_,j)=>i!==j))),0n);
 }
 let vol=0n,lower=true,boundary=true;
 for(const c of cones){
  if(c.length!==4||c.some(j=>H[j]===undefined))return;
  const A=c.map(j=>V[j]),D=det(A);if(D===0n)return;
  vol+=D<0n?-D:D;
  const support=y=>[0,1,2,3].map(i=>det(A.map((r,j)=>r.map((v,t)=>t===i?y[j]:v))));
  const L=support(c.map(j=>H[j])),B=support([1n,1n,1n,1n]);
  for(const j of order){
   const gap=H[j]*D-dot(V[j],L),outer=D-dot(V[j],B);
   if(!c.includes(j)&&(D>0n?gap<=0n:gap>=0n))lower=false;
   if(D>0n?outer<0n:outer>0n)boundary=false;
  }
  for(const j of c){
   used.add(j);
   const ridge=c.filter(k=>j!==k).sort((a,b)=>a-b).join(',');
   walls.set(ridge,(walls.get(ridge)||0)+1);
  }
 }
 const fine=order.length===used.size;
 const paired=[...walls.values()].every(k=>k===2);
 return {volume:String(vol),fine,lower,boundary,paired,complete:fine&&paired&&lower&&boundary};
}
function witnessTables({points,order,heights,cones,matrix,fan,label,verified}){
 const heightMap=new Map(order.map((j,i)=>[j,heights[i]]));
 const projected=matrix?imagesOf(points,matrix):null;
 const sectors=matrix?baseSectors(points,cones,matrix,fan):null;
 const checked=verified||checkCones(points,order,heights,cones);
 const good=sectors?.filter(i=>i!==-1).length;
 const intro=checked?.complete?'All nonzero points occur. Every simplex has strict lower support, its outer face lies on the boundary and every wall through the origin is paired.':
 'The stored arrays are shown below. The browser did not certify all lower-face and coverage checks.';
 const interactive=typeof document!=='undefined'&&document.body?.classList.contains('one-record');
 const valid=checked?.complete&&(!sectors||good===cones.length);
 return '<div class="witness-line">'+(valid?'<strong class="flat">Verified</strong>':'<strong>Check incomplete</strong>')+
  '<span>'+order.length+' nonzero points</span><span>'+cones.length+' maximal cones</span>'+
  (checked?'<span>Volume '+html(checked.volume)+' (normalized)</span>':'')+
  '<details><summary>Checks</summary><p class="hint">'+intro+(sectors?' For '+html(label)+', '+good+' of '+cones.length+' cones map into individual base cones.':'')+
  ' <a href="guide.html#evidence">Conventions</a></p></details></div>'+
  '<div class="witness-grid"><div><h4><span class="point-title" aria-live="polite">Lattice points and heights</span>'+(interactive?' <button class="plain all-points" hidden>All points</button>':'')+'</h4>'+
  renderTable(['Index','Point','Height',...(matrix?['Image']:[])],points.map((p,i)=>[i,vec(p),html(heightMap.get(i)??'0'),...(matrix?[vec(projected[i])]:[])]),'witness-scroll')+
  '</div><div><h4>Maximal cones'+(interactive?' <small>Select a cone to see its points</small>':'')+'</h4>'+renderTable(['Cone','Point indices',...(matrix?['Base rays']:[])],cones.map((c,i)=>{
   const j=sectors?.[i];
   return [interactive?'<button class="plain cone-pick" aria-pressed="false" aria-label="Generators of cone '+i+'" data-vertices="'+html(c.join(','))+'">'+i+'</button>':i,vec(c),...(matrix?[j<0?'No common cone':'v'+(j+1)+', v'+((j+1)%fan.length+1)]:[])];
  }),'witness-scroll')+'</div></div>'+
  '<p class="hint">Each quadruple lists four generators. Adjoin the origin at height 0 to obtain the star simplex.'+
  (matrix?' The base rays for '+html(label)+' are numbered from v1 in cyclic order.':'')+'</p>'+
  (matrix?'<details class="subdata"><summary>Projection and base rays for '+html(label)+'</summary><p>Matrix rows &nbsp; '+matrix.map(vec).join(' &nbsp; ')+'</p><p>Rays &nbsp; '+fan.map((v,i)=>'v'+(i+1)+' = '+vec(v)).join(' &nbsp; ')+'</p></details>':'');
}
const statusText={
 SAT_EXACT_FRST:'Compatible FRST',
 UNSAT_EXACT_PREFLIGHT_RELAXATION:'Preflight relaxation',
 UNSAT_EXACT_PRECHECK:'Precheck obstruction',
 UNSAT_EXACT_DIRECT_SMALL_FACET_CERTIFICATE:'Small facet obstruction',
 UNSAT_EXACT_LOCAL_FACET_CERTIFICATE:'Local facet obstruction',
 UNSAT_EXACT_PRECATALOG_LOCAL_FACET_CERTIFICATE:'Precomputed facet obstruction',
 UNSAT_EXACT_MONOTONE_SUPERSET_OF_LOCAL_CERTIFICATE:'Contains an obstructed subset',
 UNSAT_EXACT_SIGNATURE_BY_VERIFIED_AMBIENT_AUTOMORPHISM:'Ambient automorphism',
 UNSAT_AT_LEAST_SIGNATURE_NEW_QUOTIENT_FAN_RAY:'New quotient fan ray',
 UNSAT_EXACT_CERTIFIED:'Exact exclusion'
};
function proofType(t){
 return '<span class="'+(t.name.startsWith('SAT_')?'flat':'nonflat')+'">'+(t.name.startsWith('SAT_')?'SAT':'UNSAT')+'</span> · '+html(statusText[t.name]||t.name);
}
function proofFields(s,q,name,body,full){
 const sat=name.startsWith('SAT_');
 const verdict=sat?'The exact target is realized.':name.includes('AT_LEAST')?
  'No triangulation in this test can realize all the target labels together, even with additional labels.':
  'This exact target is excluded. A label in it may still occur in another signature.';
 const start='<p>'+proofType({name})+'. '+verdict+'</p>';
 if(!full)return start+'<p>Large record. Use the paged evidence or download this decision.</p>';
 // Keep the exact decimal digits of large JSON integers in the readable view.
 const entry=JSON.parse(body.replace(/([:[,])(-?\d{16,})(?=[,\]}])/g,'$1"$2"'));
 const e=entry[3];
 if(!Object.keys(e).length)return start+'<p>Only the status is archived for this target. No proof payload is available.</p>';
 if(e.canonical_hash&&!e.maximal_fan_cones)return start+'<p>Digest only · '+e.num_maximal_cones+' maximal cones. The heights and cones are absent from this decision.</p><code>'+html(e.canonical_hash)+'</code>';
 if(sat&&e.integer_height&&e.maximal_fan_cones){
  const points=s.meta.points,order=e.nonzero_point_indices_in_height_order||points.map((v,i)=>i).filter(i=>points[i].some(Boolean));
  if(order.length!==e.integer_height.length)return start+'<p>Use the original height ordering in the raw data.</p>';
  const j=q.includes(s.q)?s.q:q[0],candidate=s.meta.candidates.find(row=>row[0]===j);
  return '<p><strong class="flat">SAT · Published FRST witness</strong> &nbsp; The displayed triangulation realizes the exact target.</p>'+witnessTables({points,order,heights:e.integer_height,cones:e.maximal_fan_cones,matrix:candidate?.[2],fan:candidate?.[3],label:'q'+j});
 }
 const keys=['facet_normal','facet_point_indices','target_normalized_volume','normalized_volume','missing_fine_point_index','uncovered_point_index','compatible_empty_incident_count','all_empty_tetrahedra_count','target_candidate_count','root_decision_index','root_target_signature','verified_source_signature','verified_root_signature','proof_kind','point_star_anchor','exact_proof'];
 const values=keys.filter(k=>k in e&&JSON.stringify(e[k]).length<250);
 const note=e.missing_fine_point_index!==undefined&&e.compatible_empty_incident_count===0?
  '<p>Point '+html(e.missing_fine_point_index)+' has no admissible incident tetrahedron. A fine triangulation must use this point.</p>':'';
 return start+note+(values.length?renderTable(['Certificate field','Value'],values.map(k=>[html(k.replaceAll('_',' ')),html(JSON.stringify(e[k]))]),'wrap-table'):'<p>Inspect the recorded data below for the exclusion test.</p>');
}
