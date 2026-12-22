'use strict';
// Positional schema shared with tools/catalogue.py. Dots denote unavailable fields.
const fields = 'h slot j q f sec flat rays winds masks rank torsion degree algebra t v hy'.split(' ');
const samples = [
 // Deliberately invented UI fixtures. These identifiers have no catalogue meaning.
 '7 1 52 0 8 1 1 4 0/0/0/1 5,7 1 0 1 A1^2 1 7 251',
 '7 1 52 1 4 0 1 5 0/0/1/0 7 0 0 2 A2 2 8 223',
 '7 1 52 2 10 1 1 4 0/0/0/1 5,7 0 0 1 D4 1 28 272',
 '7 2 28 0 2 0 1 4 0/0/1/0 9 1 0 2 A1 1 4 248',
 '7 2 28 3 4 0 0 5 0/0/1/0,0/1/0/0 9 0 0 2 . . . .',
 '9 3 41 1 15 1 1 6 0/0/1/0,0/1/0/0 6 1 2 1 A1^3 3 10 196',
 '9 3 41 2 16 1 1 6 0/1/0/0,0/0/0/1 6 0 3 1 A2^2 3 16 202',
 '9 4 17 0 1 0 0 3 . . 0 0 3 . . . .',
 '11 5 29 0 10 1 1 5 1/0/0/0 3,11 0 0 1 E7 2 133 348',
 '11 5 29 1 3 1 1 6 1/0/0/0,0/0/1/0 3 2 0 1 A1^4 3 14 200',
 '11 5 29 4 8 1 0 8 1/0/0/0 11 1 0 1 . . . .',
 '11 6 35 0 5 1 1 4 0/0/1/0 . 2 0 1 A1^6 1 20 264',
 '13 7 27 0 6 1 1 4 0/0/0/1 5 1 0 1 E8+A1 1 252 496',
 '13 7 27 2 9 1 1 5 0/0/0/1,0/1/0/0 5 2 0 1 D6 2 68 283',
 '13 8 67 2 12 1 1 7 0/0/1/0 . 2 0 1 A1^4 4 14 171',
 '15 9 23 0 11 1 0 8 0/1/0/0 3 1 0 1 . . . .',
 '15 9 23 1 7 1 1 6 0/0/0/1 3 3 0 1 A2^3 3 27 213',
 '17 10 33 0 13 1 1 9 0/0/1/0 . 0 2 1 D8 6 120 219',
 '19 11 31 0 14 1 1 7 0/1/0/0 . 1 0 1 E6+D4 4 107 264'
].map(s=>s.split(' ').join('\t'));
const demo = !self.CATALOGUE_MANIFEST;
const polyID = r=>demo?'EX'+String(r.slot).padStart(2,'0'):'P'+r.h+'_K'+r.slot;
const rowID = r=>polyID(r)+'_q'+r.q;
const list = s=>s==='.'?[]:s.split(',');
const bits = s=>{
 let n=BigInt('0x'+s), out=[];
 for(let q=0;n;q++,n>>=1n) if(n&1n)out.push(q);
 return out;
};
function parseRow(line){
 const p=line.split('\t'),r={};
 if(p.length!==fields.length)throw Error('Unexpected shard layout.');
 for(let i=0;i<fields.length;i++){
  const k=fields[i],v=p[i];
  r[k]=[8,9,11,13].includes(i)?v:v==='.'?null:Number(v);
 }
 return r;
}
function match(r,a){
 for(const k of ['h','j','f','flat','sec','rays','rank','degree','t','v','hy'])
  if(a[k]!==undefined && (r[k]===null||r[k]!==Number(a[k])))return false;
 if(a.tor && (r.torsion==='.'||Number(r.torsion!=='0')!==+a.tor))return false;
 if(a.nk && list(r.winds).length<+a.nk)return false;
 if(a.size && !list(r.masks).some(m=>bits(m).length>=+a.size))return false;
 if(a.g && !r.algebra.split('+').some(t=>t.split('^')[0]===a.g.toUpperCase()))return false;
 return true;
}
function* matches(group,mode,a){
 const seen=new Set();
 for(const r of group){
  if(!match(r,a))continue;
  if(mode!=='pairs'){yield {r};continue}
  if(r.masks==='.')continue;
  for(const b of group){
   if(r.q===b.q || (a.other && +a.other!==b.f) || (a.both && +a.both!==b.flat))continue;
   const key=[Math.min(r.q,b.q),Math.max(r.q,b.q)].join('-');
   if(seen.has(key))continue;
   const phases=list(r.masks).filter(m=>list(b.masks).includes(m)&&(!a.size||bits(m).length>=+a.size));
   if(!phases.length)continue;
   const winds=list(r.winds).filter(w=>list(b.winds).includes(w));
   if(a.k3 && +a.k3!==Number(winds.length>0))continue;
   seen.add(key);yield {r,b,phases,winds};
  }
 }
}
