import * as THREE from 'three';
import { createPuppySculpt, createPuppyBody, skinPuppyGeometry } from './puppy-sculpt.js?v=quokka-plush-1';

// Photo study: rounded cheek pads, cupped ears, inset safety eyes, a short
// smiling muzzle, clasped paws and a weighted, pear-shaped plush body.
// Coordinates are shared by the sculpt, face details, grooming and skeleton.
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
const gaussian=(x,y,z,c,r)=>Math.exp(-2*((x-c[0])**2/r[0]**2+(y-c[1])**2/r[1]**2+(z-c[2])**2/r[2]**2));
const forms=[
  {center:[0,.89,-.035],radius:[.64,.8,.46],round:2.25,join:.16},
  {center:[0,1.49,.015],radius:[.535,.46,.41],round:2,join:.16},
  {center:[0,2.24,.015],radius:[.57,.45,.43],round:2,join:.15},
  {center:[0,1.98,.16],radius:[.54,.31,.41],round:2.2,join:.13},
  ...[-1,1].flatMap(side=>[
    {center:[side*.3,2.075,.24],radius:[.385,.35,.35],round:2.15,join:.13},
    {center:[side*.15,2.025,.53],radius:[.235,.18,.18],round:2,join:.085},
    {center:[side*.425,2.625,-.015],radius:[.195,.215,.155],round:2,angle:-side*.18,join:.075},
    {center:[side*.255,2.437,.335],radius:[.138,.084,.135],round:2,join:.045},
    {center:[side*.45,1.49,.2],radius:[.205,.3,.225],round:2,angle:-side*.4,join:.085},
    {center:[side*.30,1.37,.405],radius:[.20,.225,.225],round:2,angle:-side*.52,join:.075},
    {center:[side*.215,1.265,.575],radius:[.15,.155,.17],round:2.2,angle:-side*.15,join:.055},
    {center:[side*.475,.48,-.015],radius:[.265,.435,.305],round:2.2,angle:-side*.07,join:.10},
    {center:[side*.455,.145,.255],radius:[.19,.145,.27],round:2.3,join:.07},
  ]),
  {center:[0,1.835,.38],radius:[.36,.14,.255],round:2,join:.085},
  {center:[0,.52,.365],radius:[.395,.385,.175],round:2.3,join:.09},
  {center:[0,.29,-.49],radius:[.14,.13,.32],round:2,join:.08},
  {center:[.12,.2,-.74],radius:[.2,.10,.23],round:2,join:.06},
];
const layout=[
  ['body',null,[0,.82,0]],['chest','body',[0,1.37,.015]],['head','chest',[0,1.82,.045]],
  ['earL','head',[-.425,2.49,-.015]],['earR','head',[.425,2.49,-.015]],
  ['armL','chest',[-.43,1.59,.18]],['armR','chest',[.43,1.59,.18]],
  ['pawL','armL',[-.265,1.355,.47]],['pawR','armR',[.265,1.355,.47]],
  ['legL','body',[-.445,.57,0]],['legR','body',[.445,.57,0]],
  ['footL','legL',[-.455,.16,.23]],['footR','legR',[.455,.16,.23]],
  ['tail','body',[0,.3,-.4]],
];
function weightsAt(x,y,z) {
  const side=x<0?0:1,ax=Math.abs(x),scores=new Float32Array(layout.length);
  const head=smooth(1.69,1.89,y),ear=smooth(2.5,2.7,y)*smooth(.23,.37,ax);
  scores[2]=head*(1-ear);scores[3+side]=head*ear;
  let remaining=1-head;
  const arm=smooth(.07,.25,ax)*smooth(.95,1.17,y)*(1-smooth(1.59,1.77,y))*smooth(.28,.49,z);
  const paw=smooth(.39,.61,z)*(1-smooth(1.32,1.48,y));
  scores[5+side]=remaining*arm*(1-paw);scores[7+side]=remaining*arm*paw;remaining*=1-arm;
  const leg=(1-smooth(.46,.8,y))*smooth(.25,.47,ax),foot=1-smooth(.17,.32,y);
  scores[9+side]=remaining*leg*(1-foot);scores[11+side]=remaining*leg*foot;remaining*=1-leg;
  const tail=(1-smooth(-.59,-.36,z))*(1-smooth(.38,.57,y));
  scores[13]=remaining*tail;remaining*=1-tail;
  const chest=smooth(.98,1.57,y);scores[1]=remaining*chest;scores[0]=remaining*(1-chest);
  return scores;
}
function cavity(x,y,z,center,radius) {
  return (Math.hypot((x-center[0])/radius[0],(y-center[1])/radius[1],(z-center[2])/radius[2])-1)*Math.min(...radius);
}
function modifyField(distance,x,y,z) {
  const side=x<0?-1:1;
  // Actual concave bowls and eye sockets, rather than circles on a sphere.
  distance=Math.max(distance,-cavity(x,y,z,[side*.425,2.645,.135],[.127,.149,.132]));
  distance=Math.max(distance,-cavity(x,y,z,[side*.247,2.365,.43],[.09,.072,.102]));
  distance=Math.max(distance,-cavity(x,y,z,[0,1.936,.66],[.17,.031,.115]));
  // A very shallow curved fold along the opening of the sewn belly pouch.
  const fold=.785-.16*(x/.37)**2;
  if(Math.abs(x)<.37&&z>.4)distance+=.012*Math.exp(-(((y-fold)/.018)**2))*smooth(.4,.5,z);
  return distance;
}

