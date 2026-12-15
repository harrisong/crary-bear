import test from 'node:test';
import assert from 'node:assert/strict';
import { StreetRun, FIGHTERS } from './combat.mjs';
import { techniquesFor, COMMANDS, createCommandState, readCommand } from './techniques.mjs';
import { CombatInputs, mergeBufferedInput } from './controls.mjs';

const fighter=id=>FIGHTERS.findIndex(f=>f.id===id);
function sandbox(id='andy',partner){
  const run=new StreetRun({fighters:[fighter(id),...(partner?[fighter(partner)]:[])],random:()=>.5});run.delay=999;run.crates=[];
  for(const p of run.players){p.x=p.z=0;p.sp=100;p.invuln=0;}
  return run;
}
function advance(run,time,inputs=[]){for(let t=0;t<time;t+=1/120)run.update(Math.min(1/120,time-t),inputs);}
function dummy(run,x=2,z=0,type='punk'){const e=run.spawnEnemy(type,x,z);e.hp=e.maxHp=1000;e.speed=0;e.cooldown=999;return e;}
function cast(run,slot,index=0){const p=run.players[index],move=techniquesFor(p.def.id).find(move=>move.slot===slot);assert.ok(run.startTechnique(p,move));return move;}

test('all 28 commands execute in both facings with their own cost, cooldown and identity',()=>{
  const ids=new Set();
  for(const def of FIGHTERS){
    assert.equal(techniquesFor(def.id).length,4);
    for(const move of techniquesFor(def.id)){
      assert.ok(!ids.has(move.id));ids.add(move.id);
      for(const facing of [-1,1]){
        const run=sandbox(def.id),p=run.players[0];p.facing=facing;
        const command=COMMANDS.find(c=>c.slot===move.slot);
        run.update(.03,[{guard:true}]);
        const direction=command.direction==='forward'?{x:facing}:command.direction==='back'?{x:-facing}:{z:command.direction==='up'?-1:1};
        run.update(.03,[direction]);run.update(.03,[{[command.finish]:true}]);
        assert.equal(p.attack?.move?.id,move.id,`${def.id} ${command.label} facing ${facing}`);
        assert.equal(p.facing,facing);assert.ok(Math.abs(p.sp-(100-move.cost))<.01);assert.equal(p.techniqueCooldowns[move.id],move.cooldown);
        assert.equal(run.drainEvents().filter(e=>e.type==='technique').length,1);
      }
    }
  }
  assert.equal(ids.size,28);
});

test('commands reject stale, out-of-order, wrong-button, repeated-held and interrupted input',()=>{
  const state=createCommandState();
  assert.equal(readCommand(state,{tokens:['up','guard','light']},0,1),null);
  assert.equal(readCommand(state,{tokens:['guard','down','light']},.1,1),null);
  readCommand(state,{tokens:['guard']},1,1);assert.equal(readCommand(state,{tokens:['up','light']},1.7,1),null);
  readCommand(state,{tokens:['guard']},2,1);readCommand(state,{tokens:['up']},2.6,1);assert.equal(readCommand(state,{tokens:['light']},3.2,1),null);
  assert.equal(readCommand(state,{tokens:['guard','up','right','light']},4,1),null);
  assert.equal(readCommand(state,{tokens:['guard','up','dodge','light']},5,1),null);
  readCommand(state,{guard:true},6,1);readCommand(state,{guard:true,z:-1},6.1,1);
  assert.equal(readCommand(state,{guard:true,z:-1,light:true},6.2,1)?.slot,'rising');
  assert.equal(readCommand(state,{guard:true,z:-1,light:true},6.3,1),null);
});

test('fast keyboard/touch taps and hit-stop preserve ordered command edges',()=>{
  const controls=new CombatInputs(),run=sandbox();
  for(const code of ['KeyE','KeyD','KeyF']){controls.press(code);controls.release(code);}
  const inputs=controls.poll();assert.deepEqual(inputs[0].tokens,['guard','right','light']);assert.equal(inputs[0].guard,false);
  run.update(.016,inputs);assert.equal(run.players[0].attack.move.id,'paw-wave');
  assert.deepEqual(controls.poll()[0].tokens,[]);
  let pending=null;
  for(const code of ['KeyE','KeyW','KeyF']){controls.press(code);controls.release(code);pending=mergeBufferedInput(pending,controls.poll()[0]);}
  const next=sandbox();next.update(.016,[pending]);assert.equal(next.players[0].attack.move.id,'rising-bear');
  controls.press('KeyE');controls.press('KeyE');assert.deepEqual(controls.poll()[0].tokens,['guard']);controls.clear();assert.deepEqual(controls.poll()[0].tokens,[]);
});

