'use strict';
// Construct a new witness for ONE projection from public data, on demand.
// All indices refer to the returned reduced points. The origin has height 0
// and is implicit in each 4-simplex. The scan may have used different lifts.
function reconstruct({vertices,matrix,fan}){
 const end=Date.now()+8000;
 const sizeError='This example exceeds the in-browser reconstruction limit.';
 const noLift='No complete compatible lift was reconstructed in this run.';
 const stop=message=>{throw Error(message)};
 const checkTime=()=>{if(Date.now()>end)stop(sizeError)};
 const vectors=(a,n,b)=>Array.isArray(a)&&a.every(x=>Array.isArray(x)&&x.length===n&&
  x.every(j=>Number.isSafeInteger(j)&&Math.abs(j)<=b));
 if(!vectors(vertices,4,1024)||vertices.length>48||!vectors(matrix,4,32767)||matrix.length!==2||
    !vectors(fan,2,32767)||fan.length>512)stop(sizeError);
 if(vertices.length<5||fan.length<3)stop(noLift);

 // With these input bounds the following integer dot products, minors,
 // determinants and signed distances to facets are all below 2^53.
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
 const det2=(a,b)=>a[0]*b[1]-a[1]*b[0];
 const det3=(a,b,c,i,j,k)=>a[i]*(b[j]*c[k]-b[k]*c[j])-
  a[j]*(b[i]*c[k]-b[k]*c[i])+a[k]*(b[i]*c[j]-b[j]*c[i]);
 const cross=(a,b,c)=>[det3(a,b,c,1,2,3),-det3(a,b,c,0,2,3),
                        det3(a,b,c,0,1,3),-det3(a,b,c,0,1,2)];
 const basis=(a,b,c,d,first)=>[first,cross(a,d,c),cross(a,b,d),cross(a,c,b)];
 function quadruples(ids,visit){
  const n=ids.length;
  for(let a=0;a<n-3;a++)for(let b=a+1;b<n-2;b++){
   checkTime();
   for(let c=b+1;c<n-1;c++)for(let d=c+1;d<n;d++)visit(ids[a],ids[b],ids[c],ids[d]);
  }
 }
 // Extract all supporting facet equations m.x = 1. The vertices belong
 // to a reflexive polytope, so the outward normals in this convention
 // are integral. A reduced point lies on at least two of these facets.
 const normals=new Map();
 quadruples(vertices.map((_,i)=>i),(i,j,k,l)=>{
  const a=vertices[i],b=vertices[j],c=vertices[k],d=vertices[l];
  const first=cross(b,c,d),det=dot(a,first);
  if(!det)return;
  const A=basis(a,b,c,d,first);
  const m=A[0].map((x,i)=>x+A[1][i]+A[2][i]+A[3][i]);
  if(vertices.some(p=>det>0?dot(m,p)>det:dot(m,p)<det))return;
  if(m.some(x=>x%det))stop(noLift);
  const normal=m.map(x=>x/det);
  normals.set(normal.join(','),normal);
 });
 const facets=[...normals.values()];
 if(facets.length<5)stop(noLift);
 const lo=[],hi=[];
 let visits=facets.length;
 for(let i=0;i<4;i++){
  lo[i]=Math.min(...vertices.map(p=>p[i]));
  hi[i]=Math.max(...vertices.map(p=>p[i]));
  visits*=hi[i]-lo[i]+1;
 }
 if(visits>40000000)stop(sizeError);
 const points=[],incidence=facets.map(()=>[]);
 for(let a=lo[0];a<=hi[0];a++)for(let b=lo[1];b<=hi[1];b++){
  checkTime();
  for(let c=lo[2];c<=hi[2];c++)for(let d=lo[3];d<=hi[3];d++){
   const p=[a,b,c,d],faces=[];
   for(let i=0;i<facets.length;i++){
    const h=dot(facets[i],p);
    if(h>1){faces.length=0;break}
    if(h===1)faces.push(i);
   }
   if(faces.length<2)continue;
   if(points.length>=160)stop(sizeError);
   for(const i of faces)incidence[i].push(points.length);
   points.push(p);
  }
 }
 if(points.length<5)stop(noLift);

 // A strictly convex support function on the two-dimensional fan.
 // Start with unit weights. Add positive multiples of two consecutive
 // rays to balance the sum. Rotate the weighted rays to obtain the
 // edges of a closed polygon, then use its support function.
 const proj=points.map(p=>matrix.map(r=>dot(r,p)));
 const next=i=>fan[(i+1)%fan.length];
 const balance=fan.reduce((s,[u,v])=>[s[0]-u,s[1]-v],[0,0]);
 const inside=(q,i)=>det2(fan[i],q)>=0&&det2(q,next(i))>=0;
 if(fan.some((r,i)=>det2(r,next(i))<=0)||
    fan.filter((r,i)=>r[1]<=0&&next(i)[1]>0).length!==1)stop(noLift);
 const sector=fan.findIndex((r,i)=>inside(balance,i));
 if(sector<0)stop(noLift);
 const weight=fan.map(()=>BigInt(det2(fan[sector],next(sector))));
 weight[sector]+=BigInt(det2(balance,next(sector)));
 weight[(sector+1)%fan.length]+=BigInt(det2(fan[sector],balance));
 let x=0n,y=0n;
 const polygon=fan.map(([u,v],i)=>{
  x-=BigInt(v)*weight[i];y+=BigInt(u)*weight[i];return [x,y];
 });
 if(x||y)stop(noLift);
 const phi=proj.map(([u,v])=>polygon.reduce((z,[a,b])=>{
  const value=a*BigInt(u)+b*BigInt(v);
  return value>z?value:z;
 },0n));

 // Enumerate only sets of four points in one facet whose images lie in
 // one target cone. Their strictly lower faces for a perturbed quadratic
 // lift are candidates. On each such cell, both the facet term and the
 // pullback of the polygon support function are linear.
 let combinations=0;
 const cells=[],keys=new Set();
 for(const face of incidence){
  for(let i=0;i<fan.length;i++){
   const ids=face.filter(k=>inside(proj[k],i)),n=ids.length;
   if(n<4||keys.has(ids.join(',')))continue;
   keys.add(ids.join(','));
   combinations+=n*(n-1)*(n-2)*(n-3)/24;
   if(combinations>2000000)stop(sizeError);
   cells.push(ids);
  }
 }
 const bigPoints=points.map(p=>p.map(BigInt));
 const M=BigInt(Math.max(...lo.map(Math.abs),...hi.map(Math.abs)));
 const bound=120n*M**4n;
 function supportingForm(C,ids,h){
  return [0,1,2,3].map(i=>C[0][i]*h[ids[0]]+C[1][i]*h[ids[1]]+
      C[2][i]*h[ids[2]]+C[3][i]*h[ids[3]]);
 }
 function trial(seed){
  const small=points.map(p=>{
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return dot(p,p)*65536+(seed>>>16);
  });
  const top=BigInt(Math.max(...small));
  // At most five determinant terms enter a lower-face test.
  const safe=bound*top<9007199254740991n;
  const local=safe?small:small.map(BigInt),coords=safe?points:bigPoints;
  const cones=[],used=new Set(),seen=new Set(),wallCount=new Map();
  let volume=0;
  for(const cell of cells)quadruples(cell,(i,j,k,l)=>{
   const a=points[i],b=points[j],c=points[k],d=points[l];
   const first=cross(b,c,d),det=dot(a,first);
   if(!det)return;
   const ids=[i,j,k,l],cof=basis(a,b,c,d,first);
   const D=safe?det:BigInt(det);
   const m=supportingForm(safe?cof:cof.map(r=>r.map(BigInt)),ids,local);
   for(const u of cell){
    if(i===u||j===u||k===u||l===u)continue;
    const diff=D*local[u]-dot(m,coords[u]);
    if(det>0?diff<=0:diff>=0)return;
   }
   if(seen.has(ids.join(',')))return;
   seen.add(ids.join(','));
   cones.push(ids);
   volume+=Math.abs(det);
   if(!Number.isSafeInteger(volume))stop(sizeError);
   for(const u of ids){
    used.add(u);
    const wall=ids.filter(v=>v!==u).join(',');
    wallCount.set(wall,1+(wallCount.get(wall)||0));
   }
  });

  // Verify the witness independently of how the candidate cells were
  // found. The apex is the origin. Every nonzero point must occur, and
  // every wall through the apex must be paired. Once strict lower support
  // is verified, the cones meet face to face. With all walls paired their
  // union covers R^4; the opposite faces lie on the polytope boundary.
  if(used.size!==points.length||[...wallCount.values()].some(n=>n!==2))return;
  const scale=1n+bound*top;
  const lift=phi.map((v,i)=>v*scale+BigInt(small[i]));
  const constant=1n+bound*lift.reduce((a,b)=>a>b?a:b);
  const h=lift.map(v=>v+constant);
  for(const ids of cones){
   checkTime();
   const [a,b,c,d]=ids.map(i=>bigPoints[i]),first=cross(b,c,d),det=dot(a,first);
   if(!det||!facets.some(f=>ids.every(i=>dot(f,points[i])===1))||
      !fan.some((r,j)=>ids.every(i=>inside(proj[i],j))))return;
   const m=supportingForm(basis(a,b,c,d,first),ids,h);
   for(let i=0;i<h.length;i++){
    const gap=det*h[i]-dot(m,bigPoints[i]);
    if(ids.includes(i)?gap!==0n:(det>0n?gap<=0n:gap>=0n))return;
   }
  }
  return {ok:true,points,heights:h.map(String),cones,volume,facets:facets.length};
 }
 for(const seed of [71,1837,9876543]){
  const witness=trial(seed);
  if(witness)return witness;
 }
 stop(noLift);
}
self.onmessage=({data})=>{
 try{self.postMessage(reconstruct(data))}
 catch(error){self.postMessage({ok:false,reason:error.message})}
};
