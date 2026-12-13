import * as THREE from 'three';

// Landmarks are in model space, normalized to a 2.65-unit height. These are
// fitted to the actual painted meshes, including their asymmetrical guard poses.
// L/R refer to screen left/right in the source's front view (+Z).
export const MOTION_PROFILES = {
  andy: {
    label:'Bouncy paw-first waddle', cadence:11.5, stride:.52, arms:.48, sway:.085, bounce:.055, roughness:.86,
    pelvis:[0,.64,-.04], chest:[0,1.37,-.02], neck:1.69, head:[0,2.02,0], torsoWidth:.58,
    shoulders:[[-.55,1.52,0],[.55,1.52,0]], elbows:[[-.75,1.22,.01],[.75,1.22,.01]], wrists:[[-.73,.94,.08],[.73,.94,.08]],
    hips:[[-.35,.58,-.04],[.35,.58,-.04]], knees:[[-.45,.32,-.02],[.45,.32,-.02]], ankles:[[-.48,.1,.03],[.48,.1,.03]],
    armRadius:.23, legRadius:.24, armFloor:.7, armCeiling:1.65,
  },
  angus: {
    label:'Heavy planted boxer stride', cadence:8.2, stride:.36, arms:.23, sway:.045, bounce:.018, roughness:.78,
    pelvis:[0,.93,-.3], chest:[0,1.68,-.28], neck:2.03, head:[0,2.28,.02], torsoWidth:.53,
    shoulders:[[-.57,1.8,-.23],[.59,1.85,-.22]], elbows:[[-.87,1.35,-.05],[.85,1.48,.03]], wrists:[[-.57,1.63,.47],[.68,1.96,.46]],
    hips:[[-.36,.86,-.29],[.37,.86,-.29]], knees:[[-.49,.49,-.13],[.51,.49,-.13]], ankles:[[-.57,.12,-.13],[.59,.12,-.13]],
    armRadius:.25, legRadius:.25, armFloor:1.05, armCeiling:2.22,
  },
  xiaonu: {
    label:'Quick guard and snapping kicks', cadence:13.2, stride:.52, arms:.32, sway:.025, bounce:.032, roughness:.68,
    pelvis:[0,1.04,-.29], chest:[0,1.61,-.25], neck:1.93, head:[0,2.25,.03], torsoWidth:.34,
    shoulders:[[-.36,1.68,-.21],[.39,1.72,-.17]], elbows:[[-.51,1.37,-.03],[.58,1.48,.04]], wrists:[[-.3,1.52,.32],[.48,1.88,.45]],
    hips:[[-.24,1.01,-.28],[.29,1.01,-.28]], knees:[[-.42,.61,-.12],[.49,.61,-.12]], ankles:[[-.57,.1,-.2],[.6,.1,-.2]],
    armRadius:.16, legRadius:.18, armFloor:1.16, armCeiling:2.07,
  },
  gary: {
    label:'Loose shoulders and jab-cross footwork', cadence:10.2, stride:.46, arms:.38, sway:.05, bounce:.022, roughness:.72,
    pelvis:[0,1.05,-.34], chest:[0,1.64,-.28], neck:2.03, head:[0,2.3,.13], torsoWidth:.36,
    shoulders:[[-.38,1.72,-.23],[.42,1.76,-.19]], elbows:[[-.53,1.39,-.06],[.62,1.5,.01]], wrists:[[-.32,1.54,.31],[.5,1.91,.43]],
    hips:[[-.26,1.02,-.33],[.29,1.02,-.33]], knees:[[-.43,.59,-.19],[.49,.59,-.19]], ankles:[[-.58,.1,-.28],[.61,.1,-.28]],
    armRadius:.18, legRadius:.19, armFloor:1.18, armCeiling:2.1,
  },
  quokka: {
    label:'Springy short steps and double-paw shoves', cadence:12.6, stride:.3, arms:.27, sway:.075, bounce:.065, roughness:.92,
    pelvis:[0,.62,-.16], chest:[0,1.15,-.03], neck:1.43, head:[0,1.95,.1], torsoWidth:.6,
    shoulders:[[-.43,1.26,.25],[.43,1.26,.25]], elbows:[[-.47,1.04,.48],[.47,1.04,.48]], wrists:[[-.25,.87,.65],[.25,.87,.65]],
    hips:[[-.48,.6,-.04],[.48,.6,-.04]], knees:[[-.61,.34,.18],[.61,.34,.18]], ankles:[[-.58,.1,.39],[.58,.1,.39]],
    armRadius:.19, legRadius:.28, armFloor:.69, armCeiling:1.42,
  },
};

