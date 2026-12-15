import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createQuokkaRig } from '../quokka-character.js';
import { FIGHTERS } from '../combat.mjs?v=quokka-plush-1';
import { createCharacterEnvironment, createContactShadow } from '../character-rig.js';

const $=id=>document.getElementById(id),params=new URLSearchParams(location.search),def=FIGHTERS.find(f=>f.id==='quokka');
const renderer=new THREE.WebGLRenderer({canvas:$('preview'),antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.05,40),controls=new OrbitControls(camera,renderer.domElement);
const environment=createCharacterEnvironment(renderer);
scene.add(new THREE.HemisphereLight(0xfff6e9,0x9a8067,1.65));
const key=new THREE.DirectionalLight(0xfff8ed,2.6);key.position.set(-3,5,6);scene.add(key);
const fill=new THREE.DirectionalLight(0xe4edff,1);fill.position.set(4,3,1);scene.add(fill);
const rim=new THREE.DirectionalLight(0xffe0b6,1.8);rim.position.set(-2,3,-4);scene.add(rim);
const rig=createQuokkaRig(environment.texture),root=new THREE.Group(),shadow=createContactShadow();root.add(rig.group);scene.add(root,shadow);
const data={def,x:0,z:0,hp:def.hp,moving:false,dodge:0,attack:null,chain:1,hurt:0};
const check=(condition,message)=>{if(!condition)throw new Error(message);};
try {
  const twin=createQuokkaRig(environment.texture),positions=rig.meshes[0].geometry.attributes.position;
  scene.updateMatrixWorld(true);rig.skeleton.update();
  for(const mesh of rig.meshes){
    const {position,skinWeight,skinIndex}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i++){
      let sum=0;for(let k=0;k<4;k++){const w=skinWeight.array[i*4+k];check(Number.isFinite(w)&&w>=0,'Invalid skin weight');check(skinIndex.array[i*4+k]<rig.skeleton.bones.length,'Invalid bone index');sum+=w;}
      check(Math.abs(sum-1)<1e-5,'Weights must sum to one');
      if(i%631===0){const p=new THREE.Vector3().fromBufferAttribute(position,i);check(mesh.applyBoneTransform(i,p.clone()).distanceTo(p)<1e-5,'Bind pose changed the sculpt');}
    }
  }
  check(rig.skeleton!==twin.skeleton&&rig.head!==twin.head,'Co-op skeletons must be independent');
  const samples={};
  const mesh=rig.meshes[0],indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
  for(let i=0;i<positions.count;i++)for(let k=0;k<4;k++){
    const name=rig.skeleton.bones[indices.array[i*4+k]].name;
    if(/^(paw|foot)[LR]$/.test(name)&&weights.array[i*4+k]>.65&&!samples[name])samples[name]={index:i,rest:new THREE.Vector3().fromBufferAttribute(positions,i),peak:0};
  }
  check(Object.keys(samples).length===4,'Both paws and feet need articulated vertices');
  for(const pose of ['walk','light','heavy','special','dodge','hurt','down'])for(let frame=0;frame<32;frame++){
    const data={def,x:frame*.09,z:0,hp:pose==='down'?0:def.hp,moving:pose==='walk',dodge:pose==='dodge'?.2:0,hurt:pose==='hurt'?.18:0,chain:1,attack:['light','heavy','special'].includes(pose)?{kind:pose,time:frame/32*.55,windup:.18,duration:.55}:null};
    rig.animate(data,1/60);scene.updateMatrixWorld(true);rig.skeleton.update();
    for(const sample of Object.values(samples))sample.peak=Math.max(sample.peak,mesh.applyBoneTransform(sample.index,sample.rest.clone()).distanceTo(sample.rest));
    for(const skin of rig.meshes){const p=skin.geometry.attributes.position;for(let i=0;i<p.count;i+=997)check(skin.applyBoneTransform(i,new THREE.Vector3().fromBufferAttribute(p,i)).toArray().every(Number.isFinite),'Non-finite animated vertex');}
  }
  for(const [name,sample] of Object.entries(samples))check(sample.peak>.025,`${name} did not visibly articulate`);
  check(twin.arms[0].rotation.x===0&&twin.head.rotation.x===0,'Animating P1 moved P2');
  const fullCoat=twin.coat.geometry;rig.setQuality('low');check(rig.coat.geometry.drawRange.count<fullCoat.attributes.position.count,'Performance fur did not reduce triangles');check(twin.coat.geometry===fullCoat,'Quality changed another player');rig.setQuality('high');
  let disposed=false,boneDisposals=0;const onDispose=()=>{disposed=true;};
  fullCoat.addEventListener('dispose',onDispose);mesh.geometry.addEventListener('dispose',onDispose);
  twin.skeleton.computeBoneTexture();twin.skeleton.boneTexture.addEventListener('dispose',()=>boneDisposals++);twin.dispose();
  fullCoat.removeEventListener('dispose',onDispose);mesh.geometry.removeEventListener('dispose',onDispose);
  check(!disposed&&boneDisposals===1,'Disposal damaged shared assets or leaked the skeleton');
  rig.elapsed=0;rig.phase=0;rig.locomotion=0;rig.lastX=null;rig.lastZ=null;
  rig.animate(data,0,{reducedMotion:true});const reducedPose=rig.skeleton.bones.map(b=>b.quaternion.clone());rig.animate(data,1,{reducedMotion:true});
  check(rig.skeleton.bones.every((b,i)=>b.quaternion.angleTo(reducedPose[i])<1e-5),'Reduced-motion idle is not stationary');rig.elapsed=0;
  $('results').textContent=`PASS · ${positions.count.toLocaleString()} sculpt vertices · ${Math.round(fullCoat.attributes.position.count/3).toLocaleString()} groomed fibres\nNormalized skin/fur weights · faithful bind pose · moving paws and feet · all eight poses · independent co-op rigs · performance fur · reduced motion · safe shared-resource disposal`;
  $('results').dataset.status='passed';
}catch(error){$('results').textContent=`FAIL: ${error.message}`;$('results').dataset.status='failed';console.error(error);}
function view(){
  const type=$('view').value,face=type==='face',angle={front:0,'three-quarter':.6,side:Math.PI/2,back:Math.PI,face:0}[type];
  controls.target.set(0,face?2.22:1.44,face?.2:0);const distance=face?2.65:6.6;
  camera.position.set(Math.sin(angle)*distance,face?2.27:1.95,Math.cos(angle)*distance);controls.update();
}
for(const id of ['pose','view','quality'])if([...$(id).options].some(o=>o.value===params.get(id)))$(id).value=params.get(id);
$('view').onchange=view;$('quality').onchange=()=>rig.setQuality($('quality').value);rig.setQuality($('quality').value);view();
function resize(){const width=$('preview').parentElement.clientWidth*(innerWidth>650?.75:1);renderer.setSize(width,Math.min(760,innerHeight*.76));camera.aspect=width/renderer.domElement.clientHeight;camera.updateProjectionMatrix();}
resize();addEventListener('resize',resize);
let paused=params.has('paused'),last=performance.now(),time=0,dirty=true;
const pauseLabel=()=>{$('pause').textContent=paused?'Resume motion':'Freeze pose';};pauseLabel();
$('pause').onclick=()=>{paused=!paused;pauseLabel();dirty=true;};$('pose').onchange=()=>{dirty=true;};controls.addEventListener('change',()=>{dirty=true;});$('quality').addEventListener('change',()=>{dirty=true;});addEventListener('resize',()=>{dirty=true;});
function frame(now){
  requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;if(!paused)time+=dt;if(paused&&!dirty)return;dirty=false;
  const pose=$('pose').value;data.moving=pose==='walk';if(data.moving)data.x+=def.speed*(paused?0:dt);
  data.hp=pose==='down'?0:def.hp;data.dodge=pose==='dodge'?.2:0;data.hurt=pose==='hurt'?.18:0;
  if(paused){rig.locomotion=pose==='walk'?1:0;rig.phase=1.1;}
  const duration=pose==='special'?.85:pose==='light'?.26:.55,t=paused?duration*.48:time%1.5;
  data.attack=['light','heavy','special'].includes(pose)&&t<duration?{kind:pose,time:t,duration,windup:pose==='light'?.09:.22}:null;
  root.rotation.z=pose==='down'?Math.PI/2:0;root.position.set(pose==='down'?1.15:0,pose==='down'?.65:0,0);
  rig.animate(data,paused?0:dt);renderer.render(scene,camera);
}
// Local preview tooling can capture a transparent, model-derived roster portrait.
window.captureQuokkaPortrait=()=>{
  root.rotation.set(0,-.12,0);root.position.set(0,0,0);rig.elapsed=0;rig.locomotion=0;rig.animate({...data,hp:def.hp,moving:false,attack:null,dodge:0,hurt:0},0,{reducedMotion:true});shadow.visible=false;
  renderer.setPixelRatio(1);renderer.setSize(384,384);camera.aspect=1;camera.position.set(0,1.83,6);camera.lookAt(0,1.48,0);camera.updateProjectionMatrix();renderer.render(scene,camera);return renderer.domElement.toDataURL('image/png');
};
requestAnimationFrame(frame);
