// LF2-inspired commands, expressed in actions rather than device-specific keys.
// Forward/back are locked to the facing at Guard, even if movement turns later.
export const COMMAND_WINDOW=1.15;
export const COMMAND_GAP=.65;
export const COMMANDS=[
  {slot:'forward',direction:'forward',finish:'light',label:'Guard → Forward → Light'},
  {slot:'rising',direction:'up',finish:'light',label:'Guard → Up → Light'},
  {slot:'area',direction:'down',finish:'heavy',label:'Guard → Down → Heavy'},
  {slot:'defense',direction:'back',finish:'heavy',label:'Guard → Back → Heavy'},
];
const move=(id,name,slot,style,cost,description,options={})=>Object.freeze({id,name,slot,style,cost,description,cooldown:3,windup:.16,duration:.62,damage:0,range:3,lane:1.5,knockback:.8,...options});
export const TECHNIQUES=Object.freeze({
  andy:[
    move('paw-wave','Paw Wave','forward','projectile',20,'Send a golden paw wave down your lane.',{damage:24,range:11,speed:14,color:0xffcd69}),
    move('rising-bear','Rising Bear','rising','launch',25,'A rising paw uppercut launches nearby enemies.',{damage:33,launch:5.2,range:2.8,color:0xffdf91}),
    move('honey-cyclone','Honey Cyclone','area','spin',35,'Three sweeping paw hits catch enemies on every side.',{damage:13,hits:3,interval:.17,range:3.4,duration:.85,color:0xffbc42}),
    move('honey-guard','Honey Guard','defense','support',30,'Recover 12 HP and wrap yourself in a 22-point shield for 4 seconds.',{heal:12,shield:22,buffTime:4,cooldown:8,color:0xffd77a}),
  ],
  angus:[
    move('iron-shoulder','Iron Shoulder','forward','dash',25,'Armor through a charge and shatter a guard. Incoming damage is halved.',{damage:42,travel:3.3,armor:true,breakGuard:true,knockback:2.1,windup:.22,color:0xe8a46c}),
    move('freight-uppercut','Freight Uppercut','rising','launch',30,'A slow, crushing launcher breaks guards and throws foes high.',{damage:45,launch:6,breakGuard:true,windup:.26,duration:.8,color:0xffb77d}),
    move('seismic-stomp','Seismic Stomp','area','quake',45,'Crack the ground in a wide ring, breaking guards and slowing foes.',{damage:48,range:4.6,breakGuard:true,slow:2,knockback:1.6,windup:.32,duration:.88,color:0xef9b56}),
    move('iron-wall','Iron Wall','defense','counter',25,'For 1.3 seconds, stop one incoming hit and answer with a guard-breaking blow.',{counterTime:1.3,damage:38,breakGuard:true,range:3.2,cooldown:6,color:0xddb99b}),
  ],
  xiaonu:[
    move('ribbon-dart','Ribbon Dart','forward','projectile',20,'A pink ribbon pierces up to three enemies in a lane.',{damage:23,range:12,speed:18,pierce:3,color:0xff86be}),
    move('sky-ribbon','Sky Ribbon','rising','leap',25,'Leap into a rising kick and juggle enemies into the air.',{damage:34,launch:6.5,travel:1.4,range:2.8,color:0xffb3d8}),
    move('petal-tempest','Petal Tempest','area','dash',35,'Rush forward with four rapid, close-range kicks.',{damage:11,hits:4,interval:.13,travel:4.3,range:2.2,duration:.9,color:0xf768b4}),
    move('afterimage-step','Afterimage Step','defense','blink',25,'Slip backward through danger, then move 45% faster for 3 seconds.',{travel:2.6,buffTime:3,speedBoost:1.45,cooldown:5,color:0xe9b1ff}),
  ],
  gary:[
    move('neon-burst','Neon Burst','forward','projectile',25,'Fire three precise blue shots down your lane.',{damage:12,hits:3,interval:.12,range:13,speed:20,duration:.7,color:0x72c5ff}),
    move('skyhook','Skyhook','rising','launch',25,'A quick uppercut sets up an airborne follow-up.',{damage:30,launch:5.5,windup:.1,duration:.5,color:0xa0dfff}),
    move('alley-ricochet','Alley Ricochet','area','projectile',35,'A trick shot chains to two more nearby enemies, even across lanes.',{damage:27,range:12,speed:17,bounces:2,color:0x66f4f0}),
    move('ace-counter','Ace Counter','defense','counter',30,'Read one hit within 1 second, negate it, and return a powerful cross.',{counterTime:1,damage:52,range:4,breakGuard:true,cooldown:5,color:0xb4eaff}),
  ],
  quokka:[
    move('smile-pulse','Smile Pulse','forward','projectile',20,'A warm pulse slows its target for 2.5 seconds.',{damage:20,range:9,speed:12,slow:2.5,radius:.65,color:0xeac38c}),
    move('joey-hop','Joey Hop','rising','leap',25,'A springy, double-paw hop pops enemies up and away.',{damage:32,launch:4.7,travel:1,knockback:1.4,color:0xf4d4a1}),
    move('pouch-quake','Pouch Quake','area','quake',35,'Land a plush belly bounce that pushes a whole crowd back and slows them.',{damage:34,range:4.2,knockback:3.3,slow:2.5,windup:.25,duration:.8,color:0xd5aa70}),
    move('still-smiling','Still Smiling','defense','support',40,'You and a nearby partner regain 24 HP and gain an 18-point shield for 4 seconds.',{heal:24,shield:18,teamRadius:3.2,buffTime:4,cooldown:10,color:0xf1da9d}),
  ],
  maltese:[
    move('love-letter','Love Letter','forward','projectile',20,'Send a heart-shaped bolt; landing it restores 8 of your HP.',{damage:23,healOnHit:8,range:10,speed:13,color:0xffa5c2,shape:'heart'}),
    move('puppy-pounce','Puppy Pounce','rising','leap',25,'Pounce with both tiny paws and lift your target off the ground.',{damage:29,travel:1.7,launch:5.1,range:2.6,color:0xffd4e5}),
    move('zoomie-spiral','Zoomie Spiral','area','spin',35,'Four fast puppy spins hit every enemy within paw reach.',{damage:10,hits:4,interval:.14,range:3.1,duration:.86,color:0xff84b0}),
    move('warm-cuddle','Warm Cuddle','defense','support',35,'Share 18 HP and an 8-point shield with a partner within 4 units.',{heal:18,shield:8,teamRadius:4,buffTime:3,cooldown:8,color:0xffbed7}),
  ],
  'golden-retriever':[
    move('fetch','Fetch!','forward','projectile',25,'Throw a golden bone that can hit once going out and once coming home.',{damage:19,range:7,speed:14,returning:true,pierce:8,color:0xffc95c,shape:'bone'}),
    move('golden-bound','Golden Bound','rising','leap',25,'Bound forward with a solid, two-paw launcher.',{damage:37,travel:1.5,launch:5,knockback:1.2,color:0xffdb8d}),
    move('tailwind-sweep','Tailwind Sweep','area','spin',30,'A broad tail sweep knocks crowds away and slows them for 2 seconds.',{damage:32,range:4,knockback:2.8,slow:2,duration:.72,color:0xeeb95e}),
    move('pack-promise','Pack Promise','defense','support',35,'Protect yourself and a partner within 4 units with a 40-point shield for 5 seconds.',{shield:40,teamRadius:4,buffTime:5,cooldown:9,color:0xffe7ad}),
  ],
});
export const techniquesFor=id=>TECHNIQUES[id]||[];
export const commandFor=move=>COMMANDS.find(command=>command.slot===move.slot);
export const techniqueById=id=>Object.values(TECHNIQUES).flat().find(move=>move.id===id);

