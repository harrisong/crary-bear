import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FIGHTERS } from '../combat.mjs';
import { createCharacterRig, animateCharacterRig, createCharacterEnvironment, createContactShadow } from '../character-rig.js';

const output=document.getElementById('results'),actors=[],results=[];
const parameters=new URLSearchParams(location.search);
const asset=parameters.get('models')==='original'?'original':'refined';
let paused=parameters.get('paused')==='1',renderDirty=true;
const poseSelect=document.getElementById('pose');
if([...poseSelect.options].some(option=>option.value===parameters.get('pose')))poseSelect.value=parameters.get('pose');
document.getElementById('asset').value=asset;
document.getElementById('asset').onchange=e=>{
  const next=new URLSearchParams(location.search);
  next.set('models',e.target.value);next.set('pose',poseSelect.value);next.set('paused',paused?'1':'0');
  location.search=next.toString();
};
const assert=(condition,message)=>{if(!condition)throw new Error(message);};
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('preview'),antialias:true});
renderer.setPixelRatio(1);renderer.setClearColor(0x14202d);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-6.5,6.5,1.86,-1.86,.1,50);
camera.position.set(0,1.8,12);camera.lookAt(0,1.4,0);
scene.add(new THREE.HemisphereLight(0xb2d7fa,0x42404c,2));
const light=new THREE.DirectionalLight(0xc5daff,2.5);light.position.set(-8,20,12);scene.add(light);
const rim=new THREE.DirectionalLight(0x6fe4ed,1.2);rim.position.set(8,4,-8);scene.add(rim);
const environment=createCharacterEnvironment(renderer);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(30,20),new THREE.MeshStandardMaterial({color:0x263745,roughness:.45}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.04;scene.add(floor);
function resize(){renderer.setSize(innerWidth,innerWidth*3.72/13);renderDirty=true;}
resize();window.addEventListener('resize',resize);

try {
  const loader=new GLTFLoader();
  for(const [index,def] of FIGHTERS.filter(def=>!def.procedural).entries()) {
    const {scene:source}=await loader.loadAsync(`../models/${def.id}_${asset==='original'?'painted':'refined'}.glb`);
    const rig=createCharacterRig(source,def,environment.texture),root=new THREE.Group();
    root.position.x=(index-1.5)*2.6;root.add(rig.group);root.add(createContactShadow());scene.add(root);
    const data={def,x:0,z:0,hp:def.hp,moving:false,attack:null,dodge:0};
    const samples={};scene.updateMatrixWorld(true);rig.skeleton.update();
    for(const mesh of rig.meshes) {
      const a=mesh.geometry.attributes;
      const seamNormals=new Map();
      for(let i=0;i<a.position.count;i++) {
        if(asset==='refined') {
          const key=`${a.position.getX(i)},${a.position.getY(i)},${a.position.getZ(i)}`;
          const normal=[a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i)],previous=seamNormals.get(key);
          if(previous)assert(Math.hypot(...normal.map((value,k)=>value-previous[k]))<.00001,`${def.id}: texture seam has conflicting normals`);
          else seamNormals.set(key,normal);
        }
        let sum=0;
        for(let j=0;j<4;j++) {
          const bone=a.skinIndex.array[i*4+j],weight=a.skinWeight.array[i*4+j];sum+=weight;
          assert(Number.isFinite(weight)&&weight>=0,`${def.id}: invalid skin weight`);
          assert(bone<rig.skeleton.bones.length,`${def.id}: invalid bone index`);
          const name=rig.skeleton.bones[bone].name;
          if(weight>.5 && /^(hand|foot)/.test(name) && !samples[name])samples[name]={mesh,index:i,rest:new THREE.Vector3().fromBufferAttribute(a.position,i),peak:0};
        }
        assert(Math.abs(sum-1)<.00001,`${def.id}: weights must sum to one`);
        if(i%503===0) {
          const rest=new THREE.Vector3().fromBufferAttribute(a.position,i);
          assert(mesh.applyBoneTransform(i,rest.clone()).distanceTo(rest)<.00001,`${def.id}: bind pose changed the source silhouette`);
        }
      }
    }
    assert(Object.keys(samples).length===4,`${def.id}: both hands and feet must have skin weights`);
    for(let frame=0;frame<60;frame++) {
      data.moving=true;data.x+=def.speed/60;animateCharacterRig(rig,data,1/60);scene.updateMatrixWorld(true);rig.skeleton.update();
      for(const sample of Object.values(samples))sample.peak=Math.max(sample.peak,sample.mesh.applyBoneTransform(sample.index,sample.rest.clone()).distanceTo(sample.rest));
    }
    for(const [name,sample] of Object.entries(samples))assert(sample.peak>.015,`${def.id}: visible ${name} did not move`);
    const twin=createCharacterRig(source,def,environment.texture);
    assert(twin.skeleton!==rig.skeleton && twin.bones.handL!==rig.bones.handL,`${def.id}: co-op skeletons are shared`);
    let boneDisposals=0,sourceDisposals=0;
    twin.skeleton.computeBoneTexture();twin.skeleton.boneTexture.addEventListener('dispose',()=>boneDisposals++);
    const sharedGeometry=rig.meshes[0].geometry,sharedTexture=rig.meshes[0].material.map;
    const onSourceDispose=()=>sourceDisposals++;
    sharedGeometry.addEventListener('dispose',onSourceDispose);sharedTexture?.addEventListener('dispose',onSourceDispose);
    twin.dispose();
    sharedGeometry.removeEventListener('dispose',onSourceDispose);sharedTexture?.removeEventListener('dispose',onSourceDispose);
    assert(boneDisposals===1 && sourceDisposals===0,`${def.id}: disposing a twin damaged shared assets or leaked its bone texture`);
    if(asset==='refined')assert(rig.meshes.every(mesh=>mesh.material.roughnessMap && mesh.material.roughness===1),`${def.id}: refined roughness map is missing or double-multiplied`);
    results.push(`PASS ${def.name}: ${asset==='refined'?'seam normals, roughness, ':''}bind pose, weights, four moving limbs, independent skeleton, clean disposal`);
    data.moving=false;rig.locomotion=0;rig.phase=0;animateCharacterRig(rig,data,0);
    actors.push({rig,data,root});
  }
  output.textContent=results.join('\n');output.dataset.status='passed';
} catch(error) {output.textContent=`${results.join('\n')}\nFAIL: ${error.message}`;output.dataset.status='failed';console.error(error);}

