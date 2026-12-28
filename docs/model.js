'use strict';
const demo=!self.CATALOGUE_MANIFEST;
const fields='h11 slot h21 q F flat n_rays smooth_base MW_rank torsion gauge_algebra k3_directions signatures_with_q empty_signature projection_matrix base_rays'.split(' ');
const keys='h slot j q f flat rays smooth rank torsion algebra winds sets empty matrix fan'.split(' ');
const polyID=r=>demo?'EX'+String(r.slot).padStart(2,'0'):'P'+r.h+'_K'+r.slot;
const rowID=r=>polyID(r)+'_q'+r.q;
const toJSON=r=>({...Object.fromEntries(fields.map((k,i)=>[k,r[keys[i]]])),...derived(r)});
const showQ=qs=>qs.length?qs.map(q=>'q'+q).join(', '):'∅';
const sigKey=qs=>qs.join(',');
function parseRow(line){
 const p=line.split('\t');
 if(p.length!==fields.length)throw Error('Unexpected column count.');
 return {h:+p[0],slot:+p[1],j:+p[2],q:+p[3],f:+p[4],flat:+p[5],rays:+p[6],smooth:+p[7],rank:+p[8],
  torsion:JSON.parse(p[9]),algebra:p[10]==='.'?null:p[10],winds:JSON.parse(p[11]),sets:JSON.parse(p[12]),
  empty:+p[13],matrix:JSON.parse(p[14]),fan:JSON.parse(p[15])};
}
function det(v,w){return v[0]*w[1]-w[0]*v[1]}
function covectors(matrix,fan){
 return fan.flatMap(([x,y])=>{
  if(x<0||(!x&&y<0)||!fan.some(([a,b])=>a===-x&&b===-y))return [];
  const w=matrix[0].map((v,j)=>v*y-x*matrix[1][j]);
  return [w.find(v=>v)<0?w.map(v=>-v):w];
 });
}
// All fixtures are invented and carry an EX prefix in the interface.
function fixtures(){
 const fans=[[[1,0],[0,1],[-1,-1]],[[1,0],[0,1],[-1,0],[0,-1]],[[1,0],[0,1],[-1,1],[0,-1]],[[1,0],[0,1],[-2,-1]],[[1,0],[0,1],[-1,0],[-1,-1],[0,-1]]];
 const matrices=[[[1,0,0,0],[0,1,0,0]],[[0,0,1,0],[0,1,0,0]],[[0,0,0,1],[0,1,0,0]],[[0,0,1,0],[0,0,0,1]]];
 const lines=[];
 function add(h,s,j,sets,labels){
  for(const [q,f,flat,fanID,i,rank,tor,alg] of labels){
   const fan=fans[fanID],matrix=matrices[i],winds=covectors(matrix,fan);
   const row=[h,s,j,q,f,flat,fan.length,+(fanID!==3),rank,tor,alg,winds,sets.filter(qs=>qs.includes(q)),+sets.some(qs=>!qs.length),matrix,fan];
   lines.push(row.map(v=>Array.isArray(v)?JSON.stringify(v):v).join('\t'));
  }
 }
 add(7,1,52,[[],[0],[2],[0,2],[0,1,2]],[[0,8,1,1,0,1,[],'A1^2'],[1,4,0,3,3,0,[],'.'],[2,10,1,4,1,0,[],'D4']]);
 add(7,2,28,[[0],[3]],[[0,2,1,2,0,1,[],'A1'],[3,4,0,2,1,0,[],'.']]);
 add(9,3,41,[[],[1],[1,2]],[[1,15,1,1,0,1,[2],'A1^3'],[2,16,1,1,1,0,[3],'A2^2']]);
 add(9,4,17,[[],[0]],[[0,1,0,0,0,0,[],'.']]);
 add(11,5,29,[[],[0,1],[0,4],[1,4]],[[0,10,1,2,0,0,[],'E7'],[1,3,1,1,2,2,[],'A1^4'],[4,8,0,3,1,1,[],'.']]);
 add(11,6,35,[[],[0]],[[0,5,1,1,0,2,[],'A1^6']]);
 add(13,7,27,[[],[0],[0,2]],[[0,6,1,1,0,1,[],'E8+A1'],[2,9,1,4,3,2,[],'D6']]);
 add(13,8,67,[[],[2]],[[2,12,1,0,0,2,[],'A1^4']]);
 add(15,9,23,[[0],[0,1]],[[0,11,0,3,2,1,[],'.'],[1,7,1,1,3,3,[],'A2']]);
 add(17,10,33,[[],[0]],[[0,13,1,2,3,0,[2],'D8']]);
 add(19,11,31,[[],[0]],[[0,14,1,1,0,1,[],'E6+D4']]);
 return lines;
}
function signatures(group){
 const all=new Map();
 if(group[0].empty)all.set('',[]);
 for(const r of group)for(const qs of r.sets)all.set(sigKey(qs),qs);
 return [...all.values()].sort((a,b)=>a.length-b.length||a[0]-b[0]||sigKey(a).localeCompare(sigKey(b),'en',{numeric:true}));
}
function shared(rows){
 if(rows.length<2)return [];
 return rows[0].winds.filter(w=>rows.slice(1).every(r=>r.winds.some(v=>sigKey(w)===sigKey(v))));
}
const single=r=>r.sets.some(s=>s.length===1);
const multi=r=>r.sets.some(s=>s.length>1);
const intervalCache=new Map();
function interval(s){
 if(!intervalCache.has(s)){
  const [l,u]=String(s).split('..');
  intervalCache.set(s,[+l,u===undefined?+l:(u?+u:Infinity)]);
 }
 return intervalCache.get(s);
}
function within(v,s){
 if(!s)return true;
 const [l,u]=interval(s);return l<=v&&v<=u;
}
const geomFilter=a=>!!(a.facets||a.points||a.dual);
const countsFilter=a=>!!(a.nc||a.nr||a.nflat||a.nn);
const certificateFilter=a=>!!(a.cert||a.method||a.decisions);
const extraFilter=a=>!!(geomFilter(a)||countsFilter(a)||a.nv||certificateFilter(a));
const physicsFilter=a=>['section','degree','rank','tor','rays','g','nk','size','solo'].some(k=>a[k]);
const mapFilter=a=>!!(physicsFilter(a)||a.flat||a.smooth||a.reason);
const directKS=(mode,a)=>(mode==='polys'||mode==='rows'&&(['excluded','all'].includes(a.status)||extraFilter(a)))&&!physicsFilter(a);
const statusMask=(mode,a)=>{
 let m=a.status==='excluded'?1:(a.status==='all'||(!a.status&&mode==='polys'))?31:30;
 if(a.flat)m&=+a.flat?2:28;
 if(a.smooth)m&=+a.smooth?6:24;
 if(a.reason)m&=1<<(+a.reason+1);
 if(physicsFilter(a))m&=30;
 return m;
};
function match(r,a){
 if(!within(r.h,a.h)||!within(r.j,a.j))return false;
 for(const k of ['f','flat','smooth','rays','rank'])
  if(a[k]!==undefined && r[k]!==Number(a[k]))return false;
 if(a.section && Number(r.degree===1)!==+a.section)return false;
 if(a.degree && r.degree!==+a.degree)return false;
 if(a.reason && r.reason!==+a.reason)return false;
 if(a.tor && (r.torsion.join(',')||'0')!==a.tor)return false;
 if(a.nk && r.winds.length<+a.nk)return false;
 if(a.size && !r.sets.some(qs=>qs.length>=+a.size))return false;
 if(a.solo && +a.solo!==Number(single(r)))return false;
 if(a.g && (!r.algebra||!r.algebra.split('+').some(t=>t.split('^')[0]===a.g.toUpperCase())))return false;
 return true;
}
function fiberList(a){return (a.fibers||'').trim().split(/[,\s]+/).filter(Boolean).map(s=>Number(s.replace(/^f/i,'')))}
function* matches(group,mode,a){
 if(mode==='sets'){
  const first=group[0];
  if(!within(first.h,a.h)||!within(first.j,a.j))return;
  const want=fiberList(a);
  for(const qs of signatures(group)){
   if((a.length!==undefined&&+a.length!==qs.length)||qs.length<want.length)continue;
   if(want.length&&a.relation==='exact'&&qs.length!==want.length)continue;
   const members=qs.map(q=>group.find(r=>r.q===q)), types=members.map(r=>r.f);
   if(want.some(f=>{const j=types.indexOf(f);if(j<0)return true;types.splice(j,1);return false}))continue;
   if(a.allflat&&(!members.length||!members.every(r=>r.flat)))continue;
   const winds=shared(members);
   if(a.common&&!winds.length)continue;
   yield {r:first,qs,fs:members.map(r=>r.f),nflat:members.filter(r=>r.flat).length,winds};
  }
  return;
 }
 const seen=new Set();
 for(const r of group){
  if(!match(r,a))continue;
  if(mode!=='pairs'){yield {r};continue}
  if(a.elliptic && !(r.flat&&r.degree===1))continue;
  for(const b of group){
   if(r.q===b.q || (a.other && +a.other!==b.f) || (a.both && +a.both!==b.flat))continue;
   const key=[Math.min(r.q,b.q),Math.max(r.q,b.q)].join('-');
   if(seen.has(key))continue;
   const phases=r.sets.filter(qs=>qs.includes(b.q)&&(!a.size||qs.length>=+a.size));
   const status=pairCode(r,b);
   if(status>({reduced:0,full:1,cy:3}[a.space]??3))continue;
   if(a.size&&!phases.length)continue;
   if(a.elliptic&&!(b.flat&&b.degree===1))continue;
   const winds=shared([r,b]);
   if(a.k3 && +a.k3!==Number(winds.length>0))continue;
   seen.add(key);yield {r,b,phases,winds,status};
  }
 }
}
const fastCensus=a=>Object.keys(a).every(k=>['h','f','flat','smooth','solo','section','degree','reason'].includes(k));
function relevant(s,a,mode){
 if(!within(s.h,a.h))return false;
 if(!s.ix)return true;
 const [fs,ranks,torsion,mx,nk,lo,hi]=s.ix;
 if(a.rank!==undefined&&(+a.rank>6||!(ranks&(1<<+a.rank))))return false;
 if(a.tor&&!(torsion&(1<<['0','2','3','2,2'].indexOf(a.tor))))return false;
 if(a.rays&&(+a.rays<lo||+a.rays>hi))return false;
 if(a.nk&&+a.nk>nk)return false;
 const need=mode==='sets'?fiberList(a):[a.f,a.other].filter(Boolean);
 if(mode==='pairs'&&a.space!=='reduced'){
  if(+a.size>mx)return false;
 }else if(Math.max(mode==='pairs'?2:0,+a.length||0,+a.size||0,need.length)>mx)return false;
 return need.every(f=>fs&(1<<(f-1)));
}

