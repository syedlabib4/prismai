const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PRISM_TEST_URL||'https://prismai-studio.vercel.app';
(async()=>{const checks=[];const get=path=>fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(30000)});
for(const path of ['/api/documents','/api/conversations','/api/audit','/api/scenes','/api/research']){const response=await get(path);assert.equal(response.status,401);checks.push({check:'Unauthenticated '+path,status:'pass'});}
const forged=await fetch(base+'/api/documents',{headers:{Cookie:'prism_session='+'a'.repeat(64)}});assert.equal(forged.status,401);checks.push({check:'Forged session rejected',status:'pass'});
const cross=await fetch(base+'/api/session',{method:'POST',headers:{Origin:'https://attacker.invalid','Content-Type':'application/json'},body:'{}'});assert.equal(cross.status,403);checks.push({check:'Cross-origin write rejected',status:'pass'});
const created=await fetch(base+'/api/session',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:'{}'});assert.ok(created.ok);const cookie=created.headers.get('set-cookie');assert.match(cookie,/HttpOnly/i);assert.match(cookie,/SameSite=Strict/i);if(base.startsWith('https:'))assert.match(cookie,/Secure/i);checks.push({check:'Private cookie attributes',status:'pass'});
const headers={Origin:base,'Content-Type':'application/json',Cookie:cookie.split(';')[0]};
const calculation=await fetch(base+'/api/calculate',{method:'POST',headers,body:JSON.stringify({expression:'import("fs")'})});assert.equal(calculation.status,400);checks.push({check:'Executable expression rejected',status:'pass'});
const malformed=await fetch(base+'/api/scene/generate',{method:'POST',headers,body:JSON.stringify({prompt:{injected:true}})});assert.equal(malformed.status,400);checks.push({check:'Malformed scene prompt rejected',status:'pass'});
await fetch(base+'/api/auth/logout',{method:'POST',headers,body:'{}'});
const report={at:new Date().toISOString(),base,checks,limitations:'Targeted functional security checks, not penetration testing. Does not establish resistance to all abuse, prompt injection, contextual PII leakage, or OS escape.'};fs.mkdirSync('output',{recursive:true});fs.writeFileSync('output/security-checks.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));})().catch(e=>{console.error(e.message);process.exitCode=1});
