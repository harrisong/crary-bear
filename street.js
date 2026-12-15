import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { StreetRun, FIGHTERS, clamp } from './combat.mjs?v=secret-combos-1';
import { techniquesFor, commandFor, commandProgress } from './techniques.mjs';
import { CombatInputs, INPUT_MAPS as maps, mergeBufferedInput } from './controls.mjs';
import { techniqueAnimationData, poseTechnique } from './technique-motion.js';
import { MAPS, getMap } from './maps.mjs';
import { buildAirport } from './airport-map.js';
import { buildMTR, buildSacredHeart, buildOceanPark } from './hong-kong-maps.js';
import { createMalteseRig } from './maltese-character.js?v=line-dog-2';
import { createRetrieverRig } from './retriever-character.js';
import { createQuokkaRig } from './quokka-character.js';
import { StreetAudio } from './audio.js?v=secret-combos-1';
import { createCharacterRig, animateCharacterRig, createCharacterEnvironment, createContactShadow } from './character-rig.js';

const $=id=>document.getElementById(id);
const audio=new StreetAudio();
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const colors=[0xdfff64,0x6fe4ed];
const proceduralRigs={maltese:createMalteseRig,'golden-retriever':createRetrieverRig,quokka:createQuokkaRig};
const config={mode:'coop',fighters:[0,1],editing:0,map:'street',quality:matchMedia('(pointer:coarse)').matches?'low':'high'};
let run=null, mode='menu', renderer, composer, scene, camera, rain, rainPositions;
let lastTime=0, time=0, shake=0, freeze=0, announcementTime=0, previewVersion=0;
let best=0;
try {best=Number(localStorage.getItem('crary-after-dark-best'))||0;} catch { /* Storage can be unavailable in private embeds. */ }
const actors=new Map(), previews=[], effects=[], floats=[], crateViews=new Map(), pickupViews=new Map();
const inputsController=new CombatInputs();let bufferedInputs=[null,null];
const projectileViews=new Map(),discovered=new Set();
try{const saved=JSON.parse(localStorage.getItem('crary-secret-techniques')||'[]');if(Array.isArray(saved))for(const id of saved)discovered.add(id);}catch{/* Discovery still works when storage is unavailable. */}
const loader=new GLTFLoader(), modelCache=new Map();
const camTarget=new THREE.Vector3(0,1,0), cameraDestination=new THREE.Vector3();
const v3=new THREE.Vector3();
let activeWorld, mainLight;
let characterEnvironment;
const worlds=new Map();

