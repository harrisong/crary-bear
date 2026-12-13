import * as THREE from 'three';

// A stylized Chek Lap Kok terminal. Scenery stays beyond the combat lane (z ±4).
// Everything is local procedural geometry, including aircraft and bilingual signs.
export function buildAirport({box,ball,sign,batchStaticGeometry}) {
  const root=new THREE.Group();root.name='Hong Kong International Airport';
  const silver=0xa9bac5, steel=0x456371, teal=0x236e78, gold=0xffd66b;
  box(root,0,-.4,0,120,.5,95,0x263d4a).castShadow=false;
  const floor=box(root,0,-.04,0,100,.08,20,0x75878e);
  floor.castShadow=false;floor.material.roughness=.24;floor.material.metalness=.32;
  const floorMark=(x,z,w,d,color,glow=false)=>{
    const mark=box(root,x,.012,z,w,.012,d,color,glow);mark.castShadow=false;mark.receiveShadow=false;return mark;
  };
  // Terrazzo tile joints, a central wayfinding strip and edge lighting.
  for(let x=-50;x<=50;x+=2.5)floorMark(x,0,.018,20,0x445b64);
  for(let z=-10;z<=10;z+=2.5)floorMark(0,z,100,.018,0x445b64);
  for(const z of [-5.3,5.3]) {
    floorMark(0,z,100,.09,0xc8ae67);
    floorMark(0,z+Math.sign(z)*.24,100,.045,0x8acbdb,true);
  }
  for(let x=-40;x<=40;x+=8) {
    floorMark(x,-4.7,1.7,.06,0xffd66b);
    const arrow=floorMark(x+.7,-4.55,.5,.06,0xffd66b);arrow.rotation.y=-.65;
  }
  // Apron beyond the curtain wall: taxi markings, inset lamps and island hills.
  box(root,0,-.09,-29,115,.12,36,0x304654).castShadow=false;
  for(let x=-54;x<=54;x+=6) {
    box(root,x,-.015,-20,3,.015,.13,gold);
    for(const z of [-18,-38])box(root,x,.04,z,.16,.08,.16,0x73c9ff,true);
  }
  for(const [x,h,w] of [[-49,7,21],[-29,10,25],[-5,6,23],[21,9,25],[45,12,27]]) {
    const hill=new THREE.Mesh(new THREE.ConeGeometry(w,h,5),new THREE.MeshStandardMaterial({color:0x213e50,roughness:1}));
    hill.position.set(x,h/2-1,-58);hill.scale.z=.45;root.add(hill);
  }
  // Control tower with a lit, glazed cab and a red obstruction beacon.
  box(root,29,7,-43,1.7,14,1.7,0x91a5b0);
  box(root,29,14,-43,5,1.8,4,0x294853);
  box(root,29,14,-40.96,4.4,1.05,.04,0x8ccbd9,true);
  box(root,29,15.1,-43,5.5,.35,4.5,silver);
  box(root,29,16.3,-43,.1,2.3,.1,steel);ball(root,29,17.5,-43,.12,0xff6677).material.emissive.setHex(0xff3344);

  function aircraft(x,z,scale=1) {
    const jet=new THREE.Group();jet.position.set(x,1.9*scale,z);jet.scale.setScalar(scale);root.add(jet);
    ball(jet,0,0,0,1,0xe0e8eb,10.5,1,1.12);
    box(jet,-.7,-.28,.99,14,.22,.1,teal);
    for(let wx=-6;wx<7;wx+=.65)box(jet,wx,.32,1.04,.25,.25,.06,0x234956);
    box(jet,8.2,.38,.73,1.2,.35,.11,0x234956);
    const wing=(points,y,color)=>{
      const shape=new THREE.Shape();points.forEach(([px,pz],i)=>i?shape.lineTo(px,pz):shape.moveTo(px,pz));shape.closePath();
      const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide,metalness:.35,roughness:.4}));
      mesh.rotation.x=Math.PI/2;mesh.position.y=y;mesh.castShadow=true;jet.add(mesh);
    };
    for(const side of [-1,1]) {
      wing([[2,side*.6],[-3,side*9],[-5,side*9],[-3,side*.6]],-.25,0x9fb3bf);
      wing([[-6,side*.5],[-9,side*3.7],[-10,side*3.7],[-8.5,side*.5]],.35,0xc2d0d7);
      ball(jet,-1,-.9,side*3,1,0xc9d8df,1.7,.6,.6);
      ball(jet,.53,-.9,side*3,.5,0x173641,.18,1,1);
      box(jet,-4,-1.2,side*.7,.12,1.2,.12,steel);
      ball(jet,-4,-1.65,side*.7,.3,0x17232e,1,1,.6);
      box(jet,-4,.02,side*9,.24,.12,.2,side===1?0xff6677:0x82efb1,true);
    }
    const tail=new THREE.Shape();tail.moveTo(-10,.2);tail.lineTo(-9.4,4.5);tail.lineTo(-8,4.5);tail.lineTo(-5.8,.2);tail.closePath();
    const fin=new THREE.Mesh(new THREE.ExtrudeGeometry(tail,{depth:.18,bevelEnabled:false}),new THREE.MeshStandardMaterial({color:teal}));
    fin.position.z=-.09;jet.add(fin);
    sign(jet,'HKG',-8.2,2.8,.11,1.3,.55,'#e3f5eb');
    batchStaticGeometry(jet);
  }
  aircraft(-9,-27,1.05);aircraft(39,-34,.65);
  // Enclosed jet bridge to the parked aircraft.
  box(root,13,3,-17,3.2,2.2,13,0x9baeb9);
  for(let z=-12;z>-23;z-=1.3) {
    box(root,11.36,3.1,z,.04,1.25,.95,0x477580);
    box(root,14.64,3.1,z,.04,1.25,.95,0x477580);
  }
  for(const z of [-15,-21])box(root,13,1.3,z,.5,2.6,.5,steel);

  // Transparent rear glazing retains a clear view of the aircraft and hills.
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(96,9),new THREE.MeshStandardMaterial({color:0x78c4d4,transparent:true,opacity:.1,roughness:.16,metalness:.3,depthWrite:false,side:THREE.DoubleSide}));
  glass.position.set(0,4.6,-10);root.add(glass);
  for(let x=-48;x<=48;x+=6) {
    box(root,x,5.4,-9.8,.16,10.8,.2,silver);
    box(root,x,10.5,-9.8,.52,.4,.5,silver);
    // The repeating curved ribs echo Terminal 1's soaring modular roof.
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(x,10.7,-9.8),new THREE.Vector3(x,18,-15.5),new THREE.Vector3(x,11.5,-23));
    const rib=new THREE.Mesh(new THREE.TubeGeometry(curve,20,.13,6,false),new THREE.MeshStandardMaterial({color:0xc8d8df,roughness:.45}));root.add(rib);
    if(x<48) {
      const roofGeometry=new THREE.PlaneGeometry(5.75,1,1,20),positions=roofGeometry.attributes.position;
      for(let i=0;i<positions.count;i++) {
        const t=.5-positions.getY(i),point=curve.getPoint(t);
        positions.setXYZ(i,positions.getX(i)+x+3,point.y+.13,point.z);
      }
      roofGeometry.computeVertexNormals();
      const roof=new THREE.Mesh(roofGeometry,new THREE.MeshStandardMaterial({color:0x718b9c,roughness:.6,side:THREE.DoubleSide}));root.add(roof);
    }
  }
  for(const y of [3.1,6.2,9.3])box(root,0,y,-9.77,96,.08,.12,silver);
  box(root,0,10.6,-9.6,98,.3,.4,silver);
  box(root,0,10.4,-9.35,96,.055,.08,0xd6efff,true);
  for(const x of [-24,-12,12,24]) {
    box(root,x,6,-7.5,.35,12,.35,silver);
    for(const side of [-1,1]) {
      const brace=box(root,x+side*.7,10.9,-7.5,.15,2.6,.15,silver);brace.rotation.z=-side*.55;
    }
  }
  sign(root,'香港國際機場',0,9.15,-9.45,12,1.25,'#e0f4ff');
  sign(root,'HONG KONG INTERNATIONAL AIRPORT',0,8.15,-9.42,12,.65,'#b5d8e5');
  for(const x of [-20,20]) {
    sign(root,'T1',x,8.6,-9.4,2,1.8,'#ffd66b');
    sign(root,x<0?'← 機場快綫 AIRPORT EXPRESS':'轉機 TRANSFERS →',x,6.8,-9.35,8,1,'#ffd66b');
  }
  // Seating and baggage trolleys sit behind the playable space.
  for(const x of [-19,-8,8,19]) {
    for(let i=0;i<4;i++) {
      box(root,x+i*.8-1.2,.7,-7.8,.68,.16,.8,0x245563);
      box(root,x+i*.8-1.2,1.15,-8.1,.68,.85,.12,0x326a78);
    }
    box(root,x,.45,-7.8,3.2,.12,.15,silver);
    for(const dx of [-1,1])box(root,x+dx,.25,-7.8,.12,.5,.65,steel);
  }
  for(const x of [-16.8,16.8]) {
    box(root,x,.32,-6,.95,.1,1.3,silver);
    for(const dx of [-.4,.4]) {
      box(root,x+dx,.8,-6.5,.06,1,.06,silver);
      for(const z of [-6.45,-5.55])ball(root,x+dx,.16,z,.14,0x17232e);
    }
    box(root,x,1.3,-6.5,.9,.07,.07,silver);
    box(root,x,.7,-6,.65,.7,.5,0xc59754);
  }
  const stageSign=sign(root,'離港 DEPARTURES / T1',0,6.5,-8.8,11.5,1.45,'#ffd66b');
  for(const x of [-5,5])box(root,x,8.1,-8.85,.04,2,.04,steel);
  const stageGlow=new THREE.PointLight(gold,45,28,2);stageGlow.position.set(0,7,-4);root.add(stageGlow);
  for(const x of [-14,14]) {const light=new THREE.PointLight(0xa8deff,65,30,2);light.position.set(x,7,-5);root.add(light);}

  const stageSets=Array.from({length:3},(_,i)=>{const group=new THREE.Group();group.visible=i===0;root.add(group);return group;});
  // Check-in desks, gate screens, then the enforcer's locked boarding gate.
  for(const x of [-12,12]) {
    const checkIn=stageSets[0];
    box(checkIn,x,1,-6.8,4,2,1,0xd2dce0);box(checkIn,x,.85,-6.27,3.8,1.25,.06,teal);
    box(checkIn,x,2.04,-6.65,4.2,.13,1.3,steel);
    sign(checkIn,x<0?'A / CHECK-IN':'B / BAG DROP',x,3.5,-6.6,4,.85,'#ffd66b');
    box(checkIn,x,2.4,-6.7,1,.55,.1,0x173641);sign(checkIn,'HKG',x,2.4,-6.63,.9,.4,'#8de3ed');
    const gates=stageSets[1];
    box(gates,x,1.7,-6.5,.12,3.4,.12,silver);
    sign(gates,x<0?'40 ← GATES':'GATES → 80',x,3.8,-6.4,4,1.2,'#6fe4ed');
    sign(gates,'登機 BOARDING',x,2.75,-6.38,3,.65,'#e0f4ff');
    const final=stageSets[2];
    box(final,x,1,-6.8,4,2,.8,0x253e4b);
    box(final,x,1.9,-6.35,4,.06,.05,0xffa178,true);
    sign(final,'GATE 64 / FINAL CALL',x,3.4,-6.5,5,1.1,'#ffa178');
    sign(final,'THE COLLECTOR',x,2.35,-6.45,4,.6,'#ffa178');
  }
  stageSets.forEach(batchStaticGeometry);batchStaticGeometry(root);
  return {root,stageSets,stageSign,stageGlow};
}
