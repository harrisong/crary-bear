import test from 'node:test';
import assert from 'node:assert/strict';
import { StreetRun, FIGHTERS } from './combat.mjs';
import { MAPS } from './maps.mjs';

function sandbox(fighters=[0,1]) {
  const run=new StreetRun({fighters,random:()=>.5});
  run.delay=999;
  return run;
}
function advance(run,seconds,inputs=[]) {
  for(let t=0;t<seconds;t+=1/60)run.update(1/60,inputs);
}
function hit(run,p,kind='light') {
  p.attack=null;run.startAttack(p,kind);
  assert.ok(p.attack,`${kind} should start`);
  run.resolveAttack(p,p.attack);
  p.attack=null;
}

test('two players move independently and diagonal speed is normalized',()=>{
  const run=sandbox(),[a,b]=run.players;
  const startA={x:a.x,z:a.z},startB=b.x;
  advance(run,.5,[{x:1,z:1},{x:-1}]);
  assert.ok(a.x>startA.x && a.z>startA.z);
  assert.ok(b.x<startB);
  assert.ok(Math.hypot(a.x-startA.x,a.z-startA.z)<=a.def.speed*.53);
  assert.equal(a.hp,a.def.hp);assert.equal(b.hp,b.def.hp);
});

test('melee respects depth, hits one time per attack, and cannot hurt a partner',()=>{
  const run=sandbox(),p=run.players[0];p.x=0;p.z=0;
  const near=run.spawnEnemy('punk',1.8,0),far=run.spawnEnemy('punk',1,3.5);
  near.speed=far.speed=0;
  const hp=near.hp,friendHp=run.players[1].hp;
  run.update(1/60,[{light:true}]);advance(run,.2);
  assert.equal(near.hp,hp-13);assert.equal(far.hp,far.maxHp);assert.equal(run.players[1].hp,friendHp);
});

test('three light attacks finish a chain; heavy breaks brute guard',()=>{
  const run=sandbox(),p=run.players[0];p.x=0;p.z=0;
  const e=run.spawnEnemy('brute',1,0);
  hit(run,p);assert.equal(e.guard,true);assert.ok(e.hp>e.maxHp-13);
  hit(run,p);run.startAttack(p,'light');assert.equal(p.attack.finisher,true);run.resolveAttack(p,p.attack);
  assert.equal(e.guard,false);
  const other=run.spawnEnemy('brute',1,0);hit(run,p,'heavy');assert.equal(other.guard,false);assert.ok(other.stun>.5);
});

test('dodge gives temporary invulnerability and has a cooldown',()=>{
  const run=sandbox([0]),p=run.players[0];p.invuln=0;
  run.update(1/60,[{dodge:true,x:1}]);const cooldown=p.dodgeCooldown;
  run.damagePlayer(p,25,{x:p.x-1,z:p.z});assert.equal(p.hp,p.def.hp);
  run.update(1/60,[{dodge:true}]);assert.ok(p.dodgeCooldown<cooldown);
  advance(run,.5);run.damagePlayer(p,25,{x:p.x-1,z:p.z});assert.equal(p.hp,p.def.hp-25);
});

test('enemy windups lock their target area and can be dodged by movement',()=>{
  const run=sandbox([0]),p=run.players[0];p.x=0;p.z=0;p.invuln=0;
  const e=run.spawnEnemy('punk',1,0);e.cooldown=0;
  run.update(1/60);assert.ok(e.attack);assert.equal(e.attack.x,0);
  advance(run,.7,[{x:-1}]);assert.equal(p.hp,p.def.hp);
});

test('partner revive requires proximity and sustained hold',()=>{
  const run=sandbox(),[a,b]=run.players;a.hp=0;a.down=25;a.x=0;a.z=0;b.x=6;b.z=0;
  advance(run,2.1,[{},{revive:true}]);assert.equal(a.hp,0);
  b.x=1;advance(run,1,[{},{revive:true}]);assert.equal(a.hp,0);assert.ok(a.revive>.9);
  advance(run,1.1,[{},{revive:true}]);assert.equal(a.hp,a.def.hp*.45);assert.equal(run.revives,1);assert.ok(a.invuln>1);
});

test('alternating co-op hits charge a team blast; solo specials require meter',()=>{
  const run=sandbox(),[a,b]=run.players;a.x=b.x=0;a.z=b.z=0;
  const e=run.spawnEnemy('boss',1,0);e.hp=e.maxHp=10000;
  for(let i=0;i<10;i++){e.x=1;hit(run,i%2?b:a);}
  assert.equal(run.sync,100);
  a.sp=0;run.startAttack(a,'special');assert.equal(a.attack.team,true);assert.equal(run.sync,0);
  const solo=sandbox([0]);solo.players[0].sp=99;solo.startAttack(solo.players[0],'special');assert.equal(solo.players[0].attack,null);
  solo.players[0].sp=100;solo.startAttack(solo.players[0],'special');assert.equal(solo.players[0].sp,0);
});

test('crates drop healing that is collected only by injured standing players',()=>{
  const run=sandbox([0]),p=run.players[0],c=run.crates[0];p.x=c.x-.8;p.z=c.z;
  hit(run,p,'heavy');assert.ok(c.hp<=0);assert.equal(run.pickups.length,1);
  run.update(.01);assert.equal(run.pickups.length,1);
  p.hp-=40;run.update(.01);assert.equal(run.pickups.length,0);assert.equal(p.hp,p.def.hp-5);
});

