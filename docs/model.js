'use strict';
const demo=!self.CATALOGUE_MANIFEST;
const fields='h11 slot h21 q F flat n_rays smooth_base MW_rank torsion gauge_algebra k3_directions signatures_with_q empty_signature projection_matrix base_rays'.split(' ');
const keys='h slot j q f flat rays smooth rank torsion algebra winds sets empty matrix fan'.split(' ');
const polyID=r=>demo?'EX'+String(r.slot).padStart(2,'0'):'P'+r.h+'_K'+r.slot;
const rowID=r=>polyID(r)+'_q'+r.q;
const toJSON=r=>Object.fromEntries(fields.map((k,i)=>[k,r[keys[i]]]));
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
function match(r,a){
 for(const k of ['h','j','f','flat','smooth','rays','rank'])
  if(a[k]!==undefined && r[k]!==Number(a[k]))return false;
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
  if((a.h&&+a.h!==first.h)||(a.j&&+a.j!==first.j))return;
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
  if(!multi(r))continue;
  for(const b of group){
   if(r.q===b.q || (a.other && +a.other!==b.f) || (a.both && +a.both!==b.flat))continue;
   const key=[Math.min(r.q,b.q),Math.max(r.q,b.q)].join('-');
   if(seen.has(key))continue;
   const phases=r.sets.filter(qs=>qs.includes(b.q)&&(!a.size||qs.length>=+a.size));
   if(!phases.length)continue;
   const winds=shared([r,b]);
   if(a.k3 && +a.k3!==Number(winds.length>0))continue;
   seen.add(key);yield {r,b,phases,winds};
  }
 }
}
const fastCensus=a=>Object.keys(a).every(k=>['h','f','flat','smooth','solo'].includes(k));
function relevant(s,a,mode){
 if(a.h&&+a.h!==s.h)return false;
 if(!s.ix)return true;
 const [fs,ranks,torsion,mx,nk,lo,hi]=s.ix;
 if(a.rank!==undefined&&(+a.rank>6||!(ranks&(1<<+a.rank))))return false;
 if(a.tor&&!(torsion&(1<<['0','2','3','2,2'].indexOf(a.tor))))return false;
 if(a.rays&&(+a.rays<lo||+a.rays>hi))return false;
 if(a.nk&&+a.nk>nk)return false;
 const need=mode==='sets'?fiberList(a):[a.f,a.other].filter(Boolean);
 if(Math.max(mode==='pairs'?2:0,+a.length||0,+a.size||0,need.length)>mx)return false;
 return need.every(f=>fs&(1<<(f-1)));
}
