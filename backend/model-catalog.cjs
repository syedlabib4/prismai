let cache, pending;
async function discover(base) {
  if(cache&&Date.now()-cache.at<300000)return cache.items;
  if(pending)return pending;
  pending=(async()=>{
    const defaults=Object.entries(base).map(([id,d])=>({id,provider:id,label:d.label,model:process.env[id.toUpperCase()+'_MODEL']||d.model,configured:Boolean(process.env[d.key]&&(id!=='cloudflare'||process.env.CLOUDFLARE_ACCOUNT_ID)),pricing:null}));
    const tasks=[
      ['groq','https://api.groq.com/openai/v1/models',process.env.GROQ_API_KEY],
      ['openrouter','https://openrouter.ai/api/v1/models',process.env.OPENROUTER_API_KEY],
      ['cloudflare',`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/models/search`,process.env.CLOUDFLARE_API_TOKEN]
    ];
    const lists=await Promise.all(tasks.map(async([provider,url,key])=>{
      if(!key)return [];
      try{const response=await fetch(url,{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(6000)});if(!response.ok)return [];const data=await response.json();
        let items=provider==='cloudflare'?(data.result||[]).filter(m=>m.task?.name==='Text Generation').map(m=>({id:m.name})):data.data||[];
        items=items.filter(m=>typeof m.id==='string'&&m.active!==false&&!/guard|safety|whisper|audio|tts|orpheus|embedding|image|vision|compound|lora/i.test(m.id));
        if(provider==='openrouter')items=items.filter(m=>m.id.endsWith(':free')||m.id==='openrouter/free').filter(m=>!m.architecture?.input_modalities||m.architecture.input_modalities.includes('text'));
        return items.slice(0,provider==='openrouter'?12:provider==='cloudflare'?7:5).map(m=>({id:provider+'::'+m.id,provider,label:provider+' · '+m.id.replace(/^@cf\//,'').split('/').at(-1),model:m.id,configured:true,pricing:m.pricing&&Number.isFinite(Number(m.pricing.prompt))&&Number.isFinite(Number(m.pricing.completion))?{input:Number(m.pricing.prompt),output:Number(m.pricing.completion)}:null}));
      }catch{return []}
    }));
    const seen=new Set(defaults.map(m=>m.provider+':'+m.model));const items=[...defaults];
    for(const list of lists)for(const m of list){const key=m.provider+':'+m.model;if(!seen.has(key)){seen.add(key);items.push(m)}}
    cache={at:Date.now(),items:items.slice(0,25)};return cache.items;
  })().finally(()=>pending=null);
  return pending;
}
async function record(result,usage,pricing) {
  try{const db=await require('./database.cjs').database();const input=usage?.inputTokens||0,output=usage?.outputTokens||0;const estimatedCostUSD=pricing?input*pricing.input+output*pricing.output:null;
    await db.collection('model_metrics').updateOne({_id:result.selection||result.provider},{$inc:{attempts:1,successes:result.ok?1:0,totalLatencyMs:result.latencyMs||0,inputTokens:input,outputTokens:output,...(estimatedCostUSD!==null?{estimatedCostUSD}: {})},$set:{provider:result.provider,model:result.model,updatedAt:new Date()}},{upsert:true});
    return estimatedCostUSD;
  }catch{return null}
}
async function rank(order,text,models=[]) {
  try{const db=await require('./database.cjs').database();const metrics=await db.collection('model_metrics').find({_id:{$in:order}}).toArray();const observed=new Map(metrics.map(m=>[m._id,m]));
    return order.map((id,i)=>{const m=observed.get(id),pricing=models.find(x=>x.id===id)?.pricing;
      const reliability=m?(m.successes+1)/(m.attempts+2):.5;
      const latency=m?1/(1+m.totalLatencyMs/Math.max(m.attempts,1)/3000):.4;
      const estimatedCost=pricing?Math.ceil(text.length/4)*pricing.input+500*pricing.output:null;
      const cost=estimatedCost===null?.4:1/(1+estimatedCost/.001);
      const taskPrior=(order.length-i)/order.length;
      return {id,score:.45*reliability+.25*latency+.2*cost+.1*taskPrior};
    }).sort((a,b)=>b.score-a.score).map(x=>x.id);
  }catch{return order}
}
module.exports={discover,record,rank};
