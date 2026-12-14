import * as THREE from 'three';

// Local 3D interpretation of Maltese / Line Puppy by Moonlab Studio.
// Rigid, nested joints preserve the simple cloud silhouette and ink-like face.
export function createMalteseRig(environment=null) {
  const group=new THREE.Group();group.name='maltese-articulated';
  const geometry=new THREE.SphereGeometry(1,20,14);
  const fur=new THREE.MeshStandardMaterial({color:0xfffbf4,roughness:.9,metalness:0,envMap:environment,envMapIntensity:.35});
  const ink=new THREE.MeshBasicMaterial({color:0x252832});
  const outline=new THREE.MeshBasicMaterial({color:0x34343b,side:THREE.BackSide});
  const pink=new THREE.MeshStandardMaterial({color:0xf2a3af,roughness:.9,metalness:0});
  function puff(parent,x,y,z,sx,sy,sz,mat=fur,outlined=true) {
    const mesh=new THREE.Mesh(geometry,mat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
    if(outlined){const edge=new THREE.Mesh(geometry,outline);edge.scale.setScalar(1.035);mesh.add(edge);}
    return mesh;
  }
  function joint(parent,x,y,z) {const part=new THREE.Group();part.position.set(x,y,z);parent.add(part);return part;}
  const body=joint(group,0,.92,0);
  puff(body,0,0,0,.53,.65,.4);
  const head=joint(body,0,.99,.02);
  puff(head,0,0,0,.68,.59,.48);
  // Soft cheek and crown tufts; dropped ears rather than bear ears.
  for(const [x,y,s] of [[-.4,-.25,.31],[.4,-.25,.31],[-.4,.3,.3],[0,.43,.28],[.4,.3,.3]])puff(head,x,y,-.03,s,s,.4);
  const ears=[-1,1].map(side=>{
    const ear=joint(head,side*.59,.15,-.04);
    puff(ear,side*.09,-.24,0,.24,.41,.27);
    return ear;
  });
  for(const side of [-1,1]) {
    puff(head,side*.22,.035,.457,.053,.071,.035,ink,false);
    puff(head,side*.37,-.16,.421,.105,.045,.025,pink,false);
  }
  puff(head,0,-.13,.51,.085,.063,.053,ink,false);
  puff(head,0,-.245,.473,.032,.076,.025,ink,false);
  for(const side of [-1,1])puff(head,side*.064,-.295,.467,.075,.026,.028,ink,false);
  const arms=[],elbows=[],legs=[],feet=[];
  for(const side of [-1,1]) {
    const arm=joint(body,side*.48,.25,0);arms.push(arm);
    puff(arm,side*.07,-.16,.03,.19,.29,.19);
    const elbow=joint(arm,side*.06,-.32,.03);elbows.push(elbow);
    puff(elbow,0,-.1,.04,.21,.24,.22);
    const leg=joint(body,side*.27,-.43,0);legs.push(leg);
    puff(leg,0,-.12,0,.22,.26,.23);
    const foot=joint(leg,0,-.32,.1);feet.push(foot);
    puff(foot,0,0,.05,.26,.16,.32);
  }
  const tail=joint(body,0,-.2,-.35);
  puff(tail,0,.06,-.18,.24,.24,.3);puff(tail,0,.24,-.3,.19,.22,.19);
  const rig={group,body,head,arms,elbows,legs,feet,ears,tail,elapsed:0,phase:0,locomotion:0,lastX:null,lastZ:null};
  rig.animate=(data,dt,{preview=false,reducedMotion=false}={})=>{
    rig.elapsed+=dt;
    const down=!preview&&data.hp<=0,moving=!down&&!!data.moving;
    const travel=rig.lastX===null?0:Math.hypot(data.x-rig.lastX,data.z-rig.lastZ);
    rig.lastX=data.x;rig.lastZ=data.z;
    if(moving)rig.phase+=Math.min(travel,.6)*2.3;
    rig.locomotion+=(Number(moving)-rig.locomotion)*Math.min(1,dt*14);
    const walk=Math.sin(rig.phase)*rig.locomotion,idle=Math.sin(rig.elapsed*2.8);
    const attack=down?null:data.attack;
    const progress=attack?Math.min(1,attack.time/attack.duration):0,punch=Math.sin(progress*Math.PI);
    const special=attack?.kind==='special',heavy=attack?.kind==='heavy';
    body.position.y=.92+(down?0:Math.abs(walk)*.075+(reducedMotion?0:idle*.015));
    body.rotation.set(down?0:data.dodge>0?-.6:punch*.12,0,down?0:walk*.065);
    group.rotation.y=special?punch*Math.PI*2:0;
    head.rotation.set(down?.15:-punch*.12,down?0:(reducedMotion?0:idle*.065),-walk*.07);
    arms.forEach((arm,i)=>{
      const side=i?1:-1,striking=!!attack&&(heavy||special||i===(data.chain%2?0:1));
      arm.rotation.set(striking?-punch*(heavy?2.3:1.9):walk*side*.65-.15,0,special?side*punch*1.2:side*.1);
      elbows[i].rotation.x=striking?-punch*.5:-.12;
      legs[i].rotation.x=-walk*side*.65;
      feet[i].rotation.x=walk*side*.3;
      ears[i].rotation.z=down?side*.12:side*(Math.abs(walk)*.16+(reducedMotion?0:idle*.035)+punch*.15);
    });
    tail.rotation.y=down||reducedMotion?0:Math.sin(rig.elapsed*(moving?15:8))*.5;
  };
  rig.dispose=()=>{group.removeFromParent();geometry.dispose();for(const mat of [fur,ink,outline,pink])mat.dispose();};
  return rig;
}