let last=performance.now(),elapsed=0;
document.getElementById('pause').textContent=paused?'Resume preview':'Freeze pose';
document.getElementById('pause').onclick=()=>{paused=!paused;renderDirty=true;document.getElementById('pause').textContent=paused?'Resume preview':'Freeze pose';};
poseSelect.onchange=()=>{
  renderDirty=true;
  if(paused){elapsed=.24;for(const {rig} of actors){rig.locomotion=poseSelect.value==='walk'?1:0;rig.phase=1.1;}}
};
function frame(now) {
  requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!paused || renderDirty) {
    if(!paused)elapsed+=dt;const pose=poseSelect.value;
    for(const {rig,data,root} of actors) {
      data.moving=pose==='walk';if(data.moving)data.x+=data.def.speed*dt;
      data.hp=pose==='down'?0:data.def.hp;data.dodge=pose==='dodge'?.2:0;
      data.chain=Math.floor(elapsed)%2+1;
      const duration=pose==='light'?.4:pose==='special'?.85:.55,time=elapsed%1.3;
      data.attack=['light','heavy','special'].includes(pose)&&time<duration?{kind:pose,time,windup:pose==='light'?.09:.22,duration}:null;
      root.rotation.z=pose==='down'?Math.PI/2:0;
      animateCharacterRig(rig,data,paused?0:dt);
    }
    renderer.render(scene,camera);renderDirty=false;
  }
}
requestAnimationFrame(frame);
