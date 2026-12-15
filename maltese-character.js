import * as THREE from 'three';
import { createPuppySculpt, createPuppyBody } from './puppy-sculpt.js?v=line-dog-2';

// Maltese / Line Dog ("線條小狗") by Moonlab Studio, remodeled from the vinyl
// figure reference. Proportions are taken off the photograph: a broad rounded
// head half the figure's height and wider than it is tall, two symmetric side
// ears that droop outward, a squat chest, four short limbs and a stub tail.
// The ears only *look* uneven in the photo because the head is tilted, so the
// sculpt stays symmetric and the animation carries the signature head roll.
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};

// Proportions are the photograph's, scaled to a 2.40-tall figure: the head is
// 53% of the height and 1.2x wider than tall, the chest and haunches 32%, and
// the paws the last 15%.
const forms=[
  // Head: a soft rounded box, plus a gentle forward swell so the face sits on a
  // broad muzzle rather than on a sphere, and cheeks that round into the jaw.
  {center:[0,1.79,.03],radius:[.79,.60,.655],round:2.75,join:.14},
  {center:[0,1.67,.25],radius:[.635,.43,.54],round:2.45,join:.17},
  {center:[0,1.44,.17],radius:[.555,.30,.475],round:2.4,join:.17},
  // A narrow neck so the chin stays a chin, then the squat barrel chest and
  // haunch mass. Tight joins keep every crease the vinyl figure has.
  {center:[0,1.18,-.01],radius:[.335,.20,.325],round:2.35,join:.10},
  {center:[0,.95,.03],radius:[.52,.28,.455],round:2.45,join:.18},
  {center:[0,.62,-.05],radius:[.535,.32,.475],round:2.45,join:.18},
  // Stub tail, angled up off the rump.
  {center:[0,.70,-.575],radius:[.12,.145,.185],round:2.2,angle:.55,join:.09},
  ...[-1,1].flatMap(side=>[
    // Side ears: a wide base at the upper flank of the head, sweeping outward
    // and *down* to a rounded tip that finishes level with the eyes.
    {center:[side*.63,2.00,.015],radius:[.30,.275,.185],round:2.5,angle:side*-.34,join:.10},
    {center:[side*.915,1.755,.01],radius:[.23,.195,.155],round:2.4,angle:side*-.62,join:.10},
    // Front legs: a short upper limb at the side of the chest, then a paw that
    // hangs to the top of the hind paws, as in the reference pose.
    {center:[side*.545,.84,.19],radius:[.17,.235,.19],round:2.4,angle:side*-.12,join:.07},
    {center:[side*.565,.52,.245],radius:[.175,.175,.20],round:2.35,join:.09},
    // Hind legs: a folded haunch over a forward-reaching paw pad, spaced so the
    // silhouette keeps a crease between them instead of one slab.
    {center:[side*.325,.42,-.02],radius:[.20,.215,.235],round:2.45,join:.12},
    {center:[side*.335,.175,.015],radius:[.21,.17,.26],round:2.5,join:.12},
  ]),
];

// Landmark skeleton. Positions are sculpt-space, so bone world transforms and
// the surface share one coordinate system.
const layout=[
  ['body',null,[0,.90,0]], ['head','body',[0,1.30,.02]],
  ['earL','head',[-.61,1.98,.02]], ['earR','head',[.61,1.98,.02]],
  ['armL','body',[-.545,1.03,.17]], ['armR','body',[.545,1.03,.17]],
  ['pawL','armL',[-.565,.61,.235]], ['pawR','armR',[.565,.61,.235]],
  ['legL','body',[-.325,.58,-.02]], ['legR','body',[.325,.58,-.02]],
  ['footL','legL',[-.335,.24,-.02]], ['footR','legR',[.335,.24,-.02]],
  ['tail','body',[0,.68,-.46]],
];