const causeNames=['Flat','Dual edge · smooth base','Singular base only','Singular base and dual edge'];
const pairCode=(r,b)=>(r.pair?.[b.q]??(r.sets.some(qs=>qs.includes(b.q))?0:4))&7;
function derived(r){
 const self=r.smooth?r.fan.map((v,i,a)=>-det(a[(i+a.length-1)%a.length],a[(i+1)%a.length])):null;
 const name=self?.length===3?'P2':self?.length===4?'F'+Math.max(...self.map(Math.abs)):null;
 let nonabelian=null,vector=null,T=null,H=null;
 if(r.flat&&r.algebra){
  nonabelian=0;let V=r.rank;
  if(r.algebra!=='0')for(const s of r.algebra.split('+')){
   const hit=/^([A-G])(\d+)(?:\^(\d+))?$/.exec(s);
   if(!hit){nonabelian=null;break}
   const k=+hit[2],mult=+(hit[3]||1);
   const dim=({A:k*(k+2),B:k*(2*k+1),C:k*(2*k+1),D:k*(2*k-1)})[hit[1]]??({E6:78,E7:133,E8:248,F4:52,G2:14})[hit[1]+k];
   if(!dim){nonabelian=null;break}
   nonabelian+=k*mult;V+=dim*mult;
  }
  if(r.degree===1 && r.smooth && nonabelian!==null && r.h===r.rays-3+r.rank+nonabelian+2){
   T=r.rays-3;vector=V;H=273+V-29*T;
  }
 }
 return {section:r.degree===undefined?null:r.degree===1,multisection_index:r.degree??null,
  obstruction:['none','dual_edge','singular_base','both'][r.reason]??null,
  base_surface:name,self_intersections:self,nonabelian_rank:nonabelian,
  T_standard:T,V_standard:vector,H_gravitational:H};
}
function minor(a,i,j){
 return a.filter((_,k)=>k!==i).map(r=>r.filter((_,k)=>k!==j));
}
function determinant(a){
 if(a.length===1)return BigInt(a[0][0]);
 return a[0].reduce((t,v,j)=>t+(j%2?-1n:1n)*BigInt(v)*determinant(minor(a,0,j)),0n);
}
function gcd(a,b){return b?gcd(b,a%b):(a<0n?-a:a)}
function pairData(r,b){
 const k=pairCode(r,b),a=[...r.matrix,...b.matrix],dim=determinant(a)===0n?1:0;
 let h=0n;
 if(dim)for(let i=0;i<4;i++)for(let j=0;j<4;j++)h=gcd(h,determinant(minor(a,i,j)));
 const width=(r.pair?.[b.q]||0)>>3,dirs=shared([r,b]);
 return {common_CY:k<4,full_FRST:k<2,reduced_FRST:k===0,kernel_intersection_dimension:dim,
  h_ij:h?Number(h):null,shared_K3:dirs,polar_width:width||null,
  K3_intersection:width&&dirs.length&&h?Number(h*BigInt(width)):null,
  ruling_divisors:k<4?dirs.map(w=>({w,Q_i:ruling(r,w),Q_j:ruling(b,w)})):[],
  paper_lifts:polyID(r)==='P13_K4658'&&[r.q,b.q].sort().join(',')==='3,5'?paperLifts:null};
}

// Pull back the toric point 0 under the base ruling specified by w.
// Coefficients follow the stored cyclic order of the base rays.
function ruling(r,w){
 for(const [x,y] of r.fan){
  const image=r.matrix[0].map((a,j)=>y*a-x*r.matrix[1][j]);
  if(sigKey(image)===sigKey(w))return r.fan.map(([a,b])=>Math.max(0,y*a-x*b));
 }
 return null;
}
const paperLifts={
 factors:['D4','B3','A1(H)','A1(I)'],levels:[1,1,1,1],abelian_level:'3/2',
 basis:'[Z_i,Q_i] with Z_i the D4 section and Q_i the ruling fiber',
 q3:{self_Z:-2,anomaly_coefficients:[[1,0],[1,2],[1,4],[1,4]]},
 q5:{self_Z:0,anomaly_coefficients:[[1,0],[1,0],[1,4],[1,2]]}
};
const fastPairs=a=>Object.keys(a).every(k=>['h','f','flat','smooth','section','degree','reason','space','other','both','k3','elliptic'].includes(k));
