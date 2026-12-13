import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ========================================================================
// Crary Bear — 3D action game based on blueprint
// 4 characters, 6 scenes (including the missing school), 9 action moves
// Characters are loaded from Hunyuan3D-2 generated GLB meshes (./models/*_fat.glb)
// ========================================================================

const CHARACTERS = [
  { id:'andy',   name:'Andy',     emoji:'🧸', desc:'萌熊 · 速度型',  size:0.85, speed:1.15, hp:100, atk:1.0 },
  { id:'angus',  name:'Angus',    emoji:'🐻', desc:'壯熊 · 力量型',  size:1.20, speed:0.85, hp:140, atk:1.4 },
  { id:'xiaonu', name:'小女子',    emoji:'👧', desc:'功夫少女',       size:1.00, speed:1.25, hp:100, atk:1.1 },
  { id:'gary',   name:'Gary',     emoji:'🧑',  desc:'藍髮青年',       size:1.05, speed:1.00, hp:120, atk:1.2 },
  { id:'quokka', name:'Quokka',   emoji:'🦘', desc:'小袋鼠 · 坦克型', size:0.95, speed:1.00, hp:150, atk:1.1 },
];

const SCENES = [
  { id:'airport',    name:'機場',       en:'Airport',          sky:0x87c5ff, ground:0x3a3a3a },
  { id:'subway',     name:'單軌地鐵',   en:'Monorail',         sky:0xa8c5e8, ground:0x5a5a5a },
  { id:'underground',name:'地下道',     en:'Underground',      sky:0x111419, ground:0x1a1818, fog:0x111419 },
  { id:'dimension',  name:'異度空間',   en:'Dimensional',      sky:0xcf96ff, ground:0x6ad4a0 },
  { id:'base',       name:'基地',       en:'Military Base',    sky:0x7a8a9a, ground:0x4a4a3a },
  { id:'school',     name:'學校',       en:'School',           sky:0xa8e8ff, ground:0x7acf6a }, // the missing one
];

const MOVES = {
  // key -> {name,chineseName,dmg,energy,range,type}
  KeyQ: { id:'A', cn:'打人',  en:'Punch',   dmg:8,  en_cost:3,  range:2.5, kind:'melee' },
  KeyW: { id:'B', cn:'踢人',  en:'Kick',    dmg:12, en_cost:5,  range:3.0, kind:'melee' },
  KeyE: { id:'C', cn:'拋人',  en:'Throw',   dmg:14, en_cost:8,  range:2.2, kind:'grab'  },
  KeyR: { id:'D', cn:'踩人',  en:'Stomp',   dmg:16, en_cost:10, range:2.8, kind:'aoe'   },
  KeyT: { id:'E', cn:'放炮',  en:'Cannon',  dmg:22, en_cost:18, range:14,  kind:'ranged'},
  KeyY: { id:'F', cn:'激光',  en:'Laser',   dmg:30, en_cost:25, range:22,  kind:'ranged'},
  KeyU: { id:'G', cn:'綁架',  en:'Grab',    dmg:10, en_cost:12, range:2.5, kind:'grab'  },
  KeyI: { id:'H', cn:'搶錢',  en:'Rob',     dmg:6,  en_cost:4,  range:2.2, kind:'melee' },
  KeyO: { id:'I', cn:'凌空',  en:'AirJump', dmg:0,  en_cost:6,  range:0,   kind:'jump'  },
};
// Special combo: → A B B C D  (shown on blueprint)
const SPECIAL_COMBO = ['Right','A','B','B','C','D'];
const SHORT_SPECIALS = [
  ['A','B','E'],      // chain1
  ['B','E','F'],      // chain2
  ['Right','A'],       // dash punch
];

// ---------- Menu state -----------
const state = {
  char: null,
  scene: null,
  difficulty: 'normal',
  started: false,
};

// Populate menu
const charRow = document.getElementById('char-row');
CHARACTERS.forEach(c => {
  const el = document.createElement('div');
  el.className = 'card';
  el.innerHTML = `<div class="avatar">${c.emoji}</div><div class="name">${c.name}</div><div class="desc">${c.desc}</div>`;
  el.addEventListener('click', () => {
    document.querySelectorAll('#char-row .card').forEach(c=>c.classList.remove('selected'));
    el.classList.add('selected');
    state.char = c;
    updateStart();
  });
  charRow.appendChild(el);
});

const sceneRow = document.getElementById('scene-row');
SCENES.forEach(s => {
  const el = document.createElement('div');
  el.className = 'card';
  const colorHex = '#'+s.sky.toString(16).padStart(6,'0');
  el.innerHTML = `<div class="avatar" style="background:${colorHex};color:#222">${s.name}</div><div class="name">${s.en}</div>`;
  el.addEventListener('click', () => {
    document.querySelectorAll('#scene-row .card').forEach(c=>c.classList.remove('selected'));
    el.classList.add('selected');
    state.scene = s;
    updateStart();
  });
  sceneRow.appendChild(el);
});

document.querySelectorAll('#diff-row .diff').forEach(d => {
  d.addEventListener('click', () => {
    document.querySelectorAll('#diff-row .diff').forEach(x=>x.classList.remove('selected'));
    d.classList.add('selected');
    state.difficulty = d.dataset.diff;
  });
});

function updateStart() {
  document.getElementById('start').disabled = !(state.char && state.scene);
}
document.getElementById('start').addEventListener('click', () => {
  document.getElementById('menu').classList.add('hidden');
  startGame();
});

// Scene swap buttons on top-right
const sceneBar = document.getElementById('scene-select-bar');
SCENES.forEach(s => {
  const b = document.createElement('button');
  b.className = 'scene-btn';
  b.textContent = s.name;
  b.addEventListener('click', () => switchScene(s));
  sceneBar.appendChild(b);
});

// ========================================================================
// THREE setup
// ========================================================================
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Color pipeline — ensure sRGB output and filmic tone mapping so the baked
// baseColorTextures from Hunyuan3DPaint don't look washed out.
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.4;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 500);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
});

// Lights — brighter overall so the baked PBR textures show their colors fully.
const ambient = new THREE.AmbientLight(0xffffff, 1.1);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(20, 35, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
scene.add(sun);
// Soft sky/ground fill — brightens shadowed sides without washing out tops.
const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x3a2a1e, 0.6);
scene.add(hemi);

// ========================================================================
// Character builder — detailed per-character procedural models from image
// ========================================================================
function makeMat(color, roughness=0.75) { return new THREE.MeshStandardMaterial({ color, roughness, metalness:0.05 }); }
function makeMatt(color) { return new THREE.MeshStandardMaterial({ color, roughness:0.95, metalness:0 }); }
function mesh(geo, mat, x=0,y=0,z=0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x,y,z);
  m.castShadow = true;
  return m;
}

// A "shoulder joint" group lets arms rotate from the shoulder for animation.
function makeLimb(radius, length, mat, pivot) {
  const g = new THREE.Group();
  g.position.copy(pivot);
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), mat);
  cap.position.y = -length/2 - radius*0.5;
  cap.castShadow = true;
  g.add(cap);
  g.userData.length = length;
  g.userData.limbMesh = cap;
  return g;
}

function buildCharacter(def) {
  // Build a Group that will host both a placeholder procedural model
  // AND the loaded GLB mesh. The GLB is swapped in once it finishes loading.
  const root = new THREE.Group();
  root.userData.def = def;

  // Placeholder (shown while GLB loads, and used for walking/attack animation
  // since the loaded mesh is a single blob with no rigging).
  const placeholder = buildProcedural(def);
  placeholder.visible = true;
  root.add(placeholder);
  root.userData.placeholder = placeholder;
  root.userData.parts = placeholder.userData.parts;  // animation refs

  // Load the Hunyuan3D-2 mesh — the _painted.glb variant has proper around-the-body
  // PBR textures generated by Hunyuan3DPaintPipeline (2048x2048 textures baked
  // from multi-view diffusion of the input image).
  const loader = new GLTFLoader();
  const glbPath = `./models/${def.id}_painted.glb`;
  loader.load(
    glbPath,
    (gltf) => {
      const mesh = gltf.scene;
      // Center on origin, scale to match character's target height.
      const box = new THREE.Box3().setFromObject(mesh);
      const size = new THREE.Vector3(); box.getSize(size);
      const center = new THREE.Vector3(); box.getCenter(center);
      const targetH = 2.6 * def.size;
      const s = targetH / Math.max(size.y, 0.001);
      mesh.scale.setScalar(s);
      mesh.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      mesh.userData.baseScale = s;
      mesh.userData.baseY = -box.min.y * s;

      // The baked GLB already has UVs + baseColorTexture; keep its materials but
      // enforce sRGB on the diffuse map, bring roughness down so colors pop under
      // our lighting, and enable shadows + double-sided (planar-ish body).
      mesh.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        const m = o.material;
        if (m) {
          m.side = THREE.DoubleSide;
          if (m.map) {
            m.map.colorSpace = THREE.SRGBColorSpace;
            m.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
            m.map.needsUpdate = true;
          }
          if ('roughness' in m) m.roughness = 0.55;   // was ~0.9 → shinier, colors read as themselves
          if ('metalness' in m) m.metalness = 0.0;
          // Slight baseColor boost helps the Hunyuan-Paint turbo output read vividly.
          if (m.color) m.color.multiplyScalar(1.15);
          m.needsUpdate = true;
        }
      });

      // Hide the procedural placeholder (keep hierarchy for animation refs)
      placeholder.traverse(o => { if (o.isMesh) o.visible = false; });

      root.add(mesh);
      root.userData.loaded = mesh;
      console.log(`loaded ${glbPath}`);
    },
    undefined,
    (err) => console.warn(`failed to load ${glbPath}, using procedural:`, err),
  );
  return root;
}

// Procedural fallback — the original hand-coded models, kept for animation.
function buildProcedural(def) {
  switch (def.id) {
    case 'andy':   return buildAndy(def);
    case 'angus':  return buildAngus(def);
    case 'xiaonu': return buildXiaonu(def);
    case 'gary':   return buildGary(def);
    case 'quokka': return buildQuokka(def);
  }
}