function material(color,emissive=false) {
  return emissive ? new THREE.MeshBasicMaterial({color,toneMapped:false}) : new THREE.MeshStandardMaterial({color,roughness:.68,metalness:.18});
}
function box(parent,x,y,z,w,h,d,color,glow=false) {
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color,glow));
  m.position.set(x,y,z);m.castShadow=!glow;m.receiveShadow=true;parent.add(m);return m;
}
function ball(parent,x,y,z,r,color,sx=1,sy=1,sz=1) {
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),material(color));
  m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;
}
function ring(parent,color,radius=1,width=.05) {
  const m=new THREE.Mesh(new THREE.RingGeometry(radius-width,radius,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false,toneMapped:false}));
  m.rotation.x=-Math.PI/2;m.position.y=.035;parent.add(m);return m;
}
function textTexture(text,color='#dfff64',background='#101c25',width=1024,height=256) {
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const ctx=c.getContext('2d');ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
  ctx.strokeStyle=color;ctx.lineWidth=5;ctx.strokeRect(10,10,width-20,height-20);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.font=`900 ${height*.54}px Arial`;
  const fontSize=height*.54*Math.min(1,(width-50)/ctx.measureText(text).width);ctx.font=`900 ${fontSize}px Arial`;
  ctx.shadowColor=color;ctx.shadowBlur=Math.min(12,height*.04);ctx.fillText(text,width/2,height/2);
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
function sign(parent,text,x,y,z,w,h,color) {
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:textTexture(text,color,'#101c25',1024,Math.max(64,Math.round(1024*h/w))),toneMapped:false}));
  m.position.set(x,y,z);parent.add(m);return m;
}
function dispose(root) {
  root.removeFromParent();
  root.traverse(o=>{
    if(o.userData.shared) return;
    o.geometry?.dispose();
    const materials=Array.isArray(o.material)?o.material:[o.material];
    materials.forEach(m=>{if(m){m.map?.dispose();m.dispose();}});
  });
}
function loadModel(path) {
  if(!modelCache.has(path)) modelCache.set(path,loader.loadAsync(path).then(gltf=>{
    gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.userData.shared=true;}});
    return gltf.scene;
  }).catch(err=>{console.warn(`Using built-in fallback for ${path}`,err.message);return null;}));
  return modelCache.get(path);
}
async function loadFighterModel(id) {
  return await loadModel(`./models/${id}_refined.glb`) || await loadModel(`./models/${id}_painted.glb`);
}
async function prop(parent,file,x,z,size,rotation=0) {
  const model=await loadModel(`./models/scenes/retro-urban/${file}.glb`);
  if(!model) return;
  const root=new THREE.Group(), object=model.clone(true), bounds=new THREE.Box3().setFromObject(object), extent=bounds.getSize(new THREE.Vector3()), center=bounds.getCenter(new THREE.Vector3());
  const s=size/Math.max(extent.x,extent.y,extent.z);object.scale.setScalar(s);object.position.set(-center.x*s,-bounds.min.y*s,-center.z*s);
  root.add(object);root.position.set(x,0,z);root.rotation.y=rotation;parent.add(root);
}
function buildStreet() {
  const arena=new THREE.Group(),stageSets=[];arena.name='Night Market';
  box(arena,0,-.22,0,110,.4,50,0x101a26);
  const road=box(arena,0,-.015,0,95,.06,12,0x192733);road.material.roughness=.27;road.material.metalness=.55;
  // Asphalt grain, lane paint and puddles give the ground scale under oblique light.
  const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#727d83';ctx.fillRect(0,0,256,256);
  for(let i=0;i<9000;i++){const n=80+Math.random()*70;ctx.fillStyle=`rgba(${n},${n},${n},.3)`;ctx.fillRect(Math.random()*256,Math.random()*256,1,1);}
  const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(28,4);road.material.map=tex;
  for(const z of [-6.3,6.3]) {box(arena,0,.05,z,100,.18,.5,0x687282);box(arena,0,.06,z+Math.sign(z)*1.6,100,.15,2.8,0x293746);}
  for(let x=-46;x<48;x+=5) box(arena,x,.024,.5,2.5,.012,.11,0x9b9570);
  for(let x=-46;x<48;x+=2.5) box(arena,x,.035,-5.7,1.3,.012,.13,0x737659);
  for(let i=0;i<30;i++) {
    const m=new THREE.Mesh(new THREE.CircleGeometry(.7+Math.random(),20),new THREE.MeshStandardMaterial({color:i%2?0x304653:0x252a47,roughness:.08,metalness:.8,transparent:true,opacity:.5,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.set((Math.random()-.5)*80,.025,(Math.random()-.5)*10);m.scale.y=.25+Math.random()*.5;arena.add(m);
  }
  // Layered skyline and storefronts: deliberately keep the fighting lane clear.
  for(let i=-6;i<=6;i++) {
    const x=i*8.2,h=10+Math.random()*12;
    box(arena,x,h/2,-13,8,h,7,[0x162432,0x202638,0x243642][(i+6)%3]);
    box(arena,x,4,-9.35,7.7,.22,.3,0x384556);
    box(arena,x,7.8,-9.35,7.7,.16,.3,0x384556);
    for(let row=0;row<4;row++) for(let col=0;col<4;col++) {
      const lit=Math.random()>.35;
      box(arena,x-2.8+col*1.8,6+row*3,-9.43,1,1.55,.06,lit?(col%2?0x639398:0xa79867):0x101725,lit);
    }
    box(arena,x,1.8,-9.38,6.6,3.4,.15,0x101821);
    for(let k=0;k<10;k++) box(arena,x, .3+k*.3,-9.25,6.3,.04,.04,0x3b4657);
    box(arena,x,3.9,-8.9,7,.17,1.5,i%2?0x452f44:0x235252);
    const neon=i%2?'#ff7097':'#74e4e9';
    sign(arena,['NOODLE CLUB','OPEN LATE','夜市 NIGHT MARKET','BEAR MART','RECORDS','PAWN SHOP','AFTER HOURS'][(i+7)%7],x,4.8,-9.15,6.3,1.25,neon);
    box(arena,x,3.82,-8.15,6.8,.04,.04,i%2?0xff538a:0x53dbdf,true);
    // Stylized wet-road neon streaks, kept subtle rather than mirror geometry.
    const reflection=new THREE.Mesh(new THREE.PlaneGeometry(5.5,4),new THREE.MeshBasicMaterial({color:i%2?0xff538a:0x53dbdf,transparent:true,opacity:.018,depthWrite:false}));
    reflection.rotation.x=-Math.PI/2;reflection.position.set(x,.03,-3.3);arena.add(reflection);
  }
  for(let i=-5;i<=5;i++) {
    const x=i*11+4,h=18+Math.random()*18;
    box(arena,x,h/2,-24,8,h,8,0x101a2a);
    for(let y=4;y<h;y+=3) for(let j=-2;j<=2;j++) if(Math.random()>.4) box(arena,x+j*1.2,y,-19.95,.4,.7,.05,0x476577,true);
  }
  // Overhead utility lines, paper lanterns and street lamps.
  for(const x of [-19,-7,7,19]) {
    box(arena,x,4.5,-6.8,.12,9,.12,0x3b4b5a);
    box(arena,x,8.9,-5.6,.12,.12,2.4,0x3b4b5a);
    box(arena,x,8.78,-4.5,.65,.07,.4,0xd3e9f0,true);
  }
  for(let i=0;i<21;i++) {
    const x=-30+i*3,y=8.3+Math.pow(x/30,2)*2;
    const lantern=ball(arena,x,y,-7.8,.24,i%3?0xdd7458:0xe7c876,1,1.4,1);
    lantern.material.emissive.set(i%3?0xff613c:0xffba4d);lantern.material.emissiveIntensity=1.1;
  }
  const cablePoints=[];for(let i=0;i<=60;i++) {const x=-30+i;cablePoints.push(new THREE.Vector3(x,8.65+Math.pow(x/30,2)*2,-7.8));}
  arena.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cablePoints),new THREE.LineBasicMaterial({color:0x56616a})));
  const stageSign=sign(arena,'夜市 / NIGHT MARKET',0,10,-8.5,10,1.9,'#dfff64');
  sign(arena,'24',-18,6.8,-8.2,1.7,3.4,'#ff668e');
  sign(arena,'熊',17.5,7,-8.2,2,3.7,'#6fe4ed');
  for(const [x,color] of [[-12,0xff487e],[12,0x42dbe7]]) {const light=new THREE.PointLight(color,55,28,2);light.position.set(x,5,-5);arena.add(light);}
  const stageGlow=new THREE.PointLight(0xdfff64,30,25,2);stageGlow.position.set(0,7,-5);arena.add(stageGlow);
  // Existing Kenney props from the project's asset library.
  prop(arena,'detail-dumpster-closed',-14,-7.5,2.7,.25);
  prop(arena,'detail-bench',8,-7.2,3.1);
  prop(arena,'truck-grey',24,-5,6.5,-Math.PI/2);
  prop(arena,'pallet',-9,-7.3,1.9);
  prop(arena,'detail-barrier-strong-type-a',-18,1,3,Math.PI/2);
  prop(arena,'detail-barrier-strong-type-a',18,1,3,Math.PI/2);
  // Rain is one draw call; the number of drops is reduced in performance mode.
  rainPositions=new Float32Array(1800*3);
  for(let i=0;i<rainPositions.length;i+=3){rainPositions[i]=(Math.random()-.5)*80;rainPositions[i+1]=Math.random()*24;rainPositions[i+2]=(Math.random()-.5)*32;}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
  rain=new THREE.Points(geometry,new THREE.PointsMaterial({color:0xb6cfdd,size:.035,transparent:true,opacity:.42,depthWrite:false}));rain.visible=!reducedMotion;arena.add(rain);
  batchStaticGeometry(arena);
  for(let stage=0;stage<3;stage++){const group=new THREE.Group();arena.add(group);stageSets.push(group);group.visible=stage===0;}
  // The second encounter runs beneath an elevated rail line.
  for(const x of [-20,-10,10,20]) {box(stageSets[1],x,5.5,-8,1.2,11,1.6,0x475363);box(stageSets[1],x,1,-7.1,1.25,1.8,.12,0xb4a963);}
  box(stageSets[1],0,11.5,-9,65,1.3,6,0x394859);
  box(stageSets[1],0,12.3,-6.2,65,.15,.2,0x6fe4ed,true);
  for(let x=-30;x<=30;x+=3)box(stageSets[1],x,12.8,-6.3,.06,1,.06,0x657580);
  // The final block is the enforcer's barricaded turf.
  for(const x of [-16,-8,8,16]) {
    sign(stageSets[2],'THE COLLECTOR',x,6.7,-8.7,2.4,3.6,'#ff668e');
    box(stageSets[2],x,1,-6.7,3.3,1.8,.9,0x333442);
    box(stageSets[2],x,1.4,-6.2,3.2,.2,.05,0xff668e,true);
  }
  stageSets.forEach(batchStaticGeometry);
  return {root:arena,stageSets,stageSign,stageGlow};
}

function batchStaticGeometry(group) {
  // Hundreds of windows and facade pieces become a few material batches.
  const batches=new Map();
  for(const object of [...group.children]) {
    if(!object.isMesh || object.material.map || object.material.transparent)continue;
    const m=object.material;
    const key=[m.type,m.color.getHex(),m.emissive?.getHex(),m.emissiveIntensity,m.roughness,m.metalness,object.castShadow,object.receiveShadow].join(':');
    if(!batches.has(key))batches.set(key,[]);batches.get(key).push(object);
  }
  for(const objects of batches.values()) {
    if(objects.length<2)continue;
    const geometries=objects.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);});
    const merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());
    if(!merged)continue;
    const combined=new THREE.Mesh(merged,objects[0].material);combined.castShadow=objects[0].castShadow;combined.receiveShadow=objects[0].receiveShadow;group.add(combined);
    objects.forEach((o,i)=>{o.removeFromParent();o.geometry.dispose();if(i)o.material.dispose();});
  }
}