const palette={base:new THREE.Color('#9d7049'),cream:new THREE.Color('#c6a17c'),muzzle:new THREE.Color('#613e2e'),dark:new THREE.Color('#2e1a14'),ear:new THREE.Color('#492d20'),belly:new THREE.Color('#83572f')};
function colorAt(x,y,z,target=new THREE.Color()) {
  const ax=Math.abs(x);
  target.copy(palette.base);
  const cheek=gaussian(ax,y,z,[.35,2.1,.49],[.37,.37,.32]);
  const brow=gaussian(x,y,z,[0,2.53,.3],[.53,.33,.35]);
  const arm=gaussian(ax,y,z,[.39,1.4,.43],[.19,.35,.24]);
  target.lerp(palette.cream,Math.max(cheek*.77,brow*.58,arm*.73));
  target.lerp(palette.belly,gaussian(x,y,z,[0,.9,.45],[.5,.7,.23])*.85);
  target.lerp(palette.muzzle,clamp(gaussian(x,y,z,[0,2.16,.65],[.22,.23,.27])*1.45));
  target.lerp(palette.dark,gaussian(x,y,z,[0,1.945,.65],[.21,.09,.16])*.9);
  target.lerp(palette.muzzle,gaussian(x,y,z,[0,1.63,.33],[.44,.14,.27])*.45);
  const eye=gaussian(ax,y,z,[.247,2.365,.405],[.135,.126,.16]);
  target.lerp(palette.muzzle,eye*.9);
  const ear=gaussian(ax,y,z,[.425,2.645,.012],[.115,.147,.14])*smooth(2.49,2.57,y);
  target.lerp(palette.ear,clamp(ear*2.3));
  const paw=gaussian(ax,y,z,[.215,1.25,.675],[.17,.165,.185]);
  const toe=gaussian(ax,y,z,[.455,.14,.435],[.20,.16,.21]);
  target.lerp(palette.dark,clamp(Math.max(paw,toe)*2.4));
  const mottle=Math.sin(x*28+Math.sin(z*19))*Math.sin(y*31-z*11)*.032+Math.sin(x*97+y*73+z*87)*.018;
  return target.multiplyScalar(1+mottle);
}
function colorGeometry(geometry) {
  const p=geometry.attributes.position,colors=new Float32Array(p.count*3),color=new THREE.Color();
  for(let i=0;i<p.count;i++){colorAt(p.getX(i),p.getY(i),p.getZ(i),color);color.toArray(colors,i*3);}
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
}

