const {test}=require('node:test'),assert=require('node:assert/strict'),{handle}=require('./environments.cjs');
test('gateway configuration stays server-side and responses validate desktop origin',async()=>{
 const oldFetch=global.fetch,oldURL=process.env.OS_GATEWAY_URL,oldToken=process.env.OS_GATEWAY_TOKEN;
 const fail=(status,message)=>{throw Object.assign(Error(message),{status})},limit=async()=>{},db={collection:()=>({insertOne:async()=>{}})};
 try{
  delete process.env.OS_GATEWAY_URL;delete process.env.OS_GATEWAY_TOKEN;
  assert.deepEqual(await handle({method:'GET'},db,'owner',null,fail,limit),{configured:false,online:false,templates:[]});
  process.env.OS_GATEWAY_URL='https://gateway.example';process.env.OS_GATEWAY_TOKEN='test-token-server-only';
  global.fetch=async(url,opts)=>{assert.equal(opts.headers.Authorization,'Bearer test-token-server-only');return Response.json({templates:['ubuntu','unexpected'],capacity:2,active:0})};
  assert.deepEqual(await handle({method:'GET'},db,'owner',null,fail,limit),{configured:true,online:true,templates:['ubuntu'],capacity:2,active:0});
  global.fetch=async()=>Response.json({url:'https://other.example/desktop',expiresAt:new Date().toISOString()});
  await assert.rejects(handle({method:'POST'},db,'owner',{template:'ubuntu'},fail,limit),/unexpected desktop origin/);
  global.fetch=async()=>Response.json({error:'private detail'},{status:429});
  await assert.rejects(handle({method:'POST'},db,'owner',{template:'ubuntu'},fail,limit),/Both desktop slots/);
  global.fetch=async()=>{throw Error('network failure')};
  assert.deepEqual(await handle({method:'GET'},db,'owner',null,fail,limit),{configured:true,online:false,templates:[]});
 }finally{global.fetch=oldFetch;if(oldURL===undefined)delete process.env.OS_GATEWAY_URL;else process.env.OS_GATEWAY_URL=oldURL;if(oldToken===undefined)delete process.env.OS_GATEWAY_TOKEN;else process.env.OS_GATEWAY_TOKEN=oldToken}
});