// --- Andy: chubby golden teddy bear with red bowtie ---------------------
function buildAndy(def) {
  const S = def.size;
  const g = new THREE.Group();
  g.userData.def = def;

  const furLight = makeMatt(0xe8bf6a);  // golden-yellow body
  const furFace  = makeMatt(0xf0cb7a);  // slightly lighter face
  const muzzleM  = makeMatt(0xf6e4b7);  // cream muzzle
  const innerEar = makeMatt(0xeab294);  // peach inner ear
  const black    = makeMat(0x1b1309, 0.3);
  const bowRed   = makeMat(0xb52020, 0.5);
  const bowDark  = makeMat(0x7a1414, 0.5);

  // Chubby egg-shaped torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.7*S, 20, 16), furLight);
  torso.scale.set(1.0, 1.15, 0.95);
  torso.position.y = 1.1*S;
  torso.castShadow = true;
  g.add(torso);

  // Tummy patch (lighter oval)
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.5*S, 16, 12), muzzleM);
  tummy.scale.set(0.9, 1.0, 0.4);
  tummy.position.set(0, 1.0*S, 0.55*S);
  g.add(tummy);

  // Big round head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.6*S, 20, 16), furFace);
  head.scale.set(1.0, 0.95, 1.0);
  head.position.y = 2.15*S;
  head.castShadow = true;
  g.add(head);

  // Ears — round, sides of head
  for (const dx of [-0.42, 0.42]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.22*S, 14, 12), furFace);
    ear.position.set(dx*S, 2.55*S, -0.05*S);
    ear.castShadow = true;
    g.add(ear);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.12*S, 12, 10), innerEar);
    inner.position.set(dx*S, 2.55*S, 0.08*S);
    inner.scale.set(1,1,0.5);
    g.add(inner);
  }

  // Muzzle — flattened sphere low on face
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.3*S, 14, 12), muzzleM);
  muzzle.scale.set(1.15, 0.75, 0.7);
  muzzle.position.set(0, 2.03*S, 0.5*S);
  g.add(muzzle);

  // Nose (small dark oval)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08*S, 10, 8), black);
  nose.scale.set(1.1, 0.7, 0.7);
  nose.position.set(0, 2.13*S, 0.72*S);
  g.add(nose);

  // Mouth hint (small line below nose)
  const mouthMat = makeMat(0x5a3010, 0.5);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06*S, 0.015*S, 6, 12, Math.PI), mouthMat);
  mouth.rotation.x = Math.PI/2;
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, 2.02*S, 0.75*S);
  g.add(mouth);

  // Eyes — small round black dots
  for (const dx of [-0.17, 0.17]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07*S, 10, 8), black);
    eye.position.set(dx*S, 2.25*S, 0.55*S);
    g.add(eye);
    // small white glint
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.025*S, 8, 6), new THREE.MeshBasicMaterial({color:0xffffff}));
    glint.position.set(dx*S + 0.015, 2.27*S, 0.62*S);
    g.add(glint);
  }

  // Red bowtie — two triangles + knot
  const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.18*S, 0.28*S, 4), bowRed);
  bowL.rotation.z = Math.PI/2;
  bowL.position.set(-0.18*S, 1.65*S, 0.6*S);
  g.add(bowL);
  const bowR = bowL.clone();
  bowR.rotation.z = -Math.PI/2;
  bowR.position.x = 0.18*S;
  g.add(bowR);
  const knot = new THREE.Mesh(new THREE.BoxGeometry(0.1*S, 0.14*S, 0.14*S), bowDark);
  knot.position.set(0, 1.65*S, 0.62*S);
  g.add(knot);

  // Short stubby arms (slightly raised like cute pose)
  const armL = makeLimb(0.17*S, 0.45*S, furLight, new THREE.Vector3(-0.65*S, 1.55*S, 0));
  armL.rotation.z = -0.3; armL.rotation.x = -0.3;
  g.add(armL);
  const armR = makeLimb(0.17*S, 0.45*S, furLight, new THREE.Vector3(0.65*S, 1.55*S, 0));
  armR.rotation.z = 0.3; armR.rotation.x = -0.3;
  g.add(armR);
  // Paw-pads at end
  for (const [arm, dx] of [[armL,-0.65],[armR,0.65]]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.19*S, 12, 10), furFace);
    paw.position.y = -0.55*S;
    arm.add(paw);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.11*S, 10, 8), muzzleM);
    pad.scale.set(1,1,0.3);
    pad.position.set(0, -0.55*S, 0.1*S);
    arm.add(pad);
  }

  // Short stubby legs
  const legL = makeLimb(0.2*S, 0.4*S, furLight, new THREE.Vector3(-0.28*S, 0.65*S, 0));
  g.add(legL);
  const legR = makeLimb(0.2*S, 0.4*S, furLight, new THREE.Vector3(0.28*S, 0.65*S, 0));
  g.add(legR);
  for (const leg of [legL, legR]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22*S, 12, 10), furFace);
    foot.scale.set(1,0.7,1.2);
    foot.position.y = -0.5*S;
    leg.add(foot);
    const sole = new THREE.Mesh(new THREE.SphereGeometry(0.14*S, 10, 8), muzzleM);
    sole.scale.set(1,0.3,1.2);
    sole.position.set(0, -0.56*S, 0.05*S);
    leg.add(sole);
  }

  g.userData.parts = { torso, head, armL, armR, legL, legR };
  return g;
}

// --- Angus: muscular brown bear in flex pose with X-sash & orange shorts --
function buildAngus(def) {
  const S = def.size;
  const g = new THREE.Group();
  g.userData.def = def;

  const furDark  = makeMatt(0x7a4a22);   // rich brown
  const furLight = makeMatt(0xa06838);   // lighter chest/face
  const muzzleM  = makeMatt(0xd9b082);
  const sash     = makeMat(0x2a140a, 0.5);
  const shorts   = makeMatt(0xd87830);   // orange shorts
  const shortsTrim = makeMat(0x8a3c10, 0.5);
  const black    = makeMat(0x161008, 0.3);
  const white    = makeMatt(0xf5f0dc);

  // V-shaped muscular torso (wide shoulders, narrow waist) via box tapered
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.4*S, 0.9*S, 0.75*S), furDark);
  chest.position.y = 1.6*S;
  chest.castShadow = true;
  g.add(chest);
  // Taper box corners by beveling with inner sphere
  const chestInner = new THREE.Mesh(new THREE.SphereGeometry(0.75*S, 16, 12), furDark);
  chestInner.scale.set(1.1, 0.7, 0.55);
  chestInner.position.y = 1.6*S;
  g.add(chestInner);

  // Lighter belly / chest fur
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.5*S, 16, 12), furLight);
  belly.scale.set(1.0, 1.2, 0.35);
  belly.position.set(0, 1.4*S, 0.4*S);
  g.add(belly);

  // Waist / abs
  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.9*S, 0.55*S, 0.65*S), furDark);
  waist.position.y = 1.05*S;
  g.add(waist);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5*S, 20, 16), furDark);
  head.position.y = 2.4*S;
  head.castShadow = true;
  g.add(head);

  // Ears (small, atop head)
  for (const dx of [-0.32, 0.32]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14*S, 12, 10), furDark);
    ear.position.set(dx*S, 2.75*S, -0.05*S);
    g.add(ear);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.07*S, 10, 8), muzzleM);
    inner.position.set(dx*S, 2.75*S, 0.05*S);
    g.add(inner);
  }

  // Muzzle (lighter protrusion)
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26*S, 14, 12), muzzleM);
  muzzle.scale.set(1.1, 0.75, 0.9);
  muzzle.position.set(0, 2.28*S, 0.42*S);
  g.add(muzzle);

  // Nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08*S, 10, 8), black);
  nose.scale.set(1.1, 0.75, 0.7);
  nose.position.set(0, 2.38*S, 0.6*S);
  g.add(nose);

  // Mouth — open determined grin
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.22*S, 0.07*S, 0.05*S), black);
  mouth.position.set(0, 2.22*S, 0.6*S);
  g.add(mouth);
  // Teeth
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.2*S, 0.04*S, 0.03*S), white);
  teeth.position.set(0, 2.235*S, 0.615*S);
  g.add(teeth);

  // Angry/determined eyes — small white eyes with dark pupils + eyebrows
  for (const dx of [-0.17, 0.17]) {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.08*S, 10, 8), white);
    eyeW.position.set(dx*S, 2.46*S, 0.42*S);
    g.add(eyeW);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.045*S, 8, 6), black);
    pup.position.set(dx*S, 2.46*S, 0.5*S);
    g.add(pup);
    // Angry eyebrow (angled)
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18*S, 0.05*S, 0.04*S), black);
    brow.position.set(dx*S, 2.56*S, 0.47*S);
    brow.rotation.z = dx > 0 ? -0.4 : 0.4;
    g.add(brow);
  }

  // X-cross sash across chest
  const sashA = new THREE.Mesh(new THREE.BoxGeometry(1.6*S, 0.14*S, 0.1*S), sash);
  sashA.position.set(0, 1.65*S, 0.42*S);
  sashA.rotation.z = Math.PI/6;
  g.add(sashA);
  const sashB = sashA.clone();
  sashB.rotation.z = -Math.PI/6;
  g.add(sashB);
  // Center medallion
  const med = new THREE.Mesh(new THREE.CylinderGeometry(0.11*S, 0.11*S, 0.04*S, 16), makeMat(0xd4a048, 0.3));
  med.rotation.x = Math.PI/2;
  med.position.set(0, 1.65*S, 0.48*S);
  g.add(med);

  // Orange shorts
  const shortBlock = new THREE.Mesh(new THREE.BoxGeometry(0.95*S, 0.55*S, 0.7*S), shorts);
  shortBlock.position.y = 0.72*S;
  shortBlock.castShadow = true;
  g.add(shortBlock);
  // Belt stripe at top of shorts
  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.0*S, 0.08*S, 0.72*S), shortsTrim);
  belt.position.y = 0.97*S;
  g.add(belt);

  // Big muscular arms — raised in flex pose
  // Upper arm (bicep)
  const bicepGeo = new THREE.SphereGeometry(0.28*S, 14, 12);
  const forearmGeo = new THREE.CapsuleGeometry(0.18*S, 0.5*S, 4, 10);
  const fistGeo = new THREE.SphereGeometry(0.26*S, 14, 12);

  function buildArm(side) {
    const arm = new THREE.Group();
    const sign = side === 'L' ? -1 : 1;
    arm.position.set(sign*0.85*S, 1.95*S, 0);
    // Bicep bulge
    const bicep = new THREE.Mesh(bicepGeo, furDark);
    bicep.scale.set(1.0, 1.3, 1.0);
    bicep.position.set(0, -0.1, 0);
    bicep.castShadow = true;
    arm.add(bicep);
    // Forearm angled upward (flex)
    const forearm = new THREE.Mesh(forearmGeo, furDark);
    forearm.position.set(0, -0.1, 0.0);
    forearm.rotation.x = -2.1;  // pointing up
    forearm.castShadow = true;
    arm.add(forearm);
    // Fist on top
    const fist = new THREE.Mesh(fistGeo, furDark);
    fist.position.set(0, 0.5*S, 0.0);
    arm.add(fist);
    // Lighter inner forearm (fur highlight)
    const highlight = new THREE.Mesh(new THREE.CapsuleGeometry(0.1*S, 0.4*S, 4, 8), furLight);
    highlight.position.set(0, -0.05, 0.1*S);
    highlight.rotation.x = -2.1;
    arm.add(highlight);
    arm.rotation.z = side === 'L' ? 0.6 : -0.6;  // raised shoulder
    return arm;
  }
  const armL = buildArm('L');
  const armR = buildArm('R');
  g.add(armL); g.add(armR);

  // Thick legs
  const legL = makeLimb(0.26*S, 0.6*S, shorts, new THREE.Vector3(-0.28*S, 0.45*S, 0));
  legL.userData.limbMesh.material = furDark;
  g.add(legL);
  const legR = makeLimb(0.26*S, 0.6*S, shorts, new THREE.Vector3(0.28*S, 0.45*S, 0));
  legR.userData.limbMesh.material = furDark;
  g.add(legR);
  // Feet
  for (const leg of [legL, legR]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.26*S, 12, 10), furDark);
    foot.scale.set(1, 0.6, 1.4);
    foot.position.set(0, -0.72*S, 0.05*S);
    leg.add(foot);
  }

  g.userData.parts = { torso: chest, head, armL, armR, legL, legR };
  return g;
}

