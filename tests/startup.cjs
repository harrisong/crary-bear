// Browser regression checks. See README.md for the optional Playwright setup.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GAME_URL || 'http://127.0.0.1:8080/';

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
    headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],
  });
  const results=[];
  async function scenario(name,check) {
    const context=await browser.newContext({viewport:{width:1280,height:900}});
    try {await check(await context.newPage());results.push(`PASS ${name}`);}
    finally {await context.close();}
  }
  const open=page=>page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
  async function ready(page) {
    await page.waitForFunction(()=>document.querySelector('#load-status').hidden&&!document.querySelector('#start').disabled,{timeout:45000});
    assert.equal(await page.locator('.fighter').count(),7);
    assert.equal(await page.locator('#map-select option').count(),5);
  }
  async function failed(page,pattern) {
    await page.waitForFunction(()=>!!document.querySelector('#load-status button'),{timeout:15000});
    assert.match(await page.locator('#load-status').innerText(),pattern);
    assert.equal(await page.locator('#start').isDisabled(),true);
  }
  try {
    await scenario('starts a playable match with every third-party request blocked',async page=>{
      const errors=[],requests=[],missing=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>requests.push(r.url()));
      page.on('response',r=>{if(r.status()>=400)missing.push(r.url());});
      await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
      await open(page);await ready(page);
      await page.selectOption('#quality','low');
      await page.selectOption('#map-select','hong-kong-mtr');
      await page.locator('.fighter').nth(5).click();
      await page.click('#select-p2');await page.locator('.fighter').nth(6).click();
      await page.click('#start');
      await page.waitForFunction(()=>document.querySelector('#wave-label').textContent.startsWith('WAVE 1'),{timeout:30000});
      assert.equal(await page.locator('#hud').isVisible(),true);
      assert.match(await page.locator('#player-huds').innerText(),/MALTESE/);
      assert.match(await page.locator('#player-huds').innerText(),/RETRIEVER/);
      assert.equal(requests.some(url=>url.includes('unpkg.com')),false);
      assert.ok(requests.some(url=>url.includes('/vendor/three-0.160.0/')));
      assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
    });
    await scenario('a stalled font host does not block startup',async page=>{
      await page.route('https://fonts.googleapis.com/**',()=>{});
      await open(page);await ready(page);
    });
    await scenario('a missing transitive module gives an error and reload recovers',async page=>{
      const dependency='**/vendor/**/shaders/OutputShader.js';
      await page.route(dependency,route=>route.abort());
      await open(page);await failed(page,/A game script could not load/);
      await page.unroute(dependency);
      await page.locator('#load-status button').click();await ready(page);
    });
    await scenario('unsupported browsers get an actionable message',async page=>{
      await page.addInitScript(()=>{HTMLScriptElement.supports=()=>false;});
      await open(page);await failed(page,/Update Chrome, Edge, Firefox or Safari/);
      assert.equal(await page.locator('.fighter').count(),0);
    });
    await scenario('WebGL initialization failure is distinguished from a download failure',async page=>{
      await page.addInitScript(()=>{
        const getContext=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:getContext.call(this,type,...args);};
      });
      await open(page);await failed(page,/Unable to start 3D graphics/);
    });
    await scenario('a stalled module times out visibly and can still finish loading',async page=>{
      await page.clock.install();
      let pending;
      await page.route('**/vendor/**/shaders/OutputShader.js',route=>{pending=route;});
      const requested=page.waitForRequest('**/vendor/**/shaders/OutputShader.js');
      await open(page);await requested;
      await page.clock.fastForward(31000);
      await failed(page,/taking too long to load/);
      await pending.continue();await ready(page);
    });
    console.log(results.join('\n'));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