// Deterministic, area-weighted surface sampling. Every tapered fibre carries its
// root's skin weights, so the coat follows the plush without swimming or gaps.
// One opaque, double-sided draw call; no alpha sorting or per-hair objects.
function groom(geometry,count=138000) {
  let seed=92741;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const p=geometry.attributes.position,n=geometry.attributes.normal,index=geometry.index;
  const triangles=index.count/3,cumulative=new Float64Array(triangles),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),cross=new THREE.Vector3();let area=0;
  for(let i=0;i<triangles;i++){
    a.fromBufferAttribute(p,index.getX(i*3));b.fromBufferAttribute(p,index.getX(i*3+1));c.fromBufferAttribute(p,index.getX(i*3+2));
    area+=cross.subVectors(b,a).cross(c.sub(a)).length()*.5;cumulative[i]=area;
  }
  const positions=[],normals=[],colors=[],indices=[],weights=[],normal=new THREE.Vector3(),root=new THREE.Vector3(),tangent=new THREE.Vector3(),direction=new THREE.Vector3(),width=new THREE.Vector3(),color=new THREE.Color();
  const skinIndex=geometry.attributes.skinIndex,skinWeight=geometry.attributes.skinWeight;
  for(let hair=0;hair<count;hair++) {
    const sample=random()*area;let lo=0,hi=triangles-1;
    while(lo<hi){const mid=(lo+hi)>>>1;if(cumulative[mid]<sample)lo=mid+1;else hi=mid;}
    const ids=[index.getX(lo*3),index.getX(lo*3+1),index.getX(lo*3+2)],r=Math.sqrt(random()),s=random(),bary=[1-r,r*(1-s),r*s];
    root.set(0,0,0);normal.set(0,0,0);
    const scores=new Float32Array(layout.length);
    ids.forEach((id,j)=>{
      root.addScaledVector(a.fromBufferAttribute(p,id),bary[j]);normal.addScaledVector(a.fromBufferAttribute(n,id),bary[j]);
      for(let k=0;k<4;k++)scores[skinIndex.array[id*4+k]]+=skinWeight.array[id*4+k]*bary[j];
    });
    normal.normalize();const {x,y,z}=root;
    if(y<.045)continue;
    const ax=Math.abs(x),short=Math.max(gaussian(ax,y,z,[.245,2.365,.42],[.13,.11,.16]),gaussian(x,y,z,[0,2.08,.69],[.19,.22,.12]));
    let length=(.029+random()*.039)*(1-short*.57);
    if(y>2.57)length*=.65;
    if(y<.27||gaussian(ax,y,z,[.215,1.25,.67],[.17,.16,.18])>.3)length*=.6;
    // Cheeks fan away from the nose; forehead pile runs up; body pile falls.
    if(y>1.81&&z>.23)tangent.set(x*.8,y>2.3?.65:-.3,.05);
    else tangent.set(x*.12,-1,.12);
    tangent.addScaledVector(normal,-tangent.dot(normal)).normalize();
    direction.copy(normal).multiplyScalar(.58).addScaledVector(tangent,.8).normalize();
    a.set(random()-.5,random()-.5,random()-.5);direction.addScaledVector(a,.25).normalize();
    width.crossVectors(direction,a).normalize().multiplyScalar(.0010+random()*.0012);
    root.addScaledVector(normal,-.001);
    const best=Array.from(scores,(weight,bone)=>({weight,bone})).sort((a,b)=>b.weight-a.weight).slice(0,4),sum=best.reduce((s,item)=>s+item.weight,0);
    colorAt(x,y,z,color);
    const strand=random();
    if(strand<.18)color.lerp(palette.muzzle,.43);
    else if(strand>.64){
      const dark=Math.max(gaussian(ax,y,z,[.215,1.25,.67],[.17,.16,.18]),gaussian(ax,y,z,[.455,.14,.435],[.20,.16,.21]),gaussian(x,y,z,[0,2.16,.65],[.22,.23,.27]));
      color.lerp(palette.cream,.43*(1-smooth(.15,.55,dark)));
    }
    const tint=.61+random()*.72;
    for(let vertex=0;vertex<3;vertex++){
      a.copy(root);if(vertex===2)a.addScaledVector(direction,length);else a.addScaledVector(width,vertex?1:-1);
      a.toArray(positions,positions.length);normal.toArray(normals,normals.length);
      const brightness=tint*(vertex===2?1.28:.68);colors.push(color.r*brightness,color.g*brightness,color.b*brightness);
      for(const item of best){indices.push(item.bone);weights.push(item.weight/sum);}
    }
  }
  const fur=new THREE.BufferGeometry();
  fur.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));fur.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));fur.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  fur.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));fur.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));fur.computeBoundingSphere();return fur;
}

