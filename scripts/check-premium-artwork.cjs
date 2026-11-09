const {chromium}=require('C:/Users/Labib/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  let checked=0;
  for(const theme of ['light','dark'])for(const width of [1366,390]){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
    await context.addInitScript(theme=>localStorage.setItem('prism-theme',theme),theme);
    const page=await context.newPage(),errors=[];let projects=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/api/**',async route=>{
      const request=route.request(),path=new URL(request.url()).pathname,body=request.postDataJSON();let data={};
      if(path.endsWith('/auth/me'))data={user:null};
      if(path.endsWith('/providers'))data={providers:[{id:'test',label:'Test model',configured:true}]};
      if(path.endsWith('/conversations'))data={conversations:[]};
      if(path.endsWith('/documents'))data={documents:[]};
      if(path.endsWith('/library'))data={items:[]};
      if(path.endsWith('/projects')){if(request.method()==='POST'){const project={_id:'test-project',name:body.name,items:[]};projects.push(project);data={project};}else data={projects};}
      await route.fulfill({json:data});
    });
    for(const route of ['projects','library','images','slides','websites']){
      await page.goto('http://localhost:4181/chat?visual='+route+'#'+route);
      await page.locator('#main[data-page='+route+']').waitFor();
      const art=page.locator('.premium-illustration:visible').first();await art.waitFor();
      await art.scrollIntoViewIfNeeded();
      await art.evaluate(img=>img.decode());
      assert(await art.evaluate(img=>img.complete&&img.naturalWidth===640),'Artwork failed: '+route);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Overflow: '+route+' '+width);
      assert.equal(await art.getAttribute('alt'),'');
      assert.equal(await art.evaluate(img=>getComputedStyle(img).animationName),'none');
      if(route==='projects'){
        await page.screenshot({path:'output/premium-projects-'+theme+'-'+width+'.png',fullPage:true});
        await page.getByRole('button',{name:'Start a project',exact:true}).click();
        assert(await page.locator('#project-name').evaluate(input=>document.activeElement===input));
        await page.locator('#project-name').fill('Design collection');await page.getByRole('button',{name:'Create project',exact:true}).click();
        await page.getByRole('button',{name:/Design collection/}).waitFor();
      }
      if(route==='images'&&width===1366)await page.screenshot({path:'output/premium-creative-'+theme+'.png',fullPage:true});
      checked++;
    }
    assert.deepEqual(errors,[]);await context.close();
  }
  console.log('PASS '+checked+' light/dark desktop/mobile views: artwork loading, no overflow, reduced motion, project creation and empty-state actions');
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