// A source asset owns its prepared geometry. Original/refined comparisons must
// not accidentally reuse the other asset's mesh simply because IDs match.
const prepared=new WeakMap();
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const vector=a=>new THREE.Vector3(...a);
const sides=['L','R'];
const temp=new THREE.Vector3();

function boneLayout(p) {
  const layout=[
    {name:'hips',parent:null,point:p.pelvis},
    {name:'chest',parent:'hips',point:p.chest},
    {name:'head',parent:'chest',point:p.head},
  ];
  sides.forEach((side,i)=>{
    for(const [name,parent,point] of [
      [`upperArm${side}`,'chest',p.shoulders[i]],
      [`forearm${side}`,`upperArm${side}`,p.elbows[i]],
      [`hand${side}`,`forearm${side}`,p.wrists[i]],
      [`thigh${side}`,'hips',p.hips[i]],
      [`shin${side}`,`thigh${side}`,p.knees[i]],
      [`foot${side}`,`shin${side}`,p.ankles[i]],
    ])layout.push({name,parent,point});
  });
  return layout;
}

function segmentDistanceSquared(x,y,z,a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const t=clamp(((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/(dx*dx+dy*dy+dz*dz || 1));
  return (x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2+(z-a[2]-dz*t)**2;
}

function skinGeometry(geometry,p,layout) {
  const position=geometry.getAttribute('position');
  const indices=new Uint16Array(position.count*4),weights=new Float32Array(position.count*4);
  const ids=Object.fromEntries(layout.map((bone,i)=>[bone.name,i]));
  const scores=new Float64Array(layout.length);
  for(let vertex=0;vertex<position.count;vertex++) {
    scores.fill(0);
    const x=position.getX(vertex),y=position.getY(vertex),z=position.getZ(vertex),side=x<0?0:1,suffix=sides[side];
    const head=smooth(p.neck-.13,p.neck+.14,y);
    // Protect faces from nearby raised gloves. Limbs use finite capsules;
    // body regions use smooth masks rather than hard cuts through the mesh.
    const headProtection=1-head*(1-smooth(p.torsoWidth*.65,p.torsoWidth*1.3,Math.abs(x)));
    const legMask=(1-smooth(p.pelvis[1]-.16,p.pelvis[1]+.17,y))*smooth(.03,.23,Math.abs(x));
    const armBand=smooth(p.armFloor-.1,p.armFloor+.08,y)*(1-smooth(p.armCeiling-.08,p.armCeiling+.08,y));
    const outside=smooth(p.torsoWidth*.72,p.torsoWidth+ .14,Math.abs(x));
    const inFront=smooth(.08,.32,z-p.chest[2])*smooth(.12,.34,Math.abs(x));
    const armDistance=Math.min(segmentDistanceSquared(x,y,z,p.shoulders[side],p.elbows[side]),segmentDistanceSquared(x,y,z,p.elbows[side],p.wrists[side]));
    const nearArm=1-smooth(p.armRadius*p.armRadius*.8,p.armRadius*p.armRadius*3,armDistance);
    const armMask=armBand*nearArm*Math.max(outside,inFront)*headProtection;
    const body=Math.max(.001,(1-legMask)*(1-armMask));
    const chest=smooth(p.pelvis[1]+.05,p.chest[1]-.06,y);
    scores[ids.hips]=body*(1-chest)*(1-head);
    scores[ids.chest]=body*chest*(1-head);
    scores[ids.head]=body*head;

    function chain(names,points,mask,radius) {
      if(mask<.001)return;
      // Blend around elbow/knee/wrist pivots; each vertex ultimately has at
      // most four influences, evaluated by the GPU's normal skinning path.
      let total=0;const values=[];
      for(let j=0;j<3;j++) {
        const a=points[j],b=points[Math.min(2,j+1)];
        const d=segmentDistanceSquared(x,y,z,a,b);
        const value=(j===2?2.5:1)/(.2+d/(radius*radius))**1.5;
        values.push(value);total+=value;
      }
      names.forEach((name,j)=>scores[ids[name]]+=mask*values[j]/total);
    }
    chain([`upperArm${suffix}`,`forearm${suffix}`,`hand${suffix}`],[p.shoulders[side],p.elbows[side],p.wrists[side]],armMask,p.armRadius);
    chain([`thigh${suffix}`,`shin${suffix}`,`foot${suffix}`],[p.hips[side],p.knees[side],p.ankles[side]],legMask*(1-armMask),p.legRadius);
    // Feet are rigid at the sole instead of melting into the ankle blend.
    const footLock=(1-smooth(p.ankles[side][1]-.02,p.ankles[side][1]+.16,y))*legMask;
    if(footLock>0) {
      for(let i=0;i<scores.length;i++)scores[i]*=1-footLock;
      scores[ids[`foot${suffix}`]]+=footLock;
    }
    const best=[0,0,0,0],strength=[0,0,0,0];
    for(let j=0;j<scores.length;j++)for(let slot=0;slot<4;slot++)if(scores[j]>strength[slot]){
      for(let k=3;k>slot;k--){best[k]=best[k-1];strength[k]=strength[k-1];}best[slot]=j;strength[slot]=scores[j];break;
    }
    const sum=strength.reduce((a,b)=>a+b,0)||1;
    for(let j=0;j<4;j++){indices[vertex*4+j]=best[j];weights[vertex*4+j]=strength[j]/sum;}
  }
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
}

function prepareModel(source,id) {
  if(prepared.get(source)?.has(id))return prepared.get(source).get(id);
  const p=MOTION_PROFILES[id],layout=boneLayout(p),pieces=[];
  source.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(source),center=bounds.getCenter(new THREE.Vector3()),scale=2.65/(bounds.max.y-bounds.min.y);
  const normalization=new THREE.Matrix4().makeScale(scale,scale,scale);
  normalization.setPosition(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  source.traverse(object=>{
    if(!object.isMesh)return;
    const geometry=object.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(normalization,object.matrixWorld));
    skinGeometry(geometry,p,layout);
    // Retain the refined asset's welded seam normals and its original UV charts.
    geometry.computeBoundingSphere();
    pieces.push({geometry,material:object.material});
  });
  const result={pieces,layout};
  if(!prepared.has(source))prepared.set(source,new Map());
  prepared.get(source).set(id,result);return result;
}

function streetMaterial(source,p,environment,anisotropy) {
  const m=source.clone();
  // Fur/skin stay dielectric and matte; a soft environmental fill reveals
  // painted detail while the real scene lights still supply the neon colors.
  m.metalness=0;m.roughness=source.roughnessMap?1:p.roughness;m.envMap=environment;m.envMapIntensity=.45;
  m.color.multiplyScalar(1.1);m.side=THREE.FrontSide;
  if(m.normalScale)m.normalScale.setScalar(.65);
  if(m.aoMap)m.aoMapIntensity=.55;
  for(const texture of [m.map,m.roughnessMap,m.normalMap])if(texture && texture.anisotropy!==anisotropy){
    texture.anisotropy=anisotropy;texture.needsUpdate=true;
  }
  return m;
}

export function createCharacterRig(source,def,environment=null,{anisotropy=4}={}) {
  const profile=MOTION_PROFILES[def.id];
  if(!profile)throw new Error(`Missing motion profile: ${def.id}`);
  const {pieces,layout}=prepareModel(source,def.id);
  const group=new THREE.Group();group.name=`${def.id}-articulated`;
  const bones={},points={},materials=[],meshes=[];
  for(const item of layout) {
    const bone=new THREE.Bone();bone.name=item.name;points[item.name]=vector(item.point);
    bone.position.copy(points[item.name]);
    if(item.parent){bone.position.sub(points[item.parent]);bones[item.parent].add(bone);}else group.add(bone);
    bones[item.name]=bone;
  }
  const skeleton=new THREE.Skeleton(layout.map(item=>bones[item.name]));
  group.updateMatrixWorld(true);
  skeleton.calculateInverses();
  for(const piece of pieces) {
    const converted=(Array.isArray(piece.material)?piece.material:[piece.material]).map(m=>streetMaterial(m,profile,environment,anisotropy));
    materials.push(...converted);
    const mesh=new THREE.SkinnedMesh(piece.geometry,Array.isArray(piece.material)?converted:converted[0]);
    mesh.name=`${def.id}-skin`;mesh.castShadow=true;mesh.receiveShadow=true;
    // Geometry and diffuse textures belong to the cached source; materials and
    // the skeleton belong to this actor. Never dispose another player's maps.
    mesh.userData.shared=true;
    mesh.frustumCulled=false; // Bounds change with the dynamic poses.
    group.add(mesh);mesh.bind(skeleton,new THREE.Matrix4());meshes.push(mesh);
  }
  const rest=Object.fromEntries(Object.entries(bones).map(([name,b])=>[name,b.position.clone()]));
  return {
    group,bones,skeleton,meshes,profile,rest,phase:0,locomotion:0,elapsed:0,lastX:null,lastZ:null,
    dispose(){group.removeFromParent();skeleton.dispose();materials.forEach(m=>m.dispose());},
  };
}

// This cube is rendered once into a PMREM, then used only on the fighters.
// It represents broad cool sky and warm/cyan shopfront bounce, not self-emission.
export function createCharacterEnvironment(renderer) {
  const room=new THREE.Scene();room.background=new THREE.Color(0x535f77);
  const cards=[];
  for(const [color,intensity,x,y,z,w,h] of [
    [0xc5d7ed,3,0,6,0,12,12], [0xf3d6b0,2.2,-4,2,5,6,6],
    [0x63c7dc,1.6,5,2,-2,5,7], [0xbb739c,1.3,-5,2,-4,5,5],
  ]) {
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
    m.material.color.multiplyScalar(intensity);m.position.set(x,y,z);m.lookAt(0,1,0);room.add(m);cards.push(m);
  }
  const pmrem=new THREE.PMREMGenerator(renderer),target=pmrem.fromScene(room,.12,.1,40);
  cards.forEach(m=>{m.geometry.dispose();m.material.dispose();});pmrem.dispose();
  return target;
}

export function createContactShadow() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,4,32,32,31);
  gradient.addColorStop(0,'rgba(0,0,0,.7)');gradient.addColorStop(.45,'rgba(0,0,0,.4)');gradient.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(canvas);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.35,1.6),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.72,polygonOffset:true,polygonOffsetFactor:-1}));
  mesh.rotation.x=-Math.PI/2;mesh.position.y=.032;mesh.renderOrder=1;return mesh;
}