// --- 小女子: Kung-fu girl in red cheongsam with long braid ---------------
function buildXiaonu(def) {
  const S = def.size;
  const g = new THREE.Group();
  g.userData.def = def;

  const skin = makeMatt(0xfadabc);
  const hair = makeMat(0x120e08, 0.4);
  const dress = makeMatt(0xc01818);  // red cheongsam
  const trim = makeMat(0xf5c842, 0.3);  // gold trim
  const dressDark = makeMat(0x8a0f0f, 0.6);
  const black = makeMat(0x111111, 0.3);
  const white = makeMatt(0xf7efe3);

  // Cheongsam torso (fitted top) — tapered box
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32*S, 0.4*S, 1.1*S, 16), dress);
  torso.position.y = 1.25*S;
  torso.castShadow = true;
  g.add(torso);

  // Mandarin collar (gold)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26*S, 0.28*S, 0.14*S, 16), trim);
  collar.position.y = 1.86*S;
  g.add(collar);

  // Chinese knot buttons down front (3)
  for (let i=0;i<3;i++){
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03*S, 8, 6), trim);
    knot.position.set(0, 1.65*S - i*0.2*S, 0.33*S);
    g.add(knot);
  }

  // Dress skirt — flares to below knee with yellow trim at hem
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.4*S, 0.5*S, 0.75*S, 20), dress);
  skirt.position.y = 0.4*S;
  skirt.castShadow = true;
  g.add(skirt);
  // Hem trim (gold band)
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.51*S, 0.51*S, 0.06*S, 20), trim);
  hem.position.y = 0.045*S;
  g.add(hem);
  // Side slit hint (darker strip up the side)
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.04*S, 0.6*S, 0.04*S), dressDark);
  slit.position.set(0.4*S, 0.4*S, 0);
  g.add(slit);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3*S, 20, 16), skin);
  head.scale.set(0.95, 1.05, 0.95);
  head.position.y = 2.15*S;
  head.castShadow = true;
  g.add(head);

  // Hair cap (covers top & back of head)
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.33*S, 20, 16, 0, Math.PI*2, 0, Math.PI*0.65), hair);
  hairCap.position.y = 2.15*S;
  hairCap.castShadow = true;
  g.add(hairCap);
  // Hair bangs (front)
  const bang = new THREE.Mesh(new THREE.SphereGeometry(0.3*S, 16, 10, 0, Math.PI, 0, Math.PI/2), hair);
  bang.position.set(0, 2.22*S, 0.03*S);
  bang.rotation.y = Math.PI;
  bang.scale.set(1, 0.6, 1.05);
  g.add(bang);
  // Hair bun / tie behind
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13*S, 12, 10), hair);
  bun.position.set(0, 2.1*S, -0.3*S);
  g.add(bun);
  // Red hair ribbon
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.1*S, 0.03*S, 6, 16), dress);
  ribbon.rotation.y = Math.PI/2;
  ribbon.position.set(0, 2.1*S, -0.28*S);
  g.add(ribbon);

  // Long braid — segmented sphere chain down the side
  const braid = new THREE.Group();
  for (let i=0;i<8;i++){
    const seg = new THREE.Mesh(new THREE.SphereGeometry((0.11 - i*0.008)*S, 10, 8), hair);
    seg.position.set(0, -i*0.14*S, 0);
    braid.add(seg);
  }
  // Red tip
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06*S, 0.1*S, 8), dress);
  tip.position.set(0, -8*0.14*S - 0.05*S, 0);
  tip.rotation.z = Math.PI;
  braid.add(tip);
  braid.position.set(0.25*S, 2.0*S, -0.2*S);
  braid.rotation.z = 0.3;
  g.add(braid);

  // Face: eyes (brown) with sharp determined look
  for (const dx of [-0.1, 0.1]) {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.045*S, 10, 8), white);
    eyeW.position.set(dx*S, 2.17*S, 0.26*S);
    g.add(eyeW);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.028*S, 8, 6), makeMat(0x3a1f0a, 0.3));
    pup.position.set(dx*S, 2.17*S, 0.3*S);
    g.add(pup);
    // Thin eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1*S, 0.018*S, 0.02*S), hair);
    brow.position.set(dx*S, 2.24*S, 0.28*S);
    brow.rotation.z = dx > 0 ? -0.15 : 0.15;
    g.add(brow);
  }
  // Small nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02*S, 0.04*S, 6), skin);
  nose.rotation.x = Math.PI/2;
  nose.position.set(0, 2.12*S, 0.31*S);
  g.add(nose);
  // Mouth (small red smile)
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.07*S, 0.015*S, 0.02*S), dressDark);
  mouth.position.set(0, 2.05*S, 0.3*S);
  g.add(mouth);

  // Arms — fighting stance: right fist up, left arm across body
  function buildArm(side) {
    const arm = new THREE.Group();
    const sign = side === 'L' ? -1 : 1;
    arm.position.set(sign*0.38*S, 1.75*S, 0);
    // Upper (sleeve, red)
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.1*S, 0.3*S, 4, 10), dress);
    upper.position.y = -0.2;
    upper.castShadow = true;
    arm.add(upper);
    // Lower (skin)
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.08*S, 0.35*S, 4, 10), skin);
    lower.position.y = -0.5;
    arm.add(lower);
    // Fist
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.1*S, 10, 8), skin);
    fist.position.y = -0.72;
    arm.add(fist);
    return arm;
  }
  const armR = buildArm('R');
  armR.rotation.x = -2.5; // raised up fist
  armR.rotation.z = -0.3;
  g.add(armR);
  const armL = buildArm('L');
  armL.rotation.x = -0.6; // held across body
  armL.rotation.z = 1.0;
  g.add(armL);

  // Legs — slim, dark pants (visible below slit)
  const legL = makeLimb(0.13*S, 0.5*S, skin, new THREE.Vector3(-0.15*S, 0.4*S, 0));
  g.add(legL);
  const legR = makeLimb(0.13*S, 0.5*S, skin, new THREE.Vector3(0.15*S, 0.4*S, 0));
  g.add(legR);
  // Black cloth shoes
  for (const leg of [legL, legR]) {
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.16*S, 12, 10), black);
    shoe.scale.set(1, 0.5, 1.3);
    shoe.position.set(0, -0.6*S, 0.05*S);
    leg.add(shoe);
  }

  g.userData.parts = { torso, head, armL, armR, legL, legR };
  return g;
}

// --- Gary: cool blue-haired guy in dark jacket --------------------------
function buildGary(def) {
  const S = def.size;
  const g = new THREE.Group();
  g.userData.def = def;

  const skin = makeMatt(0xf2caa0);
  const hair = makeMat(0x1f49cc, 0.4);     // electric blue
  const hairD = makeMat(0x163396, 0.4);    // darker shade for shadow
  const jacket = makeMatt(0x1a2340);        // dark navy
  const jacketD = makeMatt(0x11192e);
  const shirt = makeMatt(0x8c1b1b);          // red undershirt
  const pants = makeMatt(0x252a3a);
  const black = makeMat(0x111111, 0.3);
  const white = makeMatt(0xf5efe3);

  // Torso — jacket (slightly V-shape)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.85*S, 1.1*S, 0.45*S), jacket);
  torso.position.y = 1.25*S;
  torso.castShadow = true;
  g.add(torso);
  // Jacket side panels (slightly flared bottom)
  const flareL = new THREE.Mesh(new THREE.BoxGeometry(0.1*S, 0.5*S, 0.4*S), jacketD);
  flareL.position.set(-0.42*S, 0.9*S, 0);
  flareL.rotation.z = 0.1;
  g.add(flareL);
  const flareR = flareL.clone();
  flareR.position.x = 0.42*S;
  flareR.rotation.z = -0.1;
  g.add(flareR);

  // Red undershirt visible in V
  const vshirt = new THREE.Mesh(new THREE.BoxGeometry(0.3*S, 0.35*S, 0.05*S), shirt);
  vshirt.position.set(0, 1.5*S, 0.23*S);
  g.add(vshirt);

  // High collar (jacket collar standing up)
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.2*S, 0.3*S, 0.1*S), jacketD);
  collarL.position.set(-0.22*S, 1.8*S, 0.17*S);
  collarL.rotation.z = 0.3;
  g.add(collarL);
  const collarR = collarL.clone();
  collarR.position.x = 0.22*S;
  collarR.rotation.z = -0.3;
  g.add(collarR);

  // Zipper line
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.03*S, 1.0*S, 0.02*S), makeMat(0x888888, 0.3));
  zip.position.set(0, 1.3*S, 0.24*S);
  g.add(zip);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3*S, 20, 16), skin);
  head.scale.set(1.0, 1.1, 1.0);
  head.position.y = 2.15*S;
  head.castShadow = true;
  g.add(head);

  // Blue hair base (cap over top & back)
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.33*S, 20, 16, 0, Math.PI*2, 0, Math.PI*0.55), hair);
  hairCap.scale.set(1.05, 1.0, 1.05);
  hairCap.position.y = 2.17*S;
  hairCap.castShadow = true;
  g.add(hairCap);

  // Spiky anime hair tufts — 12 cones angled outward
  const spikeCount = 14;
  for (let i=0; i<spikeCount; i++) {
    const t = i / spikeCount;
    const angle = t * Math.PI * 2;
    const r = 0.22*S;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08*S, 0.35*S, 6), i%2===0 ? hair : hairD);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r * 0.9;
    spike.position.set(x, 2.42*S, z);
    // tilt outward
    spike.rotation.z = -Math.cos(angle) * 0.6;
    spike.rotation.x = Math.sin(angle) * 0.6;
    g.add(spike);
  }
  // Top center spike (tallest)
  const topSpike = new THREE.Mesh(new THREE.ConeGeometry(0.1*S, 0.45*S, 6), hair);
  topSpike.position.set(0, 2.55*S, 0);
  g.add(topSpike);
  // Front bangs (two tufts hanging over forehead)
  const bang1 = new THREE.Mesh(new THREE.ConeGeometry(0.08*S, 0.25*S, 6), hair);
  bang1.position.set(-0.12*S, 2.3*S, 0.26*S);
  bang1.rotation.x = Math.PI - 0.3;
  bang1.rotation.z = 0.2;
  g.add(bang1);
  const bang2 = bang1.clone();
  bang2.position.x = 0.12*S;
  bang2.rotation.z = -0.2;
  g.add(bang2);

  // Face — serious eyes
  for (const dx of [-0.1, 0.1]) {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.045*S, 10, 8), white);
    eyeW.position.set(dx*S, 2.17*S, 0.26*S);
    g.add(eyeW);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.028*S, 8, 6), makeMat(0x14264a, 0.3));
    pup.position.set(dx*S, 2.17*S, 0.3*S);
    g.add(pup);
    // Thin, sharp eyebrow (angled down toward center for intense look)
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.12*S, 0.022*S, 0.02*S), hairD);
    brow.position.set(dx*S, 2.25*S, 0.28*S);
    brow.rotation.z = dx > 0 ? -0.25 : 0.25;
    g.add(brow);
  }
  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025*S, 0.05*S, 6), skin);
  nose.rotation.x = Math.PI/2;
  nose.position.set(0, 2.11*S, 0.32*S);
  g.add(nose);
  // Mouth (serious thin line)
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.09*S, 0.015*S, 0.02*S), makeMat(0x8a4030, 0.4));
  mouth.position.set(0, 2.04*S, 0.3*S);
  g.add(mouth);

  // Arms — hands at sides, cool pose
  function buildArm(side) {
    const arm = new THREE.Group();
    const sign = side === 'L' ? -1 : 1;
    arm.position.set(sign*0.5*S, 1.75*S, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.12*S, 0.4*S, 4, 10), jacket);
    upper.position.y = -0.25;
    upper.castShadow = true;
    arm.add(upper);
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.1*S, 0.35*S, 4, 10), jacket);
    lower.position.y = -0.62;
    arm.add(lower);
    // Hand
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1*S, 10, 8), skin);
    hand.position.y = -0.84;
    arm.add(hand);
    return arm;
  }
  const armL = buildArm('L');
  const armR = buildArm('R');
  g.add(armL); g.add(armR);

  // Legs — dark pants
  const legL = makeLimb(0.15*S, 0.65*S, pants, new THREE.Vector3(-0.2*S, 0.6*S, 0));
  g.add(legL);
  const legR = makeLimb(0.15*S, 0.65*S, pants, new THREE.Vector3(0.2*S, 0.6*S, 0));
  g.add(legR);
  // Shoes
  for (const leg of [legL, legR]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22*S, 0.15*S, 0.4*S), black);
    shoe.position.set(0, -0.84*S, 0.07*S);
    leg.add(shoe);
  }

  g.userData.parts = { torso, head, armL, armR, legL, legR };
  return g;
}

