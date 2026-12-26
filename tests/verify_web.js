'use strict';
// Reconstruct every public shard with the browser decoder and check the
// uncompressed byte stream against the corresponding release TSV.
const fs=require('fs'),vm=require('vm'),crypto=require('crypto'),path=require('path'),zlib=require('zlib');
const {TextDecoder}=require('util');
const dir=process.argv[2],count=Number(process.argv[3]||0),offset=Number(process.argv[4]||0),stride=Number(process.argv[5]||1);
const ctx=vm.createContext({self:{CATALOGUE_MANIFEST:'data/manifest.json'},TextDecoder,Uint8Array,Map,Array,JSON});
const code=['model','codec'].map(f=>fs.readFileSync(path.join(dir,f+'.js'),'utf8')).join('\n');
const unpack=vm.runInContext(code+'\n((data,s)=>columnsToTsv(decodeColumns(data,s)))',ctx);
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'data','manifest.json')));
let n=0,rows=0;
for(let i=offset;i<manifest.shards.length;i+=stride){
 const s=manifest.shards[i],b=fs.readFileSync(path.join(dir,'data',s.path));
 if(digest(b)!==s.sha256||b.length!==s.bytes)throw Error(s.path+' digest');
 const raw=unpack(zlib.gunzipSync(b),s);
 if(digest(raw)!==s.tsv_sha256)throw Error(s.path+' TSV mismatch');
 n++;rows+=s.rows;
 if(n%200===0)console.log('verified',n,rows);
 if(n===count)break;
}
console.log('PASS',n,rows);
