import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Shared surface construction for the Moonlab puppies. Each character supplies
// its own silhouette, skeleton landmarks and skin-weight regions.
const blend=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};

export function skinPuppyGeometry(geometry,weightsAt) {
  const positions=geometry.attributes.position;
  const indices=new Uint16Array(positions.count*4),weights=new Float32Array(positions.count*4);
  for(let i=0;i<positions.count;i++) {
    const scores=weightsAt(positions.getX(i),positions.getY(i),positions.getZ(i));
    const best=Array.from(scores,(weight,bone)=>({weight,bone})).sort((a,b)=>b.weight-a.weight).slice(0,4);
    const sum=best.reduce((value,item)=>value+item.weight,0);
    best.forEach((item,j)=>{indices[i*4+j]=item.bone;weights[i*4+j]=item.weight/sum;});
  }
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  return geometry;
}

export function createPuppySculpt({forms,weightsAt,resolution=64,extent=1.5,offsetY=1.25,outlineWidth=.022}) {
  const shapes=forms.map(form=>({...form,cos:Math.cos(form.angle||0),sin:Math.sin(form.angle||0),unit:Math.min(...form.radius)}));
  function field(x,y,z) {
    let distance=10;
    for(const f of shapes) {
      const dx=x-f.center[0],dy=y-f.center[1],dz=z-f.center[2];
      const px=Math.abs((dx*f.cos+dy*f.sin)/f.radius[0]),py=Math.abs((-dx*f.sin+dy*f.cos)/f.radius[1]),pz=Math.abs(dz/f.radius[2]);
      const shape=(Math.pow(px**f.round+py**f.round+pz**f.round,1/f.round)-1)*f.unit;
      distance=blend(distance,shape,f.join);
    }
    return distance;
  }
  const placeholder=new THREE.MeshBasicMaterial(),sculpt=new MarchingCubes(resolution,placeholder,false,false,50000);
  sculpt.isolation=0;
  for(let z=0;z<resolution;z++)for(let y=0;y<resolution;y++)for(let x=0;x<resolution;x++) {
    sculpt.field[z*resolution*resolution+y*resolution+x]=-field((x/resolution*2-1)*extent,(y/resolution*2-1)*extent+offsetY,(z/resolution*2-1)*extent);
  }
  sculpt.update();
  const raw=new THREE.BufferGeometry();
  for(const key of ['position','normal'])raw.setAttribute(key,new THREE.Float32BufferAttribute(sculpt.geometry.attributes[key].array.slice(0,sculpt.count*3),3));
  raw.scale(extent,extent,extent);raw.translate(0,offsetY,0);raw.normalizeNormals();
  const geometry=mergeVertices(raw,1e-5);raw.dispose();sculpt.geometry.dispose();placeholder.dispose();
  skinPuppyGeometry(geometry,weightsAt);geometry.computeBoundingSphere();
  let outline=null;
  if(outlineWidth) {
    outline=geometry.clone();const p=outline.attributes.position,n=outline.attributes.normal;
    for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*outlineWidth,p.getY(i)+n.getY(i)*outlineWidth,p.getZ(i)+n.getZ(i)*outlineWidth);
    outline.computeBoundingSphere();
  }
  function surface(x,y) {
    let low=0,high=extent;
    for(let i=0;i<20;i++){const mid=(low+high)/2;if(field(x,y,mid)<0)low=mid;else high=mid;}
    return (low+high)/2+.014;
  }
  return {geometry,outline,field,surface,sphere:new THREE.SphereGeometry(1,24,16)};
}

export function createPuppyBody(id,sculpt,layout,fur,inkColor=0x191d16) {
  const group=new THREE.Group();group.name=`${id}-articulated`;
  const ink=new THREE.MeshBasicMaterial({color:inkColor}),materials=[fur,ink],bones={};
  for(const [name,parent,point] of layout) {
    const bone=new THREE.Bone();bone.name=name;bone.position.fromArray(point);bones[name]=bone;
    if(parent){bone.position.sub(new THREE.Vector3(...layout.find(item=>item[0]===parent)[2]));bones[parent].add(bone);}
    else group.add(bone);
  }
  const skeleton=new THREE.Skeleton(layout.map(([name])=>bones[name])),meshes=[];
  group.updateMatrixWorld(true);skeleton.calculateInverses();
  function addSkin(geometry,material,name,castShadow=false) {
    const mesh=new THREE.SkinnedMesh(geometry,material);mesh.name=name;mesh.castShadow=castShadow;mesh.frustumCulled=false;mesh.userData.shared=true;
    group.add(mesh);mesh.bind(skeleton,new THREE.Matrix4());meshes.push(mesh);
    if(!materials.includes(material))materials.push(material);
    return mesh;
  }
  addSkin(sculpt.geometry,fur,`${id}-smooth-skin`,true);
  if(sculpt.outline)addSkin(sculpt.outline,new THREE.MeshBasicMaterial({color:inkColor,side:THREE.BackSide}),`${id}-ink-contour`);
  return {group,bones,skeleton,meshes,ink,addSkin,dispose(){group.removeFromParent();skeleton.dispose();materials.forEach(material=>material.dispose());}};
}
