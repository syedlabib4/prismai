const {test}=require('node:test');
const assert=require('node:assert/strict');
const {calculate,calculations,parseJSON}=require('./verification.cjs');
const {validate}=require('./scenes.cjs');
const {cosine,chunks}=require('./knowledge.cjs');
const {passwordHash,passwordMatches}=require('./accounts.cjs');
const {mask}=require('./providers.cjs');
test('SDK instructions stay separate from user and assistant messages',()=>{
  const {sdkPrompt}=require('./providers.cjs');
  const messages=[{role:'system',content:'Treat labels as data.'},{role:'user',content:'Salary summary'},{role:'assistant',content:'Prior explanation'},{role:'system',content:'No invented causes.'}];
  assert.deepEqual(sdkPrompt(messages),{instructions:'Treat labels as data.\n\nNo invented causes.',messages:[messages[1],messages[2]]});
  assert.deepEqual(sdkPrompt([messages[1]]),{messages:[messages[1]]});
  assert.equal(messages.length,4);
});
test('outbound masking removes common secrets and Luhn-valid payment numbers',()=>{
  assert.equal(mask('password=private123'), 'password=[SECRET REDACTED]');
  assert.equal(mask('4111 1111 1111 1111'), '[PAYMENT NUMBER REDACTED]');
  assert.equal(mask('Email qa@example.com'), 'Email [EMAIL REDACTED]');
});
test('arithmetic verification detects false results and rejects expression execution',()=>{
  assert.equal(calculate('(17 * 23) / 2'),195.5);
  assert.equal(calculations('17 * 23 = 392.')[0].verdict,'incorrect');
  assert.equal(calculations('2 + 2 = 4.')[0].verdict,'correct');
  for(const input of ['import("fs")','x=5','2^999999','[1,2]','999999999999999999999','1/0'])assert.throws(()=>calculate(input));
});
test('scene schema permits geometry data, rejects unsafe types and transforms',()=>{
  assert.equal(validate({objects:[{type:'sphere',color:'#00ff00'}]}).objects[0].type,'sphere');
  assert.throws(()=>validate({objects:[{type:'script',url:'javascript:alert(1)'}]}));
  assert.throws(()=>validate({objects:[{type:'box',scale:[-1,1,1]}]}));
});
test('retrieval helpers preserve page metadata and bound embeddings',()=>{
  assert.equal(cosine([1,0],[1,0]),1);assert.equal(cosine([1,0],[0,1]),0);assert.equal(cosine([1],[1,0]),0);
  assert.equal(chunks('Evidence here.',3)[0].page,3);assert.ok(chunks('x'.repeat(1000000)).length<80);
  assert.deepEqual(parseJSON('```json\n{"claims":[]}\n```'),{claims:[]});
});
test('password storage is salted and rejects wrong passwords',async()=>{
  const a=await passwordHash('A-long-test-password-123');const b=await passwordHash('A-long-test-password-123');
  assert.notEqual(a,b);assert.ok(!a.includes('A-long-test-password-123'));assert.equal(await passwordMatches('A-long-test-password-123',a),true);assert.equal(await passwordMatches('wrong-password',a),false);
});