// --- Quokka: sandy-tan plush with big round head, smile, black paws -----
function buildQuokka(def) {
  const S = def.size;
  const g = new THREE.Group();
  g.userData.def = def;

  const furM     = makeMatt(0xd4a876);   // sandy-tan body
  const furFace  = makeMatt(0xdbb48a);   // face slightly lighter
  const furChest = makeMatt(0xe3c097);   // chest highlight
  const earInner = makeMatt(0x8a5a30);   // darker brown inner ear
  const paw      = makeMat(0x0e0e0e, 0.3);  // black shiny paw
  const nose     = new THREE.MeshStandardMaterial({ color: 0x070707, roughness: 0.15, metalness: 0.3 });  // shiny
  const eye      = new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 0.1, metalness: 0.4 });   // glossy black bead
  const mouthM   = makeMat(0x5a2d10, 0.5);

  // Chubby round body — plush sphere, slightly tall
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.75*S, 24, 18), furM);
  torso.scale.set(1.0, 1.15, 1.0);
  torso.position.y = 0.9*S;
  torso.castShadow = true;
  g.add(torso);

  // Lighter chest patch
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.5*S, 18, 14), furChest);
  chest.scale.set(0.9, 1.0, 0.35);
  chest.position.set(0, 0.85*S, 0.55*S);
  g.add(chest);

  // Big round head — proportionally huge like the plush
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.72*S, 24, 20), furFace);
  head.scale.set(1.05, 1.0, 1.0);
  head.position.y = 2.0*S;
  head.castShadow = true;
  g.add(head);

  // Puffy cheeks (two side spheres)
  for (const dx of [-0.45, 0.45]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.26*S, 14, 12), furFace);
    cheek.position.set(dx*S, 1.85*S, 0.3*S);
    cheek.scale.set(1.1, 0.9, 0.9);
    g.add(cheek);
  }

  // Ears — round, tilted outward with darker inner
  for (const dx of [-0.4, 0.4]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.22*S, 14, 12), furFace);
    ear.scale.set(0.9, 1.1, 0.6);
    ear.position.set(dx*S, 2.55*S, -0.05*S);
    ear.rotation.z = dx > 0 ? -0.3 : 0.3;
    ear.castShadow = true;
    g.add(ear);
    // Inner darker ear
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.14*S, 12, 10), earInner);
    inner.scale.set(0.8, 1.0, 0.3);
    inner.position.set(dx*S, 2.55*S, 0.03*S);
    inner.rotation.z = dx > 0 ? -0.3 : 0.3;
    g.add(inner);
  }

  // Shiny black bead eyes with white glint
  for (const dx of [-0.22, 0.22]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.08*S, 14, 12), eye);
    e.position.set(dx*S, 2.1*S, 0.6*S);
    g.add(e);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.025*S, 8, 6), new THREE.MeshBasicMaterial({ color:0xffffff }));
    glint.position.set(dx*S + 0.02, 2.14*S, 0.67*S);
    g.add(glint);
  }

  // Big shiny black nose — bulbous, protruding
  const noseMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12*S, 16, 12), nose);
  noseMesh.scale.set(1.1, 1.0, 1.0);
  noseMesh.position.set(0, 1.9*S, 0.72*S);
  g.add(noseMesh);
  // Nose highlight
  const noseGlint = new THREE.Mesh(new THREE.SphereGeometry(0.035*S, 8, 6), new THREE.MeshBasicMaterial({ color:0xffffff }));
  noseGlint.position.set(-0.03*S, 1.95*S, 0.82*S);
  g.add(noseGlint);

  // Signature quokka smile — upturned curve + slight open
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.17*S, 0.025*S, 8, 24, Math.PI), mouthM);
  smile.rotation.x = Math.PI/2;
  smile.rotation.z = Math.PI;
  smile.position.set(0, 1.78*S, 0.68*S);
  g.add(smile);
  // Mouth shadow under the smile
  const mouthShadow = new THREE.Mesh(new THREE.SphereGeometry(0.1*S, 10, 8), mouthM);
  mouthShadow.scale.set(1.4, 0.25, 0.3);
  mouthShadow.position.set(0, 1.76*S, 0.7*S);
  g.add(mouthShadow);

  // Short arms held in front, with black paw tips
  function buildArm(side) {
    const arm = new THREE.Group();
    const sign = side === 'L' ? -1 : 1;
    arm.position.set(sign*0.55*S, 1.1*S, 0.1*S);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.18*S, 0.3*S, 4, 10), furM);
    upper.position.y = -0.2;
    upper.castShadow = true;
    arm.add(upper);
    // Black paw tip
    const pawTip = new THREE.Mesh(new THREE.SphereGeometry(0.18*S, 12, 10), paw);
    pawTip.scale.set(1, 1, 1.1);
    pawTip.position.y = -0.42;
    arm.add(pawTip);
    // Rotate arms inward in cute "holding hands" pose
    arm.rotation.z = sign * -0.5;
    arm.rotation.x = -0.3;
    return arm;
  }
  const armL = buildArm('L');
  const armR = buildArm('R');
  g.add(armL); g.add(armR);

  // Short stubby legs with black foot tips (sitting-ish)
  const legL = makeLimb(0.22*S, 0.3*S, furM, new THREE.Vector3(-0.3*S, 0.5*S, 0));
  g.add(legL);
  const legR = makeLimb(0.22*S, 0.3*S, furM, new THREE.Vector3(0.3*S, 0.5*S, 0));
  g.add(legR);
  for (const leg of [legL, legR]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22*S, 14, 12), paw);
    foot.scale.set(1, 0.65, 1.4);
    foot.position.set(0, -0.46*S, 0.08*S);
    leg.add(foot);
  }

  // Small nub tail at back
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.14*S, 12, 10), furM);
  tail.position.set(0, 0.6*S, -0.7*S);
  tail.scale.set(1, 0.8, 0.7);
  g.add(tail);

  g.userData.parts = { torso, head, armL, armR, legL, legR };
  return g;
}

// ========================================================================
// Scene builders
// ========================================================================
function clearScene() {
  // Remove everything except the two main lights (ambient + sun)
  const keep = new Set([ambient, sun, hemi]);
  const toRemove = [];
  scene.children.forEach(o => { if (!keep.has(o)) toRemove.push(o); });
  toRemove.forEach(o => scene.remove(o));
  world.obstacles.length = 0;
  world.decor.length = 0;
}

function buildGroundAndSky(sceneDef) {
  scene.background = new THREE.Color(sceneDef.sky);
  if (sceneDef.fog) scene.fog = new THREE.Fog(sceneDef.fog, 10, 60);
  else scene.fog = null;

  const groundGeo = new THREE.PlaneGeometry(120, 120, 1, 1);
  const groundMat = new THREE.MeshStandardMaterial({ color: sceneDef.ground, roughness:0.95 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI/2;
  ground.receiveShadow = true;
  scene.add(ground);
  world.ground = ground;
}

// ---- Kenney CC0 asset kits (fetched by fetch_scene_assets.sh) ------------
const KIT = {
  industrial: './models/scenes/city-industrial',
  urban:      './models/scenes/retro-urban',
  train:      './models/scenes/train',
  dungeon:    './models/scenes/dungeon',
  space:      './models/scenes/space',
  survival:   './models/scenes/survival',
  furniture:  './models/scenes/furniture',
};

// ---- GLB prop loader (shared across scenes) ------------------------------
// Caches each loaded GLB so repeated calls clone instead of re-downloading.
// Falls back silently to onFail (or just does nothing) when the file is 404.
const propLoader = new GLTFLoader();
const propCache = new Map();   // path -> Promise<Object3D|null>
function _loadPropOnce(path) {
  if (propCache.has(path)) return propCache.get(path);
  const p = new Promise(res => {
    propLoader.load(path,
      gltf => res(gltf.scene),
      undefined,
      () => res(null));   // 404 or decode error → null, callers fall back
  });
  propCache.set(path, p);
  return p;
}
function addProp(path, opts = {}) {
  // opts: { x,y,z, rotY, scale, solid, radius, size }
  // Returns the placeholder Group IMMEDIATELY (empty), fills in later when the
  // GLB resolves. If the GLB is missing and opts.fallback is a function, calls
  // it with the placeholder so procedural geometry fills the gap.
  const holder = new THREE.Group();
  holder.position.set(opts.x||0, opts.y||0, opts.z||0);
  if (opts.rotY) holder.rotation.y = opts.rotY;
  scene.add(holder);
  _loadPropOnce(path).then(src => {
    if (!src) {
      if (opts.fallback) opts.fallback(holder);
      return;
    }
    const clone = src.clone(true);
    // Scale uniformly to opts.size (world units of the longest axis) if given,
    // else apply opts.scale directly.
    if (opts.size != null) {
      const box = new THREE.Box3().setFromObject(clone);
      const sz = new THREE.Vector3(); box.getSize(sz);
      const s = opts.size / Math.max(sz.x, sz.y, sz.z, 0.001);
      clone.scale.setScalar(s);
      // Sit on holder's local y=0 (feet on the ground)
      const b2 = new THREE.Box3().setFromObject(clone);
      clone.position.y -= b2.min.y;
    } else if (opts.scale != null) {
      clone.scale.setScalar(opts.scale);
    }
    clone.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    holder.add(clone);
  });
  // Collision — use opts.solid=true to register as obstacle immediately
  if (opts.solid) {
    const s = opts.size || 1.5;
    if (opts.radius) {
      world.obstacles.push({ mesh: holder, radius: opts.radius, center: holder.position.clone(), isCyl: true });
    } else {
      world.obstacles.push({
        mesh: holder,
        min: new THREE.Vector3(holder.position.x - s/2, holder.position.y, holder.position.z - s/2),
        max: new THREE.Vector3(holder.position.x + s/2, holder.position.y + s, holder.position.z + s/2),
      });
    }
  } else {
    world.decor.push(holder);
  }
  return holder;
}

function addBox(x,y,z, sx,sy,sz, color, solid=true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz), makeMat(color));
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true;
  scene.add(m);
  if (solid) world.obstacles.push({ mesh:m, min:new THREE.Vector3(x-sx/2,y-sy/2,z-sz/2), max:new THREE.Vector3(x+sx/2,y+sy/2,z+sz/2) });
  else world.decor.push(m);
  return m;
}
function addCyl(x,y,z, rt,rb,h, color, solid=true) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,16), makeMat(color));
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true;
  scene.add(m);
  if (solid) world.obstacles.push({ mesh:m, radius:Math.max(rt,rb), center:new THREE.Vector3(x,y,z), isCyl:true });
  else world.decor.push(m);
  return m;
}

