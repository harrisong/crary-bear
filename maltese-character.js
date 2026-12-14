import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Maltese / Line Puppy by Moonlab Studio. Broad, smooth shapes follow the
// supplied illustration: a squat body, softly squared head and short side ears.
// The entire white silhouette is ONE continuous skin, including paws and ears.
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
const blend=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
const forms=[
  {center:[0,.63,-.085],radius:[.64,.51,.45],round:2.3,join:.2},
  {center:[0,1.02,-.04],radius:[.49,.36,.4],round:2.3,join:.19},
  {center:[0,1.64,.17],radius:[.79,.65,.56],round:2.6,join:.18},
  {center:[-.87,1.74,.06],radius:[.32,.235,.25],round:2.8,angle:.17,join:.09},
  // The reference's other ear peeks above the crown, rather than hanging down.
  {center:[.49,2.18,-.1],radius:[.185,.27,.19],round:2.2,angle:.4,join:.09},
  ...[-1,1].flatMap(side=>[
    {center:[side*.68,.78,-.045],radius:[.32,.185,.25],round:2.3,angle:side*-.45,join:.13},
    {center:[side*.3,.155,.08],radius:[.23,.15,.3],round:2.4,join:.12},
  ]),
  {center:[0,.43,-.47],radius:[.18,.18,.26],round:2,join:.12},
].map(form=>({...form,cos:Math.cos(form.angle||0),sin:Math.sin(form.angle||0),unit:Math.min(...form.radius)}));

function field(x,y,z) {
  let distance=10;
  for(const f of forms) {
    const dx=x-f.center[0],dy=y-f.center[1],dz=z-f.center[2];
    const px=Math.abs((dx*f.cos+dy*f.sin)/f.radius[0]);
    const py=Math.abs((-dx*f.sin+dy*f.cos)/f.radius[1]);
    const pz=Math.abs(dz/f.radius[2]);
    const shape=(Math.pow(px**f.round+py**f.round+pz**f.round,1/f.round)-1)*f.unit;
    distance=blend(distance,shape,f.join);
  }
  return distance;
}

// Landmarks share the sculpt's coordinates. Paws blend through the wrist;
// head/face vertices stay rigid so the expression never melts during attacks.
const layout=[
  ['body',null,[0,.62,0]], ['head','body',[0,1.12,0]],
  ['earL','head',[-.7,1.78,.06]], ['earR','head',[.47,2.08,-.1]],
  ['armL','body',[-.45,.93,-.045]], ['armR','body',[.45,.93,-.045]],
  ['pawL','armL',[-.72,.77,-.045]], ['pawR','armR',[.72,.77,-.045]],
  ['legL','body',[-.27,.3,0]], ['legR','body',[.27,.3,0]],
  ['footL','legL',[-.3,.135,.08]], ['footR','legR',[.3,.135,.08]],
  ['tail','body',[0,.43,-.4]],
];
let prepared;

