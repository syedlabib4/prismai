async function handle(req,db,owner,input,fail,limit){
 const origin=process.env.OS_GATEWAY_URL,token=process.env.OS_GATEWAY_TOKEN,configured=Boolean(origin&&token);
 const request=async(path,body)=>fetch(new URL(path,origin),{method:body?'POST':'GET',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(body?60000:6000)});
 if(req.method==='GET'){
  if(!configured)return {configured:false,online:false,templates:[]};
  try{const r=await request('/status');if(!r.ok)throw Error('offline');const data=await r.json();return {configured:true,online:true,templates:(data.templates||[]).filter(t=>['ubuntu','alpine'].includes(t)),capacity:data.capacity,active:data.active}}catch{return {configured:true,online:false,templates:[]}}
 }
 if(req.method!=='POST')fail(405,'Unsupported environment action.');
 if(!['ubuntu','alpine'].includes(input?.template))fail(400,'Unsupported Linux template.');
 if(input.action&&input.action!=='stop')fail(400,'Unsupported environment action.');
 if(!configured||!origin.startsWith('https://'))fail(503,'The Linux host is not configured.');
 await limit(db,owner);
 try{const r=await request(input.action==='stop'?'/sessions/stop':'/sessions',{owner,template:input.template});if(!r.ok){const messages={409:'You already have an active session. Open it in the original tab, or end it before launching again.',429:'Both desktop slots are in use. Try again after a session ends.',503:'The desktop image is unavailable or could not start.'};fail([409,429,503].includes(r.status)?r.status:502,messages[r.status]||'The Linux gateway could not complete the request.')}const result=await r.json();if(input.action==='stop')return {ok:true};const url=new URL(result.url);if(url.origin!==new URL(origin).origin)fail(502,'Gateway returned an unexpected desktop origin.');await require('./accounts.cjs').audit(db,owner,'linux_session_requested',{template:input.template});return {url:url.href,expiresAt:result.expiresAt};}catch(e){if(e.status)throw e;fail(502,'The laptop Linux host is unavailable. Check Docker and the tunnel.');}
}
module.exports={handle};