function buildAirport() {
  // --- Airport (HKIA-flavoured) ---
  // Buildings/towers/containers come from Kenney "City Kit (Industrial)" (CC0).
  // Kenney has no plane models — the airliners stay procedural, defined below.

  // ---- Taxiway markings on the apron (foreground floor) ----
  for (let i=-20; i<=20; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.4),
                             new THREE.MeshStandardMaterial({ color: 0xffffff }));
    s.rotation.x = -Math.PI/2;
    s.position.set(i*3, 0.02, 3);
    scene.add(s); world.decor.push(s);
  }
  // Yellow apron centerline running along X
  const yellowLine = new THREE.Mesh(new THREE.PlaneGeometry(90, 0.25),
                                    new THREE.MeshStandardMaterial({ color: 0xffcc33 }));
  yellowLine.rotation.x = -Math.PI/2;
  yellowLine.position.set(0, 0.03, -1);
  scene.add(yellowLine); world.decor.push(yellowLine);

  // ---- Row of industrial buildings as the terminal backdrop ----
  const terminals = ['building-a','building-c','building-f','building-h','building-k','building-n','building-r'];
  for (let i=0; i<terminals.length; i++) {
    const x = -30 + i*10;
    addProp(`${KIT.industrial}/${terminals[i]}.glb`, { x, y:0, z:-18, size:12, solid:true });
  }

  // ---- Control tower (water-tower stands in with great silhouette) ----
  addProp(`${KIT.industrial}/water-tower.glb`,  { x:-34, y:0, z:-24, size:18, solid:true, radius:2 });
  addProp(`${KIT.industrial}/windmill.glb`,     { x: 34, y:0, z:-28, size:14, solid:false });
  addProp(`${KIT.industrial}/chimney-large.glb`,{ x: 24, y:0, z:-26, size:12, solid:false });

  // ---- Shipping containers along the apron (luggage carts stand-ins) ----
  const containers = ['shipping-container-a','shipping-container-b','shipping-container-c'];
  for (let i=0; i<6; i++) {
    const x = -22 + i*8 + (i%2 ? 1.2 : 0);
    const z = 2.5 + (i%2 ? 1.5 : 0);
    const kind = containers[i % containers.length];
    addProp(`${KIT.industrial}/${kind}.glb`, { x, y:0, z, size:2.6, solid:true, rotY: i%2 ? Math.PI/2 : 0 });
  }

  // ---- Solar panels on the far ground (texture + sign of airport-ness) ----
  for (let i=0; i<4; i++) {
    addProp(`${KIT.industrial}/solar-panel-landscape-group.glb`,
      { x:-18 + i*12, y:0, z:-32, size:5, solid:false });
  }

  // ---- Signage: "香港國際機場" (floating billboard above the terminals) ----
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024; signCanvas.height = 160;
  const ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 1024, 160);
  ctx.fillStyle = '#c01818';
  ctx.font = 'bold 72px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('香港國際機場', 512, 55);
  ctx.fillStyle = '#1a1a1a';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('HONG KONG INTERNATIONAL AIRPORT', 512, 115);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 4),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sign.position.set(0, 14, -12);
  scene.add(sign); world.decor.push(sign);

  // ---- Parked aircraft (procedural — Kenney has no plane models) ----
  function makeAirliner(cx, cz, scale=1, flip=false) {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.4, metalness: 0.1 });
    const redMat   = new THREE.MeshStandardMaterial({ color: 0xa41025, roughness: 0.4 });  // Cathay red
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x1a6b4e, roughness: 0.5 });  // "brushwing" green accent
    const windowMat = new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.1, metalness: 0.5 });

    // Fuselage
    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 10, 8, 14), whiteMat);
    fuselage.rotation.z = Math.PI/2;
    fuselage.castShadow = true;
    g.add(fuselage);
    // Window band
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 0.1), windowMat);
    winBand.position.set(0, 0.4, 1.15);
    g.add(winBand);
    const winBand2 = winBand.clone();
    winBand2.position.z = -1.15;
    g.add(winBand2);
    // Nose cone
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 14), whiteMat);
    nose.rotation.z = -Math.PI/2;
    nose.position.x = 6.0;
    g.add(nose);
    // Cockpit windows (dark band near front)
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.1), windowMat);
    cockpit.position.set(5.2, 0.5, 1.1);
    g.add(cockpit);
    // Main wings
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.15, 12), whiteMat);
    wing.position.set(-0.5, -0.1, 0);
    wing.castShadow = true;
    g.add(wing);
    // Winglets
    for (const z of [-6, 6]) {
      const winglet = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.15), whiteMat);
      winglet.position.set(-0.5, 0.3, z);
      winglet.rotation.z = z > 0 ? -0.3 : 0.3;
      g.add(winglet);
    }
    // Engines under wings
    for (const z of [-3.5, 3.5]) {
      const eng = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.6, 6, 10), whiteMat);
      eng.rotation.z = Math.PI/2;
      eng.position.set(-0.3, -0.7, z);
      g.add(eng);
      const engTrim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 8, 20), redMat);
      engTrim.rotation.y = Math.PI/2;
      engTrim.position.set(0.5, -0.7, z);
      g.add(engTrim);
    }
    // Red tail (vertical stabilizer) — Cathay Pacific livery
    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.2), redMat);
    tail.position.set(-5.3, 1.6, 0);
    // Slight sweep
    tail.rotation.z = 0.15;
    tail.castShadow = true;
    g.add(tail);
    // Green brushwing accent (bottom of tail)
    const brush = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.25), greenMat);
    brush.position.set(-4.0, 0.5, 0);
    g.add(brush);
    // Horizontal stabilizers
    const hstab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 4.5), whiteMat);
    hstab.position.set(-5.3, 0.4, 0);
    g.add(hstab);
    // Landing gear (simple struts + wheels)
    for (const [x, z] of [[2, 0], [-1, -2.4], [-1, 2.4]]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8),
                                   new THREE.MeshStandardMaterial({ color: 0x444 }));
      strut.position.set(x, -1.3, z);
      g.add(strut);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 12),
                                   new THREE.MeshStandardMaterial({ color: 0x111 }));
      wheel.rotation.x = Math.PI/2;
      wheel.position.set(x, -1.75, z);
      g.add(wheel);
    }

    g.position.set(cx, 2.1, cz);
    g.scale.setScalar(scale);
    if (flip) g.rotation.y = Math.PI;
    return g;
  }
  const planeA = makeAirliner(-14, -24, 1.0, false);
  scene.add(planeA); world.decor.push(planeA);
  const planeB = makeAirliner(14, -24, 1.0, true);  // nose other way
  scene.add(planeB); world.decor.push(planeB);

  // ---- Lantau Island mountain backdrop ----
  const mtMat = new THREE.MeshStandardMaterial({ color: 0x426e42, roughness: 1 });
  const mtDark = new THREE.MeshStandardMaterial({ color: 0x2d4e32, roughness: 1 });
  for (let i=0; i<9; i++) {
    const h = 14 + Math.random()*12;
    const r = 10 + Math.random()*6;
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10),
                             i % 2 === 0 ? mtMat : mtDark);
    m.position.set(-55 + i*15, h/2 - 2, -45 - Math.random()*5);
    scene.add(m); world.decor.push(m);
  }

  // ---- Clouds high in the sky ----
  for (let i=0; i<12; i++) {
    const r = 1.8 + Math.random()*2.2;
    const c = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10),
                             new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
    c.position.set((Math.random()-0.5)*120, 26 + Math.random()*8, -30 - Math.random()*30);
    c.scale.y = 0.55;
    scene.add(c); world.decor.push(c);
  }
}

function buildSubway() {
  // --- Monorail station ---
  // Train from Kenney "Train Kit"; benches/lamps/columns from "Retro Urban Kit".

  // Platforms (procedural — kit has no station-platform tile)
  addBox(0, 0.5, -4, 30, 1, 4, 0xd4c89a);
  addBox(0, 0.5,  4, 30, 1, 4, 0xd4c89a);

  // Ground track strip (purely visual)
  for (let i=-14; i<=14; i++) {
    addBox(i*2, 0.08, 0, 0.3, 0.1, 2, 0x3a2a1a, false);
  }
  for (const z of [-0.8, 0.8]) {
    addBox(0, 0.15, z, 30, 0.1, 0.15, 0x666666, false);
  }

  // Station columns + ceiling (keep procedural — kit lacks a station roof)
  for (let i=-3; i<=3; i++) {
    addProp(`${KIT.urban}/wall-a-column-painted.glb`, { x:i*7, y:0, z:-8, size:7, solid:true, radius:0.8 });
    addProp(`${KIT.urban}/wall-a-column-painted.glb`, { x:i*7, y:0, z: 8, size:7, solid:true, radius:0.8 });
  }
  addBox(0, 8, 0, 30, 0.3, 20, 0x667788);

  // Benches + traffic lights along the platform
  for (let i=-2; i<=2; i++) {
    addProp(`${KIT.urban}/detail-bench.glb`,       { x:i*6,       y:1.0, z:-4.5, size:2.2, rotY: Math.PI });
    addProp(`${KIT.urban}/detail-light-double.glb`,{ x:i*6 + 3,   y:1.0, z:-6,   size:3,   solid:false });
  }
  // Platform grit
  addProp(`${KIT.urban}/detail-dumpster-closed.glb`, { x:-10, y:1.0, z:4.5, size:2.2, solid:true });
  addProp(`${KIT.urban}/pallet.glb`,                 { x: 10, y:1.0, z:4.5, size:1.4, solid:true });

  // Monorail: 3-car bullet train on the overhead beam
  addBox(0, 9, 15, 30, 0.6, 1.2, 0x999999, false);
  const carPieces = ['train-electric-bullet-a','train-electric-bullet-b','train-electric-bullet-c'];
  for (let i=0; i<3; i++) {
    addProp(`${KIT.train}/${carPieces[i]}.glb`,
      { x: (i - 1) * 7, y: 10, z: 15, size: 6.5, solid: false, rotY: Math.PI/2 });
  }
}

function buildUnderground() {
  // --- Dungeon-tunnel look from Kenney "Modular Dungeon Kit" ---
  ambient.intensity = 0.25;
  sun.intensity = 0.35;

  // Tunnel walls — repeated corridor segments along X on each side of the strip
  for (let i=-5; i<=5; i++) {
    addProp(`${KIT.dungeon}/corridor.glb`, { x:i*5, y:0, z:-5.5, size:5, solid:true, rotY: 0 });
    addProp(`${KIT.dungeon}/corridor.glb`, { x:i*5, y:0, z: 5.5, size:5, solid:true, rotY: Math.PI });
  }
  // End-caps give the tunnel a bounded, dungeon-y feel
  addProp(`${KIT.dungeon}/gate-metal-bars.glb`, { x:-28, y:0, z:0, size:5, solid:true, rotY: Math.PI/2 });
  addProp(`${KIT.dungeon}/gate-metal-bars.glb`, { x: 28, y:0, z:0, size:5, solid:true, rotY: Math.PI/2 });
  // A couple of large rooms in the backdrop to break the repetition
  addProp(`${KIT.dungeon}/room-large.glb`, { x:-15, y:0, z:-12, size:9, solid:false });
  addProp(`${KIT.dungeon}/room-wide.glb`,  { x: 15, y:0, z:-12, size:9, solid:false });

  // Procedural ceiling + rails (dungeon kit has no train-track pieces)
  addBox(0, 6.5, 0, 50, 0.5, 9, 0x1a1a18);
  for (let i=-24; i<=24; i++) addBox(i, 0.1, 0, 1, 0.1, 0.15, 0x555, false);
  for (const z of [-0.9, 0.9]) addBox(0, 0.2, z, 50, 0.08, 0.1, 0x888, false);

  // Point lights for atmosphere
  for (let i=-4; i<=4; i++) {
    const lamp = new THREE.PointLight(0xffcc66, 1.0, 10);
    lamp.position.set(i*5, 5, 0);
    scene.add(lamp); world.decor.push(lamp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2,8,6), new THREE.MeshBasicMaterial({ color:0xffcc66 }));
    bulb.position.copy(lamp.position);
    scene.add(bulb); world.decor.push(bulb);
  }
}