function weightsAt(x,y,z) {
  const side=x<0?0:1,ax=Math.abs(x),scores=new Float32Array(layout.length);
  const head=smooth(1.16,1.50,y);
  // The ear hinges at its base: weight ramps from nothing where the flap meets
  // the skull to almost all of it at the tip, so a flick swings the flap
  // without dragging the crown.
  const ear=smooth(.62,.92,ax)*smooth(1.52,1.80,y);
  scores[1]=head*(1-ear);scores[2+side]=head*ear;
  let remaining=1-head;
  const tail=(1-smooth(-.60,-.44,z))*smooth(.50,.70,y)*(1-smooth(.84,.98,y))*(1-smooth(.14,.32,ax));
  scores[12]=remaining*tail;remaining*=1-tail;
  // The front limb is released below the jaw line, or a strike would drag the
  // cheek out with the shoulder. It has to claim the whole hanging paw too: a
  // paw left sharing weight with the haunch behind it tears on the walk cycle.
  const arm=smooth(.36,.54,ax)*smooth(.16,.42,y)*(1-smooth(1.02,1.20,y))*smooth(-.04,.14,z);
  const paw=1-smooth(.62,.90,y);
  scores[4+side]=remaining*arm*(1-paw);scores[6+side]=remaining*arm*paw;remaining*=1-arm;
  // The hind limb keeps the pad and haunch but gives up anything far enough
  // forward and outboard to belong to that front paw.
  const leg=smooth(.04,.26,ax)*(1-smooth(.30,.58,y))*(1-smooth(.18,.38,z)*smooth(.30,.50,ax));
  const foot=1-smooth(.20,.42,y);
  scores[8+side]=remaining*leg*(1-foot);scores[10+side]=remaining*leg*foot;remaining*=1-leg;
  scores[0]=remaining;
  return scores;
}

let prepared;

function prepareSculpt() {
  if(prepared)return prepared;
  // A dense grid plus field-gradient normals keeps the vinyl surface clean in
  // close-up portraits. Built once per page and shared by every player.
  const sculpt=createPuppySculpt({forms,weightsAt,resolution:96,extent:1.32,offsetY:1.23,outlineWidth:0,analyticNormals:true});
  const headOrigin=new THREE.Vector3(...layout[1][2]);
  const surfacePoint=(x,y,lift=0)=>new THREE.Vector3(x,y,sculpt.surface(x,y)+lift).sub(headOrigin);
  const stroke=(points,radius=.032)=>new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(([x,y])=>surfacePoint(x,y))),
    Math.max(24,points.length*8),radius,12,false);

  // The signature mouth: one continuous stroke dipping into two round lobes
  // either side of a centre peak, with both outer tips curling back up.
  const mouth=stroke([
    [-.279,1.583],[-.256,1.523],[-.199,1.481],[-.133,1.483],[-.068,1.549],[0,1.630],
    [.068,1.549],[.133,1.483],[.199,1.481],[.256,1.523],[.279,1.583],
  ]);
  // Short stem joining the nose to that centre peak.
  const stem=stroke([[0,1.668],[0,1.649],[0,1.630]],.030);
  prepared={...sculpt,mouth,stem,surfacePoint};
  return prepared;
}

// Critically-ish damped spring, substepped so a long frame cannot overshoot.
function advance(state,target,stiffness,damping,dt) {
  const steps=Math.max(1,Math.ceil(dt/.0167)),h=dt/steps;
  for(let i=0;i<steps;i++) {
    state.v+=(target-state.x)*stiffness*h;
    state.v*=Math.exp(-damping*h);
    state.x+=state.v*h;
  }
  return state.x;
}