function fallbackCharacter(def,enemy=false) {
  const g=new THREE.Group(), bear=!enemy && ['andy','angus','quokka'].includes(def.id);
  const color=def.color || 0x77456b;
  ball(g,0,1.05,0,.59,color,1,1.15,.78);
  ball(g,0,2.02,0,bear?.55:.39,bear?color:0xc09a85,1,1,.9);
  if(bear) {
    for(const x of [-.4,.4]) {ball(g,x,2.4,0,.2,color);ball(g,x,2.4,.14,.11,0xe8b69a);}
    ball(g,0,1.89,.42,.26,0xeed4aa,1,.7,.6);ball(g,0,2,.58,.065,0x211b21);
    ball(g,0,1,.43,.35,0xeed4aa,1,1,.3);
  } else {
    ball(g,0,2.24,-.03,.4,enemy?0x182234:0x327fae,1,.6,1);
    box(g,0,1.87,.34,.65,.22,.1,enemy?0x202839:0xd1849c);
  }
  for(const x of [-.15,.15]) ball(g,x,2.08,bear?.49:.34,.045,enemy?0xff466b:0x141922);
  const limbs={};
  for(const [name,x,y,length,radius] of [['armL',-.6,1.52,.58,.19],['armR',.6,1.52,.58,.19],['legL',-.26,.62,.4,.22],['legR',.26,.62,.4,.22]]) {
    const joint=new THREE.Group();joint.position.set(x,y,0);g.add(joint);
    const m=new THREE.Mesh(new THREE.CapsuleGeometry(radius,length,4,10),material(name.startsWith('leg')&&!bear?0x202738:color));m.position.y=-length/2;m.castShadow=true;joint.add(m);
    if(name.startsWith('arm')) ball(joint,0,-length,.04,.23,enemy?0x202839:0xe8bd85);
    limbs[name]=joint;
  }
  g.userData.parts=limbs;
  return g;
}
function makeActor(data,enemy=false) {
  const root=new THREE.Group(), visual=new THREE.Group();root.add(visual);scene.add(root);
  const def=enemy?{id:data.type,color:data.type==='boss'?0x312b42:data.type==='brute'?0x67517c:data.type==='runner'?0x36808b:0x953e62}:data.def;
  const fallback=def.procedural?null:fallbackCharacter(def,enemy);if(fallback)visual.add(fallback);
  if(enemy && data.type==='boss') {
    box(fallback,0,1.1,.5,.85,.9,.16,0x1a2134);
    box(fallback,0,1.37,.6,.75,.09,.04,0xd5b068,true);
    for(const x of [-.7,.7]) {ball(fallback,x,1.65,0,.32,0x30394c);box(fallback,x,1.94,0,.1,.23,.1,0xd5b068);}
    box(fallback,0,2.08,.4,.7,.11,.08,0xff668e,true);
  } else if(enemy && data.type==='brute') {
    box(fallback,-.6,1.1,.27,.5,.75,.18,0x354357);
    box(fallback,-.6,1.1,.38,.09,.65,.02,0x6fe4ed,true);
  }
  const scale=enemy?data.size:def.size;visual.scale.setScalar(scale);
  const marker=ring(root,enemy?0xff668e:colors[data.index],enemy?.55:.85,enemy?.025:.055);
  if(enemy) marker.material.opacity=.3;
  const contactShadow=createContactShadow();contactShadow.scale.setScalar(scale);root.add(contactShadow);
  const aura=new THREE.Mesh(new THREE.SphereGeometry(1.35,16,10),new THREE.MeshBasicMaterial({color:0x6fe4ed,wireframe:true,transparent:true,opacity:.15,depthWrite:false}));
  aura.position.y=1.3*scale;aura.scale.set(scale,scale*1.15,scale);aura.visible=false;root.add(aura);
  let label;
  if(enemy) {label=document.createElement('div');label.className='enemy-health';label.innerHTML='<i></i>';$('world-labels').appendChild(label);}
  else {label=document.createElement('div');label.className='floating-label revive-label';label.hidden=true;$('world-labels').appendChild(label);}
  const actor={root,visual,fallback,marker,contactShadow,aura,label,telegraph:null,rig:null,loaded:false,data,removed:false};
  if(def.procedural) {
    actor.rig=proceduralRigs[def.id](characterEnvironment.texture,{quality:config.quality});visual.add(actor.rig.group);actor.loaded=true;
  } else if(!enemy) loadFighterModel(def.id).then(model=>{
    if(!model || actor.removed) return;
    try {
      actor.rig=createCharacterRig(model,def,characterEnvironment.texture,{anisotropy:Math.min(config.quality==='high'?4:1,renderer.capabilities.getMaxAnisotropy())});
      visual.add(actor.rig.group);fallback.visible=false;actor.loaded=true;
    } catch(error) {console.warn(`Unable to articulate ${def.id}; using animated fallback`,error);}
  });
  root.position.set(data.x,0,data.z);
  return actor;
}
function removeActor(actor) {
  actor.removed=true;actor.label?.remove();actor.rig?.dispose();if(actor.telegraph) dispose(actor.telegraph);dispose(actor.root);
}
function projectLabel(el,x,y,z) {
  v3.set(x,y,z).project(camera);
  el.style.left=`${(v3.x*.5+.5)*innerWidth}px`;el.style.top=`${(-v3.y*.5+.5)*innerHeight}px`;
  el.style.visibility=v3.z>1 || v3.z< -1?'hidden':'visible';
}
function updateActor(actor,data,dt,preview=false) {
  const {root,visual,fallback,marker}=actor;
  root.position.set(data.x,0,data.z);
  const enemy=!!data.type, down=!preview && !enemy && data.hp<=0;
  const attack=data.attack, walking=data.moving, t=data.walk || time;
  const pulse=attack?Math.sin(clamp(attack.time/attack.duration || attack.time/(attack.windup+.45),0,1)*Math.PI):0;
  const facing=preview?-.25:data.facing*(data.def?.procedural?Math.PI/3:Math.PI/2);
  let angle=facing-root.rotation.y;angle=Math.atan2(Math.sin(angle),Math.cos(angle));root.rotation.y+=angle*Math.min(1,dt*18);
  visual.position.y=down?.3:actor.rig?0:data.dodge>0?.12:walking?Math.abs(Math.sin(t))*.15:Math.sin(time*2.2)*.025;
  visual.rotation.z=down?Math.PI/2:actor.rig?0:walking?Math.sin(t)*.055:0;
  visual.rotation.x=down||actor.rig?0:data.dodge>0?-.7:attack?-pulse*.42:0;
  visual.rotation.y=attack?.kind==='special'?Math.sin(attack.time/attack.duration*Math.PI)*.45:0;
  marker.material.color.setHex(down?0xff668e:enemy?0xff668e:colors[data.index]);
  marker.material.opacity=down?.5+Math.sin(time*7)*.3:enemy?.25:.55;
  actor.contactShadow.material.opacity=down?.46:data.dodge>0?.48:.72;
  const p=fallback?.userData.parts;
  if(p) {
    p.armL.rotation.x=walking?-Math.sin(t)*.65:-.2;p.armR.rotation.x=attack?-pulse*2:walking?Math.sin(t)*.65:-.2;
    p.legL.rotation.x=walking?Math.sin(t)*.6:0;p.legR.rotation.x=walking?-Math.sin(t)*.6:0;
  }
  root.visible=!data.dead;
  if(data.hurt>0) visual.scale.setScalar((enemy?data.size:data.def.size)*(1+data.hurt*.18));
  else visual.scale.setScalar(enemy?data.size:data.def.size);
  const animationData=techniqueAnimationData(data);
  if(actor.rig?.animate)actor.rig.animate(animationData,dt,{preview,reducedMotion});
  else if(actor.rig)animateCharacterRig(actor.rig,animationData,dt,{preview,reducedMotion});
  if(!down)poseTechnique(actor.rig,visual,data,reducedMotion);
  visual.position.y+=data.airY||0;
  if(data.airY>0)visual.rotation.z=data.facing*-.25;
  actor.aura.visible=!down&&!enemy&&(data.shield>0||data.counter||data.guard);
  actor.aura.material.color.setHex(data.counter?0xffcf72:0x6fe4ed);
  actor.aura.material.opacity=data.counter?.23:data.guard?.1:.16;
  if(preview) {actor.label.hidden=true;return;}
  if(enemy) {
    actor.label.hidden=data.dead || data.hp===data.maxHp || data.type==='boss';
    actor.label.firstChild.style.width=`${data.hp/data.maxHp*100}%`;
    projectLabel(actor.label,data.x,2.9*data.size,data.z);
    if(attack && !attack.hit && !data.dead) {
      if(!actor.telegraph) actor.telegraph=ring(scene,0xff4766,1,.08);
      actor.telegraph.visible=true;actor.telegraph.position.set(attack.x,.045,attack.z);
      actor.telegraph.scale.setScalar(attack.radius);actor.telegraph.material.opacity=.35+.65*attack.time/attack.windup;
    } else if(actor.telegraph) actor.telegraph.visible=false;
  } else {
    actor.label.hidden=!down;
    if(down) {actor.label.textContent=data.down>0?`HOLD REVIVE · ${Math.round(data.revive/2*100)}% · ${Math.ceil(data.down)}s`:'BACK NEXT WAVE';projectLabel(actor.label,data.x,1.8,data.z);}
  }
}

