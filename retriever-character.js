import * as THREE from 'three';
import { createPuppySculpt, createPuppyBody, skinPuppyGeometry } from './puppy-sculpt.js?v=line-dog-2';

// Golden Retriever / Couple Doggy by Moonlab Studio, modeled after the supplied
// vinyl-figure photo: a seated puppy, broad head, dropped ears and slim red collar.
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
const forms=[
  {center:[0,.64,-.14],radius:[.55,.56,.55],round:2.2,join:.18},
  {center:[0,1.13,.04],radius:[.48,.42,.47],round:2.2,join:.18},
  {center:[0,1.67,.25],radius:[.83,.68,.66],round:2.25,join:.17},
  ...[-1,1].flatMap(side=>[
    {center:[side*.84,1.61,.045],radius:[.31,.37,.29],round:2.3,angle:side*.43,join:.10},
    {center:[side*.26,.37,.38],radius:[.225,.355,.275],round:2.7,join:.09},
    {center:[side*.43,.3,-.23],radius:[.31,.29,.4],round:2.2,join:.1},
  ]),
  {center:[.5,.39,-.59],radius:[.28,.16,.26],round:2.1,angle:.2,join:.1},
  {center:[.68,.51,-.68],radius:[.17,.21,.19],round:2.1,angle:-.3,join:.1},
];
const layout=[
  ['body',null,[0,.65,-.05]],['head','body',[0,1.17,.1]],
  ['earL','head',[-.68,1.86,.045]],['earR','head',[.68,1.86,.045]],
  ['armL','body',[-.26,.83,.28]],['armR','body',[.26,.83,.28]],
  ['pawL','armL',[-.26,.36,.39]],['pawR','armR',[.26,.36,.39]],
  ['legL','body',[-.43,.5,-.2]],['legR','body',[.43,.5,-.2]],
  ['footL','legL',[-.43,.17,-.2]],['footR','legR',[.43,.17,-.2]],
  ['tail','body',[.4,.4,-.49]],
];
function weightsAt(x,y,z) {
  const side=x<0?0:1,ax=Math.abs(x),scores=new Float32Array(layout.length);
  const head=smooth(.9,1.3,y),ear=smooth(.66,1.02,ax)*smooth(1.1,1.42,y);
  const tail=(1-smooth(-.65,-.43,z))*smooth(.2,.56,x)*(1-smooth(.65,.84,y));
  const front=smooth(.02,.3,z)*(1-smooth(.63,.97,y));
  const rear=(1-smooth(.53,.79,y))*smooth(.1,.32,ax);
  scores[1]=head*(1-ear);scores[2+side]=head*ear;
  let remaining=1-head;
  scores[12]=remaining*tail;remaining*=1-tail;
  const paw=1-smooth(.24,.54,y),foot=1-smooth(.15,.35,y);
  scores[4+side]=remaining*front*(1-paw);scores[6+side]=remaining*front*paw;remaining*=1-front;
  scores[8+side]=remaining*rear*(1-foot);scores[10+side]=remaining*rear*foot;scores[0]=remaining*(1-rear);
  return scores;
}
let prepared;
function prepareRetriever() {
  if(prepared)return prepared;
  // A denser surface and a satin material keep the rounded toy finish crisp up
  // close. Geometry is generated once; subsequent players share the GPU buffers.
  const sculpt=createPuppySculpt({forms,weightsAt,resolution:80,extent:1.55,outlineWidth:0});
  const headOrigin=new THREE.Vector3(...layout[1][2]);
  const surfacePoint=(x,y)=>new THREE.Vector3(x,y,sculpt.surface(x,y)).sub(headOrigin);
  function stroke(points) {
    const curve=new THREE.CatmullRomCurve3(points.map(([x,y])=>surfacePoint(x,y)));
    return new THREE.TubeGeometry(curve,40,.031,10,false);
  }
  const smile=[-1,1].map(side=>{
    const curve=new THREE.CubicBezierCurve3(new THREE.Vector3(0,1.57,0),new THREE.Vector3(0,1.4,0),new THREE.Vector3(side*.27,1.38,0),new THREE.Vector3(side*.27,1.52,0));
    return stroke(curve.getPoints(24).map(point=>[point.x,point.y]));
  });
  const stem=stroke([[0,1.71],[0,1.64],[0,1.57]]);
  // Fit the collar around the actual neck surface, then skin it with the same
  // weights so head tilts and paw strikes never leave a floating red ring.
  const collarPoints=[];
  for(let i=0;i<96;i++) {
    const angle=i/96*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle);
    let low=0,high=1.4;
    for(let step=0;step<20;step++){const radius=(low+high)/2;if(sculpt.field(c*radius,1.075,.035+s*radius)<0)low=radius;else high=radius;}
    const radius=(low+high)/2+.012;collarPoints.push(new THREE.Vector3(c*radius,1.075,.035+s*radius));
  }
  const collar=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(collarPoints,true),128,.027,12,true);
  skinPuppyGeometry(collar,weightsAt);collar.computeBoundingSphere();
  prepared={...sculpt,smile,stem,collar,surfacePoint};return prepared;
}

