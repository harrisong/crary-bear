// Optional Playwright integration checks; see README.md for setup.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GAME_URL||'http://127.0.0.1:8080/';
const frames=(page,count=3)=>page.evaluate(n=>new Promise(resolve=>{function frame(){if(--n<=0)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);}),count);
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const errors=[],missing=[];
  async function prepare(page){
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::ERR_FAILED'))errors.push(m.text());});
    page.on('response',response=>{if(response.status()>=400)missing.push(response.url());});
    // Test-only access to inspect real GPU rigs and refill energy between moves.
    // Commands themselves still enter through keyboard, pointer or gamepad events.
    await page.route('**/street.js?*',async route=>{const response=await route.fetch();await route.fulfill({response,body:await response.text()+'\nwindow.__techniqueTest={get run(){return run;},get actors(){return actors;},Vector3:THREE.Vector3};'});});
    await page.route('https://fonts.googleapis.com/**',route=>route.abort());
    await page.addInitScript(()=>{window.__testPads=[];Object.defineProperty(navigator,'getGamepads',{value:()=>window.__testPads});});
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#load-status').hidden&&!document.querySelector('#start').disabled,null,{timeout:45000});
    await page.selectOption('#quality','low');
  }
  async function refill(page){await page.evaluate(()=>{const run=window.__techniqueTest.run;run.delay=999;run.projectiles=[];for(const p of run.players){p.sp=100;p.hp=p.def.hp;p.invuln=999;p.attack=null;p.buffer=null;p.dodge=0;p.techniqueCooldowns={};p.techniqueNotice=null;p.x=p.index?4:0;p.z=0;p.facing=p.index?-1:1;}run.resetInputs();});}
  try {
    if(process.env.TECHNIQUE_TEST_SCOPE!=='mobile'){
    const page=await browser.newPage({viewport:{width:1360,height:1000}});await prepare(page);
    const catalog=await page.evaluate(async()=>{const {FIGHTERS}=await import('./combat.mjs?v=secret-combos-1');const {techniquesFor}=await import('./techniques.mjs');return FIGHTERS.map(f=>({id:f.id,moves:techniquesFor(f.id)}));});
    for(let i=0;i<catalog.length;i++){
      const fighter=catalog[i];await page.click('#select-p1');await page.locator('.fighter').nth(i).click();
      await page.click('#fighter-moves');assert.equal(await page.locator('.secret-move').count(),4);assert.equal(await page.locator('#combo-fighter').inputValue(),fighter.id);await page.click('#close-help');
      await page.click('#start');
      await page.waitForFunction(()=>window.__techniqueTest.actors.get('p0')?.loaded,null,{timeout:45000});
      for(const move of fighter.moves){
        await refill(page);
        const keys={forward:['KeyE','KeyD','KeyF'],rising:['KeyE','KeyW','KeyF'],area:['KeyE','KeyS','KeyG'],defense:['KeyE','KeyA','KeyG']}[move.slot];
        for(const key of keys)await page.keyboard.press(key);
        await page.waitForFunction(id=>window.__techniqueTest.run.players[0].usedTechniques.has(id),move.id,{timeout:10000});
        await page.evaluate(()=>{const p=window.__techniqueTest.run.players[0];if(p.attack)p.attack.time=p.attack.windup;});await frames(page,4);
        const sample=await page.evaluate(()=>{
          const {actors,run,Vector3}=window.__techniqueTest,rig=actors.get('p0').rig;rig.group.updateMatrixWorld(true);rig.skeleton.update();let finite=true;
          for(const mesh of rig.meshes){const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/100))){const v=mesh.applyBoneTransform(i,new Vector3().fromBufferAttribute(p,i));finite&&=v.toArray().every(Number.isFinite);}}
          return {finite,energy:run.players[0].sp,notice:document.querySelector('#technique-0').textContent};
        });
        assert.ok(sample.finite,`${fighter.id}/${move.id}: non-finite posed skin`);assert.ok(sample.energy<100,`${move.id}: no energy consumed`);assert.equal(sample.notice,move.name.toUpperCase());
      }
      await page.keyboard.press('Escape');await page.click('#quit');
    }
    const discoveries=await page.evaluate(()=>JSON.parse(localStorage.getItem('crary-secret-techniques')));assert.equal(discoveries.length,28);
    console.log('PASS all 28 real keyboard commands, seven GPU rigs, energy/HUD feedback and persistent discoveries');
    await page.click('#fighter-moves');await page.screenshot({path:'/tmp/opencode/secret-techniques-guide.png'});await page.click('#close-help');await page.click('#start');await refill(page);
    // Both controller slots issue a command in the same frame.
    await page.evaluate(()=>{window.__testPads=[0,1].map(index=>({index,connected:true,axes:[index?-1:0,index?0:-1],buttons:Array.from({length:16},(_,n)=>({pressed:n===4||n===2}))}));});
    await page.waitForFunction(()=>window.__techniqueTest.run.players[0].attack?.move?.id==='golden-bound'&&window.__techniqueTest.run.players[1].attack?.move?.id==='iron-shoulder',null,{timeout:10000});
    await page.evaluate(()=>{window.__testPads=[];});await refill(page);
    await page.keyboard.press('KeyE');await page.keyboard.press('KeyW');await frames(page);
    await page.keyboard.press('Escape');await page.click('#pause-help');await page.click('#close-help');await page.click('#resume');
    await page.keyboard.press('KeyF');await frames(page);assert.ok(await page.evaluate(()=>window.__techniqueTest.run.players[0].sp>95),'Pause leaked a partial command');
    console.log('PASS independent controller slots and pause/help input reset');
    await page.close();
    }
    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await prepare(mobile);await mobile.click('[data-mode="solo"]');await mobile.click('#start',{timeout:60000});
    for(const code of ['KeyE','KeyD','KeyF'])await mobile.locator(`[data-touch="${code}"]`).tap();
    await mobile.waitForFunction(()=>window.__techniqueTest.run.players[0].usedTechniques.has('paw-wave'),null,{timeout:10000});
    await mobile.screenshot({path:'/tmp/opencode/secret-techniques-touch.png'});
    await mobile.click('#pause-button');await mobile.click('#pause-help');await mobile.locator('#secret-manual summary').click();await mobile.selectOption('#combo-fighter','quokka');
    assert.equal(await mobile.locator('.secret-move').count(),4);
    assert.ok(await mobile.evaluate(()=>document.querySelector('#help-screen .help-card').scrollHeight>document.querySelector('#help-screen .help-card').clientHeight));
    assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
    console.log('PASS touch Guard → arrow → Hit and scrollable mobile move list; no script/shader/asset errors');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