test('gamepad LB, directional hysteresis and face-button edges use the same commands',()=>{
  const controls=new CombatInputs(),run=sandbox();
  const pad={index:0,connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
  pad.buttons[4].pressed=true;run.update(.02,controls.poll([pad]));
  pad.axes[0]=.8;run.update(.02,controls.poll([pad]));
  pad.axes[0]=.4;assert.deepEqual(controls.poll([pad])[0].tokens,[]);
  pad.axes[0]=.8;pad.buttons[2].pressed=true;run.update(.02,controls.poll([pad]));assert.equal(run.players[0].attack.move.id,'paw-wave');
  assert.deepEqual(controls.poll([pad])[0].tokens,[]);
});

test('two players never share commands, energy, cooldowns or command resets',()=>{
  const run=sandbox('andy','gary'),[a,b]=run.players;b.facing=-1;
  run.update(.01,[{tokens:['guard','right']},{tokens:['light'],light:true}]);assert.equal(a.attack,null);assert.equal(b.attack.kind,'light');
  b.attack=null;run.update(.01,[{tokens:['light']},{tokens:['guard','left','light']}]);
  assert.equal(a.attack.move.id,'paw-wave');assert.equal(b.attack.move.id,'neon-burst');assert.notEqual(a.techniqueCooldowns,b.techniqueCooldowns);
  assert.equal(a.usedTechniques.has('neon-burst'),false);
  a.attack=null;run.update(.01,[{tokens:['guard','up']},{}]);run.resetInputs();run.update(.01,[{tokens:['light'],light:true},{}]);assert.equal(a.attack.kind,'light');
});

test('insufficient energy or cooldown consumes a command without spending Crew Sync or falling back',()=>{
  const run=sandbox(),p=run.players[0];p.sp=10;run.sync=100;
  run.update(.01,[{tokens:['guard','down','heavy'],heavy:true}]);assert.equal(p.attack,null);assert.equal(run.sync,100);assert.ok(p.sp<11);assert.match(p.techniqueNotice.text,/NEED 35/);
  p.sp=100;cast(run,'forward');p.attack=null;const energy=p.sp;
  run.update(.01,[{tokens:['guard','right','light'],light:true}]);assert.equal(p.attack,null);assert.ok(p.sp<energy+.1);assert.match(p.techniqueNotice.text,/PAW WAVE/);
});

test('projectiles travel through their lane, hit once, miss other lanes, and cannot damage a partner',()=>{
  const run=sandbox('andy','andy'),[p,ally]=run.players;p.facing=1;ally.x=2;
  const target=dummy(run,5),offLane=dummy(run,5,2.5);cast(run,'forward');advance(run,.22);
  assert.equal(target.hp,1000);assert.equal(run.projectiles.length,1);advance(run,.7);
  assert.equal(target.hp,976);assert.equal(offLane.hp,1000);assert.equal(ally.hp,ally.def.hp);assert.ok(p.sp<82);
});

test('ribbon piercing and Gary ricochets reach distinct targets with bounded hits',()=>{
  const ribbon=sandbox('xiaonu');ribbon.players[0].facing=1;const line=[2,4,6,8].map(x=>dummy(ribbon,x));cast(ribbon,'forward');advance(ribbon,1.1);
  for(const e of line.slice(0,3))assert.ok(e.hp<1000);assert.equal(line[3].hp,1000);
  const gary=sandbox('gary');gary.players[0].facing=1;const targets=[dummy(gary,2),dummy(gary,4,2),dummy(gary,7,-1)];cast(gary,'area');advance(gary,1.2);
  for(const e of targets)assert.equal(e.hp,1000-27*gary.players[0].def.power);assert.equal(gary.projectiles.length,0);
});

test('Fetch hits once outbound and once returning; Love Letter heals only on a hit',()=>{
  const fetch=sandbox('golden-retriever'),p=fetch.players[0];p.facing=1;const target=dummy(fetch,3);cast(fetch,'forward');advance(fetch,1.5);
  assert.ok(Math.abs(target.hp-(1000-38*p.def.power))<1e-6);assert.equal(fetch.projectiles.length,0);
  const love=sandbox('maltese'),m=love.players[0];m.hp=60;m.facing=1;dummy(love,3);cast(love,'forward');advance(love,.7);assert.equal(m.hp,68);
  const miss=sandbox('maltese');miss.players[0].hp=60;cast(miss,'forward');advance(miss,1);assert.equal(miss.players[0].hp,60);
});

test('launchers juggle ordinary enemies; bosses stay planted; quakes push and slow',()=>{
  const run=sandbox('angus'),p=run.players[0];p.facing=1;const punk=dummy(run,2),boss=dummy(run,2,1,'boss');cast(run,'rising');advance(run,.35);
  assert.ok(punk.airY>0);assert.equal(boss.airY,0);advance(run,1);assert.equal(punk.airY,0);
  const quake=sandbox('quokka');const crowd=[dummy(quake,2),dummy(quake,-2),dummy(quake,0,2)];cast(quake,'area');advance(quake,.3);
  assert.ok(crowd.every(e=>e.hp<1000&&e.slow>2));assert.ok(crowd[0].x>4&&crowd[1].x< -4);
});

test('spin pulses deal their configured number of hits rather than per-frame damage',()=>{
  for(const step of [1/120,1/30,.05]){
    const run=sandbox('maltese'),p=run.players[0];p.x=-15;p.facing=1;const e=dummy(run,-16);cast(run,'area');
    for(let t=0;t<1;t+=step)run.update(step);
    assert.equal(e.hp,960);assert.equal(run.combo,4);
  }
});

test('guard is directional, armor survives damage, and counters fire only once within their window',()=>{
  const guard=sandbox(),p=guard.players[0];p.facing=1;guard.update(.01,[{guard:true}]);guard.damagePlayer(p,20,{x:1,z:0});assert.equal(p.hp,p.def.hp-5);
  p.invuln=0;guard.damagePlayer(p,20,{x:p.x-1,z:0});assert.equal(p.hp,p.def.hp-25);
  const armor=sandbox('angus'),a=armor.players[0];cast(armor,'forward');armor.damagePlayer(a,20,{x:1,z:0});assert.equal(a.hp,a.def.hp-10);assert.ok(a.attack);
  const counter=sandbox('gary'),g=counter.players[0],e=dummy(counter,1);cast(counter,'defense');advance(counter,.2);counter.damagePlayer(g,30,e);
  assert.equal(g.hp,g.def.hp);assert.equal(e.hp,1000-52*g.def.power);assert.equal(g.counter,null);
  advance(counter,.35);assert.equal(e.hp,1000-52*g.def.power,'Riposte animation applied duplicate damage');
  g.invuln=0;counter.damagePlayer(g,30,e);assert.equal(g.hp,g.def.hp-30);
  const late=sandbox('angus');cast(late,'defense');advance(late,1.6);late.damagePlayer(late.players[0],20,{x:1,z:0});assert.equal(late.players[0].hp,150);
});

test('support heals only standing nearby allies, shields absorb and expire, and blink speed ends',()=>{
  const run=sandbox('quokka','maltese'),[q,m]=run.players;q.hp=100;m.hp=50;m.x=2;cast(run,'defense');advance(run,.2);
  assert.equal(q.hp,124);assert.equal(m.hp,74);assert.equal(m.shield,18);
  run.damagePlayer(m,25,{x:3,z:0});assert.equal(m.hp,67);assert.equal(m.shield,0);
  advance(run,4.1);assert.equal(q.shield,0);
  const down=sandbox('maltese','golden-retriever');down.players[1].hp=0;down.players[1].down=25;cast(down,'defense');advance(down,.3);assert.equal(down.players[1].hp,0);
  const pack=sandbox('golden-retriever','andy');pack.players[1].x=8;cast(pack,'defense');advance(pack,.3);assert.equal(pack.players[0].shield,40);assert.equal(pack.players[1].shield,0);
  const blink=sandbox('xiaonu'),p=blink.players[0];p.facing=1;cast(blink,'defense');advance(blink,.2);assert.equal(p.x,-2.6);assert.ok(p.invuln>0);assert.equal(p.speedBoost,1.45);advance(blink,3.1);assert.equal(p.speedBoost,1);
});

test('projectiles break crates and are cleaned up on death, wave changes and retries',()=>{
  const run=sandbox(),p=run.players[0];p.facing=1;run.crates=[{id:'crate',x:2,z:0,hp:20}];cast(run,'forward');advance(run,.4);assert.equal(run.pickups.length,1);
  const dead=sandbox();cast(dead,'forward');advance(dead,.2);dead.players[0].hp=0;dead.updateProjectiles(.02);assert.equal(dead.projectiles.length,0);
  const lost=sandbox();cast(lost,'forward');advance(lost,.2);lost.players[0].hp=0;lost.update(.02);assert.equal(lost.status,'lost');assert.equal(lost.projectiles.length,0);
  const wave=sandbox();cast(wave,'forward');advance(wave,.2);wave.clearWave();assert.equal(wave.projectiles.length,0);assert.equal(wave.players[0].command.stage,0);
  const fresh=sandbox();assert.deepEqual(fresh.players[0].techniqueCooldowns,{});assert.equal(fresh.players[0].usedTechniques.size,0);
});

test('normal recovery can link into a technique; damage and dodge clear incomplete commands',()=>{
  const run=sandbox(),p=run.players[0];p.facing=1;dummy(run,1);
  run.update(.01,[{light:true}]);advance(run,.15);
  run.update(.01,[{tokens:['guard','up','light'],light:true}]);assert.equal(p.attack.move.id,'rising-bear');
  const hurt=sandbox(),h=hurt.players[0];hurt.update(.01,[{tokens:['guard','up']}]);hurt.damagePlayer(h,5,{x:1,z:0});hurt.update(.01,[{tokens:['light'],light:true}]);assert.equal(h.attack.kind,'light');
  const dodge=sandbox();dodge.update(.01,[{tokens:['guard','up']}]);dodge.update(.01,[{dodge:true,tokens:['dodge']}]);advance(dodge,.3);dodge.update(.01,[{light:true,tokens:['light']}]);assert.equal(dodge.players[0].attack.kind,'light');
});