function buildDimension() {
  // --- Dimensional / space scene from Kenney "Modular Space Kit" ---
  ambient.intensity = 0.7;
  sun.intensity = 0.9;
  world.ground.material.color.setHex(0x6ad4a0);

  // Floating sci-fi platforms at varied heights (the "islands")
  const platformVariants = ['template-floor-layer-raised','template-floor-big','template-floor-layer','template-floor-detail'];
  for (let i=0; i<14; i++) {
    const which = platformVariants[i % platformVariants.length];
    addProp(`${KIT.space}/${which}.glb`, {
      x: (Math.random()-0.5)*44, y: 3 + Math.random()*6, z: (Math.random()-0.5)*36,
      size: 4 + Math.random()*2, solid: false, rotY: Math.random()*Math.PI*2,
    });
  }
  // Walls scattered like broken dimensional fragments
  for (let i=0; i<6; i++) {
    addProp(`${KIT.space}/template-wall-detail-a.glb`,
      { x: (Math.random()-0.5)*40, y: 2 + Math.random()*4, z: -14 - Math.random()*8, size: 4, solid:false, rotY: Math.random()*Math.PI*2 });
  }
  // Laser gates — the "portals"
  for (let i=0; i<4; i++) {
    addProp(`${KIT.space}/gate-lasers.glb`,
      { x: (Math.random()-0.5)*30, y: 0, z: (Math.random()-0.5)*22, size: 4, solid:false, rotY: Math.random()*Math.PI*2 });
  }
  // Cables dangling in from somewhere
  for (let i=0; i<4; i++) {
    addProp(`${KIT.space}/cables.glb`,
      { x:-20 + i*13, y: 7, z: -20, size: 3, solid:false });
  }

  // Candy clouds (keep procedural — dreamy backdrop)
  for (let i=0;i<30;i++){
    const c = new THREE.Mesh(new THREE.SphereGeometry(1+Math.random()*2, 10, 8), new THREE.MeshStandardMaterial({ color:0xffffff, roughness:1 }));
    c.position.set((Math.random()-0.5)*60, 2+Math.random()*18, (Math.random()-0.5)*60);
    scene.add(c); world.decor.push(c);
  }
}

function buildBase() {
  // --- Military forward operating base from Kenney "Survival Kit" ---
  // Kenney has no bunker/radar — those stay procedural.

  // Fortified fence perimeter (back + sides)
  for (let i=-5; i<=5; i++) {
    addProp(`${KIT.survival}/fence-fortified.glb`,
      { x:i*4, y:0, z:-14, size:4, solid:true });
  }
  for (const z of [-10, -4, 2]) {
    addProp(`${KIT.survival}/fence-fortified.glb`,
      { x:-20, y:0, z, size:4, solid:true, rotY: Math.PI/2 });
    addProp(`${KIT.survival}/fence-fortified.glb`,
      { x: 20, y:0, z, size:4, solid:true, rotY: Math.PI/2 });
  }
  // Command tent + canvas lean-to
  addProp(`${KIT.survival}/tent.glb`,         { x:-6, y:0, z:-11, size:4.5, solid:true });
  addProp(`${KIT.survival}/tent-canvas.glb`,  { x: 6, y:0, z:-11, size:4.5, solid:true });

  // Supply crates + barrels (foreground cover you can hide behind)
  const crates = ['box-large','box','box-large','box-open','box'];
  for (let i=0; i<crates.length; i++) {
    const x = -8 + i*4;
    addProp(`${KIT.survival}/${crates[i]}.glb`, { x, y:0, z:-5, size:1.6, solid:true });
  }
  for (let i=0; i<4; i++) {
    addProp(`${KIT.survival}/barrel.glb`,
      { x:-14 + i*10, y:0, z:3, size:1.4, solid:true, radius:0.6 });
  }
  // A couple of campfires for atmosphere
  addProp(`${KIT.survival}/campfire-pit.glb`,     { x:-10, y:0, z: 0, size:1.6, solid:false });
  addProp(`${KIT.survival}/campfire-stand.glb`,   { x: 10, y:0, z: 0, size:1.8, solid:false });

  // Radar dish towers (procedural — kit lacks these)
  for (const px of [-14, 14]) {
    addCyl(px, 4, -15, 0.5, 0.6, 8, 0x4a4a3a);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(2, 0.1, 0.4, 16, 1, true), makeMat(0xaaaaaa));
    dish.position.set(px, 8.5, -15);
    dish.rotation.x = Math.PI/3;
    dish.castShadow = true;
    scene.add(dish); world.decor.push(dish);
  }
}

function buildSchool() {
  // --- School (學校) — classroom furniture from Kenney "Furniture Kit" ---
  // Building shell + playground stay procedural (no outdoor pieces in the kit).
  world.ground.material.color.setHex(0x7acf6a);

  // Main school building (3 stories, procedural)
  for (let s=0; s<3; s++) {
    addBox(0, 2+s*4, -14, 24, 4, 8, s%2===0 ? 0xf0d8a0 : 0xe8c988);
    for (let w=-5; w<=5; w++) {
      if (w===0) continue;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 0.2), makeMat(0x66a8e0));
      win.position.set(w*2, 2+s*4, -10);
      scene.add(win); world.decor.push(win);
    }
  }
  addBox(0, 14.2, -14, 25, 0.4, 9, 0x8a5a3a);                        // roof
  addBox(0, 1.8, -10, 2.5, 3.6, 0.2, 0x5a3a1a, false);                // door
  addBox(0, 15.3, -14, 6, 1.5, 0.3, 0xffffff, false);                 // sign
  addCyl(-10, 7, -8, 0.1, 0.1, 14, 0xcccccc);                         // flagpole
  const flag = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 0.05), makeMat(0xd14343));
  flag.position.set(-9, 13, -8);
  scene.add(flag); world.decor.push(flag);

  // Classroom rows out on the field — desk + chair pairs from Furniture Kit
  for (let r=0; r<2; r++) {
    for (let c=0; c<4; c++) {
      const x = -9 + c*5;
      const z = 10 + r*4;
      addProp(`${KIT.furniture}/desk.glb`,      { x,       y:0, z,         size:2.2, solid:true });
      addProp(`${KIT.furniture}/chairDesk.glb`, { x,       y:0, z: z+1.4,  size:1.4, solid:false, rotY: Math.PI });
    }
  }
  // A row of bookcases flanking the entrance
  for (let i=0; i<3; i++) {
    addProp(`${KIT.furniture}/bookcaseClosed.glb`, { x:-6 + i*3, y:0, z:-6, size:2.4, solid:true });
  }
  // Computer corner (for a lab feel)
  addProp(`${KIT.furniture}/desk.glb`,           { x:14, y:0, z:4, size:2.4, solid:true });
  addProp(`${KIT.furniture}/computerScreen.glb`, { x:14, y:1.0, z:4, size:1.0, solid:false });
  addProp(`${KIT.furniture}/computerKeyboard.glb`,{ x:14, y:1.0, z:4.6, size:0.8, solid:false });
  addProp(`${KIT.furniture}/chairModernCushion.glb`, { x:14, y:0, z:5.6, size:1.4, solid:false, rotY: Math.PI });

  // Playground: swings + slide (procedural)
  addCyl(10, 1.5, -3, 0.1, 0.1, 3, 0x8a4a2a);
  addCyl(14, 1.5, -3, 0.1, 0.1, 3, 0x8a4a2a);
  addBox(12, 3, -3, 5, 0.2, 0.2, 0x8a4a2a, false);
  for (const sx of [11, 13]) {
    addBox(sx, 1, -3, 0.6, 0.1, 0.4, 0x3a2a1a, false);
    addBox(sx, 2, -3, 0.05, 2, 0.05, 0x222, false);
  }
  // Trees around the yard
  for (let i=0; i<6; i++) {
    const x = (Math.random()-0.5)*40;
    const z = -2 + Math.random()*4;
    addCyl(x, 1.5, z, 0.3, 0.4, 3, 0x6a4a2a);
    const leaves = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 10), makeMat(0x2e8f3a));
    leaves.position.set(x, 4, z);
    leaves.castShadow = true;
    scene.add(leaves); world.decor.push(leaves);
  }
}

// ========================================================================
// World state
// ========================================================================
const world = {
  obstacles: [],
  decor: [],
  ground: null,
  enemies: [],
  projectiles: [],
  fx: [],
};

// ========================================================================
// Player & Enemy
// ========================================================================
const player = {
  obj: null,
  pos: new THREE.Vector3(0,0,0),
  vel: new THREE.Vector3(),
  yaw: 0,
  hp: 100, maxHp: 100,
  en: 100, maxEn: 100,
  sp: 0, maxSp: 100,
  grounded: true,
  attackTimer: 0,
  attacking: null,
  invuln: 0,
  anim: 0,
  stepIdx: 0,     // last emitted step index (for dust puffs)
  moveDir: 0,     // -1/0/+1 — last horizontal movement sign for lean
};

function spawnEnemy(x,z, strength=1) {
  const def = { color:0x993333, bodyColor:0x6a1a1a, size:1.0, isBear:false, id:'enemy', hp:60*strength, atk:1 };
  const obj = buildEnemyMesh();
  obj.position.set(x, 0, z);
  scene.add(obj);
  const e = {
    obj, pos: obj.position, hp: 60*strength, maxHp: 60*strength, atk:1*strength, speed:0.04*strength,
    hitTimer:0, dead:false, anim:0, stepIdx:-1,
  };
  world.enemies.push(e);
  return e;
}

function buildEnemyMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.4, 0.5), makeMat(0x6a2a2a));
  body.position.y = 1.0; body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.6), makeMat(0x8a3a3a));
  head.position.y = 2.0; head.castShadow = true;
  g.add(head);
  // Angry eyes
  for (const dx of [-0.15, 0.15]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color:0xff2200 }));
    eye.position.set(dx, 2.05, 0.31);
    g.add(eye);
  }
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.6, 4, 8), makeMat(0x6a2a2a));
  armL.position.set(-0.55, 1.1, 0); armL.castShadow = true;
  g.add(armL);
  const armR = armL.clone(); armR.position.x = 0.55; g.add(armR);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 8), makeMat(0x3a1a1a));
  legL.position.set(-0.22, 0.3, 0); legL.castShadow = true;
  g.add(legL);
  const legR = legL.clone(); legR.position.x = 0.22; g.add(legR);
  g.userData.parts = { body, head, armL, armR, legL, legR };
  return g;
}

