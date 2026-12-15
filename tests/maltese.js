import * as THREE from 'three';
import { createMalteseRig } from '../maltese-character.js?v=line-dog-2';
import { createRetrieverRig } from '../retriever-character.js';
import { FIGHTERS } from '../combat.mjs?v=couple-1';
import { createContactShadow } from '../character-rig.js';

const output=document.getElementById('results'),parameters=new URLSearchParams(location.search),poseSelect=document.getElementById('pose');
const builders={maltese:createMalteseRig,'golden-retriever':createRetrieverRig};
const selection=parameters.get('character'),character=['maltese','golden-retriever','couple'].includes(selection)?selection:'maltese',couple=character==='couple';
document.getElementById('fighter').value=character;
document.getElementById('fighter').onchange=event=>{parameters.set('character',event.target.value);parameters.set('pose',poseSelect.value);location.search=parameters.toString();};
document.getElementById('title').textContent=couple?'Maltese + Golden Retriever':FIGHTERS.find(f=>f.id===character).name;
if(couple)document.querySelector('.views').innerHTML='<span>Maltese · Line Puppy</span><span>Golden Retriever · Golden Heart</span>';
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('preview'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
const scene=new THREE.Scene();scene.background=new THREE.Color(0xd8e4dc);
const camera=new THREE.OrthographicCamera(-4.6,4.6,2.15,-2.15,.1,50);camera.position.set(0,3.1,15);camera.lookAt(0,1.25,0);
scene.add(new THREE.HemisphereLight(0xfffcf2,0x849987,2.2));
const light=new THREE.DirectionalLight(0xfff7e8,2.3);light.position.set(-4,7,8);scene.add(light);
const actors=(couple?[.3,-.3]:[0,.65,Math.PI/2]).map((angle,i)=>{
  const id=couple?(i?'golden-retriever':'maltese'):character,def=FIGHTERS.find(f=>f.id===id);
  const rig=builders[id](),root=new THREE.Group();root.position.x=couple?(i-.5)*3:(i-1)*3.05;root.rotation.y=angle;if(couple)root.scale.setScalar(def.size);root.add(rig.group,createContactShadow());scene.add(root);
  return {rig,root,data:{def,x:0,z:0,hp:def.hp,moving:false,dodge:0,attack:null,chain:1}};
});
const check=(condition,message)=>{if(!condition)throw new Error(message);};
try {
  const reports=[],checked=new Set();
  for(const actor of actors){
    const {rig:a,data:{def}}=actor;if(checked.has(def.id))continue;checked.add(def.id);
    const b=builders[def.id](),mesh=a.meshes[0],weights=mesh.geometry.attributes.skinWeight;
    for(let i=0;i<weights.count;i++)check(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-5,'Skin weights must sum to one');
    scene.updateMatrixWorld(true);a.skeleton.update();
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i+=71){const point=new THREE.Vector3().fromBufferAttribute(positions,i);check(mesh.applyBoneTransform(i,point.clone()).distanceTo(point)<1e-5,'Bind pose changed the sculpt');}
    check(a.skeleton!==b.skeleton&&a.head!==b.head,'Players share their skeleton');
    const data={def,x:0,z:0,hp:def.hp,moving:true,dodge:0,attack:null,chain:1};
    for(const pose of ['walk','light','heavy','special','dodge','down'])for(let i=0;i<40;i++){
      data.x+=.08;data.moving=pose==='walk';data.hp=pose==='down'?0:def.hp;data.dodge=pose==='dodge'?.2:0;
      data.attack=['light','heavy','special'].includes(pose)?{kind:pose,time:i/40*.8,duration:.8}:null;
      a.animate(data,1/60);a.group.updateMatrixWorld(true);a.skeleton.update();
      for(let j=0;j<positions.count;j+=97){const point=mesh.applyBoneTransform(j,new THREE.Vector3().fromBufferAttribute(positions,j));check(point.toArray().every(Number.isFinite),'Non-finite animated vertex');}
    }
    check(b.arms[0].rotation.toArray().slice(0,3).every(value=>value===0),'Animating P1 changed P2');
    const twin=builders[def.id]();let disposed=false;
    const onDispose=()=>{disposed=true;};mesh.geometry.addEventListener('dispose',onDispose);twin.dispose();mesh.geometry.removeEventListener('dispose',onDispose);
    check(!disposed,'Disposing one puppy damaged another');
    b.dispose();reports.push(`PASS ${def.name} · ${positions.count.toLocaleString()} smooth vertices · normalized weights · faithful bind pose · all combat poses · independent co-op skeletons · clean disposal`);
  }
  for(const {rig} of actors){rig.elapsed=0;rig.locomotion=0;rig.phase=0;rig.lastX=null;rig.lastZ=null;}
  output.textContent=`${reports.join('\n')}\nCharacters: Maltese / Line Puppy and Golden Retriever by Moonlab Studio.`;output.dataset.status='passed';
} catch(error){output.textContent=`FAIL: ${error.message}`;output.dataset.status='failed';console.error(error);}
function resize(){const height=Math.min(innerWidth*.46,650);renderer.setSize(innerWidth,height);camera.top=4.6*height/innerWidth;camera.bottom=-camera.top;camera.updateProjectionMatrix();}
resize();addEventListener('resize',resize);
if([...poseSelect.options].some(option=>option.value===parameters.get('pose')))poseSelect.value=parameters.get('pose');
let last=performance.now(),time=0,paused=parameters.has('paused');
document.getElementById('pause').textContent=paused?'Resume motion':'Freeze pose';
document.getElementById('pause').onclick=()=>{paused=!paused;document.getElementById('pause').textContent=paused?'Resume motion':'Freeze pose';};
function frame(now){
  requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;if(!paused)time+=dt;
  const pose=poseSelect.value;
  for(const {rig,root,data} of actors){
    data.moving=pose==='walk';if(data.moving)data.x+=data.def.speed*(paused?0:dt);
    data.hp=pose==='down'?0:data.def.hp;data.dodge=pose==='dodge'?.2:0;
    if(paused){rig.locomotion=pose==='walk'?1:0;rig.phase=1.1;}
    const duration=pose==='special'?.85:.55,t=paused?.25:time%1.4;
    data.attack=['light','heavy','special'].includes(pose)&&t<duration?{kind:pose,time:t,duration}:null;
    root.rotation.z=pose==='down'?Math.PI/2:0;rig.animate(data,paused?0:dt);
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);