function addFloat(x,z,text,color='#dfff64',className='') {
  const el=document.createElement('div');el.className=`floating-label ${className}`;el.textContent=text;el.style.color=color;$('world-labels').appendChild(el);
  floats.push({el,x,z,y:2.6,life:.85});
  if(floats.length>40) floats.shift().el.remove();
}
function burst(x,z,color=0xdfff64,count=12,power=1) {
  count=config.quality==='low'?Math.ceil(count/2):count;
  for(let i=0;i<count;i++) {
    const m=new THREE.Mesh(new THREE.BoxGeometry(.07,.07,.22),new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,toneMapped:false}));
    m.position.set(x,1.2,z);scene.add(m);
    effects.push({mesh:m,life:.3+Math.random()*.2,max:.5,vx:(Math.random()-.5)*10*power,vy:Math.random()*7,vz:(Math.random()-.5)*7*power,type:'spark'});
  }
}
function shockwave(x,z,color,radius) {
  const m=ring(scene,color,1,.08);m.position.set(x,.08,z);
  effects.push({mesh:m,life:.5,max:.5,type:'ring',radius});
}
function swipe(e) {
  const m=new THREE.Mesh(new THREE.TorusGeometry(e.kind==='heavy'?1.3:1,.055,6,24,Math.PI*1.2),new THREE.MeshBasicMaterial({color:e.kind==='heavy'?0xffffff:colors[Number(e.player.slice(1))],transparent:true,opacity:.9,depthWrite:false,toneMapped:false}));
  m.position.set(e.x+e.facing,1.45,e.z);m.rotation.set(-.6,e.facing*.4,e.facing>0?-.8:2.2);scene.add(m);
  effects.push({mesh:m,life:.18,max:.18,type:'swipe'});
}
function announce(title,kicker='') {
  $('announcement-title').textContent=title;$('announcement-kicker').textContent=kicker;
  $('announcement').classList.add('active');announcementTime=2.25;
}
function selectMap(id) {
  const map=getMap(id);config.map=map.id;
  if(!worlds.has(map.id)) {
    const builders={'street':buildStreet,'hong-kong-airport':buildAirport,'hong-kong-mtr':buildMTR,'sacred-heart':buildSacredHeart,'ocean-park':buildOceanPark};
    const world=builders[map.id]({box,ball,sign,batchStaticGeometry});
    worlds.set(map.id,world);scene.add(world.root);
  }
  activeWorld=worlds.get(map.id);
  for(const world of worlds.values())world.root.visible=world===activeWorld;
  $('map-select').value=map.id;
  $('map-description').textContent=map.description;
  $('menu-district').textContent=map.shortName;$('menu-location').textContent=map.localName;
  $('start-label').textContent=map.startLabel;
  $('game').setAttribute('aria-label',`Crary Bear 3D arena: ${map.name}`);
  changeStage(0);
}
function changeStage(stage) {
  const map=getMap(config.map),encounter=map.stages[stage];
  const {stageSets,stageSign,stageGlow}=activeWorld;
  stageSets.forEach((group,i)=>group.visible=i===stage);
  const {width,height}=stageSign.geometry.parameters;
  stageSign.material.map.dispose();stageSign.material.map=textTexture(encounter.sign,`#${encounter.accent.toString(16).padStart(6,'0')}`,'#101c25',1024,Math.max(64,Math.round(1024*height/width)));
  stageSign.material.needsUpdate=true;stageGlow.color.setHex(encounter.accent);
  scene.fog.color.setHex(encounter.fog);scene.fog.density=map.fogDensity;scene.background.copy(scene.fog.color);
  $('district-name').textContent=encounter.name;$('stage-number').textContent=`0${stage+1} / ${String(map.stages.length).padStart(2,'0')}`;
  $('objective-title').textContent=map.objective;
}
function processEvents() {
  for(const e of run.drainEvents()) {
    if(e.type==='announce') announce(e.title,e.kicker);
    if(e.type==='stage') changeStage(e.stage);
    if(e.type==='swing') audio.effect('swing');
    if(e.type==='strike') {
      if(e.kind==='special') {shockwave(e.x,e.z,e.team?0x6fe4ed:0xdfff64,e.range);burst(e.x,e.z,0xdfff64,32,2);audio.effect('special');shake=.4;}
      else if(e.kind==='technique'){
        if(e.style==='spin'||e.style==='quake')shockwave(e.x,e.z,e.color,e.range);
        else swipe({...e,kind:'heavy'});
        burst(e.x,e.z,e.color,10,1.2);audio.effect(e.style==='quake'?'heavy':'technique');
      }
      else swipe(e);
    }
    if(e.type==='technique'){
      const fresh=!discovered.has(e.id);discovered.add(e.id);
      try{localStorage.setItem('crary-secret-techniques',JSON.stringify([...discovered]));}catch{/* Keep discoveries in memory. */}
      addFloat(e.x,e.z,`${fresh?'DISCOVERED · ':''}${e.name.toUpperCase()}`,`#${e.color.toString(16).padStart(6,'0')}`,'technique-label');
      shockwave(e.x,e.z,e.color,e.style==='support'?2:1.1);audio.effect('technique');
    }
    if(e.type==='projectileHit')burst(e.x,e.z,e.color,7,.65);
    if(e.type==='hit') {
      if(e.damage) addFloat(e.x,e.z,e.blocked?'BLOCK':e.damage,e.blocked?'#a1a9b8':'#f4f1d5');
      burst(e.x,e.z,e.blocked?0x6fe4ed:0xdfff64,e.heavy?16:9);audio.effect(e.heavy?'heavy':'hit');shake=Math.max(shake,e.heavy?.22:.09);freeze=e.heavy?.065:.035;
      rumble(e.player,e.heavy);
    }
    if(e.type==='ko') {burst(e.x,e.z,0xff668e,15);audio.effect('ko');}
    if(e.type==='enemyStrike') shockwave(e.x,e.z,0xff4766,e.radius);
    if(e.type==='playerHit') {addFloat(e.x,e.z,`−${e.damage}`,'#ff668e');burst(e.x,e.z,0xff668e,8);shake=.18;audio.effect('hurt');}
    if(e.type==='float') addFloat(e.x,e.z,e.text,e.color);
    if(e.type==='heal') {addFloat(e.x,e.z,e.text,'#6fe4ed');shockwave(e.x,e.z,0x6fe4ed,1.5);audio.effect('heal');}
    if(e.type==='break') {burst(e.x,e.z,0xd3a479,18);audio.effect('heavy');}
    if(e.type==='dodge') {shockwave(e.x,e.z,0xa7bcc7,.9);audio.effect('dodge');}
    if(e.type==='finish') showResults(e.won);
  }
}
function updateEffects(dt) {
  for(let i=effects.length-1;i>=0;i--) {
    const f=effects[i];f.life-=dt;const t=1-clamp(f.life/f.max,0,1);
    f.mesh.material.opacity=1-t;
    if(f.type==='spark') {f.mesh.position.x+=f.vx*dt;f.mesh.position.y+=f.vy*dt;f.mesh.position.z+=f.vz*dt;f.vy-=18*dt;f.mesh.rotation.x+=dt*8;}
    if(f.type==='ring') f.mesh.scale.setScalar(.1+t*f.radius);
    if(f.type==='swipe') f.mesh.scale.setScalar(1+t*.4);
    if(f.life<=0){dispose(f.mesh);effects.splice(i,1);}
  }
  for(let i=floats.length-1;i>=0;i--) {
    const f=floats[i];f.life-=dt;f.y+=dt*1.8;f.el.style.opacity=Math.min(1,f.life*3);projectLabel(f.el,f.x,f.y,f.z);
    if(f.life<=0){f.el.remove();floats.splice(i,1);}
  }
}
function syncViews(dt) {
  const entities=[...run.players,...run.enemies], ids=new Set(entities.map(e=>e.id));
  for(const [id,actor] of actors) if(!ids.has(id)){removeActor(actor);actors.delete(id);}
  for(const e of entities) {
    if(!actors.has(e.id)) actors.set(e.id,makeActor(e,!!e.type));
    updateActor(actors.get(e.id),e,dt);
  }
  syncProjectiles();
  const crateIds=new Set(run.crates.filter(c=>c.hp>0).map(c=>c.id));
  for(const [id,m] of crateViews) if(!crateIds.has(id)){dispose(m);crateViews.delete(id);}
  for(const c of run.crates) if(c.hp>0 && !crateViews.has(c.id)) {
    const g=new THREE.Group();
    if(run.map.id==='hong-kong-airport') {
      box(g,0,.65,0,.95,1.1,.65,0x287986);
      for(const x of [-.32,.32]) {box(g,x,.66,.34,.055,.9,.04,0x83bbc5);ball(g,x,.12,0,.13,0x1c2938);box(g,x,1.28,0,.05,.3,.05,0xc8d8df);}
      box(g,0,1.43,0,.7,.07,.07,0xc8d8df);box(g,.25,1.08,.35,.2,.27,.02,0xffd66b);
    } else {
      box(g,0,.55,0,1.1,1.1,1.1,0x987444);
      for(const y of [.14,.95]) box(g,0,y,.565,1.16,.09,.04,0xd4b477);
      box(g,0,.55,.58,.12,1.05,.04,0xd4b477);
    }
    g.position.set(c.x,0,c.z);scene.add(g);crateViews.set(c.id,g);
  }
  const pickupIds=new Set(run.pickups.map(c=>c.id));
  for(const [id,m] of pickupViews) if(!pickupIds.has(id)){dispose(m);pickupViews.delete(id);}
  for(const p of run.pickups) {
    if(!pickupViews.has(p.id)) {const g=new THREE.Group();box(g,0,.35,0,.5,.5,.5,0x6fe4ed,true);box(g,0,.35,.26,.3,.07,.01,0xffffff,true);box(g,0,.35,.27,.07,.3,.01,0xffffff,true);ring(g,0x6fe4ed,.6);scene.add(g);pickupViews.set(p.id,g);}
    const m=pickupViews.get(p.id);m.position.set(p.x,.2+Math.sin(time*4)*.12,p.z);m.rotation.y=time;
  }
}