function prepareSculpt() {
  if(prepared)return prepared;
  const resolution=64,extent=1.5,offsetY=1.25;
  const placeholder=new THREE.MeshBasicMaterial();
  const sculpt=new MarchingCubes(resolution,placeholder,false,false,30000);
  sculpt.isolation=0;
  for(let z=0;z<resolution;z++)for(let y=0;y<resolution;y++)for(let x=0;x<resolution;x++) {
    sculpt.field[z*resolution*resolution+y*resolution+x]=-field((x/resolution*2-1)*extent,(y/resolution*2-1)*extent+offsetY,(z/resolution*2-1)*extent);
  }
  sculpt.update();
  const raw=new THREE.BufferGeometry();
  for(const key of ['position','normal'])raw.setAttribute(key,new THREE.Float32BufferAttribute(sculpt.geometry.attributes[key].array.slice(0,sculpt.count*3),3));
  raw.scale(extent,extent,extent);raw.translate(0,offsetY,0);raw.normalizeNormals();
  const geometry=mergeVertices(raw,1e-5);raw.dispose();sculpt.geometry.dispose();placeholder.dispose();
  const positions=geometry.attributes.position;
  const indices=new Uint16Array(positions.count*4),weights=new Float32Array(positions.count*4);
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),side=x<0?0:1,ax=Math.abs(x);
    const head=smooth(.95,1.22,y),ear=side===0?smooth(.74,1.02,ax)*smooth(1.4,1.67,y):smooth(2.1,2.34,y)*smooth(.25,.43,x);
    const arm=smooth(.45,.8,ax)*smooth(.39,.59,y)*(1-smooth(.99,1.16,y));
    const leg=(1-smooth(.18,.36,y))*smooth(.06,.22,ax);
    const tail=(1-smooth(-.6,-.42,z))*(1-smooth(.64,.84,y));
    const paw=smooth(.61,.88,ax),foot=1-smooth(.1,.24,y),scores=new Float32Array(layout.length);
    scores[1]=head*(1-ear);scores[2+side]=head*ear;
    let remaining=1-head;
    scores[4+side]=remaining*arm*(1-paw);scores[6+side]=remaining*arm*paw;remaining*=1-arm;
    scores[8+side]=remaining*leg*(1-foot);scores[10+side]=remaining*leg*foot;remaining*=1-leg;
    scores[12]=remaining*tail;scores[0]=remaining*(1-tail);
    const best=Array.from(scores,(weight,bone)=>({weight,bone})).sort((a,b)=>b.weight-a.weight).slice(0,4);
    const sum=best.reduce((value,item)=>value+item.weight,0);
    best.forEach((item,j)=>{indices[i*4+j]=item.bone;weights[i*4+j]=item.weight/sum;});
  }
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geometry.computeBoundingSphere();
  // One expanded skin gives a clean outer ink contour, without black rings at
  // every primitive intersection. Both skins use the same skeleton and weights.
  const outline=geometry.clone(),p=outline.attributes.position,n=outline.attributes.normal;
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*.022,p.getY(i)+n.getY(i)*.022,p.getZ(i)+n.getZ(i)*.022);
  outline.computeBoundingSphere();

  function surface(x,y) {
    let low=0,high=.8;
    for(let i=0;i<20;i++){const mid=(low+high)/2;if(field(x,y,mid)<0)low=mid;else high=mid;}
    return (low+high)/2+.014;
  }
  function stroke(points) {
    const curve=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,y,surface(x,y))));
    const geometry=new THREE.TubeGeometry(curve,32,.025,8,false);geometry.translate(0,-1.12,0);return geometry;
  }
  const smile=[-1,1].map(side=>{
    const curve=new THREE.CubicBezierCurve3(new THREE.Vector3(0,1.4,0),new THREE.Vector3(0,1.23,0),new THREE.Vector3(side*.27,1.2,0),new THREE.Vector3(side*.27,1.35,0));
    return stroke(curve.getPoints(20).map(point=>[point.x,point.y]));
  });
  const stem=stroke([[0,1.535],[0,1.47],[0,1.4]]);
  const noseShape=new THREE.Shape();noseShape.moveTo(-.07,.034);noseShape.quadraticCurveTo(0,.065,.07,.034);noseShape.quadraticCurveTo(.075,0,0,-.052);noseShape.quadraticCurveTo(-.075,0,-.07,.034);
  const nose=new THREE.ShapeGeometry(noseShape,16),np=nose.attributes.position;
  for(let i=0;i<np.count;i++){const x=np.getX(i),y=np.getY(i)+1.545;np.setXYZ(i,x,y-1.12,surface(x,y)+.012);}nose.computeVertexNormals();
  prepared={geometry,outline,smile,stem,nose,surface,sphere:new THREE.SphereGeometry(1,20,12)};
  return prepared;
}

