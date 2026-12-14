import * as THREE from 'three';
import { getMap } from './maps.mjs';

// Stylized destinations share the existing arena bounds. Tall scenery sits
// behind z=-6; foreground details stay flat so attacks remain easy to read.
function destination(id,helpers,floorColor) {
  const {box,sign,batchStaticGeometry}=helpers,map=getMap(id);
  const root=new THREE.Group();root.name=map.name;
  box(root,0,-.3,0,110,.5,80,0x243e49).castShadow=false;
  const floor=box(root,0,-.045,0,100,.09,18,floorColor);floor.castShadow=false;
  const mark=(x,z,w,d,color)=>{const mesh=box(root,x,.012,z,w,.012,d,color);mesh.castShadow=false;return mesh;};
  const stageSets=map.stages.map((stage,i)=>{const g=new THREE.Group();g.name=stage.name;g.visible=i===0;root.add(g);return g;});
  const stageSign=sign(root,map.stages[0].sign,0,6,-6.5,13,1.2,'#ffffff');
  const stageGlow=new THREE.PointLight(map.stages[0].accent,42,28,2);stageGlow.position.set(0,7,-4);root.add(stageGlow);
  const finish=()=>{stageSets.forEach(batchStaticGeometry);batchStaticGeometry(root);return {root,stageSets,stageSign,stageGlow};};
  return {root,stageSets,mark,finish};
}

function tube(parent,points,radius,color) {
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(24,points.length*8),radius,6,false),new THREE.MeshStandardMaterial({color,roughness:.6}));
  parent.add(mesh);return mesh;
}

function tree(parent,x,z,box,ball) {
  box(parent,x,1.4,z,.35,2.8,.35,0x6c6552);
  for(const [dx,y,r] of [[0,3.7,1.5],[-.85,3.2,1],[.8,3.3,1.1]])ball(parent,x+dx,y,z,r,0x397866,1,1,.8);
}

export function buildMTR(helpers) {
  const {box,ball,sign}=helpers;
  const {root,stageSets,mark,finish}=destination('hong-kong-mtr',helpers,0x69777e);
  for(let x=-48;x<=48;x+=2)mark(x,0,.025,18,0x3d505a);
  for(let z=-8;z<=8;z+=2)mark(0,z,96,.025,0x3d505a);
  for(const z of [-5.1,5.3]) {
    mark(0,z,96,.28,0xe7bf5c);
    for(let x=-46;x<48;x+=.7)mark(x,z,.06,.4,0xf9da86);
  }
  box(root,0,5,-14,100,10,.5,0x9e3949);
  for(let x=-50;x<=50;x+=1.25)box(root,x,5,-13.73,.018,10,.02,0x602936);
  for(let y=.5;y<10;y+=.55)box(root,0,y,-13.72,100,.018,.02,0x602936);
  box(root,0,10.2,-13,100,.4,3,0x344551);
  for(const x of [-30,-18,18,30]) {
    box(root,x,4.5,-6.8,1,9,1,0xb74a55);
    box(root,x,1.1,-6.25,1.03,.12,.03,0xd5c4bd);
    sign(root,'旺角',x,3.6,-6.23,.88,1.5,'#ffffff');
  }
  for(const x of [-22,0,22]) {
    box(root,x,9.2,-9,16,.12,.5,0xd9eeff,true);
    sign(root,'旺角  MONG KOK',x,8,-13.4,12,1.5,'#fff3ee');
  }
  // A silver train behind platform screens, with red doors and dark windows.
  box(root,0,2.3,-10.7,88,3.9,2.8,0xbdc8cc);
  box(root,0,1.1,-9.25,88,.3,.08,0xd74755);
  box(root,0,4.3,-10.7,88,.22,2.8,0x7c909c);
  for(let x=-40;x<=40;x+=5) {
    box(root,x,2.8,-9.25,2.65,1.4,.08,0x153d4b);
    box(root,x+2.2,2.2,-9.2,1.35,3.25,.1,0x9e424f);
    box(root,x+2.2,2.8,-9.12,.9,1.3,.04,0x244e5e);
    box(root,x+2.2,2.2,-9.08,.025,3.2,.02,0xd7c9bd);
    box(root,x,1.9,-7.5,.1,3.8,.15,0xb5cbd0);
    box(root,x,3.85,-7.5,5,.16,.2,0x395862);
    box(root,x,3.72,-7.38,.4,.08,.03,0x79e7c8,true);
    const glass=new THREE.Mesh(new THREE.PlaneGeometry(4.8,3.5),new THREE.MeshStandardMaterial({color:0x8bd3dd,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide}));
    glass.position.set(x+2.5,1.9,-7.5);root.add(glass);
  }
  sign(root,'荃灣綫 TSUEN WAN LINE  →',-16,6,-8,10,.8,'#ff8c93');
  sign(root,'←  觀塘綫 KWUN TONG LINE',16,6,-8,10,.8,'#8de8af');
  for(const x of [-12,12]) {
    const concourse=stageSets[0];
    box(concourse,x,1.3,-6.4,1.65,2.6,.85,0x347c92);
    sign(concourse,'車票 TICKETS',x,2.23,-5.95,1.5,.38,'#ffffff');
    box(concourse,x,1.55,-5.94,1.1,.7,.03,0x90d6e4,true);
    box(concourse,x,.65,-5.93,.8,.13,.04,0x102e3d);
    for(const dx of [-2.3,2.3]) {
      box(concourse,x+dx,.6,-6.8,.55,1.2,1.8,0xaabec5);
      box(concourse,x+dx,1.22,-6.4,.35,.04,.4,0x78dfb3,true);
    }
    const platform=stageSets[1];
    box(platform,x,.6,-6.4,4,.15,.8,0x9eb4bf);
    for(const dx of [-1.5,1.5])box(platform,x+dx,.3,-6.4,.12,.6,.6,0x405963);
    sign(platform,x<0?'1  荃灣 TSUEN WAN':'2  中環 CENTRAL',x,4.6,-7.2,5,.8,'#a4f1ed');
    const last=stageSets[2];
    sign(last,'尾班車 LAST TRAIN / 1 MIN',x,4.6,-7.1,6,.85,'#ffd578');
    box(last,x,.9,-6.6,3.8,1.8,.7,0x354653);
    for(let dx=-1.5;dx<=1.5;dx+=.6){const stripe=box(last,x+dx,1,-6.23,.2,1.4,.04,0xffc661);stripe.rotation.z=-.45;}
    ball(last,x,1.9,-6.6,.12,0xffd578).material.emissive.setHex(0xff9d44);
  }
  return finish();
}