export function createCommandState(){return {stage:0,direction:null,facing:1,started:0,last:0,held:{},axis:null};}
export function resetCommand(state){state.stage=0;state.direction=null;}
export function commandProgress(state){return state.stage===1?'GUARD → …':state.stage===2?`GUARD → ${state.direction.toUpperCase()} → …`:'';}
export function readCommand(state,input,now,facing) {
  if(now-state.last>COMMAND_GAP||now-state.started>COMMAND_WINDOW)resetCommand(state);
  let tokens=input.tokens;
  // Direct simulation callers can supply raw states; the browser supplies
  // chronological edge tokens so fast taps survive slow frames and hit-stop.
  if(!tokens){
    tokens=[];
    if(input.guard&&!state.held.guard)tokens.push('guard');
    const x=input.x||0,z=input.z||0,magnitude=Math.max(Math.abs(x),Math.abs(z));
    const axis=magnitude>=.5?(Math.abs(z)>Math.abs(x)?z<0?'up':'down':x<0?'left':'right'):magnitude<.25?null:state.axis;
    if(axis&&axis!==state.axis)tokens.push(axis);state.axis=axis;
    for(const action of ['light','heavy','special','dodge'])if(input[action]&&!state.held[action])tokens.push(action);
  }
  for(const action of ['guard','light','heavy','special','dodge'])state.held[action]=!!input[action];
  let match=null;
  for(const token of tokens.slice(-24)){
    if(match)break;
    if(token==='guard'){state.stage=1;state.started=state.last=now;state.facing=facing;state.direction=null;continue;}
    if(['up','down','left','right'].includes(token)){
      const direction=token==='left'||token==='right'?((token==='right'?1:-1)===state.facing?'forward':'back'):token;
      if(state.stage===1){state.stage=2;state.direction=direction;state.last=now;}
      else if(state.stage===2&&state.direction!==direction)resetCommand(state);
      continue;
    }
    if(['light','heavy'].includes(token)&&state.stage===2){
      const command=COMMANDS.find(command=>command.direction===state.direction&&command.finish===token);
      if(command)match={slot:command.slot,facing:state.facing};
    }
    if(['light','heavy','special','dodge'].includes(token))resetCommand(state);
  }
  return match;
}