let prepared;
function pileTexture() {
  // A seamless, directional undercoat fills the spaces between silhouette
  // fibres. It is sampled in bind space, so it stretches with the sewn fabric.
  const size=256,pixels=new Uint8Array(size*size*4);
  const hash=(x,y)=>{let n=Math.imul(x&255,374761393)+Math.imul(y&255,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
  const noise=(x,y,px,py)=>{const ix=Math.floor(x),iy=Math.floor(y),tx=smooth(0,1,x-ix),ty=smooth(0,1,y-iy),h=(a,b)=>hash(a%px,b%py);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(ix,iy),h(ix+1,iy),tx),THREE.MathUtils.lerp(h(ix,iy+1),h(ix+1,iy+1),tx),ty);};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const value=.12+.49*noise(x,y/16,256,16)+.23*noise(x/4,y/32,64,8)+.16*hash(x,y),offset=(y*size+x)*4;
    pixels[offset]=pixels[offset+1]=pixels[offset+2]=Math.round(value*255);pixels[offset+3]=255;
  }
  const texture=new THREE.DataTexture(pixels,size,size);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
}
function plushShader(material,texture) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.plushPile={value:texture};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPlushPosition;\nvarying vec3 vPlushNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPlushPosition = position; vPlushNormal = normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D plushPile;
      varying vec3 vPlushPosition;
      varying vec3 vPlushNormal;
      float plushSample() {
        vec3 blend = pow(abs(normalize(vPlushNormal)), vec3(6.0));
        blend /= max(dot(blend, vec3(1.0)), 0.001);
        vec3 p = vPlushPosition * 5.0;
        return texture2D(plushPile, p.zy).r * blend.x + texture2D(plushPile, p.xz).r * blend.y + texture2D(plushPile, p.xy).r * blend.z;
      }`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float plushGrain = plushSample();
      diffuseColor.rgb *= mix(0.48, 1.34, plushGrain);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 plushDx = dFdx(-vViewPosition), plushDy = dFdy(-vViewPosition);
      vec3 plushRx = cross(plushDy, normal), plushRy = cross(normal, plushDx);
      float plushDet = dot(plushDx, plushRx);
      vec3 plushGradient = sign(plushDet) * (dFdx(plushGrain) * plushRx + dFdy(plushGrain) * plushRy) * 0.0015;
      normal = normalize(abs(plushDet) * normal - plushGradient);`);
  };
  material.customProgramCacheKey=()=> 'quokka-directional-pile-v1';
}
function prepareQuokka() {
  if(prepared)return prepared;
  const sculpt=createPuppySculpt({forms,weightsAt,resolution:108,extent:1.65,offsetY:1.42,outlineWidth:0,modifyField,polygons:100000});
  colorGeometry(sculpt.geometry);
  const fur=groom(sculpt.geometry);
  // Shared attributes, independent draw ranges: one player's quality setting
  // cannot mutate another player's coat or its cached full-detail geometry.
  const lowFur=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(fur.attributes))lowFur.setAttribute(name,attribute);
  lowFur.setDrawRange(0,Math.floor(fur.attributes.position.count/9)*3);lowFur.boundingSphere=fur.boundingSphere.clone();
  const sphere=new THREE.SphereGeometry(1,40,28),nose=sphere.clone(),np=nose.attributes.position;
  for(let i=0;i<np.count;i++){
    let x=np.getX(i),y=np.getY(i),z=np.getZ(i);x*=.8+.2*smooth(-.8,.5,y);
    if(z>0)z-=.19*(Math.exp(-((x-.34)**2/.045+(y+.18)**2/.055))+Math.exp(-((x+.34)**2/.045+(y+.18)**2/.055)))*z;
    np.setXYZ(i,x*.125,y*.088,z*.076);
  }
  nose.computeVertexNormals();
  function stroke(points,radius) {
    const curve=new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point)));
    const geometry=new THREE.TubeGeometry(curve,40,radius,8,false);skinPuppyGeometry(geometry,weightsAt);return geometry;
  }
  const smile=stroke(Array.from({length:33},(_,i)=>{const x=(i/32*2-1)*.22,y=1.913+.052*(x/.22)**2;return [x,y,sculpt.surface(x,y)-.006];}),.005);
  const philtrum=stroke([[0,2.047,.702],[0,1.992,.697],[0,1.953,.682]],.004);
  const pouch=stroke(Array.from({length:25},(_,i)=>{const x=(i/24*2-1)*.33,y=.785-.16*(x/.37)**2;return [x,y,sculpt.surface(x,y)-.014];}),.003);
  const soles=[],positions=sculpt.geometry.attributes.position;
  for(let i=0;i<positions.count;i++)if(positions.getY(i)<.035&&Math.abs(positions.getX(i))>.3&&positions.getZ(i)>-.03)soles.push(i);
  prepared={...sculpt,sphere,nose,fur,lowFur,smile,philtrum,pouch,soles,pile:pileTexture()};return prepared;
}