// ========================================================================
// Scene switching
// ========================================================================
function switchScene(sceneDef) {
  state.scene = sceneDef;
  document.getElementById('scene-label').textContent = sceneDef.name + ' / ' + sceneDef.en;
  clearScene();
  // reset lighting defaults
  ambient.intensity = 0.55;
  sun.intensity = 0.95;
  buildGroundAndSky(sceneDef);
  switch (sceneDef.id) {
    case 'airport':    buildAirport(); break;
    case 'subway':     buildSubway(); break;
    case 'underground':buildUnderground(); break;
    case 'dimension':  buildDimension(); break;
    case 'base':       buildBase(); break;
    case 'school':     buildSchool(); break;
  }
  // Add player and enemies — spawn on center of the strip, facing right
  scene.add(player.obj);
  player.pos.set(0, 0, 0);
  player.obj.position.copy(player.pos);
  player.yaw = Math.PI/2;  // facing +X (right) — LF2 convention
  camLerp.x = 0; camLerp.z = 0;

  // Clear old enemies
  world.enemies.forEach(e => scene.remove(e.obj));
  world.enemies.length = 0;

  const difficulty = state.difficulty==='easy' ? 0.7 : state.difficulty==='difficult' ? 1.4 : 1.0;
  const nEnemies = state.difficulty==='easy' ? 3 : state.difficulty==='difficult' ? 7 : 5;
  // Spawn across the 2.5D strip — spread along X, tight Z, left+right of player
  for (let i=0;i<nEnemies;i++){
    const side = (i % 2 === 0) ? 1 : -1;
    const xOff = side * (8 + Math.random()*18);
    const zOff = (Math.random() - 0.5) * 10;
    spawnEnemy(player.pos.x + xOff, zOff, difficulty);
  }
  showToast(sceneDef.name);
}

// ========================================================================
// Input
// ========================================================================
const keys = {};
const prevKeys = {};
window.addEventListener('keydown', e => { keys[e.code] = true; });
window.addEventListener('keyup', e => { keys[e.code] = false; });

// 2.5D side-scrolling camera (Little Fighter 2 style).
// Camera stays on the +Z side looking in -Z. It follows player X and smoothly
// trails Z so deep/shallow Z movement reads as "walking into/out of the screen".
const CAM_HEIGHT = 6.0;      // Y above the ground
const CAM_DEPTH  = 14.0;     // Z distance from the action plane (positive side)
const CAM_PITCH  = 0.22;     // small downward tilt (radians)
const camLerp = { x: 0, z: 0 }; // smoothed follow

// Combo buffer
const comboBuf = []; // {id, t}
const COMBO_TIME = 1.1; // seconds
function pushCombo(id) {
  const now = performance.now()/1000;
  // flush expired
  while (comboBuf.length && now - comboBuf[0].t > COMBO_TIME) comboBuf.shift();
  comboBuf.push({ id, t: now });
  // keep last 6
  if (comboBuf.length > 6) comboBuf.shift();
  // Check specials
  const seq = comboBuf.map(c=>c.id);
  if (seqEndsWith(seq, SPECIAL_COMBO)) {
    performSpecial('ultimate');
    comboBuf.length = 0;
  } else {
    for (const chain of SHORT_SPECIALS) {
      if (seqEndsWith(seq, chain)) {
        performSpecial(chain.join('-'));
        comboBuf.length = 0;
        break;
      }
    }
  }
  document.getElementById('combo-text').textContent = seq.join(' > ') || '—';
}
function seqEndsWith(a, b) {
  if (a.length < b.length) return false;
  for (let i=0;i<b.length;i++){
    if (a[a.length - b.length + i] !== b[i]) return false;
  }
  return true;
}

// ========================================================================
// Combat
// ========================================================================
function doMove(move) {
  if (player.hp <= 0) return;
  if (player.attackTimer > 0 && move.kind !== 'jump') return;
  if (player.en < move.en_cost) {
    showToast('EN 不足!');
    return;
  }
  player.en -= move.en_cost;
  player.sp = Math.min(player.maxSp, player.sp + move.en_cost*0.5);
  pushCombo(move.id);

  if (move.kind === 'jump') {
    if (player.grounded) {
      player.vel.y = 10;
      player.grounded = false;
    } else {
      // Air jump — second jump
      player.vel.y = 9;
    }
    return;
  }

  player.attackTimer = move.kind === 'ranged' ? 0.35 : move.kind === 'aoe' ? 0.5 : 0.3;
  player.attacking = move;

  if (move.kind === 'ranged') {
    fireProjectile(move);
  } else if (move.kind === 'aoe') {
    aoeAttack(move);
  } else {
    meleeAttack(move);
  }
}

function fireProjectile(move) {
  const dir = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
  const start = player.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
  const geom = move.id === 'F' ? new THREE.CylinderGeometry(0.15, 0.15, 1.0, 8) : new THREE.SphereGeometry(0.35, 10, 8);
  const mat = new THREE.MeshBasicMaterial({ color: move.id === 'F' ? 0xff5555 : 0xffaa33 });
  const m = new THREE.Mesh(geom, mat);
  m.position.copy(start);
  if (move.id === 'F') m.rotation.z = Math.PI/2;
  scene.add(m);
  world.projectiles.push({
    mesh: m, dir, speed: move.id==='F'? 50 : 25, dmg: move.dmg * state.char.atk, life: 2.0,
  });
}

function meleeAttack(move) {
  const dir = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
  // Hit check within range in front
  world.enemies.forEach(e => {
    if (e.dead) return;
    const dp = e.pos.clone().sub(player.pos);
    dp.y = 0;
    const dist = dp.length();
    if (dist > move.range) return;
    dp.normalize();
    if (dp.dot(dir) < 0.3) return;
    hitEnemy(e, move.dmg * state.char.atk, dir);
  });
  // Attack animation hint
  const parts = player.obj.userData.parts;
  if (parts && parts.armR) {
    parts.armR.rotation.x = -1.5;
    setTimeout(() => parts.armR.rotation.x = 0, 180);
  }
}
function aoeAttack(move) {
  // Shockwave around player
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 24), new THREE.MeshBasicMaterial({ color:0xffcf6e, side:THREE.DoubleSide, transparent:true, opacity:1 }));
  ring.rotation.x = -Math.PI/2;
  ring.position.copy(player.pos);
  ring.position.y = 0.05;
  scene.add(ring);
  world.fx.push({ mesh: ring, type:'shockwave', life:0.5, maxLife:0.5, range: move.range });

  world.enemies.forEach(e => {
    if (e.dead) return;
    const d = e.pos.distanceTo(player.pos);
    if (d <= move.range) {
      const dir = e.pos.clone().sub(player.pos).normalize();
      hitEnemy(e, move.dmg * state.char.atk, dir);
    }
  });
}

function hitEnemy(e, dmg, dir) {
  e.hp -= dmg;
  e.hitTimer = 0.2;
  e.pos.add(dir.clone().multiplyScalar(0.6));
  showDamage(e.pos, Math.round(dmg));
  if (e.hp <= 0) {
    e.dead = true;
    scene.remove(e.obj);
    player.sp = Math.min(player.maxSp, player.sp + 10);
    // Respawn after a while — enter from off-screen left or right along the strip
    setTimeout(() => {
      if (!state.started) return;
      const difficulty = state.difficulty==='easy' ? 0.7 : state.difficulty==='difficult' ? 1.4 : 1.0;
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = player.pos.x + side * (18 + Math.random()*8);
      const z = (Math.random() - 0.5) * 10;
      spawnEnemy(Math.max(-40, Math.min(40, x)), z, difficulty);
    }, 3000);
  }
}

function performSpecial(name) {
  if (player.sp < 100 && name === 'ultimate') { showToast('SP不足'); return; }
  if (name === 'ultimate') player.sp = 0;
  showToast('✦ 抱招! ✦ ' + name);
  // Blast outward hits all
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 32), new THREE.MeshBasicMaterial({ color:0xffee55, side:THREE.DoubleSide, transparent:true, opacity:1 }));
  shock.rotation.x = -Math.PI/2;
  shock.position.copy(player.pos);
  shock.position.y = 0.05;
  scene.add(shock);
  const multiplier = name==='ultimate' ? 2.5 : 1.3;
  world.fx.push({ mesh: shock, type:'shockwave', life:0.8, maxLife:0.8, range: name==='ultimate'? 12 : 6 });
  world.enemies.forEach(e => {
    if (e.dead) return;
    const d = e.pos.distanceTo(player.pos);
    const maxR = name==='ultimate' ? 20 : 8;
    if (d <= maxR) {
      const dir = e.pos.clone().sub(player.pos).normalize();
      hitEnemy(e, 40*multiplier*state.char.atk, dir);
    }
  });
}

function damagePlayer(amt) {
  if (player.invuln > 0) return;
  player.hp -= amt;
  player.invuln = 0.5;
  if (player.hp <= 0) {
    player.hp = 0;
    showToast('KO — Press F5 to retry');
  }
}

// ========================================================================
// FX helpers
// ========================================================================
function spawnDust(x, z, side=0) {
  // Little puff behind the foot plant — four small sprites so it reads as a cloud.
  for (let i = 0; i < 3; i++) {
    const g = new THREE.SphereGeometry(0.12 + Math.random()*0.05, 6, 5);
    const m = new THREE.MeshBasicMaterial({ color: 0xd8cfc0, transparent: true, opacity: 0.55 });
    const p = new THREE.Mesh(g, m);
    p.position.set(x + side*0.2 + (Math.random()-0.5)*0.2, 0.1, z + (Math.random()-0.5)*0.2);
    scene.add(p);
    world.fx.push({
      mesh: p, type: 'dust', life: 0.45, maxLife: 0.45,
      vx: (Math.random()-0.5)*1.2, vy: 1.0 + Math.random()*0.6, vz: (Math.random()-0.5)*0.8,
    });
  }
}

function showDamage(pos, n) {
  const el = document.createElement('div');
  el.textContent = '-'+n;
  el.style.cssText = 'position:fixed; z-index:7; font-weight:900; font-size:22px; color:#ffdd55; text-shadow:2px 2px 0 #000; pointer-events:none; transition: all .6s;';
  const screen = toScreen(pos.clone().add(new THREE.Vector3(0,2,0)));
  el.style.left = screen.x + 'px';
  el.style.top = screen.y + 'px';
  document.body.appendChild(el);
  requestAnimationFrame(() => {
    el.style.top = (screen.y - 50) + 'px';
    el.style.opacity = '0';
  });
  setTimeout(() => el.remove(), 650);
}

function toScreen(pos3) {
  const v = pos3.clone().project(camera);
  return { x: (v.x*0.5 + 0.5)*window.innerWidth, y: (-v.y*0.5 + 0.5)*window.innerHeight };
}

const toastEl = document.getElementById('toast');
let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastTimer = 1.6;
}

