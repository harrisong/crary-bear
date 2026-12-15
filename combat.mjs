// Deterministic, renderer-independent combat. All gameplay timers use simulation time.
import { getMap } from './maps.mjs';
import { createCommandState, readCommand, techniquesFor } from './techniques.mjs';

export const FIGHTERS = [
  { id:'andy', name:'Andy', icon:'🧸', role:'THE ALL-ROUNDER', desc:'Fast paws. Big heart. A three-hit combo that means business.', hp:120, speed:6.5, power:1, size:1, color:0xdba654 },
  { id:'angus', name:'Angus', icon:'🐻', role:'THE HEAVY HITTER', desc:'Built like a wall. Hits like a freight train.', hp:170, speed:5.1, power:1.35, size:1.18, color:0x88542d },
  { id:'xiaonu', name:'小女子', icon:'👧', role:'THE SPEED DEMON', desc:'Lightning footwork. Get in, throw down, get out.', hp:105, speed:7.6, power:1.05, size:.94, color:0xe986a1 },
  { id:'gary', name:'Gary', icon:'🧑', role:'THE STREET ACE', desc:'Cool under pressure. A little extra reach goes a long way.', hp:135, speed:6, power:1.15, size:1.04, color:0x508cdf },
  { id:'quokka', name:'Quokka', icon:'🦘', role:'THE SURVIVOR', desc:'Soft fur. Brave little paws. Still smiling, still the last one standing.', procedural:true, portrait:'./crops_proc/quokka-plush.png', hp:190, speed:5.6, power:.95, size:.98, color:0xb49b6c },
  { id:'maltese', name:'Maltese', icon:'🐶', role:'THE LINE PUPPY', desc:'Little white dog. Big puppy energy. Quick paws and a Puppy Love special.', credit:'Maltese (Line Dog / Line Puppy) by Moonlab Studio', procedural:true, specialName:'PUPPY LOVE!', hp:115, speed:7.2, power:1, size:.92, color:0xf5f2ec },
  { id:'golden-retriever', name:'Golden Retriever', shortName:'Retriever', icon:'🐕', role:'THE GOLDEN HEART', desc:'Maltese’s golden-hearted partner. Loyal paws, a warm smile, and a Golden Heart special.', credit:'Golden Retriever (Maltese’s partner) by Moonlab Studio', procedural:true, specialName:'GOLDEN HEART!', hp:150, speed:6, power:1.1, size:1.03, color:0xf2c77a },
];
export const BLOCKS = getMap('street').stages.map(stage=>stage.name);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
const direction = (a,b) => { const d = distance(a,b) || 1; return { x:(b.x-a.x)/d, z:(b.z-a.z)/d }; };

