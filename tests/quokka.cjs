// Real WebGL checks for the replacement model and its game integration.
// NODE_PATH=/tmp/opencode/crary-browser/node_modules node tests/quokka.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GAME_URL||'http://127.0.0.1:8080/';
(async()=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],missing=[],requests=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    page.on('response',response=>{if(response.status()>=400)missing.push(response.url());});
    page.on('request',request=>requests.push(request.url()));
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    await page.goto(new URL('tests/quokka.html?paused',base).href,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.querySelector('#results').dataset.status,null,{timeout:45000});
    assert.equal(await page.locator('#results').getAttribute('data-status'),'passed',await page.locator('#results').innerText());
    // Force actual shader compilation and draw every pose at both densities.
    const render=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    for(const quality of ['high','low']){
      await page.selectOption('#quality',quality);
      for(const pose of ['idle','walk','light','heavy','special','dodge','hurt','down']){await page.selectOption('#pose',pose);await render();}
    }
    for(const view of ['front','three-quarter','side','back','face']){await page.selectOption('#view',view);await render();}
    console.log('PASS Quokka geometry, fur, all poses, view controls and both WebGL quality presets');
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#load-status').hidden&&!document.querySelector('#start').disabled,null,{timeout:45000});
    await page.selectOption('#quality','low');
    await page.locator('.fighter').nth(4).click();await page.click('#select-p2');await page.locator('.fighter').nth(4).click();
    await page.waitForFunction(()=>[...document.querySelectorAll('.fighter img')].every(img=>img.complete&&img.naturalWidth>0));
    // Switching quality updates the two existing menu rigs as well as new actors.
    await page.selectOption('#quality','high');await render();await page.selectOption('#quality','low');
    for(const map of ['street','hong-kong-airport','hong-kong-mtr','sacred-heart','ocean-park']){await page.selectOption('#map-select',map);await render();}
    await page.click('#start');
    await page.waitForFunction(()=>document.querySelector('#wave-label').textContent.startsWith('WAVE 1'),null,{timeout:30000});
    assert.equal((await page.locator('#player-huds').innerText()).match(/QUOKKA/g)?.length,2);
    for(const key of ['KeyD','KeyF','KeyG','Space','ArrowLeft','KeyJ','KeyK','ShiftRight']){await page.keyboard.down(key);await render();await page.keyboard.up(key);}
    await page.keyboard.press('Escape');await page.click('#quit');
    await page.locator('.fighter').nth(5).click();await page.locator('.fighter').nth(4).click();await render();
    assert.ok(requests.some(url=>url.includes('quokka-plush.png')));
    assert.equal(requests.some(url=>/quokka_(refined|painted)\.glb/.test(url)),false,'Old Quokka model was still requested');
    // Blocked optional fonts are expected; all local modules/assets must load.
    assert.deepEqual(missing,[]);assert.deepEqual(errors.filter(message=>!message.includes('net::ERR_FAILED')),[]);
    console.log('PASS two-Quokka co-op, all map previews, combat input, menu recreation, local portrait, no old model downloads');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
