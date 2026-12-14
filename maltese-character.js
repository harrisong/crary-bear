import * as THREE from 'three';
import { createPuppySculpt, createPuppyBody } from './puppy-sculpt.js';

// Maltese / Line Puppy by Moonlab Studio. Broad, smooth shapes follow the
// supplied illustration: a squat body, softly squared head and short side ears.
// The entire white silhouette is ONE continuous skin, including paws and ears.
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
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
];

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
  const sculpt=createPuppySculpt({forms,weightsAt:(x,y,z)=>{
    const side=x<0?0:1,ax=Math.abs(x);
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
    return scores;
  }});
  const {surface}=sculpt;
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
  prepared={...sculpt,smile,stem,nose};
  return prepared;
}

export function createMalteseRig(environment=null) {
  const sculpt=prepareSculpt();
  const fur=new THREE.MeshStandardMaterial({color:0xfffdf0,roughness:1,metalness:0,emissive:0xfff8df,emissiveIntensity:.22,envMap:environment,envMapIntensity:.08});
  const base=createPuppyBody('maltese',sculpt,layout,fur),{group,bones,ink}=base;
  const head=bones.head;
  function dot(x,y,sx,sy,depth=.025) {
    const mesh=new THREE.Mesh(sculpt.sphere,ink);mesh.position.set(x,y-1.12,sculpt.surface(x,y));mesh.scale.set(sx,sy,depth);head.add(mesh);
  }
  for(const side of [-1,1])dot(side*.285,1.66,.043,.049);
  for(const geometry of [...sculpt.smile,sculpt.stem,sculpt.nose])head.add(new THREE.Mesh(geometry,ink));
  for(const x of [-.27,.27])dot(x,1.35,.025,.025,.025);
  const body=bones.body,arms=[bones.armL,bones.armR],elbows=[bones.pawL,bones.pawR];
  const legs=[bones.legL,bones.legR],feet=[bones.footL,bones.footR],ears=[bones.earL,bones.earR],tail=bones.tail;
  const rig={...base,body,head,arms,elbows,legs,feet,ears,tail,elapsed:0,phase:0,locomotion:0,lastX:null,lastZ:null};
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
  return rig;
}