// ========================================================================
// Main loop
// ========================================================================
const clock = new THREE.Clock();
function update() {
  const dt = Math.min(0.05, clock.getDelta());
  if (!state.started) { renderer.render(scene, camera); requestAnimationFrame(update); return; }

  // Toast
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.classList.remove('show');
  }

  // --- Input: moves (edge-detected)
  for (const code in MOVES) {
    const now = !!keys[code];
    const was = !!prevKeys[code];
    if (now && !was) {
      // record directional modifier → combo = Right if moving forward in facing dir recently
      doMove(MOVES[code]);
    }
  }
  // detect directional press "→" (arrow right or D) prior to attack
  const rightNow = !!(keys.ArrowRight || keys.KeyD);
  const rightWas = !!(prevKeys.ArrowRight || prevKeys.KeyD);
  if (rightNow && !rightWas) pushCombo('Right');

  // --- Movement (2.5D LF2-style: axis-aligned, camera-independent)
  //   Left/Right (A/D or arrows) → world X
  //   Up/Down   (W/S or arrows) → world Z (depth; up = into screen = -Z)
  const speed = state.char.speed * 6;
  const move = new THREE.Vector3();
  if (keys.KeyA || keys.ArrowLeft)  move.x -= 1;
  if (keys.KeyD || keys.ArrowRight) move.x += 1;
  if (keys.KeyW || keys.ArrowUp)    move.z -= 1;
  if (keys.KeyS || keys.ArrowDown)  move.z += 1;

  const walking = move.lengthSq() > 0 && player.attackTimer <= 0;
  if (walking) {
    move.normalize().multiplyScalar(speed * dt);
    const next = player.pos.clone().add(move);
    if (!collides(next)) {
      player.pos.copy(next);
    } else {
      const nx = player.pos.clone(); nx.x += move.x;
      if (!collides(nx)) player.pos.copy(nx);
      const nz = player.pos.clone(); nz.z += move.z;
      if (!collides(nz)) player.pos.copy(nz);
    }
    // Face left/right smoothly (LF2 convention: sprite faces last horizontal input)
    if (Math.abs(move.x) > 0.01) {
      const targetYaw = move.x > 0 ? Math.PI/2 : -Math.PI/2;
      let dy = targetYaw - player.yaw;
      while (dy >  Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      player.yaw += dy * Math.min(1, dt * 14);
      player.moveDir = Math.sign(move.x);
    }
    player.anim += dt * 9;
  } else {
    player.anim *= 0.9;
    player.moveDir *= 0.85;
    // Idle: ease the character to face the camera (model's local +Z is its face).
    if (move.lengthSq() === 0 && player.attackTimer <= 0) {
      let dy = -player.yaw;
      while (dy >  Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      player.yaw += dy * Math.min(1, dt * 8);
    }
  }

  // Gravity + jump
  if (!player.grounded) {
    player.vel.y -= 25 * dt;
    player.pos.y += player.vel.y * dt;
    if (player.pos.y <= 0) {
      player.pos.y = 0;
      player.vel.y = 0;
      player.grounded = true;
    }
  }

  // Clamp to the 2.5D arena strip (wide X, shallow Z — LF2 playfield)
  player.pos.x = Math.max(-45, Math.min(45, player.pos.x));
  player.pos.z = Math.max(-6, Math.min(6, player.pos.z));

  player.obj.position.copy(player.pos);
  player.obj.rotation.y = player.yaw;

  // Walk anim — procedural placeholder parts (also drives GLB fallback)
  const parts = player.obj.userData.parts;
  if (parts) {
    const t = player.anim;
    parts.legL.rotation.x = Math.sin(t) * 0.6;
    parts.legR.rotation.x = -Math.sin(t) * 0.6;
    parts.armL.rotation.x = -Math.sin(t) * 0.4;
    if (player.attackTimer <= 0) parts.armR.rotation.x = Math.sin(t) * 0.4;
  }
  // Loaded Hunyuan3D GLB has no rig — fake a hop/waddle walk cycle on the
  // whole mesh so movement reads clearly: step hop + side waddle + forward
  // lean into motion + brief squash on each foot plant + dust puffs.
  const loaded = player.obj.userData.loaded;
  if (loaded) {
    const t = player.anim;
    // Walking intensity (0..1), fades a few frames after keys release so the
    // decay in player.anim lets the sin wave settle rather than snap.
    const walkW = walking ? 1 : Math.min(1, player.anim * 0.6);
    const hop = Math.abs(Math.sin(t)) * 0.32 * walkW;
    loaded.position.y = hop;
    // Side-to-side waddle — doubled frequency so both feet-plants rock
    loaded.rotation.z = Math.sin(t * 2) * 0.11 * walkW;
    // Lean: forward during attack, into direction of travel while walking
    let targetLeanX = 0, targetLeanZ = loaded.rotation.z;
    if (player.attackTimer > 0) targetLeanX = -0.35;
    else if (walking) targetLeanX = -0.14 * walkW;
    loaded.rotation.x = loaded.rotation.x * 0.78 + targetLeanX * 0.22;
    // Squash on landing: brief Y-scale compression at each foot plant.
    const base = loaded.userData.baseScale || 1;
    const landing = Math.max(0, -Math.cos(t * 2));   // peaks when sin(t)==0 → foot plant
    const sy = 1 - landing * 0.09 * walkW;
    const sxz = 1 + landing * 0.045 * walkW;         // slight widening to sell squash
    loaded.scale.set(base * sxz, base * sy, base * sxz);
    // Step-synced dust puffs — spawn once per half-cycle at foot plant
    if (walking && player.grounded) {
      const idx = Math.floor(t / Math.PI);
      if (idx !== player.stepIdx) {
        player.stepIdx = idx;
        const side = (idx % 2 === 0) ? 1 : -1;
        spawnDust(player.pos.x - player.moveDir * 0.25, player.pos.z, side * 0.5);
      }
    }
  }

  // Attack cooldown
  if (player.attackTimer > 0) {
    player.attackTimer -= dt;
    if (player.attackTimer <= 0) player.attacking = null;
  }
  if (player.invuln > 0) player.invuln -= dt;

  // Regen EN
  player.en = Math.min(player.maxEn, player.en + dt*12);

  // --- Enemies AI
  world.enemies.forEach(e => {
    if (e.dead) return;
    const to = player.pos.clone().sub(e.pos);
    to.y = 0;
    const d = to.length();
    const chasing = d > 1.2;
    if (chasing) {
      to.normalize().multiplyScalar(e.speed * dt * 60);
      const next = e.pos.clone().add(to);
      if (!collides(next, 0.6)) e.pos.copy(next);
    } else {
      // Attack
      if (!e.atkTimer || e.atkTimer <= 0) {
        damagePlayer(6 * e.atk);
        e.atkTimer = 1.1;
        // Lunge animation
        const ep = e.obj.userData.parts;
        if (ep && ep.armR) {
          ep.armR.rotation.x = -1.6;
          setTimeout(() => { if (ep.armR) ep.armR.rotation.x = 0; }, 180);
        }
      }
    }
    if (e.atkTimer) e.atkTimer -= dt;
    if (e.hitTimer > 0) e.hitTimer -= dt;

    e.obj.position.copy(e.pos);
    e.obj.lookAt(player.pos.x, e.pos.y, player.pos.z);
    if (chasing) e.anim += dt * 7;
    else e.anim *= 0.9;
    const walkW = chasing ? 1 : Math.min(1, e.anim * 0.5);
    const ep = e.obj.userData.parts;
    if (ep) {
      ep.legL.rotation.x = Math.sin(e.anim) * 0.55 * walkW;
      ep.legR.rotation.x = -Math.sin(e.anim) * 0.55 * walkW;
      ep.armL.rotation.x = -Math.sin(e.anim) * 0.35 * walkW;
      // Preserve the attack lunge pose for the ~200ms after an attack fires
      if (!e.atkTimer || e.atkTimer < 0.9) {
        ep.armR.rotation.x = Math.sin(e.anim) * 0.35 * walkW;
      }
    }
    // Hop + body sway so even procedural enemies read as "running"
    e.obj.position.y = e.pos.y + Math.abs(Math.sin(e.anim)) * 0.14 * walkW;
    e.obj.rotation.z = Math.sin(e.anim * 2) * 0.08 * walkW;
    // Step dust (lighter — enemies are smaller presence)
    if (chasing) {
      const idx = Math.floor(e.anim / Math.PI);
      if (idx !== e.stepIdx) {
        e.stepIdx = idx;
        if (Math.random() < 0.6) spawnDust(e.pos.x, e.pos.z, 0);
      }
    }
    // Flash red on hit
    if (ep) ep.body.material.color.setHex(e.hitTimer > 0 ? 0xff5555 : 0x6a2a2a);
  });

  // --- Projectiles
  for (let i = world.projectiles.length-1; i >= 0; i--) {
    const p = world.projectiles[i];
    p.mesh.position.add(p.dir.clone().multiplyScalar(p.speed * dt));
    p.life -= dt;
    let hit = false;
    world.enemies.forEach(e => {
      if (e.dead || hit) return;
      if (p.mesh.position.distanceTo(e.pos.clone().add(new THREE.Vector3(0,1,0))) < 1.0) {
        hitEnemy(e, p.dmg, p.dir);
        hit = true;
      }
    });
    if (hit || p.life <= 0) {
      scene.remove(p.mesh);
      world.projectiles.splice(i,1);
    }
  }

  // --- FX
  for (let i = world.fx.length-1; i >= 0; i--) {
    const f = world.fx[i];
    f.life -= dt;
    if (f.type === 'shockwave') {
      const t = 1 - f.life/f.maxLife;
      f.mesh.scale.setScalar(1 + t * f.range * 3);
      f.mesh.material.opacity = 1 - t;
    } else if (f.type === 'dust') {
      f.mesh.position.x += f.vx * dt;
      f.mesh.position.y += f.vy * dt;
      f.mesh.position.z += f.vz * dt;
      f.vy -= 2.5 * dt;  // light gravity
      const t = 1 - f.life/f.maxLife;
      f.mesh.scale.setScalar(1 + t * 1.6);
      f.mesh.material.opacity = 0.55 * (1 - t);
    }
    if (f.life <= 0) {
      scene.remove(f.mesh);
      world.fx.splice(i,1);
    }
  }

  // --- Camera (fixed side view, LF2 2.5D)
  // Smoothly follow player.x and player.z; camera stays on +Z side looking in -Z.
  camLerp.x += (player.pos.x - camLerp.x) * Math.min(1, dt * 6);
  camLerp.z += (player.pos.z - camLerp.z) * Math.min(1, dt * 6);
  camera.position.set(camLerp.x, CAM_HEIGHT, camLerp.z + CAM_DEPTH);
  // Look slightly down toward chest height of the followed point
  const look = new THREE.Vector3(camLerp.x, 2.0, camLerp.z);
  camera.lookAt(look);
  // Apply a tiny extra pitch so distant Z-depth reads clearly
  camera.rotateX(-CAM_PITCH * 0.0);

  // --- HUD update
  document.querySelector('.meter.hp .fill').style.width = (player.hp/player.maxHp*100) + '%';
  document.querySelector('.meter.en .fill').style.width = (player.en/player.maxEn*100) + '%';
  document.querySelector('.meter.sp .fill').style.width = (player.sp/player.maxSp*100) + '%';

  // Save prev keys
  for (const k in keys) prevKeys[k] = keys[k];

  renderer.render(scene, camera);
  requestAnimationFrame(update);
}

function collides(pos, radius=0.5) {
  for (const o of world.obstacles) {
    if (o.isCyl) {
      const dx = pos.x - o.center.x;
      const dz = pos.z - o.center.z;
      if (dx*dx + dz*dz < (o.radius+radius)*(o.radius+radius)) return true;
    } else {
      if (pos.x > o.min.x - radius && pos.x < o.max.x + radius &&
          pos.z > o.min.z - radius && pos.z < o.max.z + radius) return true;
    }
  }
  return false;
}

// ========================================================================
// Boot
// ========================================================================
function startGame() {
  // Build player
  player.obj = buildCharacter(state.char);
  player.maxHp = state.char.hp;
  player.hp = state.char.hp;
  document.getElementById('char-label').textContent = state.char.name + ' / ' + state.char.desc;
  state.started = true;
  switchScene(state.scene);
}

update();