function syncProjectiles() {
  const ids=new Set(run.projectiles.map(shot=>shot.id));
  for(const [id,mesh] of projectileViews)if(!ids.has(id)){dispose(mesh);projectileViews.delete(id);}
  for(const shot of run.projectiles){
    let root=projectileViews.get(shot.id);
    if(!root){
      root=new THREE.Group();const color=shot.move.color;
      if(shot.move.shape==='heart'){
        const shape=new THREE.Shape();shape.moveTo(0,-.3);shape.bezierCurveTo(-.6,.08,-.34,.55,0,.25);shape.bezierCurveTo(.34,.55,.6,.08,0,-.3);
        root.add(new THREE.Mesh(new THREE.ShapeGeometry(shape,20),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,toneMapped:false})));
      }else if(shot.move.shape==='bone'){
        box(root,0,0,0,.65,.16,.16,color,true);
        for(const x of [-.32,.32])for(const y of [-.09,.09]){const orb=ball(root,x,y,0,.13,color);orb.material.dispose();orb.material=material(color,true);}
      }else{
        const core=ball(root,0,0,0,.27,color,1.6,.8,.8);core.material.dispose();core.material=material(color,true);
        const trail=new THREE.Mesh(new THREE.ConeGeometry(.2,.85,8),material(color,true));trail.rotation.z=-Math.PI/2;trail.position.x=-.55;root.add(trail);
        if(shot.move.id==='paw-wave')for(const z of [-.23,0,.23]){const toe=ball(root,.22,.2,z,.11,color);toe.material.dispose();toe.material=material(color,true);}
      }
      scene.add(root);projectileViews.set(shot.id,root);
    }
    root.position.set(shot.x,1.2,shot.z);
    if(shot.move.shape==='heart')root.quaternion.copy(camera.quaternion);
    else {root.rotation.set(0,-Math.atan2(shot.vz,shot.vx),shot.move.shape==='bone'&&!reducedMotion?time*10:0);}
  }
}