function reachWithArm(rig,side,forward,rise=0) {
  const i=sides.indexOf(side),p=rig.profile,b=rig.bones;
  const upper=vector(p.elbows[i]).sub(vector(p.shoulders[i]));
  const lower=vector(p.wrists[i]).sub(vector(p.elbows[i]));
  const target=vector(p.wrists[i]).sub(vector(p.shoulders[i])).add(new THREE.Vector3(0,rise,forward));
  const l1=upper.length(),l2=lower.length(),distance=clamp(target.length(),Math.abs(l1-l2)+.01,l1+l2-.01);
  const axis=target.clone().normalize();target.copy(axis).multiplyScalar(distance);
  const pole=upper.clone().addScaledVector(axis,-upper.dot(axis)).normalize();
  const along=(l1*l1-l2*l2+distance*distance)/(2*distance);
  const elbow=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
  const shoulder=b[`upperArm${side}`],forearm=b[`forearm${side}`];
  shoulder.quaternion.setFromUnitVectors(upper.normalize(),elbow.clone().normalize());
  forearm.quaternion.setFromUnitVectors(lower.normalize(),target.sub(elbow).applyQuaternion(shoulder.quaternion.clone().invert()).normalize());
  b[`hand${side}`].quaternion.copy(shoulder.quaternion).multiply(forearm.quaternion).invert();
}