const maltese=FIGHTERS.findIndex(def=>def.id==='maltese');
const retriever=FIGHTERS.findIndex(def=>def.id==='golden-retriever');

for(const fighter of [maltese,retriever])test(`${FIGHTERS[fighter].name} moves, breaks guards, and uses a personal special without hurting a partner`,()=>{
  assert.ok(fighter>=0);
  const run=sandbox([fighter,maltese]),[a,b]=run.players;
  advance(run,.25,[{x:1},{z:-1}]);assert.ok(a.x>-2);assert.ok(b.z<1);
  a.x=a.z=0;b.x=1;b.z=0;
  const brute=run.spawnEnemy('brute',1,0);
  hit(run,a,'heavy');assert.equal(brute.guard,false);assert.ok(brute.hp<brute.maxHp);
  const distant=run.spawnEnemy('punk',-4,0);
  a.sp=100;run.drainEvents();a.attack=null;run.startAttack(a,'special');
  assert.equal(a.sp,0);run.resolveAttack(a,a.attack);
  assert.ok(distant.hp<distant.maxHp);assert.equal(b.hp,b.def.hp);
  assert.ok(run.drainEvents().some(e=>e.type==='announce'&&e.title===a.def.specialName));
});

test('the puppy couple can revive a partner and share a Crew Sync special',()=>{
  const run=sandbox([maltese,retriever]),[a,b]=run.players;a.x=b.x=a.z=b.z=0;
  a.hp=0;a.down=25;advance(run,2.1,[{},{revive:true}]);
  assert.equal(a.hp,a.def.hp*.45);assert.equal(run.revives,1);
  const boss=run.spawnEnemy('boss',1,0);boss.hp=boss.maxHp=10000;
  for(let i=0;i<10;i++){boss.x=1;hit(run,i%2?b:a);}
  assert.equal(run.sync,100);b.sp=0;run.startAttack(b,'special');
  assert.equal(b.attack.team,true);assert.equal(run.sync,0);
  const hp=a.hp;run.resolveAttack(b,b.attack);assert.equal(a.hp,hp);assert.ok(boss.hp<boss.maxHp);
});

for(const map of MAPS)for(const fighters of [[0],[0,1],[maltese],[maltese,maltese],[retriever],[maltese,retriever],[retriever,retriever]])test(`${map.id}: ${fighters.map(i=>FIGHTERS[i].name).join(' + ')} clears nine waves and meets the boss only in the final wave`,()=>{
  const run=new StreetRun({map:map.id,fighters,random:()=>.5});
  const opening=run.drainEvents().find(e=>e.type==='announce');
  assert.equal(opening.title,map.objective);assert.ok(opening.kicker.includes(map.stages[0].name));
  let waves=0,bossWaves=0;const stages=[];
  while(run.status==='playing' && waves<12){
    while(run.delay>0)run.update(.05);
    waves++;
    if(run.enemies.some(e=>e.type==='boss')) {bossWaves++;assert.equal(waves,9);}
    run.enemies.forEach(e=>{e.dead=true;e.hp=0;});run.update(.01);
    const events=run.drainEvents(),transition=events.find(e=>e.type==='stage');
    if(transition) {
      stages.push(transition.stage);
      assert.ok(events.some(e=>e.type==='announce' && e.title===map.stages[transition.stage].name));
      assert.equal(run.crates.length,2);assert.ok(run.crates.every(c=>c.hp===28));
    }
  }
  assert.equal(waves,9);assert.equal(run.stage,2);assert.equal(bossWaves,1);assert.equal(run.status,'won');
  assert.deepEqual(stages,[1,2]);
  const elapsed=run.elapsed;advance(run,1);assert.equal(run.elapsed,elapsed);
});

for(const map of MAPS)test(`${map.id}: retries reset the run and map selections stay independent`,()=>{
  const options={map:map.id,fighters:[maltese,retriever],difficulty:'hard'};
  const previous=new StreetRun(options);previous.stage=2;previous.score=900;previous.finish(false);
  const retry=new StreetRun(options),street=new StreetRun(),unknown=new StreetRun({map:'missing-map'});
  assert.equal(retry.map.id,map.id);assert.equal(retry.stage,0);assert.equal(retry.wave,0);assert.equal(retry.score,0);
  assert.equal(retry.difficulty,'hard');assert.deepEqual(retry.players.map(p=>p.def.id),['maltese','golden-retriever']);
  assert.equal(street.map.id,'street');assert.equal(unknown.map.id,'street');
  assert.equal(street.drainEvents()[0].title,'TAKE BACK THE BLOCK');
});

test('all down is game over; a fresh run resets every gameplay system',()=>{
  const run=sandbox();run.players.forEach(p=>p.hp=0);run.update(.01);assert.equal(run.status,'lost');
  const fresh=new StreetRun();assert.equal(fresh.score,0);assert.equal(fresh.sync,0);assert.equal(fresh.wave,0);assert.equal(fresh.enemies.length,0);
  assert.ok(fresh.players.every(p=>p.hp===p.def.hp));
});
