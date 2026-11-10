const {chromium}=require('C:/Users/Labib/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const p=await browser.newPage({viewport:{width:1366,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;let data={};
  if(path.endsWith('/providers'))data={providers:[{id:'a',label:'Model Alpha',configured:true},{id:'b',label:'Model Beta',configured:true}]};
  if(path.endsWith('/auth/me'))data={user:null};
  if(path.endsWith('/conversations'))data={conversations:[]};
  if(path.endsWith('/documents'))data={documents:[{_id:'doc1',name:'Test.txt',preview:'A safe source excerpt.',indexMode:'keyword'}]};
  if(path.endsWith('/compare')){const provider=route.request().postDataJSON().providers[0];await new Promise(r=>setTimeout(r,provider==='a'?100:1400));data={results:[{selection:provider,provider,model:provider,ok:true,text:provider==='a'?'Alpha answer':'Beta answer'}]};}
  if(path.endsWith('/chat/stream')){await new Promise(r=>setTimeout(r,4000));await route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify({type:'delta',text:'Streamed answer'})+'\n'+JSON.stringify({type:'done',answer:{text:'Streamed answer',provider:'a',conversationId:'chat1',saved:true}})+'\n'});return;}
  await route.fulfill({json:data});
 });
 await p.goto('http://localhost:4181/chat');await p.locator('.chat-workbench[data-ready=true]').waitFor();
 await p.locator('#prompt').fill('Test streaming');await p.locator('#send').click();await p.getByRole('button',{name:'Stop generating',exact:true}).waitFor();await p.locator('.bubble.assistant').filter({hasText:'Streamed answer'}).waitFor();await p.getByRole('button',{name:'Send message',exact:true}).waitFor();
 await p.locator('#new').click();assert.equal(await p.locator('.bubble').count(),0);
 await p.locator('#prompt').fill('Cancel this request');await p.locator('#send').click();await p.waitForTimeout(300);await p.getByRole('button',{name:'Stop generating',exact:true}).click(); await p.waitForTimeout(4300);assert.equal(await p.locator('.bubble').count(),0);assert.equal(await p.locator('#prompt').inputValue(),'Cancel this request');
 await p.locator('.task-button[data-mode=compare]').click();await p.locator('.compare-dialog[open]').waitFor();await p.keyboard.press('Tab');assert(await p.locator('.compare-dialog').evaluate(n=>n.contains(document.activeElement)));
 await p.getByRole('button',{name:'Use selected models',exact:true}).click();await p.locator('#prompt').fill('Compare');await p.locator('#send').click();await p.locator('.comparison-card').first().waitFor();assert.equal(await p.locator('.comparison-card').count(),1);await p.waitForTimeout(1500);assert.equal(await p.locator('.comparison-card').count(),2);
 await p.locator('#new').click();assert.equal(await p.locator('.comparison-card').count(),0);
 for(const width of [1366,768,390]){await p.setViewportSize({width,height:900});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);const send=await p.locator('#send').boundingBox();assert(send.y+send.height<=900);}
 assert.deepEqual(errors,[]);console.log('PASS streamed UI, Stop, stale response rejection, new-chat reset, progressive comparison, dialog keyboard focus, three viewport sizes');await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