export function animateCharacterRig(rig,data,dt,{preview=false,reducedMotion=false}={}) {
  const {bones:b,profile:p,rest}=rig;
  rig.elapsed+=dt;
  const distance=rig.lastX===null?0:Math.hypot(data.x-rig.lastX,data.z-rig.lastZ);
  rig.lastX=data.x;rig.lastZ=data.z;
  const walking=!!data.moving && data.hp>0 && !data.attack && !(data.dodge>0);
  const target=walking?1:0;
  rig.locomotion+=(target-rig.locomotion)*(1-Math.exp(-dt*14));
  if(walking)rig.phase+=Math.min(distance,.7)/data.def.speed*p.cadence;
  const w=rig.locomotion,t=rig.phase,id=data.def.id,idle=reducedMotion?0:Math.sin(rig.elapsed*2.4);
  for(const [name,bone] of Object.entries(b)){bone.rotation.set(0,0,0);bone.position.copy(rest[name]);}
  rig.group.position.y=0;
  // Every model has separate shoulder, elbow, wrist, hip, knee and ankle motion.
  for(const [i,side] of sides.entries()) {
    const cycle=t+i*Math.PI,swing=Math.sin(cycle),lift=Math.max(0,-swing);
    b[`thigh${side}`].rotation.x=swing*p.stride*w;
    b[`shin${side}`].rotation.x=lift*p.stride*1.25*w;
    b[`foot${side}`].rotation.x=-b[`thigh${side}`].rotation.x-b[`shin${side}`].rotation.x;
    b[`upperArm${side}`].rotation.x=-swing*p.arms*w;
    b[`upperArm${side}`].rotation.z=(i?1:-1)*(idle*.018+p.sway*w*.3);
    b[`forearm${side}`].rotation.x=lift*.18*w+idle*.025;
    b[`hand${side}`].rotation.y=swing*.09*w;
    if(id==='quokka')b[`upperArm${side}`].rotation.x=-Math.abs(Math.sin(t))*.18*w;
  }
  b.hips.rotation.z=Math.sin(t)*p.sway*w;
  b.hips.rotation.y=Math.sin(t)*.045*w;
  b.chest.rotation.z=-b.hips.rotation.z*.65;
  b.chest.rotation.y=-Math.sin(t)*p.arms*.14*w;
  b.chest.rotation.x=-w*(id==='angus'?.045:.08)+idle*.012;
  b.head.rotation.z=-b.hips.rotation.z*.4;
  b.head.rotation.x=idle*.014;
  b.chest.position.y+=idle*.008;

  if(!preview && data.attack) {
    const a=data.attack,progress=clamp(a.time/a.duration),strike=Math.sin(Math.PI*smooth(0,a.windup+.12,a.time))*(1-smooth(a.windup+.12,a.duration,a.time));
    const recoil=Math.sin(progress*Math.PI),side=data.chain===2?'L':'R',other=side==='R'?'L':'R';
    b.hips.rotation.y=(side==='R'?-1:1)*recoil*.14;b.chest.rotation.y=-b.hips.rotation.y*1.4;
    b[`upperArm${side}`].rotation.x=-strike*(id==='andy'?.72:.56);
    b[`forearm${side}`].rotation.x=strike*(id==='andy'?-.12:.3);
    b[`hand${side}`].rotation.z=strike*(side==='R'?-1:1)*.22;
    b[`upperArm${other}`].rotation.x=-recoil*.12;
    if(a.kind==='heavy') {
      if(id==='xiaonu') {
        b.thighR.rotation.x=-recoil*1.25;b.shinR.rotation.x=Math.sin(progress*Math.PI*2)*.4;
        b.footR.rotation.x=-.2;b.chest.rotation.x=recoil*.17;
        b.upperArmL.rotation.z=-recoil*.4;b.upperArmR.rotation.z=recoil*.3;
      } else {
        b.chest.rotation.x=-recoil*.17;
        b[`upperArm${side}`].rotation.x=-recoil*(id==='andy'?.75:.62);
        b[`forearm${side}`].rotation.x=recoil*.3;
      }
    }
    if(id==='quokka' || a.kind==='special') {
      for(const side of sides){b[`upperArm${side}`].rotation.x=-recoil*(id==='quokka'?.42:.55);b[`forearm${side}`].rotation.x=recoil*.18;}
      b.chest.rotation.x=-recoil*.16;
    }
    if(a.kind==='special') {
      b.upperArmL.rotation.z=-recoil*.65;b.upperArmR.rotation.z=recoil*.65;
      b.thighL.rotation.x=b.thighR.rotation.x=-recoil*.25;
      b.shinL.rotation.x=b.shinR.rotation.x=recoil*.45;
    }
    // Solve guard-to-strike reaches rather than rotating a raised fist through
    // the face. Elbow lengths are preserved even for the bent source poses.
    if(id==='quokka' || a.kind==='special') {
      for(const side of sides)reachWithArm(rig,side,recoil*(id==='quokka'?.22:.32),recoil*.06);
    } else if(!(id==='xiaonu' && a.kind==='heavy')) {
      const amount=a.kind==='heavy'?recoil:strike;
      reachWithArm(rig,side,amount*(a.kind==='heavy'?.48:.34),amount*(id==='andy'?.16:id==='angus'?.1:0));
    }
  }
  if(!preview && data.dodge>0) {
    b.chest.rotation.x=-.3;b.head.rotation.x=.16;
    b.thighL.rotation.x=-.65;b.shinL.rotation.x=.9;b.thighR.rotation.x=.3;b.shinR.rotation.x=.35;
    b.upperArmL.rotation.x=.45;b.upperArmR.rotation.x=.35;
  }
  if(!preview && data.hp<=0) {
    b.chest.rotation.x=.18;b.head.rotation.z=.2;
    b.upperArmL.rotation.z=-.24;b.upperArmR.rotation.z=.28;
    b.thighL.rotation.x=-.35;b.shinL.rotation.x=.5;
  }
  if(data.hurt>0){b.chest.rotation.x+=data.hurt*.7;b.head.rotation.x-=data.hurt*.4;}

  // Foot anchoring compensates the lowest ankle after posing. The planted foot
  // stays on the asphalt; the other can lift instead of the whole mesh hopping.
  rig.group.updateMatrixWorld(true);
  const inverse=new THREE.Matrix4().copy(rig.group.matrixWorld).invert();
  let correction=Infinity;
  for(const [i,side] of sides.entries()) {
    b[`foot${side}`].getWorldPosition(temp).applyMatrix4(inverse);
    correction=Math.min(correction,temp.y-p.ankles[i][1]);
  }
  rig.group.position.y=-correction+(Math.max(0,Math.sin(t*2))*p.bounce*w);
  if(!walking && w<.01)rig.group.position.y=-correction;
  // Keep preview and co-op skeletons independent; GPU bone textures are owned
  // by this actor and disposed when its menu selection or run changes.
  rig.group.updateMatrixWorld(true);
}
