// Small additive poses over each character's own fitted rig. The travel and
// enemy launch are simulation-owned; this layer only supplies visual motion.
export function techniqueAnimationData(data) {
  const attack=data.attack;
  return attack?.move?{...data,attack:{...attack,kind:attack.move.style==='projectile'?'light':'heavy'}}:data;
}
export function poseTechnique(rig,visual,data,reducedMotion=false) {
  const a=data.attack,move=a?.move;
  const guarding=data.guard||data.counter;
  const arms=rig?.arms||[rig?.bones.upperArmL,rig?.bones.upperArmR];
  if(guarding&&!a){
    arms.forEach((arm,i)=>{if(arm){arm.rotation.x=-.22;arm.rotation.z=(i?1:-1)*.11;}});
    visual.rotation.x=.05;return;
  }
  if(!move)return;
  const progress=Math.min(1,a.time/a.duration),pulse=Math.sin(progress*Math.PI),style=move.style;
  if(style==='leap')visual.position.y+=pulse*.72;
  if(style==='launch')visual.position.y+=pulse*.2;
  if(style==='quake'){visual.position.y+=Math.sin(Math.min(1,a.time/a.windup)*Math.PI)*.22;visual.rotation.x=pulse*.1;}
  if(style==='dash')visual.rotation.x=-pulse*.2;
  if(style==='spin'){
    visual.rotation.y=reducedMotion?0:progress*Math.PI*2;
    arms.forEach((arm,i)=>{if(arm)arm.rotation.z=(i?1:-1)*pulse*.4;});
  }
  if(style==='launch'||style==='leap')arms.forEach((arm,i)=>{if(arm&&(data.def.procedural||i===1))arm.rotation.x-=pulse*.2;});
  if(style==='support'||style==='counter')arms.forEach((arm,i)=>{if(arm){arm.rotation.x=-pulse*.25;arm.rotation.z=(i?1:-1)*pulse*.14;}});
  if(style==='blink')visual.rotation.z=-pulse*.14;
}