export function createMalteseRig(environment=null) {
  const sculpt=prepareSculpt(),group=new THREE.Group();group.name='maltese-articulated';
  const fur=new THREE.MeshStandardMaterial({color:0xfffdf0,roughness:1,metalness:0,emissive:0xfff8df,emissiveIntensity:.22,envMap:environment,envMapIntensity:.08});
  const ink=new THREE.MeshBasicMaterial({color:0x191d16});
  const edgeMaterial=new THREE.MeshBasicMaterial({color:0x191d16,side:THREE.BackSide});
  const bones={};
  for(const [name,parent,point] of layout) {
    const bone=new THREE.Bone();bone.name=name;bone.position.fromArray(point);bones[name]=bone;
    if(parent){bone.position.sub(new THREE.Vector3(...layout.find(item=>item[0]===parent)[2]));bones[parent].add(bone);}
    else group.add(bone);
  }
  const skeleton=new THREE.Skeleton(layout.map(([name])=>bones[name]));
  group.updateMatrixWorld(true);skeleton.calculateInverses();
  const meshes=[new THREE.SkinnedMesh(sculpt.geometry,fur),new THREE.SkinnedMesh(sculpt.outline,edgeMaterial)];
  meshes.forEach((mesh,i)=>{
    mesh.name=i?'maltese-ink-contour':'maltese-smooth-skin';mesh.castShadow=i===0;mesh.frustumCulled=false;
    mesh.userData.shared=true;group.add(mesh);mesh.bind(skeleton,new THREE.Matrix4());
  });
  const head=bones.head;
  function dot(x,y,sx,sy,depth=.025) {
    const mesh=new THREE.Mesh(sculpt.sphere,ink);mesh.position.set(x,y-1.12,sculpt.surface(x,y));mesh.scale.set(sx,sy,depth);head.add(mesh);
  }
  for(const side of [-1,1])dot(side*.285,1.66,.043,.049);
  for(const geometry of [...sculpt.smile,sculpt.stem,sculpt.nose])head.add(new THREE.Mesh(geometry,ink));
  for(const x of [-.27,.27])dot(x,1.35,.025,.025,.025);
  const body=bones.body,arms=[bones.armL,bones.armR],elbows=[bones.pawL,bones.pawR];
  const legs=[bones.legL,bones.legR],feet=[bones.footL,bones.footR],ears=[bones.earL,bones.earR],tail=bones.tail;
  const rig={group,body,head,bones,skeleton,meshes,arms,elbows,legs,feet,ears,tail,elapsed:0,phase:0,locomotion:0,lastX:null,lastZ:null};
  rig.animate=(data,dt,{preview=false,reducedMotion=false}={})=>{
    rig.elapsed+=dt;
    const down=!preview&&data.hp<=0,moving=!down&&!!data.moving&&!data.attack&&!(data.dodge>0);
    const travel=rig.lastX===null?0:Math.hypot(data.x-rig.lastX,data.z-rig.lastZ);
    rig.lastX=data.x;rig.lastZ=data.z;
    if(moving)rig.phase+=Math.min(travel,.6)*2.6;
    rig.locomotion+=(Number(moving)-rig.locomotion)*Math.min(1,dt*14);
    const walk=Math.sin(rig.phase)*rig.locomotion,idle=reducedMotion?0:Math.sin(rig.elapsed*2.6);
    const attack=down?null:data.attack;
    const progress=attack?clamp(attack.time/attack.duration):0,punch=Math.sin(progress*Math.PI);
    const special=attack?.kind==='special',heavy=attack?.kind==='heavy';
    body.position.y=.62+(down?0:Math.abs(walk)*.045+idle*.009);
    body.rotation.set(down?0:data.dodge>0?-.38:punch*.08,0,down?0:walk*.045);
    group.rotation.y=special?punch*Math.PI*2:0;
    head.rotation.set(down?.12:-punch*.06,down?0:idle*.035,down?0:.08-walk*.04);
    arms.forEach((arm,i)=>{
      const side=i?1:-1,striking=!!attack&&(heavy||special||i===(data.chain%2?0:1));
      arm.rotation.set(striking?-punch*.65:walk*side*.38,striking?-side*punch*.9:0,special?side*punch*.85:striking?side*punch*.38:0);
      elbows[i].rotation.y=striking?-side*punch*.35:0;
      legs[i].rotation.x=-walk*side*.42;feet[i].rotation.x=walk*side*.2;
      ears[i].rotation.z=down?side*.08:side*(Math.abs(walk)*.12+idle*.025+punch*.1);
    });
    tail.rotation.y=down||reducedMotion?0:Math.sin(rig.elapsed*(moving?14:7))*.35;
  };
  // Geometry is cached for the page, like the original fighters' source meshes.
  // Per-player skeletons/materials are released without touching another puppy.
  rig.dispose=()=>{group.removeFromParent();skeleton.dispose();for(const material of [fur,ink,edgeMaterial])material.dispose();};
  return rig;
}