export function createQuokkaRig(environment=null,{quality='high'}={}) {
  const sculpt=prepareQuokka();
  const plush=new THREE.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:1,metalness:0,sheen:.38,sheenColor:0xbba080,sheenRoughness:.85,envMap:environment,envMapIntensity:.18});
  plushShader(plush,sculpt.pile);
  const base=createPuppyBody('quokka',sculpt,layout,plush,0x251a14),{bones,group}=base;
  const coatMaterial=plush.clone();coatMaterial.side=THREE.DoubleSide;
  // Both sides of a fibre share the outward surface normal. Flipping it on
  // backfaces creates black stubble, especially across the forehead.
  coatMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;');};
  coatMaterial.customProgramCacheKey=()=> 'quokka-fibre-normals-v1';
  const coat=base.addSkin(quality==='low'?sculpt.lowFur:sculpt.fur,coatMaterial,'quokka-groomed-fur');
  base.meshes[0].receiveShadow=true;
  const ownedMaterials=[];
  const makeMaterial=options=>{const material=new THREE.MeshPhysicalMaterial({envMap:environment,...options});ownedMaterials.push(material);return material;};
  const eyeMaterial=makeMaterial({color:0x080604,roughness:.18,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:.65});
  const noseMaterial=makeMaterial({color:0x201915,roughness:.43,clearcoat:.32,clearcoatRoughness:.3,envMapIntensity:.55});
  const mouthMaterial=makeMaterial({color:0x211310,roughness:.96});
  const tongueMaterial=makeMaterial({color:0xc8959b,roughness:.75});
  const stitchMaterial=new THREE.MeshStandardMaterial({color:0x876747,roughness:1});
  base.addSkin(sculpt.smile,mouthMaterial,'quokka-smile');base.addSkin(sculpt.philtrum,mouthMaterial,'quokka-nose-seam');base.addSkin(sculpt.pouch,stitchMaterial,'quokka-pouch-seam');
  function detail(name,bone,position,scale,material,geometry=sculpt.sphere) {
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.userData.shared=true;
    mesh.position.fromArray(position).sub(new THREE.Vector3(...layout.find(item=>item[0]===bone)[2]));if(scale)mesh.scale.fromArray(scale);
    bones[bone].add(mesh);return mesh;
  }
  const eyes=[-1,1].map(side=>{
    const eye=detail(`quokka-eye-${side}`,'head',[side*.247,2.365,.402],[.069,.066,.059],eyeMaterial);eye.rotation.y=side*.18;return eye;
  });
  detail('quokka-sculpted-nose','head',[0,2.115,.718],null,noseMaterial,sculpt.nose);
  for(const side of [-1,1])detail(`quokka-nostril-${side}`,'head',[side*.042,2.098,.782],[.017,.011,.004],mouthMaterial);
  detail('quokka-mouth','head',[0,1.936,.64],[.16,.026,.034],mouthMaterial);
  const tongue=detail('quokka-tongue','head',[0,1.934,.678],[.053,.016,.027],tongueMaterial);
  const body=bones.body,chest=bones.chest,head=bones.head,arms=[bones.armL,bones.armR],elbows=[bones.pawL,bones.pawR],legs=[bones.legL,bones.legR],feet=[bones.footL,bones.footR],ears=[bones.earL,bones.earR],tail=bones.tail;
  const rest=Object.fromEntries(Object.entries(bones).map(([name,bone])=>[name,bone.position.clone()]));
  const rig={...base,body,chest,head,arms,elbows,legs,feet,ears,tail,eyes,coat,elapsed:0,phase:0,locomotion:0,lastX:null,lastZ:null};
  const solePoint=new THREE.Vector3();
  rig.setQuality=value=>{coat.geometry=value==='low'?sculpt.lowFur:sculpt.fur;};
  rig.animate=(data,dt,{preview=false,reducedMotion=false}={})=>{
    rig.elapsed+=dt;
    const down=!preview&&data.hp<=0,attack=down?null:data.attack,dodge=!down&&data.dodge>0;
    const moving=!down&&!!data.moving&&!attack&&!dodge;
    const travel=rig.lastX===null?0:Math.hypot(data.x-rig.lastX,data.z-rig.lastZ);rig.lastX=data.x;rig.lastZ=data.z;
    if(moving)rig.phase+=Math.min(travel,.6)*3.1;
    rig.locomotion+=(Number(moving)-rig.locomotion)*(1-Math.exp(-dt*13));
    for(const [name,bone] of Object.entries(bones)){bone.position.copy(rest[name]);bone.rotation.set(0,0,0);}
    group.position.y=0;group.rotation.y=0;
    const w=down?0:rig.locomotion,walk=Math.sin(rig.phase)*w,idle=down||reducedMotion?0:Math.sin(rig.elapsed*2.2);
    body.rotation.z=walk*.045;chest.rotation.set(idle*.008,-walk*.035,-walk*.025);chest.position.y+=idle*.008;
    head.rotation.set(-idle*.018,Math.sin(rig.elapsed*.85)*(reducedMotion||down?0:.025),-walk*.022);
    arms.forEach((arm,i)=>{
      const side=i?1:-1,swing=Math.sin(rig.phase+i*Math.PI)*w,lift=Math.max(0,-swing);
      arm.rotation.x=-Math.abs(walk)*.12+side*walk*.12;arm.rotation.z=side*idle*.012;
      elbows[i].rotation.x=-idle*.025;
      legs[i].rotation.x=swing*.31;feet[i].rotation.x=-swing*.26;
      legs[i].position.y+=lift*.065;
      ears[i].rotation.z=side*(idle*.018+Math.sin(rig.phase*2-.5)*w*.045);
    });
    if(attack){
      const progress=clamp(attack.time/attack.duration),windup=attack.windup??attack.duration*.32;
      const anticipation=smooth(0,windup,attack.time)*(1-smooth(windup,windup+.08,attack.time));
      const strike=smooth(windup*.6,windup+.055,attack.time)*(1-smooth(windup+.055,attack.duration,attack.time));
      const pulse=Math.sin(progress*Math.PI),heavy=attack.kind==='heavy',special=attack.kind==='special';
      chest.rotation.x=anticipation*-.1+strike*(heavy?.19:.09);head.rotation.x=-strike*.1;
      arms.forEach((arm,i)=>{
        if(heavy||special||attack.finisher||i===(data.chain===2?0:1)){
          arm.rotation.x=anticipation*.12-strike*(heavy?.48:.42);arm.rotation.y=(i?1:-1)*strike*(special?.4:.09);
          elbows[i].rotation.x=-strike*.14;elbows[i].rotation.y=(i?1:-1)*strike*.07;
        }
      });
      if(special){group.rotation.y=reducedMotion?0:smooth(.1,.88,progress)*Math.PI*2;chest.position.y+=pulse*.055;ears.forEach((ear,i)=>{ear.rotation.z=(i?1:-1)*pulse*.12;});}
    }
    if(dodge){chest.rotation.x=.28;head.rotation.x=-.16;arms.forEach((arm,i)=>{arm.rotation.x=.38;elbows[i].rotation.x=-.22;});body.position.y-=.065;}
    if(data.hurt>0&&!down){chest.rotation.x-=data.hurt*.9;head.rotation.x+=data.hurt*.5;}
    if(down){chest.rotation.z=.1;head.rotation.z=.13;arms.forEach((arm,i)=>{arm.rotation.z=(i?1:-1)*.12;});legs[0].rotation.x=-.18;}
    tail.rotation.y=down||reducedMotion?0:walk*.13+idle*.045;
    const blinkPhase=rig.elapsed%5.7,blink=down?.7:reducedMotion?0:smooth(5.34,5.43,blinkPhase)*(1-smooth(5.45,5.57,blinkPhase));
    eyes.forEach(eye=>{eye.scale.y=.066*(1-blink*.88);});tongue.scale.y=.016*(1+idle*.06);
    // Anchor the deformed sole, rather than just the ankle joint: blended skin
    // at the heel can otherwise hover during a short, plush-legged stride.
    group.updateMatrixWorld(true);
    if(!down){
      const mesh=base.meshes[0],positions=mesh.geometry.attributes.position;let lowest=Infinity;
      for(const index of sculpt.soles){solePoint.fromBufferAttribute(positions,index);mesh.applyBoneTransform(index,solePoint);lowest=Math.min(lowest,solePoint.y);}
      group.position.y=.004-lowest;
    }
  };
  rig.dispose=()=>{base.dispose();for(const material of ownedMaterials)if(!base.meshes.some(mesh=>mesh.material===material))material.dispose();};
  return rig;
}