function buildHuds() {
  $('player-huds').innerHTML=run.players.map(p=>`<div class="player-hud" style="--player-color:#${colors[p.index].toString(16)}"><div class="identity"><span>${(p.def.shortName||p.def.name).toUpperCase()}</span><small>PLAYER 0${p.index+1}</small></div><div class="bar"><i id="hp-${p.index}"></i></div><div class="bar special-bar"><i id="sp-${p.index}"></i></div><div class="health-text"><span id="health-${p.index}"></span><span id="special-${p.index}"></span></div><div class="technique-ready" id="techniques-${p.index}">${techniquesFor(p.def.id).map((move,i)=>`<span title="${commandFor(move).label} · ${move.cost} energy">${['→','↑','↓','←'][i]}<b id="move-${p.index}-${i}"></b></span>`).join('')}</div><div class="technique-notice" id="technique-${p.index}" role="status"></div></div>`).join('');
  $('best-score').textContent=`BEST ${String(best).padStart(6,'0')}`;
}
function updateHud() {
  for(const p of run.players) {
    $(`hp-${p.index}`).style.width=`${p.hp/p.def.hp*100}%`;$(`sp-${p.index}`).style.width=`${p.sp}%`;
    $(`health-${p.index}`).textContent=p.hp>0?`${Math.ceil(p.hp)} / ${p.def.hp} HP`:'DOWN · NEED A HAND';
    $(`special-${p.index}`).textContent=p.sp>=100?'SPECIAL READY':`SPECIAL ${Math.floor(p.sp)}%`;
    const notice=commandProgress(p.command)||p.techniqueNotice?.text||(p.counter?'COUNTER READY':p.shield>0?`SHIELD ${Math.ceil(p.shield)}`:p.guard?'GUARD':p.speedTime>0?'AFTERIMAGE SPEED':'GUARD + DIRECTION + HIT');
    if($(`technique-${p.index}`).textContent!==notice)$(`technique-${p.index}`).textContent=notice;
    techniquesFor(p.def.id).forEach((move,i)=>{
      const element=$(`move-${p.index}-${i}`),cooldown=p.techniqueCooldowns[move.id]||0;
      element.textContent=cooldown>0?`${Math.ceil(cooldown)}s`:String(move.cost);element.parentElement.classList.toggle('ready',p.hp>0&&cooldown===0&&p.sp>=move.cost);
    });
  }
  $('score').textContent=String(run.score).padStart(6,'0');
  const alive=run.enemies.filter(e=>!e.dead);
  $('wave-label').textContent=run.delay>0?'REGROUP / NEXT WAVE INCOMING':`WAVE ${run.wave} / 3 · ${alive.length} REMAINING`;
  $('combo').classList.toggle('active',run.combo>1);$('combo-count').textContent=run.combo;
  $('combo-rank').textContent=run.combo>=30?'UNTOUCHABLE':run.combo>=20?'STREET LEGENDS':run.combo>=10?'BAD COMPANY':'GOOD COMPANY';
  $('sync-fill').style.width=`${run.sync}%`;
  $('sync-label').textContent=run.players.length===1?'CO-OP BONUS':run.sync>=100?'SPECIAL = TEAM BLAST':`${Math.floor(run.sync)}% / ALTERNATE HITS`;
  const boss=run.enemies.find(e=>e.type==='boss'&&!e.dead);
  $('boss-hud').hidden=!boss;
  if(boss){$('boss-health').style.width=`${boss.hp/boss.maxHp*100}%`;$('boss-phase').textContent=boss.enraged?'ENRAGED':'DISTRICT ENFORCER';}
}

function pollInputs() {
  const inputs=inputsController.poll(Array.from(navigator.getGamepads?.()||[]));
  if(inputsController.pause) {if(mode==='playing') pauseGame();else if(mode==='paused' && $('help-screen').hidden) resumeGame();}
  return inputs;
}
function rumble(player,heavy) {
  const pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected);
  const actuator=pads[Number(player?.slice(1))]?.vibrationActuator;
  actuator?.playEffect?.('dual-rumble',{duration:heavy?120:60,weakMagnitude:.3,strongMagnitude:heavy?.5:.15})?.catch(()=>{});
}
function clearInput() {inputsController.clear();bufferedInputs=[null,null];run?.resetInputs();}
const gameKeys=new Set(maps.flatMap(m=>Object.values(m)));
window.addEventListener('keydown',e=>{
  if(e.code==='Tab') {
    const modal=['help-screen','result-screen','pause-screen'].map($).find(el=>!el.hidden);
    if(modal) {
      const focusable=[...modal.querySelectorAll('button:not(:disabled),select,a[href],summary')].filter(element=>element.getClientRects().length),first=focusable[0],last=focusable.at(-1);
      if(e.shiftKey && (document.activeElement===first || !modal.contains(document.activeElement))){e.preventDefault();last.focus();}
      else if(!e.shiftKey && (document.activeElement===last || !modal.contains(document.activeElement))){e.preventDefault();first.focus();}
    }
  }
  if(e.code==='Escape' && !e.repeat) {
    if(!$('help-screen').hidden) closeHelp();else if(mode==='playing') pauseGame();else if(mode==='paused') resumeGame();return;
  }
  if(mode!=='playing') return;
  if(gameKeys.has(e.code)) e.preventDefault();
  if(!e.repeat)inputsController.press(e.code);
});
window.addEventListener('keyup',e=>inputsController.release(e.code));
window.addEventListener('blur',()=>{clearInput();if(mode==='playing') pauseGame();});
document.addEventListener('visibilitychange',()=>{if(document.hidden && mode==='playing') pauseGame();});
window.addEventListener('gamepaddisconnected',()=>{if(mode==='playing') pauseGame();});
document.querySelectorAll('[data-touch]').forEach(button=>{
  const code=button.dataset.touch;
  button.addEventListener('pointerdown',e=>{if(mode!=='playing')return;e.preventDefault();button.setPointerCapture(e.pointerId);inputsController.press(code);});
  for(const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event,()=>inputsController.release(code));
});