export function buildSacredHeart(helpers) {
  const {box,ball,sign}=helpers;
  const {root,stageSets,mark,finish}=destination('sacred-heart',helpers,0x79897e);
  // Cream classroom blocks, red trim and planted hillside evoke the Pok Fu Lam campus.
  for(const [x,z,w,h] of [[0,-15,29,18],[-26,-18,19,21],[26,-18,19,16]]) {
    box(root,x,h/2,z,w,h,6,0xd5cbb8);
    box(root,x,h+.15,z,w+.5,.3,6.5,0xeee1c8);
    for(let y=3;y<h;y+=3) {
      box(root,x,y-1.2,z+3.1,w,.22,.35,0x9f4f56);
      for(let dx=-w/2+1.5;dx<w/2;dx+=2.6) {
        box(root,x+dx,y,z+3.03,1.8,1.5,.06,0x497784);
        box(root,x+dx,y,z+3.09,.055,1.5,.04,0xe4d8be);
      }
    }
  }
  box(root,0,3,-11.4,12,6,.6,0xf0ddbd);
  box(root,0,1.9,-11,4,3.8,.15,0x385c65);
  box(root,0,4,-10.5,13,.22,2.2,0xa2565b);
  sign(root,'SACRED HEART CANOSSIAN COLLEGE',0,11.2,-11.92,25,1.2,'#ffe1c3');
  sign(root,'嘉諾撒聖心書院',0,9.4,-11.88,13,1.4,'#ffffff');
  sign(root,'VIA · VERITAS · VITA',0,4.85,-11.04,8,.55,'#f5d29d');
  box(root,0,14.7,-11.9,.22,2.6,.16,0xa3565a);box(root,0,15.15,-11.88,1.5,.22,.16,0xa3565a);
  for(const x of [-42,-35,35,42])tree(root,x,-11,box,ball);
  for(const x of [-20,20]) {
    box(root,x,.45,-7.5,4,.9,2,0xbaaaa0);
    for(const dx of [-1.3,0,1.3])ball(root,x+dx,1.15,-7.5,.8,0x427e68,1,.8,.8);
  }
  // Painted court lines are flat; hoops are outside the players' x bounds.
  for(const z of [-4.8,4.8])mark(0,z,35,.08,0xe4d9c2);
  for(const x of [-17.5,0,17.5])mark(x,0,.08,9.6,0xe4d9c2);
  const circle=new THREE.Mesh(new THREE.RingGeometry(1.8,1.87,48),new THREE.MeshBasicMaterial({color:0xe4d9c2,side:THREE.DoubleSide}));circle.rotation.x=-Math.PI/2;circle.position.y=.022;root.add(circle);
  for(const x of [-21,21]) {
    box(root,x,2.3,-6.3,.15,4.6,.15,0x59716d);
    box(root,x,4.1,-6,2.8,1.65,.12,0xe5ddd0);
    box(root,x,3.9,-5.91,.85,.6,.02,0xb35057);
    const hoop=new THREE.Mesh(new THREE.TorusGeometry(.45,.04,6,24),new THREE.MeshStandardMaterial({color:0xc26c48}));hoop.rotation.x=Math.PI/2;hoop.position.set(x,3.5,-5.4);root.add(hoop);
  }
  for(const x of [-10,10]) {
    const courtyard=stageSets[0];
    box(courtyard,x,1.5,-7.4,.7,3,.7,0xd8ccb8);
    sign(courtyard,x<0?'WELCOME / 歡迎':'SHCC / SINCE 1860',x,2.8,-6.99,3.8,.8,'#ffb4b4');
    const reading=stageSets[1];
    box(reading,x,1.5,-7.8,4.5,3,.5,0x795b50);
    for(let row=0;row<3;row++) {
      box(reading,x,.4+row*.85,-7.35,4.5,.1,.9,0xd0b991);
      for(let i=0;i<12;i++)box(reading,x-1.9+i*.34,.77+row*.85,-7.35,.24,.6,.4,[0x7aa59a,0xc88177,0xdab573][i%3]);
    }
    box(reading,x,.75,-6.4,3.5,.15,.8,0xc9b18b);
    for(const dx of [-1.3,1.3])box(reading,x+dx,.35,-6.4,.18,.7,.6,0x715c51);
    const hall=stageSets[2];
    box(hall,x,2.2,-7.9,5,4.4,.6,0x5b293d);
    for(const dx of [-2.1,-1.7,1.7,2.1])box(hall,x+dx,2.25,-7.4,.35,4.5,.45,0xa34356);
    sign(hall,'COLLEGE HALL',x,3.55,-7.5,3.2,.65,'#ffdb93');
    box(hall,x,1,-7.15,1.1,2,.8,0xa88a62);
  }
  return finish();
}