export function createRetrieverRig(environment=null) {
  const sculpt=prepareRetriever();
  const fur=new THREE.MeshPhysicalMaterial({color:0xf2c77a,roughness:.8,metalness:0,clearcoat:.12,clearcoatRoughness:.75,specularIntensity:.3,emissive:0xffce79,emissiveIntensity:.1,envMap:environment,envMapIntensity:.2});
  const base=createPuppyBody('golden-retriever',sculpt,layout,fur,0x201b15),{group,bones,ink}=base;
  const head=bones.head;
  function dot(x,y,sx,sy,depth=.028) {
    const mesh=new THREE.Mesh(sculpt.sphere,ink);mesh.position.copy(sculpt.surfacePoint(x,y));mesh.scale.set(sx,sy,depth);head.add(mesh);
  }
  for(const side of [-1,1])dot(side*.28,1.79,.048,.056);
  dot(0,1.715,.087,.067,.036);
  for(const geometry of [...sculpt.smile,sculpt.stem])head.add(new THREE.Mesh(geometry,ink));
  for(const x of [-.27,.27])dot(x,1.52,.031,.031,.031);
  base.addSkin(sculpt.collar,new THREE.MeshStandardMaterial({color:0xe64a43,roughness:.72,metalness:0,emissive:0xb52d29,emissiveIntensity:.12}),'golden-retriever-collar');
  const body=bones.body,arms=[bones.armL,bones.armR],elbows=[bones.pawL,bones.pawR],legs=[bones.legL,bones.legR],feet=[bones.footL,bones.footR],ears=[bones.earL,bones.earR],tail=bones.tail;
  const rig={...base,body,head,arms,elbows,legs,feet,ears,tail,elapsed:0,phase:0,locomotion:0,lastX:null,lastZ:null};
  rig.animate=(data,dt,{preview=false,reducedMotion=false}={})=>{
    rig.elapsed+=dt;
    const down=!preview&&data.hp<=0,attack=down?null:data.attack,moving=!down&&!!data.moving&&!attack&&!(data.dodge>0);
    const travel=rig.lastX===null?0:Math.hypot(data.x-rig.lastX,data.z-rig.lastZ);rig.lastX=data.x;rig.lastZ=data.z;
    if(moving)rig.phase+=Math.min(travel,.6)*2.1;
    rig.locomotion+=(Number(moving)-rig.locomotion)*Math.min(1,dt*12);
    const walk=Math.sin(rig.phase)*rig.locomotion,idle=reducedMotion?0:Math.sin(rig.elapsed*2.1);
    const pulse=attack?Math.sin(clamp(attack.time/attack.duration)*Math.PI):0,special=attack?.kind==='special',heavy=attack?.kind==='heavy';
    body.position.y=.65+(down?0:Math.abs(walk)*.045+idle*.009+(special?pulse*.12:0));
    body.rotation.set(down?0:data.dodge>0?-.3:pulse*.1,0,down?0:walk*.035);
    head.rotation.set(down?.1:-pulse*.1,down?0:idle*.035,down?0:-.12-walk*.035);
    arms.forEach((arm,i)=>{
      const side=i?1:-1,striking=!!attack&&(heavy||special||i===(data.chain%2?0:1));
      arm.rotation.set(striking?-pulse*(heavy?1.65:1.4):walk*side*.46,0,special?side*pulse*.4:0);
      elbows[i].rotation.x=striking?-pulse*.2:-walk*side*.18;
      legs[i].rotation.x=-walk*side*.38;feet[i].rotation.x=walk*side*.18;
      ears[i].rotation.z=down?0:side*(Math.abs(walk)*.13+pulse*.09+idle*.02);
    });
    tail.rotation.y=down||reducedMotion?0:Math.sin(rig.elapsed*(special?18:moving?12:6))*.4;
  };
  return rig;
}