function clearRunViews() {
  for(const actor of actors.values()) removeActor(actor);actors.clear();
  for(const actor of previews) removeActor(actor);previews.length=0;
  for(const map of [crateViews,pickupViews,projectileViews]) {for(const m of map.values())dispose(m);map.clear();}
  for(const f of effects) dispose(f.mesh);effects.length=0;
  for(const f of floats)f.el.remove();floats.length=0;
  $('world-labels').replaceChildren();freeze=0;shake=0;announcementTime=0;
  $('announcement').classList.remove('active');
}
function startRun() {
  audio.unlock();clearInput();clearRunViews();
  run=new StreetRun({fighters:config.fighters.slice(0,config.mode==='coop'?2:1),difficulty:$('difficulty').value,map:config.map});
  mode='playing';$('menu').hidden=true;$('hud').hidden=false;$('pause-screen').hidden=true;$('result-screen').hidden=true;$('help-screen').hidden=true;
  changeStage(0);buildHuds();processEvents();syncViews(1);updateHud();
  camTarget.set(0,1,0);camera.position.set(0,10,23);$('start').blur();
}
function pauseGame() {
  if(mode!=='playing')return;mode='paused';clearInput();$('pause-screen').hidden=false;$('resume').focus();
}
function resumeGame() {
  if(mode!=='paused')return;mode='playing';clearInput();$('pause-screen').hidden=true;$('help-screen').hidden=true;$('resume').blur();audio.unlock();
}
function showResults(won) {
  mode='result';clearInput();best=Math.max(best,run.score);
  try{localStorage.setItem('crary-after-dark-best',String(best));}catch{/* Best score is still retained for this session. */}
  $('result-screen').hidden=false;$('result-kicker').textContent=won?'THE NIGHT BELONGS TO YOU':'CREW DOWN / NEVER OUT';
  $('result-title').textContent=won?run.map.winTitle:'ONE MORE ROUND?';
  $('result-description').textContent=won?run.map.winDescription:'Every legend takes a few hits. Regroup and take another run.';
  const stats=[['CREW SCORE',String(run.score).padStart(6,'0')],['BEST COMBO',`${run.bestCombo} HITS`],['KNOCKOUTS',run.kills],['RUN TIME',`${Math.floor(run.elapsed/60)}:${String(Math.floor(run.elapsed%60)).padStart(2,'0')}`]];
  $('result-stats').innerHTML=stats.map(([label,value])=>`<div><small>${label}</small><strong>${value}</strong></div>`).join('');$('retry').focus();
}
function backToMenu() {
  mode='menu';run=null;clearInput();clearRunViews();$('menu').hidden=false;$('hud').hidden=true;$('pause-screen').hidden=true;$('result-screen').hidden=true;$('help-screen').hidden=true;
  changeStage(0);refreshRoster();$('start').focus();
}
function openHelp() {$('help-screen').hidden=false;$('combo-fighter').value=FIGHTERS[config.fighters[config.editing]].id;renderMoveList();$('close-help').focus();clearInput();}
function closeHelp() {$('help-screen').hidden=true;(mode==='paused'?$('resume'):$('open-help')).focus();}
function renderMoveList() {
  const fighter=$('combo-fighter').value,moves=techniquesFor(fighter);
  $('discovery-count').textContent=`${moves.filter(move=>discovered.has(move.id)).length} / ${moves.length} DISCOVERED`;
  const key=code=>code.replace('Key','').replace('Arrow','');
  $('secret-moves').innerHTML=moves.map(move=>{
    const command=commandFor(move),direction={forward:'right',back:'left',up:'up',down:'down'}[command.direction];
    const examples=maps.map((map,i)=>`P${i+1}: ${key(map.guard)} → ${key(map[direction])} → ${key(map[command.finish])}`).join(' · ');
    return `<article class="secret-move" style="--move-color:#${move.color.toString(16).padStart(6,'0')}"><div><h3>${move.name}</h3><span>${move.cost} ENERGY · ${move.cooldown}s</span></div><strong>${command.label}</strong><p>${move.description}</p><small>${examples} <span>(facing right)</span></small>${discovered.has(move.id)?'<b class="discovered">DISCOVERED ✓</b>':''}</article>`;
  }).join('');
}
function refreshRoster() {
  document.querySelectorAll('.fighter').forEach((el,i)=>{
    el.classList.toggle('p1',config.fighters[0]===i);el.classList.toggle('p2',config.mode==='coop'&&config.fighters[1]===i);
    el.setAttribute('aria-pressed',String(config.fighters[config.editing]===i));
    el.querySelector('.badge').textContent=[config.fighters[0]===i?'P1':'',config.mode==='coop'&&config.fighters[1]===i?'P2':''].filter(Boolean).join(' + ');
  });
  for(const i of [0,1]){const def=FIGHTERS[config.fighters[i]];$(`p${i+1}-choice`).textContent=(def.shortName||def.name).toUpperCase();}
  $('select-p1').classList.toggle('active',config.editing===0);$('select-p2').classList.toggle('active',config.editing===1);$('select-p2').disabled=config.mode==='solo';
  $('select-hint').textContent=`PICK PLAYER ${config.editing+1}`;
  const def=FIGHTERS[config.fighters[config.editing]];
  $('fighter-info').innerHTML=`<strong>${def.name.toUpperCase()}</strong><small>${def.role}</small><p>${def.desc}</p>${def.credit?`<p class="fighter-credit">${def.credit}</p>`:''}`;
  $('fighter-info').insertAdjacentHTML('beforeend',`<button class="move-list-link" id="fighter-moves">4 SECRET TECHNIQUES · MOVE LIST ↗</button>`);
  $('fighter-moves').onclick=()=>{openHelp();$('secret-manual').open=true;$('secret-manual').querySelector('summary').focus();};
  refreshPreviews();
}
function refreshPreviews() {
  if(!scene)return;
  const signature=`${config.mode}:${config.fighters.join(',')}`;
  if(previewVersion===signature && previews.length)return;
  previewVersion=signature;
  for(const actor of previews)removeActor(actor);previews.length=0;
  config.fighters.slice(0,config.mode==='coop'?2:1).forEach((index,i)=>{
    const data={id:`preview${i}`,index:i,def:FIGHTERS[index],x:i?3.5:.5,z:i?.5:2,facing:1,hp:100,walk:0};
    const actor=makeActor(data);actor.label.hidden=true;previews.push(actor);
  });
}
function setupMenu() {
  for(const fighter of FIGHTERS){const option=document.createElement('option');option.value=fighter.id;option.textContent=fighter.name;$('combo-fighter').appendChild(option);}
  $('combo-fighter').onchange=renderMoveList;
  for(const id of ['pause-screen','help-screen','result-screen']) {$(id).setAttribute('role','dialog');$(id).setAttribute('aria-modal','true');}
  for(const map of MAPS) {
    const option=document.createElement('option');option.value=map.id;option.textContent=map.name;$('map-select').appendChild(option);
  }
  $('map-select').onchange=()=>{selectMap($('map-select').value);audio.effect('select');};
  selectMap(config.map);
  FIGHTERS.forEach((def,i)=>{
    const button=document.createElement('button');button.className='fighter';button.setAttribute('aria-label',`${def.name}, ${def.role}`);
    button.innerHTML=`<span class="badge"></span><span class="portrait" aria-hidden="true"></span><span>${def.name.toUpperCase()}</span>`;
    makePortrait(def,button.querySelector('.portrait'));
    button.addEventListener('click',()=>{config.fighters[config.editing]=i;audio.effect('select');refreshRoster();});$('roster').appendChild(button);
  });
  for(const i of [0,1]) $(`select-p${i+1}`).onclick=()=>{config.editing=i;refreshRoster();};
  document.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{
    config.mode=button.dataset.mode;if(config.mode==='solo')config.editing=0;
    document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));});refreshRoster();
  });
  $('start').onclick=startRun;$('retry').onclick=startRun;$('pause-button').onclick=pauseGame;$('resume').onclick=resumeGame;
  $('quit').onclick=backToMenu;$('result-menu').onclick=backToMenu;
  $('open-help').onclick=openHelp;$('pause-help').onclick=openHelp;$('close-help').onclick=closeHelp;
  for(const id of ['sound-menu','sound-pause']) $(id).onclick=()=>{audio.unlock();const enabled=audio.toggle();for(const other of ['sound-menu','sound-pause'])$(other).textContent=`SOUND ${enabled?'ON':'OFF'}`;};
  $('quality').value=config.quality;
  $('quality').onchange=()=>{config.quality=$('quality').value;applyQuality();resize();};
  refreshRoster();
}
function makePortrait(def,container) {
  if(def.portrait) {
    const image=new Image();image.src=def.portrait;image.alt='';container.replaceChildren(image);return;
  }
  if(def.procedural) {
    const image=new Image();image.src=`./crops_proc/${def.id}.svg?v=couple-1`;image.alt='';container.replaceChildren(image);return;
  }
  const image=new Image();image.src=`./crops_proc/${def.id}.png`;
  image.onload=()=>{
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,c.width,c.height),d=pixels.data;
    let left=c.width,top=c.height,right=0,bottom=0;
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      const i=(y*c.width+x)*4,min=Math.min(d[i],d[i+1],d[i+2]);
      if(min>220)d[i+3]=Math.round((255-min)/35*255);
      if(min<190 && d[i+3]>128){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    }
    ctx.putImageData(pixels,0,0);
    const portrait=document.createElement('canvas');portrait.width=portrait.height=128;
    const width=right-left+16,height=bottom-top+16,scale=120/Math.max(width,height);
    portrait.getContext('2d').drawImage(c,left-8,top-8,width,height,(128-width*scale)/2,(128-height*scale)/2,width*scale,height*scale);
    container.replaceChildren(portrait);
  };
  image.onerror=()=>{container.textContent=def.name.slice(0,1);};
}
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio,config.quality==='high'?1.6:1));renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);
}
function applyQuality() {
  const high=config.quality==='high';
  for(const actor of [...previews,...actors.values()])actor.rig?.setQuality?.(config.quality);
  renderer.shadowMap.enabled=high;mainLight.castShadow=high;
  rain.geometry.setDrawRange(0,high?1800:550);
  scene.traverse(o=>{if(o.isMesh){for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(o.isSkinnedMesh)for(const texture of [m.map,m.roughnessMap,m.normalMap])if(texture){
      const anisotropy=Math.min(high?4:1,renderer.capabilities.getMaxAnisotropy());
      if(texture.anisotropy!==anisotropy){texture.anisotropy=anisotropy;texture.needsUpdate=true;}
    }
    m.needsUpdate=true;
  }}});
}
function updateCamera(dt) {
  if(mode==='menu') {
    cameraDestination.set(7+Math.sin(time*.08)*1.5,6.5,17);
    camTarget.lerp(v3.set(1.4,2,-1),Math.min(1,dt*2));
  } else if(run) {
    const ps=run.players,minX=Math.min(...ps.map(p=>p.x)),maxX=Math.max(...ps.map(p=>p.x));
    const center=(minX+maxX)/2, depth=ps.reduce((s,p)=>s+p.z,0)/ps.length;
    camTarget.lerp(v3.set(center,1.2,depth*.25),Math.min(1,dt*4));
    // Fit the whole crew even on portrait displays; enemies enter from either side.
    const portrait=camera.aspect<1;
    const neededWidth=Math.max(portrait?12:22,maxX-minX+(portrait?7:12));
    const distance=Math.max(22,neededWidth/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect));
    cameraDestination.set(camTarget.x,9.5+Math.max(0,distance-22)*.25,camTarget.z+distance);
  }
  camera.position.lerp(cameraDestination,Math.min(1,dt*4));
  camera.lookAt(camTarget);
  if(shake>0 && !reducedMotion && mode==='playing') {camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake*.5;}
  shake=Math.max(0,shake-dt*.8);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-lastTime)/1000 || .016);lastTime=now;
  const inputs=pollInputs();
  if(mode==='playing' || mode==='menu')time+=dt;
  if(mode==='playing') {
    if(freeze>0) {freeze-=dt;inputs.forEach((input,i)=>{bufferedInputs[i]=mergeBufferedInput(bufferedInputs[i],input);});}
    else {run.update(dt,inputs.map((input,i)=>mergeBufferedInput(bufferedInputs[i],input)));bufferedInputs=[null,null];}
    processEvents();syncViews(dt);updateHud();
    announcementTime-=dt;if(announcementTime<=0)$('announcement').classList.remove('active');
  }
  if(mode==='menu')previews.forEach(actor=>updateActor(actor,actor.data,dt,true));
  const active=mode==='playing'||mode==='menu';
  if(active) {
    updateCamera(dt);updateEffects(dt);
    activeWorld.update?.(time,{reducedMotion});
    if(!reducedMotion && config.map==='street') {for(let i=0;i<rainPositions.length;i+=3){rainPositions[i]-=dt*1.6;rainPositions[i+1]-=dt*14;if(rainPositions[i+1]<0){rainPositions[i+1]=24;rainPositions[i]=(Math.random()-.5)*80;}}rain.geometry.attributes.position.needsUpdate=true;}
  }
  audio.update(mode==='playing');
  if(config.quality==='high')composer.render();else renderer.render(scene,camera);
}
export function init() {
  renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();scene.background=new THREE.Color(0x0b1424);scene.fog=new THREE.FogExp2(0x0b1424,.021);
  camera=new THREE.PerspectiveCamera(46,innerWidth/innerHeight,.1,180);camera.position.set(7,6.5,17);
  scene.add(new THREE.HemisphereLight(0xb2d7fa,0x42404c,2));
  mainLight=new THREE.DirectionalLight(0xc5daff,2.5);mainLight.position.set(-8,20,12);mainLight.castShadow=true;
  mainLight.shadow.mapSize.set(2048,2048);Object.assign(mainLight.shadow.camera,{left:-24,right:24,top:17,bottom:-17,near:1,far:65});mainLight.shadow.bias=-.0004;mainLight.shadow.normalBias=.035;scene.add(mainLight);
  const rim=new THREE.DirectionalLight(0x9297ff,2);rim.position.set(4,9,-12);scene.add(rim);
  characterEnvironment=createCharacterEnvironment(renderer);
  composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.38,.5,.85));composer.addPass(new OutputPass());
  setupMenu();applyQuality();resize();window.addEventListener('resize',resize);
  $('load-status').hidden=true;
  $('game').addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='playing')pauseGame();$('load-status').hidden=false;$('load-status').textContent='Graphics interrupted. Reload this page to reconnect.';});
  requestAnimationFrame(frame);
}
