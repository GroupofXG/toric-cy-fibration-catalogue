'use strict';
// Public, idempotent reads only. Leave checksum failures to the caller.
async function catalogueFetch(url,options={}){
 const transient=[408,425,429,500,502,503,504];
 for(let attempt=0;attempt<3;attempt++){
  let wait=500*3**attempt;
  try{
   const reply=await fetch(url,attempt?{...options,cache:'reload'}:options);
   if(attempt===2||!transient.includes(reply.status))return reply;
   const retry=reply.headers.get('Retry-After');
   if(retry){
    const delay=/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now();
    if(delay>30000)return reply;
    if(Number.isFinite(delay))wait=Math.max(delay,wait);
   }
   if(reply.body)await reply.body.cancel();
  }catch(e){
   if(e.name==='AbortError'||attempt===2)throw e;
  }
  await new Promise(resolve=>setTimeout(resolve,wait+Math.random()*200));
 }
}