export function buildOceanPark(helpers) {
  const {box,ball,sign,batchStaticGeometry}=helpers;
  const {root,stageSets,mark,finish}=destination('ocean-park',helpers,0x66939d);
  box(root,0,-.12,-35,110,.12,45,0x207d96).castShadow=false;
  for(let x=-48;x<50;x+=4)for(let z=-16;z>-52;z-=8)box(root,x,.01,z,2,.02,.07,0x60b9c5);
  for(const [x,h,w] of [[-42,14,22],[-19,10,18],[25,17,24],[48,11,19]]) {
    const hill=new THREE.Mesh(new THREE.ConeGeometry(w,h,7),new THREE.MeshStandardMaterial({color:0x36695e,roughness:1}));hill.position.set(x,h/2-1,-48);hill.scale.z=.6;root.add(hill);
  }
  for(let x=-48;x<=48;x+=3)mark(x,0,.025,18,0x436e7b);
  for(const z of [-5.2,5.2])mark(0,z,98,.15,0xeed5a0);
  for(const x of [-24,-18,18,24]) {
    box(root,x,.6,-8,.1,1.2,.1,0xd4e1d3);
    for(const y of [.5,1.1])box(root,x,y,-8,6,.07,.08,0xd4e1d3);
  }
  for(const x of [-29,29])tree(root,x,-7,box,ball);
  // Aquarium shell and luminous glazing beyond the promenade.
  ball(root,0,1.7,-14,1,0x458b9c,9,6,5);
  box(root,0,2,-8.98,11,3.5,.1,0x164d68);
  for(let x=-4.5;x<=4.5;x+=1.5)box(root,x,2,-8.9,.07,3.5,.1,0x88dbe2);
  sign(root,'海洋公園  OCEAN PARK',0,8.4,-10.1,17,1.7,'#a4efff');
  // A looping coaster silhouette crowns the hillside.
  const coaster=[];
  for(let i=0;i<=48;i++){const t=i/48;coaster.push([-38+t*76,5.5+Math.sin(t*Math.PI*3)*3,-34+Math.cos(t*Math.PI*2)*2]);}
  tube(root,coaster,.18,0xf3b776);
  for(let i=0;i<coaster.length;i+=5){const [x,y,z]=coaster[i];box(root,x,y/2,z,.18,y,.18,0x659ba2);}
  // Cable cars hang from a gently sagging rope and move as one optional effect.
  const cableY=x=>9.5+Math.pow(x/40,2)*2.8;
  tube(root,Array.from({length:17},(_,i)=>{const x=-48+i*6;return [x,cableY(x),-23];}),.045,0xb5d6d5);
  for(const x of [-40,40]) {const h=cableY(x);box(root,x,h/2,-23,.5,h,.5,0xa6babc);box(root,x,h,-23,4,.25,.4,0xa6babc);}
  const cabins=[];
  for(let i=0;i<7;i++) {
    const cabin=new THREE.Group();root.add(cabin);cabins.push(cabin);
    box(cabin,0,-.7,0,.07,1.4,.07,0xa6babc);
    box(cabin,0,-2.1,0,1.8,1.5,1.3,[0xf1ac55,0xe8737e,0x6ed5cb][i%3]);
    box(cabin,0,-1.88,.66,1.5,.65,.025,0x164658);
    box(cabin,0,-1.3,0,2,.12,1.5,0xe7ddd0);batchStaticGeometry(cabin);
  }
  for(const x of [-12,12]) {
    const waterfront=stageSets[0];
    box(waterfront,x,1.15,-7.1,3,2.3,1.4,0x3b8b9a);
    box(waterfront,x,2.5,-7.1,3.5,.3,1.8,0xf2b07d);
    sign(waterfront,'門票 TICKETS',x,2.1,-6.36,2.7,.55,'#c4f6ff');
    sign(waterfront,x<0?'THE WATERFRONT':'ADVENTURE AWAITS',x,3.6,-7,5,.75,'#a6efff');
    const aquarium=stageSets[1];
    box(aquarium,x,1.8,-7.2,5,3.6,1,0x244b63);
    box(aquarium,x,1.9,-6.66,4.7,2.8,.04,0x298caf,true);
    for(let i=0;i<5;i++) {
      const fx=x-1.7+i*.8,fy=1.35+(i%2)*.85;
      ball(aquarium,fx,fy,-6.52,.24,i%2?0xffd799:0x9ff0da,1.6,.7,.3);
      const tail=box(aquarium,fx-.39,fy,-6.51,.2,.28,.07,0xffc99b);tail.rotation.z=Math.PI/4;
      ball(aquarium,fx+.19,fy+.04,-6.43,.035,0x174456);
    }
    sign(aquarium,'海洋奇觀 / GRAND AQUARIUM',x,4,-7.1,5.5,.65,'#97f0d1');
    const summit=stageSets[2];
    box(summit,x,1,-7.2,4,2,1.4,0xd1886b);
    for(let i=0;i<8;i++)box(summit,x-1.75+i*.5,2.9,-7.2,.5,.3,2,i%2?0xffc271:0x53a8ae);
    for(const dx of [-1.8,1.8])box(summit,x+dx,1.9,-7.4,.08,2,.08,0xd6ded2);
    sign(summit,'高峰樂園 / THE SUMMIT',x,3.7,-7.1,5.5,.65,'#ffd19f');
    for(const dx of [-1,0,1])ball(summit,x+dx,2.15,-7,.27,0xffce83);
  }
  const world=finish();
  world.update=(time,{reducedMotion})=>cabins.forEach((cabin,i)=>{const x=((i*14+(reducedMotion?0:time*.8))%98)-49;cabin.position.set(x,cableY(x),-23);});
  world.update(0,{reducedMotion:true});
  return world;
}