export function createMalteseRig(environment=null) {
  const sculpt=prepareSculpt();
  // Matte white vinyl: a hint of warmth in the albedo, a weak clearcoat for the
  // soft toy sheen, and a little bounce so the shaded side never goes grey.
  const fur=new THREE.MeshPhysicalMaterial({color:0xfcf9f2,roughness:.66,metalness:0,clearcoat:.2,clearcoatRoughness:.62,specularIntensity:.35,emissive:0xfff4e2,emissiveIntensity:.07,envMap:environment,envMapIntensity:.16});
  const base=createPuppyBody('maltese',sculpt,layout,fur,0x15181a),{group,bones,ink}=base;
  const head=bones.head;
  function dot(x,y,sx,sy,depth=.03,lift=.004) {
    const mesh=new THREE.Mesh(sculpt.sphere,ink);
    mesh.position.copy(sculpt.surfacePoint(x,y,lift));mesh.scale.set(sx,sy,depth);head.add(mesh);
    return mesh;
  }
  // Eyes sit level with the top of the nose, a third of the head width apart.
  const eyes=[-1,1].map(side=>dot(side*.272,1.762,.0425,.045));
  const eyeScale=eyes.map(mesh=>mesh.scale.y);
  dot(0,1.712,.078,.056,.046,.006);                        // rounded bean nose
  for(const geometry of [sculpt.mouth,sculpt.stem])head.add(new THREE.Mesh(geometry,ink));
  for(const x of [-.279,.279])dot(x,1.583,.0315,.0315,.0315);      // round mouth tips

  const body=bones.body,arms=[bones.armL,bones.armR],elbows=[bones.pawL,bones.pawR];
  const legs=[bones.legL,bones.legR],feet=[bones.footL,bones.footR],ears=[bones.earL,bones.earR],tail=bones.tail;
  const rig={...base,body,head,arms,elbows,legs,feet,ears,tail,eyes,elapsed:0,phase:0,locomotion:0,lastX:null,lastZ:null};
  // Secondary motion state: the ears and tail trail the body instead of being
  // driven straight off a sine, and the squash spring absorbs each footfall.
  const earFlop=[{x:0,v:0},{x:0,v:0}],earSwing=[{x:0,v:0},{x:0,v:0}];
  const tailWag={x:0,v:0},squash={x:0,v:0},lean={x:0,v:0},tilt={x:0,v:0};
  let blinkTimer=1.7,blink=0;

  rig.animate=(data,dt,{preview=false,reducedMotion=false}={})=>{
    rig.elapsed+=dt;
    const down=!preview&&data.hp<=0,attack=down?null:data.attack;
    const dodging=!down&&data.dodge>0;
    const moving=!down&&!!data.moving&&!attack&&!dodging;
    const travel=rig.lastX===null?0:Math.hypot(data.x-rig.lastX,data.z-rig.lastZ);
    rig.lastX=data.x;rig.lastZ=data.z;
    if(moving)rig.phase+=Math.min(travel,.6)*2.75;
    rig.locomotion+=(Number(moving)-rig.locomotion)*Math.min(1,dt*14);

    const stride=Math.sin(rig.phase),walk=stride*rig.locomotion;
    const idle=reducedMotion?0:Math.sin(rig.elapsed*2.45),breath=reducedMotion?0:Math.sin(rig.elapsed*1.75);
    const progress=attack?clamp(attack.time/attack.duration):0;
    const special=attack?.kind==='special',heavy=attack?.kind==='heavy';
    // Wind up, drive through, then settle: three overlapping ramps instead of
    // one symmetric sine, so strikes read as anticipation and follow-through.
    const windup=attack?smooth(0,.20,progress)*(1-smooth(.20,.40,progress)):0;
    const thrust=attack?smooth(.16,.44,progress)*(1-smooth(.58,.94,progress)):0;
    const recoil=attack?smooth(.52,.80,progress)*(1-smooth(.80,1,progress)):0;

    // Footfalls land twice per stride; feed their impact into the squash spring.
    const bob=Math.abs(walk),impact=rig.locomotion*Math.max(0,-Math.cos(rig.phase*2))**3;
    const squashTarget=down?.13:(impact*.085+thrust*.10+(special?thrust*.18:0)-windup*.055);
    const squeeze=advance(squash,squashTarget,210,19,dt);
    head.scale.set(1+squeeze*.5,1-squeeze,1+squeeze*.5);

    const leanTarget=down?0:dodging?-.40:(thrust*(heavy?.24:.16)-windup*.16);
    const pitch=advance(lean,leanTarget,170,17,dt);
    const hop=special?Math.sin(clamp(progress/.8)*Math.PI)*.16:0;
    // Short legs read as a waddle, so the gait lives in the body: a two-beat
    // bob, a one-beat rock, and a little yaw as the weight changes paws.
    body.position.y=.90+(down?-.05:bob*.055+breath*.011+hop-impact*.03);
    body.position.z=down?0:-pitch*.1;
    body.rotation.set(down?.06:pitch,down?0:walk*.10,down?0:walk*.085);
    group.rotation.y=special?clamp(progress/.82)*Math.PI*2:0;

    // Signature head roll, run through a spring so the skull leads the pose and
    // the ears can trail its real angular velocity.
    const rollTarget=down?-.09:.13-walk*.06+idle*.035+(dodging?-.07:0);
    const roll=advance(tilt,rollTarget,190,16,dt),skullSpin=tilt.v;
    head.rotation.set(down?.18:-thrust*.11+windup*.07+breath*.02,down?.12:idle*.045-walk*.05,roll);

    arms.forEach((arm,i)=>{
      const side=i?1:-1;
      const striking=!!attack&&(heavy||special||i===(data.chain%2?0:1));
      // Two-beat reach: the shoulder coils back, then drives forward while the
      // paw snaps through a beat later.
      if(special)arm.rotation.set(-thrust*.5,0,side*(.35+thrust*.8));
      else if(striking)arm.rotation.set(windup*.42-thrust*.95-recoil*.10,-side*thrust*.30,side*(thrust*.22-windup*.14));
      else if(down)arm.rotation.set(.45,0,side*.28);
      else arm.rotation.set(walk*side*.34,0,-side*(.09+bob*.06));
      elbows[i].rotation.set(
        striking&&!special?windup*.34-thrust*.30:down?.3:-Math.max(0,walk*side)*.22,
        striking&&!special?-side*thrust*.22:0,0);

      // Legs: a modest swing with a knee lift, and the pad kept level under it.
      const swing=walk*side,lift=Math.max(0,swing);
      legs[i].rotation.set(down?-.85:-swing*.26-lift*.10+(dodging?.22:0),0,down?side*.22:side*Math.max(0,-swing)*.06);
      feet[i].rotation.set(down?.45:swing*.16+lift*.10,0,0);

      // Ear flop: a spring chasing the skull's angular velocity plus the gait,
      // so the flaps lag the head and overshoot when it stops.
      const flop=advance(earFlop[i],down?.36:(-side*skullSpin*.05+bob*.18+thrust*.30+(dodging?.26:0)+(special?.32:0)),150,13,dt);
      const sway=advance(earSwing[i],down?.22:(walk*.24-thrust*.32+idle*.05),120,12,dt);
      ears[i].rotation.set(sway,-side*flop*.3,side*(flop+(reducedMotion?0:idle*.03)));
    });

    const wagTarget=down||reducedMotion?0:Math.sin(rig.elapsed*(special?17:moving?12.5:6.2))*(special?.5:moving?.38:.24);
    tail.rotation.set(down?-.4:thrust*.2,advance(tailWag,wagTarget,340,14,dt),0);

    // Blink: a quick squash of both eye dots on a loosely randomised beat.
    if(reducedMotion||down){blink=0;}
    else {
      blinkTimer-=dt;
      if(blinkTimer<=0){blink=.13;blinkTimer=2.4+Math.random()*3.4;}
      blink=Math.max(0,blink-dt);
    }
    const closed=blink>0?1-Math.abs(blink-.065)/.065:0;
    eyes.forEach((mesh,i)=>{mesh.scale.y=eyeScale[i]*(1-closed*.84);});
  };
  // Geometry is cached for the page, like the original fighters' source meshes.
  // Per-player skeletons/materials are released without touching another puppy.
  return rig;
}