export class StreetRun {
  constructor({ fighters=[0,1], difficulty='normal', map='street', random=Math.random } = {}) {
    this.random = random;
    this.map = getMap(map);
    this.difficulty = difficulty;
    this.multiplier = difficulty === 'easy' ? .7 : difficulty === 'hard' ? 1.35 : 1;
    this.players = fighters.map((index,i) => ({
      id:`p${i}`, index:i, def:FIGHTERS[index], x:-2+i*4, z:1, facing:i ? -1:1,
      hp:FIGHTERS[index].hp, sp:30, dodge:0, dodgeCooldown:0, invuln:1.5,
      attack:null, buffer:null, chain:0, chainTimer:0, down:0, revive:0,
      moving:false, walk:0, hurt:0, dx:0, dz:0,
      command:createCommandState(),techniqueCooldowns:{},techniqueNotice:null,usedTechniques:new Set(),
      guard:false,shield:0,shieldTime:0,counter:null,speedTime:0,speedBoost:1,
    }));
    this.enemies = []; this.crates = []; this.pickups = []; this.projectiles=[]; this.events = [];
    this.stage = 0; this.wave = 0; this.delay = 1.8; this.elapsed = 0;
    this.score = 0; this.combo = 0; this.bestCombo = 0; this.comboTimer = 0;
    this.sync = 0; this.lastHitter = null; this.kills = 0; this.revives = 0;
    this.status = 'playing'; this.serial = 0;
    this.makeCrates();
    this.emit('announce', { title:this.map.objective, kicker:`01 / ${this.map.stages[0].name}` });
  }
  emit(type, data={}) { this.events.push({ type, ...data }); }
  drainEvents() { return this.events.splice(0); }
  resetInputs() {
    for(const p of this.players){p.command=createCommandState();p.guard=false;if(p.buffer?.kind==='technique')p.buffer=null;}
  }
  makeCrates() {
    this.crates = [-11,11].map((x,i) => ({ id:`c${this.stage}-${i}`, x, z:i ? -2.8:2.8, hp:28 }));
  }
  spawnEnemy(type, x, z) {
    const boss = type === 'boss', brute = type === 'brute', runner = type === 'runner';
    const hp = (boss ? 530 : brute ? 105 : runner ? 46 : 65) * this.multiplier * (this.players.length === 2 ? 1.25 : 1);
    const e = { id:`e${this.serial++}`, type, x, z, hp, maxHp:hp, facing:-Math.sign(x),
      speed:boss ? 2.2 : runner ? 4.3 : brute ? 1.9 : 2.8, cooldown:1+this.random(),
      attack:null, stun:0, hurt:0, dead:false, moving:false, walk:0, enraged:false,
      guard:type === 'brute', size:boss ? 1.65 : brute ? 1.2 : runner ? .88 : 1,
      airY:0,airVelocity:0,slow:0,
    };
    this.enemies.push(e);
    return e;
  }
  spawnWave() {
    this.wave++;
    this.enemies = [];
    const bossWave = this.stage === this.map.stages.length-1 && this.wave === 3;
    const count = bossWave ? (this.players.length === 2 ? 4:3) : 2 + this.stage + this.wave + (this.players.length-1)*2;
    for (let i=0; i<count; i++) {
      const type = bossWave && i === 0 ? 'boss' : (i+this.wave+this.stage)%4 === 0 ? 'brute' : i%3 === 1 ? 'runner':'punk';
      this.spawnEnemy(type, (i%2 ? -1:1)*(12+this.random()*3), -3+this.random()*6);
    }
    this.emit('wave', { stage:this.stage, wave:this.wave });
    this.emit('announce', { title:bossWave ? 'THE COLLECTOR' : `WAVE ${this.wave}`, kicker:bossWave ? 'THIS IS HIS LAST STOP' : `${this.map.stages[this.stage].name} / STAY TOGETHER` });
  }
  update(dt, inputs=[]) {
    if (this.status !== 'playing') return;
    dt = clamp(dt,0,.05);
    this.elapsed += dt;
    this.comboTimer = Math.max(0,this.comboTimer-dt);
    if (!this.comboTimer) { this.combo = 0; this.lastHitter = null; }
    this.players.forEach((p,i) => this.updatePlayer(p, inputs[i] || {}, dt));
    if (this.players.every(p => p.hp <= 0)) { this.finish(false); return; }
    this.updateRevives(inputs,dt);
    this.updateProjectiles(dt);
    this.enemies.forEach(e => this.updateEnemy(e,dt));
    // Separate enemy bodies so silhouettes and attack telegraphs stay readable.
    for (let i=0;i<this.enemies.length;i++) for (let j=i+1;j<this.enemies.length;j++) {
      const a=this.enemies[i], b=this.enemies[j];
      if (a.dead || b.dead) continue;
      const d=distance(a,b);
      if (d<1.1 && d>.001) { const push=(1.1-d)*dt*3, v=direction(a,b); a.x-=v.x*push; a.z-=v.z*push; b.x+=v.x*push; b.z+=v.z*push; }
    }
    for (const item of this.pickups) {
      item.life-=dt;
      const p=this.players.find(p=>p.hp>0 && p.hp<p.def.hp && distance(p,item)<1.1);
      if (p && item.life>0) { p.hp=Math.min(p.def.hp,p.hp+35); item.life=0; this.emit('heal',{ x:p.x,z:p.z,text:'+35 HP' }); }
    }
    this.pickups=this.pickups.filter(p=>p.life>0);
    if (this.delay>0) {
      this.delay-=dt;
      if (this.delay<=0) this.spawnWave();
    } else if (this.enemies.every(e=>e.dead)) this.clearWave();
  }
  updatePlayer(p, input, dt) {
    for (const key of ['invuln','dodgeCooldown','chainTimer','hurt']) p[key]=Math.max(0,p[key]-dt);
    p.moving=false;
    if (p.hp<=0) { p.down=Math.max(0,p.down-dt); p.attack=null; p.buffer=null; p.command=createCommandState();p.guard=false;p.shield=0;p.counter=null;return; }
    for(const id of Object.keys(p.techniqueCooldowns))p.techniqueCooldowns[id]=Math.max(0,p.techniqueCooldowns[id]-dt);
    p.shieldTime=Math.max(0,p.shieldTime-dt);if(!p.shieldTime)p.shield=0;
    p.speedTime=Math.max(0,p.speedTime-dt);if(!p.speedTime)p.speedBoost=1;
    if(p.counter){p.counter.time-=dt;if(p.counter.time<=0)p.counter=null;}
    if(p.techniqueNotice){p.techniqueNotice.time-=dt;if(p.techniqueNotice.time<=0)p.techniqueNotice=null;}
    p.sp=Math.min(100,p.sp+dt*1.8);
    if (p.buffer) { p.buffer.life-=dt; if (p.buffer.life<=0) p.buffer=null; }
    const command=readCommand(p.command,input,this.elapsed,p.facing);
    if(command){
      p.buffer={kind:'technique',move:techniquesFor(p.def.id).find(move=>move.slot===command.slot),facing:command.facing,life:.45};
      // Normal hits can link into a command after impact, never before windup.
      if(p.attack&&!p.attack.move&&p.attack.kind!=='special'&&p.attack.time>=p.attack.windup+.06)p.attack=null;
    }else if(input.light || input.heavy || input.special) p.buffer={ kind:input.special?'special':input.heavy?'heavy':'light',life:.2 };
    let mx=input.x || 0, mz=input.z || 0;
    const mag=Math.hypot(mx,mz); if (mag>1) { mx/=mag; mz/=mag; }
    if (input.dodge && !command && !p.dodgeCooldown) {
      p.dodge=.28; p.dodgeCooldown=.85; p.invuln=.36; p.attack=null;
      p.counter=null;p.command=createCommandState();p.buffer=null;
      p.dx=mag ? mx:p.facing; p.dz=mag ? mz:0;
      this.emit('dodge',{ player:p.id,x:p.x,z:p.z });
    }
    if (p.dodge>0) {
      p.dodge-=dt; p.x+=p.dx*17*dt; p.z+=p.dz*17*dt;
    } else {
      if (!p.attack && p.buffer) { const pending=p.buffer; p.buffer=null;if(pending.kind==='technique')this.startTechnique(p,pending.move,pending.facing);else this.startAttack(p,pending.kind); }
      if (p.attack) {
        const a=p.attack,previous=a.time;a.time+=dt;
        if(a.move)this.updateTechnique(p,a,previous);
        else if (!a.hit && a.time>=a.windup) { a.hit=true; this.resolveAttack(p,a); }
        if (a.time>=a.duration) p.attack=null;
      }
      p.guard=!!input.guard&&!p.attack&&!input.revive;
      if (!p.attack && !input.revive) {
        const speed=p.def.speed*p.speedBoost*(p.guard?.3:1);
        p.x+=mx*speed*dt; p.z+=mz*speed*.8*dt;
        p.moving=mag>.05; if (Math.abs(mx)>.1&&!p.guard) p.facing=Math.sign(mx);
      }
    }
    if(p.dodge>0)p.guard=false;
    p.x=clamp(p.x,-16,16); p.z=clamp(p.z,-4,4);
    p.walk+=dt*(p.moving ? 11:2);
  }
  startAttack(p,kind) {
    p.counter=null;p.guard=false;
    if (kind==='special' && p.sp<100 && this.sync<100) { this.emit('float',{x:p.x,z:p.z,text:'CHARGING',color:'#a7b3c7'}); return; }
    if (kind==='special') {
      const team=this.sync>=100 && this.players.length>1 && this.players.every(q=>q.hp>0);
      // Team specials require a standing partner; otherwise spend personal meter.
      if (!team && p.sp<100) return;
      if (team) this.sync=0; else p.sp=0;
      p.invuln=1;
      p.attack={kind,team,time:0,windup:.18,duration:.85,hit:false,damage:team?105:72,range:team?12:6.5};
      this.emit('announce',{title:team?'BETTER TOGETHER!':p.def.specialName || 'BEAR KNUCKLE!',kicker:team?'CREW SYNC / UNLEASHED':`${p.def.name.toUpperCase()} / SPECIAL`});
    } else {
      p.chain = kind==='light' ? (p.chainTimer>0 ? p.chain%3+1:1):0;
      p.chainTimer=.95;
      const finisher=p.chain===3;
      p.attack={kind,finisher,time:0,windup:kind==='heavy'?.22:.09,duration:kind==='heavy'?.55:finisher?.4:.26,hit:false,damage:kind==='heavy'?30:finisher?25:13,range:(kind==='heavy'?3.1:2.7)+(p.def.id==='gary'?.35:0)};
      // Gentle auto-facing assist without erasing depth positioning.
      const target=this.enemies.filter(e=>!e.dead && Math.abs(e.z-p.z)<1.6 && distance(p,e)<3.5).sort((a,b)=>distance(p,a)-distance(p,b))[0];
      if (target) p.facing=Math.sign(target.x-p.x) || p.facing;
    }
    this.emit('swing',{player:p.id,kind});
  }
  startTechnique(p,move,facing=p.facing) {
    if(!move||p.hp<=0||p.attack||p.dodge>0)return false;
    const cooldown=p.techniqueCooldowns[move.id]||0;
    if(cooldown>0||p.sp<move.cost){
      const text=cooldown>0?`${move.name.toUpperCase()} · ${cooldown.toFixed(1)}s`:`NEED ${move.cost} ENERGY`;
      p.techniqueNotice={text,time:1.4};this.emit('float',{x:p.x,z:p.z,text,color:'#a7b3c7'});return false;
    }
    p.sp-=move.cost;p.techniqueCooldowns[move.id]=move.cooldown;p.facing=facing;p.guard=false;p.counter=null;p.chain=0;p.chainTimer=0;
    p.attack={kind:'technique',move,time:0,windup:move.windup,duration:move.duration,hit:false,pulses:0,facing};
    p.techniqueNotice={text:move.name.toUpperCase(),time:2};p.usedTechniques.add(move.id);
    this.emit('technique',{player:p.id,fighter:p.def.id,id:move.id,name:move.name,style:move.style,color:move.color,x:p.x,z:p.z,cost:move.cost});
    this.emit('swing',{player:p.id,kind:'technique'});return true;
  }
  updateTechnique(p,a,previous) {
    const move=a.move;
    if(move.style==='dash'||move.style==='leap'){
      const progress=t=>clamp((t-a.windup*.4)/(a.duration*.78-a.windup*.4),0,1);
      p.x=clamp(p.x+a.facing*(move.travel||0)*(progress(a.time)-progress(previous)),-16,16);
    }
    const hits=move.hits||1;
    while(a.pulses<hits&&a.time>=a.windup+a.pulses*(move.interval||.16)){
      a.pulses++;a.hit=true;
      if(move.style==='projectile')this.spawnProjectile(p,move,a.facing);
      else if(move.style==='support'){
        for(const ally of this.players)if(ally.hp>0&&(ally===p||(move.teamRadius&&distance(p,ally)<=move.teamRadius))){
          ally.hp=Math.min(ally.def.hp,ally.hp+(move.heal||0));ally.shield=Math.max(ally.shield,move.shield||0);ally.shieldTime=Math.max(ally.shieldTime,move.buffTime||0);
          this.emit('heal',{x:ally.x,z:ally.z,text:move.heal?`+${move.heal} HP`:`SHIELD +${move.shield}`});
        }
      }else if(move.style==='counter')p.counter={time:move.counterTime,move};
      else if(move.style==='blink'){
        p.x=clamp(p.x-a.facing*move.travel,-16,16);p.invuln=Math.max(p.invuln,.45);p.speedBoost=move.speedBoost;p.speedTime=move.buffTime;
      }else this.resolveAttack(p,{...move,move,kind:'technique',facing:a.facing,radial:move.style==='spin'||move.style==='quake'});
    }
  }
  resolveAttack(p,a) {
    const radial=a.radial||a.kind==='special',facing=a.facing||p.facing;
    this.emit('strike',{player:p.id,x:p.x,z:p.z,facing,kind:a.kind,team:a.team,finisher:a.finisher,range:a.range,style:a.move?.style,color:a.move?.color});
    const canHit = e => (a.move?.style!=='quake'||(e.airY||0)<.45)&&(radial ? distance(p,e)<=a.range : Math.abs(e.z-p.z)<(a.lane||1.55) && Math.abs(e.x-p.x)<=a.range && (e.x-p.x)*facing>-.55);
    for (const e of this.enemies) {
      if (e.dead || !canHit(e)) continue;
      this.hitEnemy(p,e,{...a,radial,facing});
    }
    for (const c of this.crates) if (c.hp>0 && canHit(c)) {
      c.hp-=a.damage*p.def.power;
      this.emit('hit',{x:c.x,z:c.z,damage:0,heavy:false,player:p.id});
      if (c.hp<=0) { this.pickups.push({id:`food-${c.id}`,x:c.x,z:c.z,life:30}); this.emit('break',{x:c.x,z:c.z}); }
    }
  }
  hitEnemy(p,e,a) {
    const blocked=!!(e.guard&&!a.breakGuard&&(a.move||a.kind==='light'&&!a.finisher)&&e.stun<=0);
    const damage=a.damage*p.def.power*(blocked?.22:1);
    if(e.guard&&!blocked){e.guard=false;this.emit('float',{x:e.x,z:e.z,text:'GUARD BREAK',color:'#6fe4ed'});}
    e.hp=Math.max(0,e.hp-damage);e.hurt=.18;
    if(!blocked){
      e.stun=Math.max(e.stun,e.type==='boss'?.16:a.kind==='heavy'?.65:.34);e.attack=null;
      if(a.launch&&e.type!=='boss'){e.airVelocity=a.launch;e.stun=Math.max(e.stun,.6);}
      if(a.slow)e.slow=Math.max(e.slow,a.slow);
    }
    const push=blocked?.1:a.knockback??(a.radial?1.8:a.finisher?1.3:.35),sign=a.radial?(Math.sign(e.x-p.x)||a.facing):a.facing;
    e.x=clamp(e.x+sign*push,-16,16);
    if(!a.move)p.sp=Math.min(100,p.sp+(blocked?2:7));
    if(a.healOnHit&&!blocked&&p.hp>0){p.hp=Math.min(p.def.hp,p.hp+a.healOnHit);this.emit('heal',{x:p.x,z:p.z,text:`+${a.healOnHit} HP`});}
    this.combo++;this.bestCombo=Math.max(this.bestCombo,this.combo);this.comboTimer=3;
    if(this.players.length>1&&this.lastHitter!==null&&this.lastHitter!==p.id)this.sync=Math.min(100,this.sync+(a.move?4:12));
    this.lastHitter=p.id;this.score+=Math.round(damage)*(1+Math.floor(this.combo/10));
    this.emit('hit',{x:e.x,z:e.z,damage:Math.round(damage),blocked,heavy:a.kind!=='light'||a.finisher,player:p.id});
    if(!e.hp){e.dead=true;e.attack=null;this.kills++;this.score+=e.type==='boss'?2500:150;this.emit('ko',{id:e.id,x:e.x,z:e.z});}
  }
  spawnProjectile(p,move,facing) {
    this.projectiles.push({id:`shot${this.serial++}`,owner:p.id,move,x:p.x+facing*.55,z:p.z,vx:facing*move.speed,vz:0,facing,distance:0,life:move.returning?4:2.5,returning:false,targets:new Set(),bounces:move.bounces||0,pierce:move.pierce||1});
  }
  updateProjectiles(dt) {
    for(const shot of this.projectiles){
      const p=this.players.find(p=>p.id===shot.owner);if(!p||p.hp<=0){shot.life=0;continue;}
      const move=shot.move;shot.life-=dt;
      if(shot.life<=0)continue;
      if(move.returning&&!shot.returning&&shot.distance>=move.range){shot.returning=true;shot.targets.clear();}
      if(shot.returning){const aim=direction(shot,p);shot.vx=aim.x*move.speed;shot.vz=aim.z*move.speed;if(distance(shot,p)<.55){shot.life=0;continue;}}
      const old={x:shot.x,z:shot.z};shot.x+=shot.vx*dt;shot.z+=shot.vz*dt;shot.distance+=move.speed*dt;
      const dx=shot.x-old.x,dz=shot.z-old.z;
      const intersects=e=>{const t=clamp(((e.x-old.x)*dx+(e.z-old.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(e.x-old.x-dx*t,e.z-old.z-dz*t)<(move.radius||.38)+.38;};
      const targets=[...this.enemies.filter(e=>!e.dead),...this.crates.filter(c=>c.hp>0)].filter(e=>!shot.targets.has(e.id)&&intersects(e)).sort((a,b)=>distance(old,a)-distance(old,b));
      for(const target of targets){
        shot.targets.add(target.id);
        if(target.type)this.hitEnemy(p,target,{...move,move,kind:'technique',facing:Math.sign(shot.vx)||shot.facing});
        else {target.hp-=move.damage*p.def.power;if(target.hp<=0){this.pickups.push({id:`food-${target.id}`,x:target.x,z:target.z,life:30});this.emit('break',{x:target.x,z:target.z});}}
        this.emit('projectileHit',{x:target.x,z:target.z,color:move.color});
        if(shot.bounces){
          const next=this.enemies.filter(e=>!e.dead&&!shot.targets.has(e.id)&&distance(e,target)<6).sort((a,b)=>distance(a,target)-distance(b,target))[0];
          if(next){shot.bounces--;shot.x=target.x;shot.z=target.z;const aim=direction(shot,next);shot.vx=aim.x*move.speed;shot.vz=aim.z*move.speed;break;}
        }
        if(!move.returning&&shot.targets.size>=shot.pierce){shot.life=0;break;}
      }
      if(!move.returning&&(shot.distance>=move.range||Math.abs(shot.x)>19||Math.abs(shot.z)>6))shot.life=0;
    }
    this.projectiles=this.projectiles.filter(shot=>shot.life>0);
  }
  updateEnemy(e,dt) {
    if (e.dead) return;
    e.slow=Math.max(0,e.slow-dt);
    if(e.airY>0||e.airVelocity>0){e.airVelocity-=18*dt;e.airY=Math.max(0,e.airY+e.airVelocity*dt);if(!e.airY)e.airVelocity=0;e.attack=null;}
    e.hurt=Math.max(0,e.hurt-dt); e.cooldown=Math.max(0,e.cooldown-dt);
    e.moving=false;
    if (e.stun>0||e.airY>0) { e.stun=Math.max(0,e.stun-dt);e.moving=false;return; }
    const targets=this.players.filter(p=>p.hp>0);
    const target=targets.sort((a,b)=>distance(e,a)-distance(e,b))[0];
    if (!target) return;
    if (e.type==='boss' && e.hp<e.maxHp*.5 && !e.enraged) {
      e.enraged=true; e.speed=3.2;
      this.emit('announce',{title:'NO MORE GAMES.',kicker:'THE COLLECTOR / ENRAGED'});
    }
    if (e.attack) {
      const a=e.attack; a.time+=dt;
      if (!a.hit && a.time>=a.windup) {
        a.hit=true;
        this.emit('enemyStrike',{x:a.x,z:a.z,radius:a.radius,boss:e.type==='boss'});
        for (const p of this.players) if (p.hp>0 && distance(p,a)<a.radius) this.damagePlayer(p,(e.type==='boss'?24:e.type==='brute'?17:10)*this.multiplier,e);
      }
      if (a.time>a.windup+.45) { e.attack=null; e.cooldown=e.enraged?.65:1.05; }
      return;
    }
    const d=distance(e,target);
    e.facing=Math.sign(target.x-e.x)||e.facing;
    if (d>1.8) {
      const v=direction(e,target), speed=e.speed*(d>9?1.25:1)*(e.slow>0?.45:1);
      e.x+=v.x*speed*dt; e.z+=v.z*speed*dt; e.moving=true; e.walk+=dt*9;
    } else if (!e.cooldown && this.enemies.filter(q=>q.attack && !q.attack.hit).length<(this.players.length+1)) {
      const boss=e.type==='boss';
      e.attack={time:0,windup:boss?.85:e.type==='runner'?.45:.65,hit:false,
        x:boss?e.x:target.x,z:boss?e.z:target.z,radius:boss?3.6:1.45};
      this.emit('telegraph',{id:e.id});
    }
    e.x=clamp(e.x,-16,16); e.z=clamp(e.z,-4,4);
  }
  damagePlayer(p,damage,source) {
    if (p.invuln>0 || p.hp<=0) return;
    if(p.counter){
      const move=p.counter.move;p.counter=null;p.invuln=.5;p.attack=null;p.buffer=null;
      if(source.x!==p.x)p.facing=Math.sign(source.x-p.x);
      this.resolveAttack(p,{...move,move,kind:'technique',facing:p.facing});
      // The counter already dealt damage; this recovery animates the riposte
      // without scheduling another hit or charging energy a second time.
      p.attack={kind:'heavy',time:0,windup:0,duration:.3,hit:true,damage:0,range:move.range};
      this.emit('float',{x:p.x,z:p.z,text:'COUNTER!',color:'#6fe4ed'});return;
    }
    const guarded=p.guard&&!p.attack&&p.dodge<=0&&(source.x-p.x)*p.facing>=-.1&&Math.abs(source.z-p.z)<2.4;
    const armored=!!p.attack?.move?.armor;
    if(guarded){damage*=.25;this.emit('float',{x:p.x,z:p.z,text:'GUARD',color:'#6fe4ed'});}
    if(armored)damage*=.5;
    const absorbed=Math.min(p.shield,damage);p.shield-=absorbed;damage-=absorbed;
    if(absorbed)this.emit('float',{x:p.x,z:p.z,text:'SHIELD',color:'#6fe4ed'});
    p.hp=Math.max(0,p.hp-damage);p.invuln=.7;p.hurt=guarded||armored||!damage?0:.25;
    if(!armored&&!guarded&&damage>0){p.attack=null;p.buffer=null;p.command=createCommandState();}p.revive=0;
    const v=direction(source,p); p.x=clamp(p.x+v.x*.6,-16,16); p.z=clamp(p.z+v.z*.6,-4,4);
    this.comboTimer=Math.min(this.comboTimer,.6);
    if(damage>0)this.emit('playerHit',{player:p.id,x:p.x,z:p.z,damage:Math.round(damage)});
    if (!p.hp) { p.down=25; this.emit('announce',{title:`${p.def.name.toUpperCase()} IS DOWN`,kicker:this.players.length>1?'STAY CLOSE / HOLD REVIVE':'END OF THE ROAD'}); }
  }
  updateRevives(inputs,dt) {
    for (const down of this.players) {
      if (down.hp>0) continue;
      const helper=this.players.find(p=>p!==down && p.hp>0 && !p.attack && p.dodge<=0 && inputs[p.index]?.revive && distance(p,down)<2.3 && down.down>0);
      down.revive=helper ? down.revive+dt:Math.max(0,down.revive-dt*.7);
      if (down.revive>=2) {
        down.hp=down.def.hp*.45; down.invuln=2; down.down=0; down.revive=0; this.revives++;
        this.emit('heal',{x:down.x,z:down.z,text:'BACK IN IT'});
      }
    }
  }
  clearWave() {
    this.projectiles=[];this.resetInputs();
    if (this.stage===this.map.stages.length-1 && this.wave===3) { this.finish(true); return; }
    this.score+=500;
    for (const p of this.players) {
      p.hp=Math.min(p.def.hp,Math.max(p.hp,p.def.hp*.35)+15); p.down=0; p.revive=0; p.invuln=2; p.sp=Math.min(100,p.sp+15);
    }
    if (this.wave===3) {
      this.stage++; this.wave=0; this.makeCrates(); this.pickups=[];
      this.emit('stage',{stage:this.stage});
      this.emit('announce',{title:this.map.stages[this.stage].name,kicker:`0${this.stage+1} / KEEP THE CREW MOVING`});
      this.delay=3.8;
    } else {
      this.emit('announce',{title:this.map.clearTitle,kicker:'WAVE CLEAR / HEALTH RESTORED'}); this.delay=2.8;
    }
  }
  finish(won) {
    this.projectiles=[];this.resetInputs();
    this.status=won?'won':'lost';
    if (won) this.score+=5000+Math.max(0,Math.round(900-this.elapsed))*10;
    this.emit('finish',{won});
  }
}
