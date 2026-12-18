import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const BRAIN_URL = 'https://cdn.mint.gg/owned-artifacts/3d9baedfa0048146c5822d10afe9e1b92935e15fc7d230970c889ad32eab848c';
const ROBOT_URL = 'https://cdn.mint.gg/owned-artifacts/b4ab9f4643bda78af34c9c62b9328febdd12e7d24cbd20bfb492ee39d5704929';

const canvas = document.getElementById('world');
const app = document.getElementById('app');
const loadingScreen = document.getElementById('loadingScreen');
const loadingStatus = document.getElementById('loadingStatus');
const loadingPercent = document.getElementById('loadingPercent');
const loadingBar = document.getElementById('loadingBar');
const transitionScreen = document.getElementById('transitionScreen');
const toast = document.getElementById('toast');
const detailUI = document.getElementById('detailUI');
const heroCopy = document.getElementById('heroCopy');
const humanLabel = document.getElementById('humanLabel');
const aiLabel = document.getElementById('aiLabel');
const centerCaption = document.getElementById('centerCaption');
const sceneFooter = document.getElementById('sceneFooter');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x070a12, 0.018);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.25, 8.8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 4.4;
controls.maxDistance = 12;
controls.maxPolarAngle = Math.PI * 0.78;
controls.minPolarAngle = Math.PI * 0.22;
controls.target.set(0, 0.1, 0);
controls.autoRotate = false;

scene.add(new THREE.HemisphereLight(0xb9d8ed, 0x111728, 1.15));
const keyLight = new THREE.DirectionalLight(0xf4eee7, 2.2);
keyLight.position.set(-3.5, 6, 6);
keyLight.castShadow = true;
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x3bcde5, 32, 12, 2);
rimLight.position.set(4, 2.3, 1.3);
scene.add(rimLight);
const warmLight = new THREE.PointLight(0xe98e9c, 28, 12, 2);
warmLight.position.set(-4, 1.3, 1.8);
scene.add(warmLight);
const lowerLight = new THREE.PointLight(0x43628e, 22, 14, 2);
lowerLight.position.set(0, -3, 2);
scene.add(lowerLight);

const mainStage = new THREE.Group();
const detailStage = new THREE.Group();
scene.add(mainStage, detailStage);
detailStage.visible = false;

const clock = new THREE.Clock();
const loader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/libs/draco/');
loader.setDRACOLoader(dracoLoader);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const selectable = [];
const animated = [];
let cameraTween = null;
let currentExperience = null;
let currentTab = null;
let readyCount = 0;
let pulseCurves = [];
let aiPulseCurves = [];
let toastTimer = null;

const material = (color, roughness = 0.5, metalness = 0.1, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity });

function makeGlow(color, opacity = 0.18) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  mesh.scale.setScalar(1);
  return mesh;
}

function makePlatform(x, accent) {
  const group = new THREE.Group();
  group.position.set(x, -1.22, 0);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.13, 1.2, 0.12, 96, 1, false),
    new THREE.MeshStandardMaterial({ color: 0x101827, metalness: 0.78, roughness: 0.28 })
  );
  base.position.y = -0.05;
  base.receiveShadow = true;
  group.add(base);

  const top = new THREE.Mesh(
    new THREE.CircleGeometry(1.08, 96),
    new THREE.MeshBasicMaterial({ color: 0x142033, transparent: true, opacity: 0.35 })
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.014;
  group.add(top);

  const ringMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.8 });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.012, 8, 120), ringMat);
  ring1.rotation.x = Math.PI / 2;
  group.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.004, 6, 120), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.24 }));
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.018;
  group.add(ring2);

  const smallRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.003, 5, 120), new THREE.MeshBasicMaterial({ color: 0x9caec2, transparent: true, opacity: 0.22 }));
  smallRing.rotation.x = Math.PI / 2;
  smallRing.position.y = -0.11;
  group.add(smallRing);

  mainStage.add(group);
  return group;
}

const brainAnchor = new THREE.Group();
const robotAnchor = new THREE.Group();
brainAnchor.position.set(-1.7, -0.02, 0);
robotAnchor.position.set(1.72, -0.12, 0);
mainStage.add(brainAnchor, robotAnchor);
selectable.push({ group: brainAnchor, kind: 'human' }, { group: robotAnchor, kind: 'ai' });
makePlatform(-1.7, 0xe9a2a8);
makePlatform(1.72, 0x52dbea);

function addBackdropParticles() {
  const count = 1150;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 23;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 13;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2;
    const c = Math.random() > 0.5 ? new THREE.Color(0x6fdde9) : new THREE.Color(0xe8a1ac);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.018, vertexColors: true, transparent: true, opacity: 0.64, sizeAttenuation: true }));
  mainStage.add(points);
  animated.push((t) => { points.rotation.y = Math.sin(t * 0.06) * 0.035; points.rotation.x = Math.cos(t * 0.04) * 0.015; });
}

function addConnectionArc() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.74, 0.12, -0.2),
    new THREE.Vector3(-0.35, 0.85, -0.6),
    new THREE.Vector3(0.2, 0.92, -0.7),
    new THREE.Vector3(0.78, 0.15, -0.2)
  ]);
  const line = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 100, 0.006, 6, false),
    new THREE.MeshBasicMaterial({ color: 0x94b9d1, transparent: true, opacity: 0.28 })
  );
  mainStage.add(line);
  const markers = [];
  for (let i = 0; i < 5; i++) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x69e4ef : 0xf0a4ad, transparent: true, opacity: 0.9 }));
    mainStage.add(orb);
    markers.push(orb);
  }
  animated.push((t) => markers.forEach((m, i) => m.position.copy(curve.getPointAt((t * 0.045 + i * 0.2) % 1))));
}

addBackdropParticles();
addConnectionArc();
mainStage.add(new THREE.AmbientLight(0xffffff, 0.22));

function centerAndScale(object, targetSize) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxAxis = Math.max(size.x, size.y, size.z) || 1;
  object.scale.setScalar(targetSize / maxAxis);
  object.position.sub(center.multiplyScalar(targetSize / maxAxis));
}

function styleLoadedModel(root, isHuman) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    if (child.material) {
      child.material.side = THREE.DoubleSide;
      if ('roughness' in child.material) child.material.roughness = isHuman ? 0.58 : 0.34;
      if ('metalness' in child.material) child.material.metalness = isHuman ? 0.08 : 0.62;
      child.material.needsUpdate = true;
    }
  });
}

function brainSurfacePoint(side, u, v, lift = 0) {
  const phase = side > 0 ? 0.55 : 2.1;
  const foldA = Math.sin(10.5 * u + 2.7 * Math.sin(4.2 * v) + phase) * Math.cos(7.5 * v);
  const foldB = Math.sin(18.5 * u - 5.2 * v + phase * 1.7) * Math.sin(11.0 * v + 0.6);
  const foldC = Math.sin(4.1 * u + 3.4 * v + phase) * Math.cos(3.2 * u - 1.6 * v);
  const r = 1 + 0.043 * foldA + 0.018 * foldB + 0.025 * foldC + lift;
  return new THREE.Vector3(
    side * (0.105 + 0.455 * Math.cos(v) * Math.cos(u) * r),
    0.565 * Math.sin(v) * r - 0.025 * Math.cos(v),
    0.79 * Math.cos(v) * Math.sin(u) * r
  );
}

function createBrainHemisphere(side, tissueMaterial, grooveMaterial) {
  const uSegments = 96;
  const vSegments = 72;
  const positions = [];
  const indices = [];
  const uMin = -Math.PI * 0.49;
  const uMax = Math.PI * 0.49;
  const vMin = -1.34;
  const vMax = 1.34;

  for (let j = 0; j <= vSegments; j++) {
    const v = vMin + (vMax - vMin) * j / vSegments;
    for (let i = 0; i <= uSegments; i++) {
      const u = uMin + (uMax - uMin) * i / uSegments;
      const p = brainSurfacePoint(side, u, v);
      positions.push(p.x, p.y, p.z);
    }
  }

  for (let j = 0; j < vSegments; j++) {
    for (let i = 0; i < uSegments; i++) {
      const a = j * (uSegments + 1) + i;
      const b = a + 1;
      const c = a + uSegments + 1;
      const d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const hemisphere = new THREE.Mesh(geometry, tissueMaterial);
  hemisphere.castShadow = true;
  hemisphere.receiveShadow = true;

  // Cortical sulci are drawn as fine, curved grooves directly over the folded surface.
  for (let line = 0; line < 13; line++) {
    const baseV = -1.13 + line * 2.26 / 12;
    const points = [];
    for (let sample = 0; sample <= 46; sample++) {
      const t = sample / 46;
      const u = -1.39 + t * 2.78;
      const v = THREE.MathUtils.clamp(
        baseV + 0.115 * Math.sin(u * (3.4 + (line % 4) * 0.45) + line * 1.17) +
        0.045 * Math.sin(u * 10.1 + line * 0.83),
        -1.29, 1.29
      );
      points.push(brainSurfacePoint(side, u, v, 0.009));
    }
    const sulcus = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 64, 0.0075, 6, false),
      grooveMaterial
    );
    hemisphere.add(sulcus);
  }
  return hemisphere;
}

function createFallbackBrain() {
  const group = new THREE.Group();
  const leftTissue = new THREE.MeshPhysicalMaterial({
    color: 0xd895a3, roughness: 0.53, metalness: 0.015,
    clearcoat: 0.28, clearcoatRoughness: 0.38, sheen: 0.24,
    side: THREE.DoubleSide
  });
  const rightTissue = leftTissue.clone();
  rightTissue.color.setHex(0xe5a6ad);
  const grooveMaterial = new THREE.MeshStandardMaterial({
    color: 0x985e75, roughness: 0.84, metalness: 0,
    transparent: true, opacity: 0.36, depthWrite: false
  });

  // Two anatomically split, irregular cortical hemispheres with visible gyri and sulci.
  const left = createBrainHemisphere(-1, leftTissue, grooveMaterial);
  const right = createBrainHemisphere(1, rightTissue, grooveMaterial);
  group.add(left, right);

  // Cerebellum: smaller folded structure tucked beneath the posterior cortex.
  const cerebellum = new THREE.Group();
  cerebellum.position.set(0, -0.43, -0.55);
  const cerebellumCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.37, 48, 36),
    new THREE.MeshPhysicalMaterial({ color: 0xb9768b, roughness: 0.62, clearcoat: 0.18 })
  );
  cerebellumCore.scale.set(1.0, 0.7, 0.8);
  cerebellum.add(cerebellumCore);
  const foliaMat = new THREE.MeshStandardMaterial({ color: 0x8e596f, roughness: 0.82, transparent: true, opacity: 0.46 });
  for (let i = 0; i < 9; i++) {
    const y = -0.2 + i * 0.05;
    const points = [];
    for (let s = 0; s <= 28; s++) {
      const t = s / 28;
      const x = -0.34 + 0.68 * t;
      const z = -0.55 * Math.sqrt(Math.max(0.08, 1 - (x / 0.39) ** 2)) - 0.02 * Math.sin(t * 18 + i);
      points.push(new THREE.Vector3(x, y + 0.025 * Math.sin(t * 12 + i * 0.7), z));
    }
    cerebellum.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 38, 0.0065, 5, false), foliaMat));
  }
  group.add(cerebellum);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.13, 0.62, 24, 1),
    new THREE.MeshStandardMaterial({ color: 0xb77b8e, roughness: 0.58 })
  );
  stem.position.set(0, -0.78, -0.31);
  stem.rotation.x = -0.16;
  group.add(stem);

  // Soft anatomical midline fissure.
  const fissurePoints = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    fissurePoints.push(new THREE.Vector3(0, 0.5 - t * 0.78, 0.66 - t * 0.22));
  }
  group.add(new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fissurePoints), 34, 0.008, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x88576c, roughness: 0.92, transparent: true, opacity: 0.45 })
  ));
  return group;
}

function createFallbackRobot() {
  const group = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({
    color: 0x7dabbc, metalness: 0.72, roughness: 0.24,
    clearcoat: 0.92, clearcoatRoughness: 0.16
  });
  const pearl = new THREE.MeshPhysicalMaterial({
    color: 0xc2e0e7, metalness: 0.42, roughness: 0.2,
    clearcoat: 1, clearcoatRoughness: 0.12
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x102535, metalness: 0.86, roughness: 0.25 });
  const joint = new THREE.MeshStandardMaterial({ color: 0x344c5c, metalness: 0.92, roughness: 0.2 });
  const cyan = new THREE.MeshStandardMaterial({
    color: 0x8ff7ff, metalness: 0.2, roughness: 0.14,
    emissive: 0x16cde5, emissiveIntensity: 1.7
  });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b17c, metalness: 0.86, roughness: 0.22 });

  const add = (geometry, mat, position, rotation = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const makePlate = (points, depth, mat, position, bevel = 0.025) => {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(([x, y]) => shape.lineTo(x, y));
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelSegments: 3,
      bevelSize: bevel, bevelThickness: bevel, curveSegments: 8
    });
    geometry.translate(0, 0, -depth / 2);
    return add(geometry, mat, position);
  };

  // Rounded cranial shell and layered forehead armour.
  const cranium = add(new THREE.SphereGeometry(0.66, 52, 40), shell, [0, 0.43, -0.02]);
  cranium.scale.set(0.82, 1.0, 0.72);
  makePlate(
    [[-0.42, 0.57], [-0.31, 0.82], [0.31, 0.82], [0.42, 0.57], [0.33, 0.17], [0, 0.04], [-0.33, 0.17]],
    0.14, pearl, [0, 0.12, 0.46], 0.045
  );

  // Dark optical visor with two luminous sensor lenses.
  add(new THREE.BoxGeometry(0.66, 0.17, 0.075), dark, [0, 0.56, 0.575]);
  for (const side of [-1, 1]) {
    const eyeHousing = add(new THREE.TorusGeometry(0.092, 0.017, 10, 40), gold, [side * 0.17, 0.56, 0.628], [0, 0, Math.PI / 2]);
    eyeHousing.scale.set(0.88, 1.12, 1);
    add(new THREE.SphereGeometry(0.062, 28, 22), cyan, [side * 0.17, 0.56, 0.622]);
    add(new THREE.SphereGeometry(0.19, 28, 20), joint, [side * 0.49, 0.42, 0.02], [0, 0, Math.PI / 2]);
    add(new THREE.CylinderGeometry(0.19, 0.19, 0.075, 40), shell, [side * 0.52, 0.42, 0.02], [0, 0, Math.PI / 2]);
    add(new THREE.TorusGeometry(0.14, 0.01, 7, 40), cyan, [side * 0.565, 0.42, 0.02], [0, Math.PI / 2, 0]);
  }

  // Lower jaw: a tapered face shield with mechanical vent slots.
  makePlate(
    [[-0.31, 0.22], [-0.24, -0.12], [-0.12, -0.25], [0.12, -0.25], [0.24, -0.12], [0.31, 0.22], [0.18, 0.29], [-0.18, 0.29]],
    0.13, shell, [0, 0.05, 0.48], 0.035
  );
  for (let i = 0; i < 5; i++) {
    add(new THREE.BoxGeometry(0.075, 0.014, 0.014), cyan, [(i - 2) * 0.09, -0.055, 0.56]);
  }
  add(new THREE.TorusGeometry(0.035, 0.009, 7, 24), gold, [0, -0.16, 0.57]);

  // Exposed neck frame, twin pistons, and a compact presentation plinth.
  add(new THREE.CylinderGeometry(0.23, 0.28, 0.23, 32), joint, [0, -0.24, 0.02]);
  for (const side of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.035, 0.045, 0.55, 16), pearl, [side * 0.2, -0.5, 0.05], [0, 0, side * -0.22]);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 12), cyan, [side * 0.27, -0.48, 0.08], [0, 0, side * -0.22]);
    add(new THREE.CylinderGeometry(0.045, 0.055, 0.35, 18), dark, [side * 0.13, -0.51, -0.12], [0, 0, side * 0.12]);
  }
  add(new THREE.CylinderGeometry(0.5, 0.54, 0.12, 72), dark, [0, -0.88, 0]);
  add(new THREE.TorusGeometry(0.49, 0.012, 8, 88), cyan, [0, -0.81, 0], [Math.PI / 2, 0, 0]);
  return group;
}
function loadModel(url, anchor, kind) {
  const human = kind === 'human';
  const fallbackColor = human ? 0xe89aa4 : 0x43d8ed;
  let ready = false;
  let fallback = null;
  let auraAdded = false;

  const ensureFallback = (reason) => {
    if (!anchor.userData.model) {
      fallback = human ? createFallbackBrain() : createFallbackRobot();
      centerAndScale(fallback, human ? 2.3 : 2.95);
      anchor.add(fallback);
      anchor.userData.model = fallback;
      if (!auraAdded) {
        addModelAura(anchor, fallbackColor);
        auraAdded = true;
      }
    }
    if (!ready) {
      ready = true;
      markModelReady(kind, false);
    }
    if (reason) console.warn('Using procedural fallback for', kind, reason);
  };

  // Never leave the whole experience locked behind a stalled external asset request.
  const fallbackTimer = setTimeout(() => {
    ensureFallback('asset request timed out');
  }, 9000);

  loader.load(url, (gltf) => {
    clearTimeout(fallbackTimer);
    const model = gltf.scene;
    styleLoadedModel(model, human);
    centerAndScale(model, human ? 2.35 : 3.05);
    if (human) {
      model.rotation.y = -0.2;
      model.rotation.x = 0.02;
    } else {
      model.rotation.y = 0.22;
    }
    if (fallback && fallback.parent === anchor) anchor.remove(fallback);
    anchor.add(model);
    anchor.userData.model = model;
    if (!auraAdded) {
      addModelAura(anchor, fallbackColor);
      auraAdded = true;
    }
    if (!ready) {
      ready = true;
      markModelReady(kind, true);
    }
  }, (progress) => {
    if (progress.total && readyCount < 2) {
      const percent = Math.min(98, Math.round(progress.loaded / progress.total * 100));
      loadingStatus.textContent = human ? 'LOADING BIOLOGICAL MODEL' : 'LOADING ARTIFICIAL MODEL';
      loadingPercent.textContent = String(percent).padStart(2, '0') + '%';
    }
  }, (error) => {
    clearTimeout(fallbackTimer);
    console.warn('3D model could not be loaded:', kind, error);
    ensureFallback('GLB download failed');
  });
}

function addModelAura(anchor, color) {
  const aura = makeGlow(color, 0.075);
  aura.scale.set(1.25, 1.12, 1.1);
  anchor.add(aura);
  const orbit = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.005, 6, 120),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34 })
  );
  orbit.rotation.x = Math.PI / 2.35;
  orbit.rotation.y = 0.2;
  anchor.add(orbit);
  animated.push((t) => {
    aura.scale.set(1.24 + Math.sin(t * 1.1) * 0.035, 1.12 + Math.sin(t * 1.1) * 0.035, 1.1);
    orbit.rotation.z = t * 0.055;
  });
}

function markModelReady(kind, success) {
  readyCount++;
  const percent = Math.round(readyCount / 2 * 100);
  loadingPercent.textContent = String(percent).padStart(2, '0') + '%';
  loadingBar.style.width = percent + '%';
  loadingStatus.textContent = success
    ? (readyCount < 2 ? 'MODEL LOADED / PREPARING SCENE' : 'NEUROVERSE READY')
    : (readyCount < 2 ? 'USING LOCAL GEOMETRY FALLBACK' : 'SCENE READY / DEGRADED MODEL');
  if (readyCount >= 2) {
    setTimeout(() => loadingScreen.classList.add('is-gone'), 450);
    showToast('Drag to orbit · Select a mind to begin');
  }
}

loadModel(BRAIN_URL, brainAnchor, 'human');
loadModel(ROBOT_URL, robotAnchor, 'ai');

// Human mind: a detailed procedural neuron and a synaptic junction.
const humanDetail = new THREE.Group();
const neuronGroup = new THREE.Group();
const synapseGroup = new THREE.Group();
const regionsGroup = new THREE.Group();
humanDetail.add(neuronGroup, synapseGroup, regionsGroup);
detailStage.add(humanDetail);

const neuronPulseMeshes = [];
const aiFlowCurves = [];
const synapseTransmitters = [];
const synapseCalciumIons = [];
const synapsePostsynapticPulses = [];
const synapseResponseRings = [];
const attentionTokens = [];
const attentionPickMeshes = [];
const attentionArcMeshes = [];
const attentionParticles = [];
const attentionWeightBars = [];
const attentionScoreLabels = [];
const attentionHeadRings = [];
let attentionQueryIndex = 2;
let pendingAttentionPick = null;
let attentionPointerStart = null;
let neuronAxonCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.35, -0.02, 0.02),
  new THREE.Vector3(0.35, -0.12, 0.08),
  new THREE.Vector3(1.2, -0.32, 0.02),
  new THREE.Vector3(2.4, -0.48, -0.04)
]);

function addTube(parent, points, radius, mat, tubularSegments = 36, radialSegments = 8) {
  const curve = points instanceof THREE.Curve ? points : new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return { mesh, curve };
}

function addBranch(parent, start, direction, length, radius, depth, seed) {
  const dir = direction.clone().normalize();
  const bendA = new THREE.Vector3(Math.sin(seed * 1.7) * 0.22, Math.cos(seed * 1.3) * 0.2, Math.sin(seed * 2.1) * 0.14);
  const middle = start.clone().add(dir.clone().multiplyScalar(length * 0.55)).add(bendA);
  const end = start.clone().add(dir.clone().multiplyScalar(length)).add(bendA.multiplyScalar(1.15));
  addTube(parent, [start.clone(), middle, end], radius, neuronBranchMat, 22, 7);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.35, 10, 8), neuronBranchMat);
  tip.position.copy(end);
  parent.add(tip);
  if (depth > 0) {
    const axis = new THREE.Vector3(-dir.y, dir.x, Math.sin(seed) * 0.28).normalize();
    const d1 = dir.clone().multiplyScalar(0.76).add(axis.clone().multiplyScalar(0.72)).normalize();
    const d2 = dir.clone().multiplyScalar(0.74).add(axis.clone().multiplyScalar(-0.7)).normalize();
    addBranch(parent, end, d1, length * 0.66, radius * 0.67, depth - 1, seed + 1.3);
    addBranch(parent, end, d2, length * 0.62, radius * 0.65, depth - 1, seed + 2.1);
  }
}

const somaMat = new THREE.MeshPhysicalMaterial({ color: 0xe6a1a8, roughness: 0.28, metalness: 0.04, clearcoat: 0.7, clearcoatRoughness: 0.2 });
const neuronBranchMat = new THREE.MeshStandardMaterial({ color: 0xf1b0ae, roughness: 0.31, metalness: 0.06, emissive: 0x5c1d32, emissiveIntensity: 0.13 });
const nucleusMat = new THREE.MeshPhysicalMaterial({ color: 0xb65a76, roughness: 0.22, clearcoat: 0.8 });
const axonMat = new THREE.MeshStandardMaterial({ color: 0xd88799, roughness: 0.32, metalness: 0.08, emissive: 0x4d182c, emissiveIntensity: 0.1 });

function buildFallbackSynapse(targetGroup) {
  const root = new THREE.Group();
  root.name = 'NeuroVerse local chemical synapse fallback';

  const terminalMat = new THREE.MeshPhysicalMaterial({
    color: 0xd895a3, roughness: 0.38, metalness: 0.03,
    clearcoat: 0.62, clearcoatRoughness: 0.24,
    transparent: true, opacity: 0.78, side: THREE.DoubleSide
  });
  const activeZoneMat = new THREE.MeshStandardMaterial({
    color: 0xb96d83, roughness: 0.42, metalness: 0.08,
    emissive: 0x401a35, emissiveIntensity: 0.16
  });
  const postsynapticMat = new THREE.MeshPhysicalMaterial({
    color: 0x8e9bd0, roughness: 0.4, metalness: 0.04,
    clearcoat: 0.5, clearcoatRoughness: 0.25
  });
  const densityMat = new THREE.MeshStandardMaterial({
    color: 0x7183b9, roughness: 0.38, metalness: 0.12,
    emissive: 0x172b58, emissiveIntensity: 0.2
  });
  const vesicleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0c7a6, roughness: 0.22, metalness: 0.04,
    clearcoat: 0.85, clearcoatRoughness: 0.16
  });
  const cargoMat = new THREE.MeshBasicMaterial({ color: 0x65e5e3 });
  const receptorMat = new THREE.MeshStandardMaterial({
    color: 0x7be0dc, roughness: 0.3, metalness: 0.18,
    emissive: 0x155d68, emissiveIntensity: 0.28
  });
  const proteinMat = new THREE.MeshStandardMaterial({
    color: 0xe7d4be, roughness: 0.38, metalness: 0.08
  });
  const cleftMat = new THREE.MeshBasicMaterial({
    color: 0x56cbd5, transparent: true, opacity: 0.12, depthWrite: false
  });

  const addEllipsoid = (material, position, scale) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  // Presynaptic terminal and its curved active-zone membrane.
  addEllipsoid(terminalMat, [0, 0.64, 0], [1.34, 0.7, 0.9]);
  addEllipsoid(activeZoneMat, [0, 0.12, 0], [1.1, 0.055, 0.74]);

  const rimPoints = [];
  for (let i = 0; i <= 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    rimPoints.push(new THREE.Vector3(
      Math.cos(angle) * 1.18,
      0.15 + Math.sin(angle) * 0.035,
      Math.sin(angle) * 0.78
    ));
  }
  const terminalRim = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPoints), 112, 0.025, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xf1b6bd, roughness: 0.3, metalness: 0.08 })
  );
  root.add(terminalRim);

  // Synaptic vesicles with visible neurotransmitter cargo.
  const vesicleSites = [
    [-0.78, 0.42, -0.25], [-0.43, 0.7, 0.12], [-0.08, 0.46, -0.35],
    [0.3, 0.72, 0.22], [0.68, 0.43, -0.18], [0.78, 0.76, 0.35],
    [-0.62, 0.86, 0.38], [0.08, 0.88, -0.12]
  ];
  for (const point of vesicleSites) {
    addEllipsoid(vesicleMat, point, [0.135, 0.135, 0.135]);
    addEllipsoid(cargoMat, [point[0], point[1], point[2] + 0.11], [0.043, 0.043, 0.043]);
  }

  // Voltage-gated calcium channels around the release zone.
  for (const x of [-0.88, -0.48, 0.48, 0.88]) {
    const channel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.07, 0.26, 14),
      proteinMat
    );
    channel.position.set(x, 0.12, 0.48);
    channel.castShadow = true;
    root.add(channel);
    const channelCap = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 24), receptorMat);
    channelCap.position.set(x, 0.255, 0.48);
    root.add(channelCap);
  }

  // Synaptic cleft, postsynaptic density and dendritic spine.
  addEllipsoid(cleftMat, [0, -0.045, 0], [1.16, 0.045, 0.75]);
  addEllipsoid(postsynapticMat, [0, -0.58, 0], [1.22, 0.43, 0.86]);
  addEllipsoid(densityMat, [0, -0.285, 0], [0.98, 0.055, 0.65]);

  // A row of ionotropic receptors facing the cleft.
  for (const x of [-0.72, -0.36, 0, 0.36, 0.72]) {
    const receptorStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.052, 0.22, 12),
      receptorMat
    );
    receptorStem.position.set(x, -0.39, 0.23);
    receptorStem.castShadow = true;
    root.add(receptorStem);
    const receptorHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 16, 12),
      proteinMat
    );
    receptorHead.position.set(x, -0.265, 0.23);
    root.add(receptorHead);
  }

  // Trans-synaptic adhesion proteins bridge the narrow cleft.
  for (const x of [-0.48, 0.48]) {
    const adhesion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.24, 10),
      proteinMat
    );
    adhesion.position.set(x, 0.015, -0.3);
    root.add(adhesion);
  }

  root.scale.setScalar(1.18);
  targetGroup.add(root);
  targetGroup.userData.model = root;
  return root;
}

function loadBiologyModel(url, targetGroup, kind, targetSize) {
  let settled = false;
  let timeoutId = null;
  const fail = (reason) => {
    if (settled) return;
    settled = true;
    if (timeoutId !== null) clearTimeout(timeoutId);
    console.warn(kind + ' model could not be loaded:', reason);
    if (kind === 'neuron') {
      showToast('LOCAL GLB UNAVAILABLE — USING LOCAL MORPHOLOGY DATA');
      const status = document.getElementById('fieldNote');
      if (status) status.textContent = 'The bundled GLB could not be loaded. Reconstructing the neuron from the local NeuroMorpho.Org tracing instead.';
      loadReconstructedNeuron();
      return;
    }

    showToast('LOCAL SYNAPSE FALLBACK / ANATOMICAL STRUCTURE');
    const status = document.getElementById('fieldNote');
    if (status) status.textContent = 'The detailed synapse asset could not be reached. A local three-dimensional anatomical reconstruction is displayed instead.';
    buildFallbackSynapse(targetGroup);
  };

  // Avoid leaving a blank detail scene when a large local GLB stalls on a slow connection.
  timeoutId = setTimeout(() => fail('GLB request timed out'), 15000);

  loader.load(url, (gltf) => {
    // A timed-out request may still finish later; do not layer it over the fallback.
    if (settled) return;
    if (timeoutId !== null) clearTimeout(timeoutId);

    const model = gltf.scene;
    styleLoadedModel(model, true);
    if (kind === 'neuron' && Array.isArray(model.userData?.axonSignalPath) && model.userData.axonSignalPath.length > 1) {
      const bounds = new THREE.Box3().setFromObject(model);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const factor = targetSize / (Math.max(size.x, size.y, size.z) || 1);
      const pathPoints = model.userData.axonSignalPath.map((point) =>
        new THREE.Vector3(point[0], point[1], point[2]).sub(center).multiplyScalar(factor)
      );
      neuronAxonCurve = new THREE.CatmullRomCurve3(pathPoints);
    }
    centerAndScale(model, targetSize);
    model.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        child.material.side = THREE.DoubleSide;
        if ('roughness' in child.material) child.material.roughness = kind === 'neuron'
          ? 0.64
          : (kind === 'synapse' ? Math.max(child.material.roughness || 0.45, 0.4) : 0.43);
        if ('metalness' in child.material) child.material.metalness = 0.02;
        child.material.needsUpdate = true;
      }
    });
    targetGroup.add(model);
    targetGroup.userData.model = model;
    settled = true;

    if (kind !== 'synapse') {
      const frame = new THREE.Mesh(
        new THREE.TorusGeometry(kind === 'neuron' ? 1.85 : 1.58, 0.004, 6, 160),
        new THREE.MeshBasicMaterial({
          color: kind === 'neuron' ? 0xefa6b2 : 0x70dce7,
          transparent: true,
          opacity: 0.2
        })
      );
      frame.rotation.x = Math.PI / 2.15;
      frame.position.z = -0.42;
      targetGroup.add(frame);
      animated.push((t) => {
        frame.rotation.z = Math.sin(t * 0.12) * 0.05;
        frame.material.opacity = 0.15 + (Math.sin(t * 0.6) + 1) * 0.035;
      });
    }
  }, undefined, (error) => fail(error?.message || 'GLB download failed'));
}
function addNeuronSegmentInstances(parent, segments, mat, radiusMultiplier = 1.8) {
  if (!segments.length) return null;
  const geometry = new THREE.CylinderGeometry(0.72, 1, 1, 20, 4, false);
  const mesh = new THREE.InstancedMesh(geometry, mat, segments.length);
  const dummy = new THREE.Object3D();
  const axis = new THREE.Vector3(0, 1, 0);

  segments.forEach((segment, index) => {
    const direction = segment.end.clone().sub(segment.start);
    const length = direction.length();
    const radius = Math.max(0.0025, segment.radius * radiusMultiplier);
    dummy.position.copy(segment.start).add(segment.end).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(axis, direction.normalize());
    dummy.scale.set(radius, length, radius);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });

  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

function addNeuronSpines(parent, dendriteSegments) {
  const stems = [];
  const heads = [];
  const maxSpines = 760;
  let index = 0;

  for (const segment of dendriteSegments) {
    if (index >= maxSpines) break;
    const direction = segment.end.clone().sub(segment.start);
    const length = direction.length();
    if (length < 0.075 || segment.radius > 0.035) continue;
    const axis = direction.clone().normalize();
    const reference = Math.abs(axis.y) < 0.82
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(1, 0, 0);
    const side = axis.clone().cross(reference).normalize();
    const count = Math.min(3, Math.floor(length / 0.22));

    for (let i = 0; i < count && index < maxSpines; i++, index++) {
      const t = (i + 0.42) / Math.max(1, count);
      const base = segment.start.clone().lerp(segment.end, t);
      const angle = index * 2.399963229728653;
      const outward = side.clone()
        .applyAxisAngle(axis, angle)
        .add(new THREE.Vector3(0, 0.22, 0))
        .normalize();
      const spineLength = 0.052 + (index % 4) * 0.008;
      const tip = base.clone().add(outward.clone().multiplyScalar(spineLength));
      stems.push({ start: base, end: tip, radius: 0.0038 });
      heads.push({ position: tip, radius: 0.0075 + (index % 3) * 0.0011 });
    }
  }

  if (!stems.length) return;

  const stemMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xcaa7a7,
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.24
  });
  const stemGeometry = new THREE.CylinderGeometry(0.58, 1, 1, 10, 2, false);
  const stemMesh = new THREE.InstancedMesh(stemGeometry, stemMaterial, stems.length);
  const dummy = new THREE.Object3D();
  const axis = new THREE.Vector3(0, 1, 0);

  stems.forEach((stem, i) => {
    const direction = stem.end.clone().sub(stem.start);
    const length = direction.length();
    dummy.position.copy(stem.start).add(stem.end).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(axis, direction.normalize());
    dummy.scale.set(stem.radius, length, stem.radius);
    dummy.updateMatrix();
    stemMesh.setMatrixAt(i, dummy.matrix);
  });
  stemMesh.instanceMatrix.needsUpdate = true;
  stemMesh.computeBoundingSphere();
  parent.add(stemMesh);

  const headGeometry = new THREE.SphereGeometry(1, 16, 12);
  const headMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xcda9a3,
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.28,
    clearcoatRoughness: 0.42,
    sheen: 0.16,
    sheenColor: new THREE.Color(0xf0d4ca)
  });
  const headMesh = new THREE.InstancedMesh(headGeometry, headMaterial, heads.length);
  heads.forEach((head, i) => {
    dummy.position.copy(head.position);
    dummy.scale.setScalar(head.radius);
    dummy.updateMatrix();
    headMesh.setMatrixAt(i, dummy.matrix);
  });
  headMesh.instanceMatrix.needsUpdate = true;
  headMesh.computeBoundingSphere();
  parent.add(headMesh);
}


function addAxonTerminalBoutons(parent, nodes, positionOf, scale) {
  const terminals = [...nodes.values()].filter((node) =>
    node.type === 2 && node.children.length === 0 && node.parent > 0
  );
  if (!terminals.length) return;

  const geometry = new THREE.SphereGeometry(1, 18, 14);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xa9c5c5,
    roughness: 0.43,
    metalness: 0.0,
    clearcoat: 0.34,
    clearcoatRoughness: 0.34,
    sheen: 0.15,
    sheenColor: new THREE.Color(0xe0eeea)
  });
  const boutons = new THREE.InstancedMesh(geometry, material, terminals.length);
  const dummy = new THREE.Object3D();

  terminals.forEach((node, index) => {
    const radius = Math.max(0.009, node.radius * scale * 2.15);
    dummy.position.copy(positionOf(node));
    dummy.scale.set(radius * 1.12, radius, radius);
    dummy.rotation.set(index * 0.07, index * 0.11, index * 0.05);
    dummy.updateMatrix();
    boutons.setMatrixAt(index, dummy.matrix);
  });

  boutons.instanceMatrix.needsUpdate = true;
  boutons.computeBoundingSphere();
  boutons.castShadow = true;
  boutons.receiveShadow = true;
  parent.add(boutons);
}

function buildNeuronFromSWC(sourceText) {
  const nodes = new Map();
  const records = sourceText.split(/\r?\n/);

  for (const line of records) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const values = trimmed.split(/\s+/);
    if (values.length < 7) continue;

    const id = Number(values[0]);
    const node = {
      id,
      type: Number(values[1]),
      x: Number(values[2]),
      y: Number(values[3]),
      z: Number(values[4]),
      radius: Number(values[5]),
      parent: Number(values[6]),
      children: []
    };
    if (Number.isFinite(id) && Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z)) {
      nodes.set(id, node);
    }
  }

  if (nodes.size < 100) throw new Error('The reconstructed neuron file is incomplete.');

  for (const node of nodes.values()) {
    if (node.parent > 0 && nodes.has(node.parent)) {
      nodes.get(node.parent).children.push(node.id);
    }
  }

  const allNodes = [...nodes.values()];
  const minimum = new THREE.Vector3(Infinity, Infinity, Infinity);
  const maximum = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  allNodes.forEach((node) => {
    minimum.min(new THREE.Vector3(node.x, node.y, node.z));
    maximum.max(new THREE.Vector3(node.x, node.y, node.z));
  });

  const center = minimum.clone().add(maximum).multiplyScalar(0.5);
  const extent = maximum.clone().sub(minimum);
  const largestExtent = Math.max(extent.x, extent.y, extent.z);
  const scale = 4.65 / Math.max(largestExtent, 1);
  const positionOf = (node) => new THREE.Vector3(
    (node.x - center.x) * scale,
    (node.y - center.y) * scale,
    (node.z - center.z) * scale
  );

  const basal = [];
  const apical = [];
  const axon = [];
  const allDendrites = [];

  for (const node of nodes.values()) {
    if (node.parent <= 0 || !nodes.has(node.parent)) continue;
    const parentNode = nodes.get(node.parent);
    const segment = {
      start: positionOf(parentNode),
      end: positionOf(node),
      radius: Math.max(0.0012, (parentNode.radius + node.radius) * 0.5 * scale)
    };

    if (node.type === 2 || parentNode.type === 2) {
      axon.push(segment);
    } else if (node.type === 3) {
      basal.push(segment);
      allDendrites.push(segment);
    } else if (node.type === 4) {
      apical.push(segment);
      allDendrites.push(segment);
    }
  }

  const neuronModel = new THREE.Group();
  neuronModel.rotation.set(0.08, -0.14, -0.08);
  const basalMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xb99491,
    roughness: 0.52,
    metalness: 0.0,
    clearcoat: 0.24,
    clearcoatRoughness: 0.42,
    sheen: 0.2,
    sheenColor: new THREE.Color(0xe4c6bd)
  });
  const apicalMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xd1aaa1,
    roughness: 0.54,
    metalness: 0.0,
    clearcoat: 0.2,
    clearcoatRoughness: 0.44,
    sheen: 0.17,
    sheenColor: new THREE.Color(0xf0d7cb)
  });
  const axonMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x9bbdc0,
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.36,
    sheen: 0.14,
    sheenColor: new THREE.Color(0xd2e5df)
  });

  addNeuronSegmentInstances(neuronModel, basal, basalMaterial, 1.72);
  addNeuronSegmentInstances(neuronModel, apical, apicalMaterial, 1.72);
  addNeuronSegmentInstances(neuronModel, axon, axonMaterial, 1.52);

  // The published reconstruction records three soma contour samples. Use them to
  // position a softly irregular biological soma, rather than a generic glossy sphere.
  const somaNodes = allNodes.filter((node) => node.type === 1);
  if (somaNodes.length) {
    const somaCenter = new THREE.Vector3();
    somaNodes.forEach((node) => somaCenter.add(positionOf(node)));
    somaCenter.divideScalar(somaNodes.length);
    const somaRadius = Math.max(...somaNodes.map((node) => node.radius)) * scale;

    const somaGeometry = new THREE.SphereGeometry(1, 128, 96);
    const vertices = somaGeometry.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i);
      const y = vertices.getY(i);
      const z = vertices.getZ(i);
      const broadFolds = (
        Math.sin(x * 7.1 + y * 4.2) +
        Math.sin(y * 8.3 + z * 5.6) +
        Math.cos(z * 6.8 + x * 3.9)
      ) / 3;
      const fineSurface = (
        Math.sin(x * 19.0 + z * 13.0) *
        Math.cos(y * 17.0 - x * 8.0) +
        Math.sin(z * 23.0 + y * 11.0)
      ) / 3;
      const organicVariation = 1 + 0.032 * broadFolds + 0.006 * fineSurface;
      vertices.setXYZ(i, x * organicVariation, y * organicVariation, z * organicVariation);
    }
    somaGeometry.computeVertexNormals();
    const somaMesh = new THREE.Mesh(
      somaGeometry,
      new THREE.MeshPhysicalMaterial({
        color: 0xd6b4aa,
        roughness: 0.5,
        metalness: 0.0,
        clearcoat: 0.3,
        clearcoatRoughness: 0.4,
        sheen: 0.22,
        sheenColor: new THREE.Color(0xf0d7ca)
      })
    );
    somaMesh.position.copy(somaCenter);
    somaMesh.scale.set(somaRadius * 1.06, somaRadius * 0.98, somaRadius * 0.9);
    somaMesh.castShadow = true;
    somaMesh.receiveShadow = true;
    neuronModel.add(somaMesh);
  }

  // Blend the hundreds of measured branch junctions so the traced arbor reads as
  // one continuous cellular structure rather than a collection of separate sticks.
  const junctionNodes = allNodes.filter((node) => node.type !== 1 && node.children.length > 1);
  if (junctionNodes.length) {
    const junctionGeometry = new THREE.SphereGeometry(1, 18, 14);
    const junctionMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xc19a95,
      roughness: 0.52,
      metalness: 0.0,
      clearcoat: 0.2,
      clearcoatRoughness: 0.45,
      sheen: 0.15,
      sheenColor: new THREE.Color(0xe6c9c1)
    });
    const junctionMesh = new THREE.InstancedMesh(junctionGeometry, junctionMaterial, junctionNodes.length);
    const dummy = new THREE.Object3D();
    junctionNodes.forEach((node, i) => {
      dummy.position.copy(positionOf(node));
      dummy.scale.setScalar(Math.max(0.0035, node.radius * scale * 1.9));
      dummy.updateMatrix();
      junctionMesh.setMatrixAt(i, dummy.matrix);
    });
    junctionMesh.instanceMatrix.needsUpdate = true;
    junctionMesh.computeBoundingSphere();
    neuronModel.add(junctionMesh);
  }

  addNeuronSpines(neuronModel, allDendrites);
  addAxonTerminalBoutons(neuronModel, nodes, positionOf, scale);

  // Use the recorded axon path for the travelling electrical signal.
  const axonRoots = allNodes.filter((node) => node.type === 2 && nodes.has(node.parent) && nodes.get(node.parent).type === 1);
  let longestAxonPath = [];
  const walkAxon = (node, path) => {
    const nextPath = [...path, node];
    const axonChildren = node.children.map((id) => nodes.get(id)).filter((child) => child && child.type === 2);
    if (!axonChildren.length) {
      if (nextPath.length > longestAxonPath.length) longestAxonPath = nextPath;
      return;
    }
    axonChildren.forEach((child) => walkAxon(child, nextPath));
  };
  axonRoots.forEach((node) => walkAxon(node, []));
  if (longestAxonPath.length >= 2) {
    const pathPoints = longestAxonPath.map(positionOf);
    neuronAxonCurve = new THREE.CatmullRomCurve3(pathPoints);
    const signalLine = new THREE.Mesh(
      new THREE.TubeGeometry(neuronAxonCurve, Math.max(48, pathPoints.length * 3), 0.0045, 6, false),
      new THREE.MeshBasicMaterial({ color: 0x9ce8ed, transparent: true, opacity: 0.35 })
    );
    neuronModel.add(signalLine);
  }

  neuronPulseMeshes.forEach((pulse) => {
    neuronGroup.remove(pulse);
    neuronModel.add(pulse);
  });

  neuronGroup.add(neuronModel);
  neuronGroup.userData.model = neuronModel;
  neuronGroup.scale.setScalar(window.innerWidth < 600 ? 0.53 : 1);
  showToast('LAB-RECONSTRUCTED NEURON / 3D MORPHOLOGY');
  console.info(
    'NeuroVerse neuron morphology loaded:',
    nodes.size, 'points;',
    basal.length + apical.length, 'dendritic segments;',
    axon.length, 'axon segments;',
    junctionNodes.length, 'bifurcations.'
  );
}

async function loadReconstructedNeuron() {
  try {
    // The real neuron tracing is committed in this repository and loaded by a
    // relative path. The neuron experience does not download a model from a CDN.
    const response = await fetch('./assets/fig7-cortical-neuron.swc.gz.b64', { cache: 'force-cache' });
    if (!response.ok) throw new Error('Morphology file returned HTTP ' + response.status);
    const encoded = (await response.text()).trim();
    const binary = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser does not support gzip decompression.');
    const decompressed = new Response(
      new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'))
    );
    buildNeuronFromSWC(await decompressed.text());
  } catch (error) {
    console.error('Could not load reconstructed neuron morphology:', error);
    showToast('NEURON MORPHOLOGY COULD NOT BE LOADED');
    const note = document.getElementById('fieldNote');
    if (note) note.textContent = 'The lab-reconstructed neuron morphology could not be loaded. Check the connection and reload the page.';
  }
}

function buildNeuron() {
  // Start signal markers; the bundled GLB provides the recorded axon route.
  for (let i = 0; i < 4; i++) {
    const pulse = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.026, 0),
      new THREE.MeshBasicMaterial({ color: 0xe9fbf5, transparent: true, opacity: 0.96 })
    );
    neuronGroup.add(pulse);
    neuronPulseMeshes.push(pulse);
  }
  neuronGroup.scale.setScalar(window.innerWidth < 600 ? 0.53 : 1);
  loadBiologyModel('./assets/fig7-cortical-neuron.glb', neuronGroup, 'neuron', 4.65);
}

function buildSynapse() {
  // Load the detailed, local anatomical cutaway model.
  loadBiologyModel('./assets/chemical-synapse.glb', synapseGroup, 'synapse', 4.35);

  // The animation is attached to the actual release sites, channels and receptor
  // coordinates in the model rather than drifting through an arbitrary centre line.
  const vesicleSites = [
    new THREE.Vector3(-0.27, 0.55, 0.12),
    new THREE.Vector3(0.08, 0.55, 0.25),
    new THREE.Vector3(0.36, 0.58, -0.10),
    new THREE.Vector3(-0.48, 0.59, -0.18)
  ];
  const receptorSites = Array.from({ length: 9 }, (_, i) => {
    const angle = i / 9 * Math.PI * 2 + 0.18;
    return new THREE.Vector3(Math.cos(angle) * 0.43, -0.055, Math.sin(angle) * 0.36);
  });

  // Calcium ions enter through the nine voltage-gated channels in the presynaptic
  // membrane. Each ion is a small molecular marker with a faint hydrated halo.
  const calciumMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x9bdff3,
    roughness: 0.2,
    metalness: 0.02,
    emissive: 0x247fa7,
    emissiveIntensity: 0.62,
    clearcoat: 0.85
  });
  const calciumHaloMaterial = new THREE.MeshBasicMaterial({
    color: 0x69cce9,
    transparent: true,
    opacity: 0.2,
    depthWrite: false
  });
  for (let i = 0; i < 9; i++) {
    const angle = i / 9 * Math.PI * 2 + 0.15;
    const x = Math.cos(angle) * 0.69;
    const z = Math.sin(angle) * 0.53;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x * 1.05, 0.13, z * 1.05),
      new THREE.Vector3(x, 0.28, z),
      new THREE.Vector3(x * 0.96, 0.43, z * 0.96),
      new THREE.Vector3(x * 0.88, 0.67, z * 0.88)
    ]);
    const ion = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), calciumMaterial);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), calciumHaloMaterial);
    ion.add(halo, core);
    ion.traverse((child) => { if (child.isMesh) child.castShadow = true; });
    synapseGroup.add(ion);
    synapseCalciumIons.push({
      mesh: ion,
      curve,
      offset: i / 9,
      speed: 0.052 + (i % 3) * 0.006
    });
  }

  // Multi-atom glutamate-like markers leave docked vesicle sites, cross the
  // extracellular cleft and converge on receptor binding pockets.
  const transmitterMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffc56f,
    roughness: 0.24,
    metalness: 0.02,
    emissive: 0x9e5517,
    emissiveIntensity: 0.42,
    clearcoat: 0.8
  });
  const transmitterBondMaterial = new THREE.MeshStandardMaterial({
    color: 0xffe1a4,
    roughness: 0.3,
    metalness: 0.02
  });
  const transmitterCount = 27;
  for (let i = 0; i < transmitterCount; i++) {
    const site = vesicleSites[i % vesicleSites.length];
    const target = receptorSites[(i * 2 + Math.floor(i / 3)) % receptorSites.length];
    const source = site.clone().add(new THREE.Vector3(
      Math.sin(i * 1.71) * 0.045,
      -0.055 - (i % 3) * 0.018,
      Math.cos(i * 1.29) * 0.045
    ));
    const controlA = source.clone().lerp(target, 0.34);
    controlA.y -= 0.10;
    controlA.x += Math.sin(i * 2.13) * 0.045;
    const controlB = source.clone().lerp(target, 0.72);
    controlB.y += 0.035;
    controlB.z += Math.cos(i * 1.37) * 0.035;
    const curve = new THREE.CatmullRomCurve3([source, controlA, controlB, target]);

    const molecule = new THREE.Group();
    const atomPositions = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.026, 0.015, 0.004),
      new THREE.Vector3(-0.019, 0.012, 0.021),
      new THREE.Vector3(-0.012, -0.021, -0.014)
    ];
    atomPositions.forEach((position, atomIndex) => {
      const atom = new THREE.Mesh(
        new THREE.SphereGeometry(atomIndex === 0 ? 0.022 : 0.014, 10, 8),
        transmitterMaterial
      );
      atom.position.copy(position);
      atom.castShadow = true;
      molecule.add(atom);
      if (atomIndex > 0) {
        const bond = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0045, position.length(), 6, 1),
          transmitterBondMaterial
        );
        bond.position.copy(position).multiplyScalar(0.5);
        bond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), position.clone().normalize());
        molecule.add(bond);
      }
    });
    synapseGroup.add(molecule);
    synapseTransmitters.push({
      mesh: molecule,
      curve,
      offset: i / transmitterCount,
      speed: 0.074 + (i % 5) * 0.006
    });
  }

  // A postsynaptic electrical response propagates into the spine neck after
  // transmitter binding. Pulses follow the centre of the dendritic neck.
  const responseMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x92f4e8,
    roughness: 0.22,
    metalness: 0.02,
    emissive: 0x2a9f9b,
    emissiveIntensity: 0.78,
    transparent: true,
    opacity: 0.92
  });
  const responseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, -0.36, 0.02),
    new THREE.Vector3(0.10, -0.88, 0.01),
    new THREE.Vector3(0.11, -1.42, 0.0),
    new THREE.Vector3(0.15, -1.94, -0.02),
    new THREE.Vector3(0.16, -2.18, -0.04)
  ]);
  for (let i = 0; i < 5; i++) {
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.031, 14, 12), responseMaterial);
    synapseGroup.add(pulse);
    synapsePostsynapticPulses.push({
      mesh: pulse,
      curve: responseCurve,
      offset: i / 5,
      speed: 0.072
    });
  }

  // Nine receptor-local activity rings replace the previous ten off-target rings.
  const receptorRingMaterial = new THREE.MeshBasicMaterial({
    color: 0x83eff0,
    transparent: true,
    opacity: 0.15,
    depthWrite: false
  });
  receptorSites.forEach((site, i) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.0055, 8, 36),
      receptorRingMaterial.clone()
    );
    ring.position.set(site.x, -0.005, site.z);
    ring.rotation.x = Math.PI / 2;
    synapseGroup.add(ring);
    synapseResponseRings.push({ mesh: ring, phase: i * 0.57 });
  });
}
const BRAIN_REGION_INFO = [
  { key: 'frontal', label: 'FRONTAL LOBE', color: 0xe5a080, point: [-0.42, 0.12, 0.78], labelPoint: [-0.88, 0.42, 1.18] },
  { key: 'parietal', label: 'PARIETAL LOBE', color: 0xb88bb0, point: [-0.42, 0.78, -0.06], labelPoint: [-0.72, 1.08, -0.02] },
  { key: 'temporal', label: 'TEMPORAL LOBE', color: 0x83a6c8, point: [0.83, -0.12, 0.06], labelPoint: [1.32, -0.04, 0.18] },
  { key: 'occipital', label: 'OCCIPITAL LOBE', color: 0x78b9b5, point: [0.28, 0.14, -0.78], labelPoint: [0.76, 0.47, -1.12] },
  { key: 'cerebellum', label: 'CEREBELLUM', color: 0xd3a16f, point: [0.42, -0.55, -0.62], labelPoint: [1.02, -0.78, -0.88] },
  { key: 'brainstem', label: 'BRAINSTEM', color: 0xc3b58a, point: [-0.08, -0.78, -0.16], labelPoint: [-0.74, -1.08, -0.22] }
];

function classifyBrainRegion(x, y, z) {
  // Coordinates are normalized to the actual imported brain mesh bounds.
  if (y < -0.43 && Math.abs(x) < 0.23 && z > -0.42) return 5; // brainstem
  if (y < -0.22 && z < -0.12) return 4; // cerebellum
  if (z > 0.22) return 0; // frontal
  if (z < -0.34) return 3; // occipital
  if (y > 0.19) return 1; // parietal
  if (Math.abs(x) > 0.36) return 2; // temporal
  return y >= 0 ? 1 : 2;
}

function applyBrainRegionColors(root) {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const half = size.clone().multiplyScalar(0.5);
  const safe = (value) => Math.max(value, 0.0001);
  const palette = BRAIN_REGION_INFO.map((region) => new THREE.Color(region.color));
  const vertex = new THREE.Vector3();

  root.traverse((child) => {
    if (!child.isMesh || !child.geometry?.getAttribute('position')) return;
    const geometry = child.geometry.clone();
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);

    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
      const x = (vertex.x - center.x) / safe(half.x);
      const y = (vertex.y - center.y) / safe(half.y);
      const z = (vertex.z - center.z) / safe(half.z);
      const index = classifyBrainRegion(x, y, z);
      const tint = palette[index];
      const surfaceShade = 0.93 + 0.07 * Math.max(0, Math.min(1, (y + 1) * 0.5));
      colors[i * 3] = tint.r * surfaceShade;
      colors[i * 3 + 1] = tint.g * surfaceShade;
      colors[i * 3 + 2] = tint.b * surfaceShade;
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    child.geometry.dispose();
    child.geometry = geometry;

    const originalMaterial = child.material;
    const materials = (Array.isArray(originalMaterial) ? originalMaterial : [originalMaterial]).map((source) => {
      const material = source.clone();
      material.vertexColors = true;
      if (material.color) material.color.set(0xffffff);
      if ('roughness' in material) material.roughness = Math.max(material.roughness, 0.58);
      if ('metalness' in material) material.metalness = Math.min(material.metalness, 0.025);
      material.needsUpdate = true;
      return material;
    });
    child.material = Array.isArray(originalMaterial) ? materials : materials[0];
    child.castShadow = true;
    child.receiveShadow = true;
  });

  return bounds;
}

function addBrainRegionCallouts(root, bounds) {
  const center = bounds.getCenter(new THREE.Vector3());
  const half = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5);

  BRAIN_REGION_INFO.forEach((region) => {
    const worldPoint = new THREE.Vector3(
      center.x + region.point[0] * half.x,
      center.y + region.point[1] * half.y,
      center.z + region.point[2] * half.z
    );
    const worldLabel = new THREE.Vector3(
      center.x + region.labelPoint[0] * half.x,
      center.y + region.labelPoint[1] * half.y,
      center.z + region.labelPoint[2] * half.z
    );
    const anchor = root.worldToLocal(worldPoint.clone());
    const labelPosition = root.worldToLocal(worldLabel.clone());
    const color = region.color;

    const pin = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 16, 12),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.96 })
    );
    pin.position.copy(anchor);
    root.add(pin);

    const leader = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([anchor, labelPosition]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 })
    );
    root.add(leader);

    const label = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeCanvasLabel(region.label, '#eaf1f6', 43),
      color,
      transparent: true,
      depthWrite: false,
      depthTest: false
    }));
    label.position.copy(labelPosition);
    label.scale.set(region.label.length > 12 ? 0.9 : 0.72, 0.22, 1);
    root.add(label);
  });
}

function buildRegions() {
  // The detailed anatomical brain asset supplies the shape; no generic sphere is used.
  regionsGroup.userData.ready = true;
}

buildNeuron();
buildSynapse();
buildRegions();
synapseGroup.visible = false;
regionsGroup.visible = false;

// Reuse the anatomical brain asset and tint its actual cortical surface by region.
let regionBrainModel = null;
function attachRegionBrain() {
  if (!brainAnchor.userData.model || regionBrainModel) return;
  regionBrainModel = brainAnchor.userData.model.clone(true);
  centerAndScale(regionBrainModel, 2.45);
  regionBrainModel.position.y = 0.03;
  regionsGroup.add(regionBrainModel);
  const bounds = applyBrainRegionColors(regionBrainModel);
  addBrainRegionCallouts(regionBrainModel, bounds);
}

const aiDetail = new THREE.Group();
const perceptronGroup = new THREE.Group();
const architectureGroup = new THREE.Group();
const attentionGroup = new THREE.Group();
const generationGroup = new THREE.Group();
aiDetail.add(perceptronGroup, architectureGroup, attentionGroup, generationGroup);
detailStage.add(aiDetail);
perceptronGroup.visible = false;
architectureGroup.visible = false;
attentionGroup.visible = false;
generationGroup.visible = false;
const aiOrbitRings = [];
const aiFlowDots = [];
const perceptronState = {
  inputs: [0.75, 0.55, 0.90, 0.40],
  weights: [0.80, -0.50, 1.10, 0.60],
  bias: -0.20,
  activation: 'sigmoid'
};
let perceptronVisuals = null;
let perceptronFireStart = -10;

function perceptronResult() {
  const net = perceptronState.inputs.reduce((sum, value, i) => sum + value * perceptronState.weights[i], perceptronState.bias);
  let output = net;
  if (perceptronState.activation === 'sigmoid') output = 1 / (1 + Math.exp(-net));
  else if (perceptronState.activation === 'relu') output = Math.max(0, net);
  else if (perceptronState.activation === 'step') output = net >= 0 ? 1 : 0;
  return { net, output };
}

function signedNumber(value, digits = 2) {
  const formatted = Math.abs(value).toFixed(digits);
  return value < 0 ? '−' + formatted : '+' + formatted;
}

function setLabelPlaneText(mesh, text, color = '#baf7ff', fontSize = 34) {
  if (!mesh?.material) return;
  if (mesh.material.map) mesh.material.map.dispose();
  mesh.material.map = makeCanvasLabel(text, color, fontSize);
  mesh.material.needsUpdate = true;
}

function buildPerceptron() {
  const inputs = [];
  const weights = [];
  const curves = [];
  const connectionMaterials = [];
  const inputMaterials = [];
  const inputNodes = [];
  const inputPulses = [];
  const weightLabels = [];
  const weightMarkers = [];
  const inputY = [1.22, 0.42, -0.42, -1.22];
  const positive = 0x57e6f4;
  const negative = 0xf3a5ba;

  for (let i = 0; i < 4; i++) {
    const start = new THREE.Vector3(-2.62, inputY[i], 0.04);
    const inputMat = new THREE.MeshPhysicalMaterial({
      color: 0x173b4c, metalness: 0.42, roughness: 0.2, clearcoat: 1,
      emissive: 0x0b7189, emissiveIntensity: 0.58
    });
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.16, 40, 32), inputMat);
    node.position.copy(start);
    node.castShadow = true;
    perceptronGroup.add(node);
    inputNodes.push(node);
    inputMaterials.push(inputMat);

    const halo = makeGlow(positive, 0.12);
    halo.scale.setScalar(0.29);
    halo.position.copy(start);
    perceptronGroup.add(halo);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.225, 0.006, 7, 64),
      new THREE.MeshBasicMaterial({ color: positive, transparent: true, opacity: 0.42 })
    );
    ring.position.copy(start);
    ring.rotation.y = Math.PI / 2.6;
    perceptronGroup.add(ring);

    const inputLabel = makeLabelPlane('X' + (i + 1), '#c9f8ff', 0.35, 0.16, 42);
    inputLabel.position.set(-2.98, inputY[i] + 0.24, 0.02);
    perceptronGroup.add(inputLabel);

    const color = perceptronState.weights[i] >= 0 ? positive : negative;
    const curve = new THREE.CatmullRomCurve3([
      start.clone().add(new THREE.Vector3(0.12, 0, 0)),
      new THREE.Vector3(-2.0, inputY[i] * 0.88, 0.1),
      new THREE.Vector3(-1.36, inputY[i] * 0.3, 0.18),
      new THREE.Vector3(-0.66, 0.02, 0.16)
    ]);
    const connectionMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 });
    addTube(perceptronGroup, curve, 0.014, connectionMat, 64, 8);
    curves.push(curve);
    connectionMaterials.push(connectionMat);

    const weightMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 20, 16),
      new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.18, emissive: color, emissiveIntensity: 0.9 })
    );
    weightMarker.position.copy(curve.getPointAt(0.58));
    perceptronGroup.add(weightMarker);
    weightMarkers.push(weightMarker);

    const weightLabel = makeLabelPlane('W' + (i + 1) + ' ' + signedNumber(perceptronState.weights[i]), perceptronState.weights[i] >= 0 ? '#aef8ff' : '#ffc4d2', 0.72, 0.16, 30);
    weightLabel.position.copy(curve.getPointAt(0.57));
    weightLabel.position.y += i < 2 ? -0.2 : 0.2;
    weightLabel.position.z += 0.08;
    perceptronGroup.add(weightLabel);
    weightLabels.push(weightLabel);

    const pulse = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 16, 12),
      new THREE.MeshBasicMaterial({ color: positive, transparent: true, opacity: 0.95 })
    );
    perceptronGroup.add(pulse);
    inputPulses.push(pulse);
    inputs.push({ node, halo, ring });
    weights.push({ marker: weightMarker, label: weightLabel });
  }

  const somaGlow = makeGlow(0x12c6e5, 0.18);
  somaGlow.scale.set(1.05, 0.96, 0.92);
  perceptronGroup.add(somaGlow);

  const somaMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a6477, metalness: 0.46, roughness: 0.16, transmission: 0.18,
    thickness: 0.9, clearcoat: 1, clearcoatRoughness: 0.12,
    emissive: 0x08627a, emissiveIntensity: 0.65, transparent: true, opacity: 0.95
  });
  const soma = new THREE.Mesh(new THREE.SphereGeometry(0.72, 64, 48), somaMat);
  soma.scale.set(1.04, 0.9, 0.9);
  soma.castShadow = true;
  perceptronGroup.add(soma);

  const innerCoreMat = new THREE.MeshStandardMaterial({ color: 0x8ff7ff, metalness: 0.28, roughness: 0.18, emissive: 0x2bd9ee, emissiveIntensity: 1.3 });
  const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.37, 3), innerCoreMat);
  perceptronGroup.add(innerCore);

  const somaWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.78, 2),
    new THREE.MeshBasicMaterial({ color: 0xb5f9ff, wireframe: true, transparent: true, opacity: 0.23 })
  );
  somaWire.scale.set(1.04, 0.9, 0.9);
  perceptronGroup.add(somaWire);

  const somaRings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.92 + i * 0.14, 0.008 - i * 0.001, 7, 112),
      new THREE.MeshBasicMaterial({ color: i === 1 ? 0xf0afbd : 0x69e8f4, transparent: true, opacity: 0.42 - i * 0.07 })
    );
    ring.rotation.set(0.65 + i * 0.35, i * 0.74, 0.25 + i * 0.28);
    perceptronGroup.add(ring);
    somaRings.push(ring);
  }

  const somaLabel = makeLabelPlane('Σ  +  B', '#e3fcff', 0.92, 0.2, 46);
  somaLabel.position.set(0, 1.12, 0.12);
  perceptronGroup.add(somaLabel);

  const activationCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.73, 0.02, 0.04),
    new THREE.Vector3(1.06, 0.02, 0.08),
    new THREE.Vector3(1.36, 0.02, 0.1),
    new THREE.Vector3(1.65, 0.02, 0.1)
  ]);
  const activationMat = new THREE.MeshBasicMaterial({ color: 0x74eaf3, transparent: true, opacity: 0.58 });
  addTube(perceptronGroup, activationCurve, 0.022, activationMat, 48, 8);

  const activationGate = new THREE.Mesh(
    new THREE.TorusGeometry(0.31, 0.018, 10, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x78eaf4, metalness: 0.5, roughness: 0.17, emissive: 0x087d91, emissiveIntensity: 0.85 })
  );
  activationGate.position.set(1.15, 0.02, 0.09);
  activationGate.rotation.y = Math.PI / 2;
  perceptronGroup.add(activationGate);
  const activationLabel = makeLabelPlane('φ (z)', '#c3faff', 0.58, 0.16, 38);
  activationLabel.position.set(1.18, 0.52, 0.08);
  perceptronGroup.add(activationLabel);

  const outputCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.52, 0.02, 0.08),
    new THREE.Vector3(1.86, 0.02, 0.12),
    new THREE.Vector3(2.2, 0.02, 0.12),
    new THREE.Vector3(2.5, 0.02, 0.12)
  ]);
  addTube(perceptronGroup, outputCurve, 0.018, new THREE.MeshBasicMaterial({ color: 0x8cf3fa, transparent: true, opacity: 0.48 }), 48, 8);

  const outputMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c8493, metalness: 0.34, roughness: 0.17, clearcoat: 1,
    emissive: 0x0b8da0, emissiveIntensity: 0.8
  });
  const outputNode = new THREE.Mesh(new THREE.SphereGeometry(0.21, 40, 32), outputMat);
  outputNode.position.set(2.56, 0.02, 0.12);
  perceptronGroup.add(outputNode);
  const outputHalo = makeGlow(0x53e5f1, 0.16);
  outputHalo.scale.setScalar(0.42);
  outputHalo.position.copy(outputNode.position);
  perceptronGroup.add(outputHalo);
  const outputRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.008, 8, 64), new THREE.MeshBasicMaterial({ color: 0x8ff5fc, transparent: true, opacity: 0.55 }));
  outputRing.position.copy(outputNode.position);
  outputRing.rotation.x = Math.PI / 2.5;
  perceptronGroup.add(outputRing);
  const outputLabel = makeLabelPlane('OUTPUT', '#c5fbff', 0.78, 0.17, 38);
  outputLabel.position.set(2.55, -0.48, 0.12);
  perceptronGroup.add(outputLabel);

  const outputPulse = new THREE.Mesh(new THREE.SphereGeometry(0.065, 20, 16), new THREE.MeshBasicMaterial({ color: 0xc3fbff, transparent: true, opacity: 0.95 }));
  perceptronGroup.add(outputPulse);

  const stageRing = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.0035, 5, 160), new THREE.MeshBasicMaterial({ color: 0x7ecbd8, transparent: true, opacity: 0.15 }));
  stageRing.position.set(-0.05, -0.02, -0.48);
  stageRing.scale.y = 0.52;
  perceptronGroup.add(stageRing);

  perceptronVisuals = {
    inputs, curves, connectionMaterials, inputMaterials, inputNodes, inputPulses,
    weightLabels, weightMarkers, soma, somaMat, innerCore, somaWire, somaRings,
    activationGate, activationMat, outputNode, outputMat, outputHalo, outputRing,
    outputCurve, outputPulse, stageRing
  };
  updatePerceptronVisuals();

  animated.push((t) => {
    soma.rotation.y = t * 0.085;
    innerCore.rotation.set(t * 0.19, t * 0.24, t * 0.11);
    somaWire.rotation.y = -t * 0.065;
    somaRings.forEach((ring, i) => {
      ring.rotation.z += 0.0018 * (i % 2 ? -1 : 1);
      ring.rotation.x += 0.0007 * (i + 1);
    });
    inputs.forEach((item, i) => {
      const strength = Math.abs(perceptronState.inputs[i]);
      item.node.scale.setScalar(0.9 + strength * 0.12 + Math.sin(t * 2.6 + i) * 0.018);
      item.ring.rotation.z = t * (i % 2 ? -0.28 : 0.28) + i * 0.5;
    });
    inputPulses.forEach((pulse, i) => {
      pulse.position.copy(curves[i].getPointAt((t * 0.11 + i * 0.21) % 1));
      pulse.scale.setScalar(0.72 + Math.abs(perceptronState.inputs[i]) * 0.35);
    });
    const firing = t - perceptronFireStart < 1.35;
    const outputPhase = firing ? Math.min(1, (t - perceptronFireStart) / 1.1) : (t * 0.075) % 1;
    outputPulse.position.copy(outputCurve.getPointAt(outputPhase));
    outputPulse.scale.setScalar(firing ? 1.25 : 0.78);
    outputHalo.scale.setScalar(0.4 + (Math.sin(t * 2.4) + 1) * 0.025);
    outputRing.rotation.z = t * 0.32;
    stageRing.rotation.z = Math.sin(t * 0.08) * 0.05;
  });
}

function updatePerceptronVisuals() {
  const result = perceptronResult();
  if (perceptronVisuals) {
    perceptronVisuals.connectionMaterials.forEach((mat, i) => {
      const weight = perceptronState.weights[i];
      const strength = Math.min(1, Math.abs(perceptronState.inputs[i] * weight) / 1.6);
      mat.color.setHex(weight >= 0 ? 0x57e6f4 : 0xf3a5ba);
      mat.opacity = 0.16 + strength * 0.62;
      perceptronVisuals.inputMaterials[i].emissiveIntensity = 0.18 + Math.abs(perceptronState.inputs[i]) * 0.8;
      perceptronVisuals.weightMarkers[i].material.color.setHex(weight >= 0 ? 0x75edf6 : 0xf3a5ba);
      perceptronVisuals.weightMarkers[i].material.emissive.setHex(weight >= 0 ? 0x1b9baa : 0x93465b);
      setLabelPlaneText(perceptronVisuals.weightLabels[i], 'W' + (i + 1) + ' ' + signedNumber(weight), weight >= 0 ? '#aef8ff' : '#ffc4d2', 30);
    });
    const signalStrength = Math.max(0, Math.min(1, Math.abs(result.output) / 2.5));
    perceptronVisuals.somaMat.emissiveIntensity = 0.42 + Math.min(1, Math.abs(result.net) / 2.4) * 0.7;
    perceptronVisuals.innerCore.scale.setScalar(0.85 + Math.min(0.32, Math.abs(result.net) * 0.055));
    perceptronVisuals.activationMat.opacity = 0.18 + Math.min(0.7, Math.abs(result.net) / 2.5);
    perceptronVisuals.outputMat.emissiveIntensity = 0.25 + signalStrength * 1.25;
    perceptronVisuals.outputNode.scale.setScalar(0.88 + signalStrength * 0.26);
  }
  const inputLabels = perceptronState.inputs.map((v, i) => 'x' + (i + 1) + '=' + signedNumber(v)).join('  ·  ');
  const weightLabels = perceptronState.weights.map((v, i) => 'w' + (i + 1) + '=' + signedNumber(v)).join('  ·  ');
  const formulaParts = perceptronState.inputs.map((value, i) => {
    const product = value * perceptronState.weights[i];
    const sign = product < 0 ? (i === 0 ? '− ' : ' − ') : (i === 0 ? '' : ' + ');
    return sign + Math.abs(value).toFixed(2) + '×' + Math.abs(perceptronState.weights[i]).toFixed(2);
  });
  const formula = formulaParts.join('') + (perceptronState.bias < 0 ? ' − ' : ' + ') + Math.abs(perceptronState.bias).toFixed(2);
  const panel = document.getElementById('perceptronPanel');
  if (panel) {
    perceptronState.inputs.forEach((value, i) => {
      const slider = document.getElementById('pInput' + i);
      const output = document.getElementById('pInputValue' + i);
      if (slider) slider.value = String(value);
      if (output) output.textContent = signedNumber(value);
      const weightSlider = document.getElementById('pWeight' + i);
      const weightOutput = document.getElementById('pWeightValue' + i);
      if (weightSlider) weightSlider.value = String(perceptronState.weights[i]);
      if (weightOutput) weightOutput.textContent = signedNumber(perceptronState.weights[i]);
    });
    const bias = document.getElementById('pBias');
    const biasValue = document.getElementById('pBiasValue');
    if (bias) bias.value = String(perceptronState.bias);
    if (biasValue) biasValue.textContent = signedNumber(perceptronState.bias);
    const activation = document.getElementById('pActivation');
    if (activation) activation.value = perceptronState.activation;
    const net = document.getElementById('pNet');
    const output = document.getElementById('pOutput');
    const formulaOutput = document.getElementById('pFormula');
    if (net) net.textContent = signedNumber(result.net, 3);
    if (output) output.textContent = result.output.toFixed(3);
    if (formulaOutput) formulaOutput.textContent = formula;
  }
  if (currentExperience === 'ai' && currentTab === 'perceptron') {
    const note = document.getElementById('fieldNote');
    if (note) note.textContent = 'Σ(xᵢ × wᵢ) + b = ' + signedNumber(result.net, 3) + '  →  ' + perceptronState.activation.toUpperCase() + '  →  ' + result.output.toFixed(3) + '. ' + inputLabels + '. ' + weightLabels + '.';
  }
}

function buildArchitecture() {
  const frameMat = new THREE.MeshPhysicalMaterial({
    color: 0x102338, metalness: 0.72, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.18
  });
  const panelMat = new THREE.MeshPhysicalMaterial({
    color: 0x173b53, metalness: 0.42, roughness: 0.2, clearcoat: 0.95,
    emissive: 0x062b3e, emissiveIntensity: 0.34
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x23788c, metalness: 0.24, roughness: 0.16, transparent: true,
    opacity: 0.38, clearcoat: 1, depthWrite: false
  });
  const cyanMat = new THREE.MeshPhysicalMaterial({
    color: 0x75eaf3, metalness: 0.35, roughness: 0.19,
    emissive: 0x14798a, emissiveIntensity: 0.7, clearcoat: 1
  });
  const violetMat = new THREE.MeshPhysicalMaterial({
    color: 0xaaa0ff, metalness: 0.36, roughness: 0.2,
    emissive: 0x403b91, emissiveIntensity: 0.48, clearcoat: 1
  });
  const amberMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0bd83, metalness: 0.32, roughness: 0.23,
    emissive: 0x74431d, emissiveIntensity: 0.35, clearcoat: 0.9
  });
  const lineMat = new THREE.MeshBasicMaterial({
    color: 0x66dce9, transparent: true, opacity: 0.43,
    blending: THREE.AdditiveBlending
  });

  function plate(parent, width, height, depth, material, x, y, z, label, labelColor = '#d7faff') {
    const radius = Math.min(width, height) * 0.14;
    const geometry = new THREE.ExtrudeGeometry(roundedPanelShape(width, height, radius), {
      depth, bevelEnabled: true, bevelSegments: 3, steps: 1,
      bevelSize: 0.016, bevelThickness: 0.018, curveSegments: 12
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (label) {
      const tag = makeLabelPlane(label, labelColor, width * 0.78, Math.min(0.15, height * 0.28), 46);
      tag.position.set(x, y, z + depth + 0.035);
      parent.add(tag);
    }
    return mesh;
  }

  function bead(parent, position, radius, material, segments = 16) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, Math.max(10, segments - 2)), material);
    mesh.position.copy(position);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function flow(points, offsetBase = 0) {
    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 56, 0.009, 7, false), lineMat);
    architectureGroup.add(tube);
    for (let i = 0; i < 3; i++) {
      const dot = bead(architectureGroup, curve.getPointAt(i / 3), 0.024, cyanMat, 12);
      aiFlowDots.push({ mesh: dot, curve, offset: (i / 3 + offsetBase) % 1 });
    }
  }

  // A low-profile instrument deck anchors the model and gives it a composed,
  // engineered silhouette rather than a floating cluster of primitive shapes.
  const deck = plate(architectureGroup, 4.95, 1.88, 0.12, frameMat, 0, 0.02, -0.58, null);
  const deckInset = plate(architectureGroup, 4.78, 1.72, 0.045, panelMat, 0, 0.02, -0.405, null);
  deckInset.material = panelMat;
  const deckRim = new THREE.Mesh(
    new THREE.BoxGeometry(4.62, 0.012, 0.018),
    new THREE.MeshBasicMaterial({ color: 0x4abed0, transparent: true, opacity: 0.62 })
  );
  deckRim.position.set(0, -0.79, -0.30);
  architectureGroup.add(deckRim);

  // Input embeddings: three individually machined token capsules and a learned
  // vector column, each connected to the first transformer block.
  const inputX = -2.14;
  const inputSpecs = [
    { label: 'THE', y: 0.43 },
    { label: 'IDEA', y: 0.02 },
    { label: 'GROWS', y: -0.39 }
  ];
  inputSpecs.forEach((spec, i) => {
    plate(architectureGroup, 0.56, 0.30, 0.15, frameMat, inputX, spec.y, 0.02, spec.label, '#b7d8e8');
    const inset = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.012, 0.018),
      new THREE.MeshBasicMaterial({ color: i === 1 ? 0xa69cff : 0x65d9e7, transparent: true, opacity: 0.7 })
    );
    inset.position.set(inputX, spec.y - 0.105, 0.205);
    architectureGroup.add(inset);
  });
  const embedBars = [];
  for (let i = 0; i < 6; i++) {
    const h = 0.2 + ((i * 7) % 5) * 0.075;
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027, 0.038, h, 12, 2, false),
      i % 3 === 0 ? cyanMat : (i % 3 === 1 ? violetMat : amberMat)
    );
    bar.position.set(-1.60 + (i % 2) * 0.10, -0.12 + h * 0.5 + Math.floor(i / 2) * 0.015, 0.02);
    bar.castShadow = true;
    architectureGroup.add(bar);
    embedBars.push(bar);
  }
  const embedLabel = makeLabelPlane('TOKEN EMBEDDINGS', '#8ddde8', 0.92, 0.14, 38);
  embedLabel.position.set(-1.58, -0.65, 0.04);
  architectureGroup.add(embedLabel);

  // Three complete transformer blocks. Every block contains a four-head
  // attention assembly, a feed-forward matrix, normalization rings and a
  // visible residual path inside a bevelled metal-and-glass housing.
  const blockXs = [-0.88, 0.12, 1.12];
  const blockRotors = [];
  blockXs.forEach((x, blockIndex) => {
    plate(architectureGroup, 0.83, 1.52, 0.46, frameMat, x, 0.02, -0.30, null);
    plate(architectureGroup, 0.70, 1.38, 0.085, panelMat, x, 0.02, 0.145, null);
    plate(architectureGroup, 0.63, 0.58, 0.045, glassMat, x, 0.38, 0.245, null);
    plate(architectureGroup, 0.63, 0.59, 0.045, glassMat, x, -0.34, 0.245, null);

    const layerLabel = makeLabelPlane('LAYER 0' + (blockIndex + 1), '#d2f8fb', 0.58, 0.12, 36);
    layerLabel.position.set(x, 0.70, 0.23);
    architectureGroup.add(layerLabel);
    const attnLabel = makeLabelPlane('MULTI-HEAD ATTENTION', '#9beaf2', 0.54, 0.095, 27);
    attnLabel.position.set(x, 0.15, 0.30);
    architectureGroup.add(attnLabel);
    const mlpLabel = makeLabelPlane('FEED FORWARD', '#c4bfff', 0.50, 0.095, 28);
    mlpLabel.position.set(x, -0.57, 0.30);
    architectureGroup.add(mlpLabel);

    const headColors = [cyanMat, violetMat, amberMat, cyanMat];
    const headRings = [];
    for (let h = 0; h < 4; h++) {
      const hx = x + (h - 1.5) * 0.135;
      const head = bead(architectureGroup, new THREE.Vector3(hx, 0.43, 0.335), 0.052, headColors[h], 18);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.071, 0.005, 6, 32),
        new THREE.MeshBasicMaterial({ color: h === 1 ? 0xa69cff : 0x71e6ef, transparent: true, opacity: 0.65 })
      );
      ring.position.copy(head.position);
      architectureGroup.add(ring);
      headRings.push(ring);
    }
    blockRotors.push(...headRings);

    // Learned feature projections inside the feed-forward sublayer.
    const neuronRows = [];
    for (let row = 0; row < 3; row++) {
      const rowNodes = [];
      for (let col = 0; col < 4; col++) {
        const nodeX = x + (col - 1.5) * 0.125;
        const nodeY = -0.22 - row * 0.105;
        const node = bead(
          architectureGroup,
          new THREE.Vector3(nodeX, nodeY, 0.34),
          0.026 + (row === 1 ? 0.004 : 0),
          row === 1 ? violetMat : cyanMat,
          12
        );
        rowNodes.push(node.position.clone());
      }
      neuronRows.push(rowNodes);
    }
    for (let row = 0; row < neuronRows.length - 1; row++) {
      neuronRows[row].forEach((p, index) => {
        neuronRows[row + 1].forEach((q, nextIndex) => {
          if ((index + nextIndex + blockIndex) % 2 === 0) {
            const link = new THREE.Mesh(
              new THREE.CylinderGeometry(0.003, 0.003, p.distanceTo(q), 5, 1),
              new THREE.MeshBasicMaterial({ color: 0x8c9feb, transparent: true, opacity: 0.35 })
            );
            link.position.copy(p).add(q).multiplyScalar(0.5);
            link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
            architectureGroup.add(link);
          }
        });
      });
    }

    // Residual connection loops around each block, visible in the foreground.
    const residualCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x + 0.30, 0.57, 0.42),
      new THREE.Vector3(x + 0.43, 0.44, 0.52),
      new THREE.Vector3(x + 0.45, 0.02, 0.52),
      new THREE.Vector3(x + 0.43, -0.43, 0.52),
      new THREE.Vector3(x + 0.30, -0.52, 0.42)
    ]);
    architectureGroup.add(new THREE.Mesh(
      new THREE.TubeGeometry(residualCurve, 36, 0.008, 7, false),
      new THREE.MeshBasicMaterial({ color: 0xf0bd83, transparent: true, opacity: 0.62 })
    ));
    const rotor = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.0045, 6, 96),
      new THREE.MeshBasicMaterial({ color: 0x56dbe9, transparent: true, opacity: 0.38 })
    );
    rotor.position.set(x, 0.02, -0.34);
    rotor.rotation.set(0.36, blockIndex * 0.28, 0.15);
    architectureGroup.add(rotor);
    aiOrbitRings.push(rotor);
  });

  // Dedicated residual/data buses connect the embedding stage, transformer
  // blocks and the final probability projection.
  flow([
    new THREE.Vector3(-1.84, 0.02, 0.20),
    new THREE.Vector3(-1.42, 0.02, 0.36),
    new THREE.Vector3(-1.28, 0.02, 0.36)
  ], 0.08);
  for (let i = 0; i < blockXs.length - 1; i++) {
    flow([
      new THREE.Vector3(blockXs[i] + 0.43, 0.03, 0.26),
      new THREE.Vector3(blockXs[i] + 0.63, 0.20, 0.34),
      new THREE.Vector3(blockXs[i + 1] - 0.63, 0.20, 0.34),
      new THREE.Vector3(blockXs[i + 1] - 0.43, 0.03, 0.26)
    ], i * 0.17);
  }
  flow([
    new THREE.Vector3(blockXs[2] + 0.44, 0.03, 0.24),
    new THREE.Vector3(1.77, 0.03, 0.34),
    new THREE.Vector3(1.94, 0.03, 0.34)
  ], 0.33);

  // Output projection: a refined probability histogram rather than a single
  // floating orb. Heights represent candidate-token scores.
  const outputValues = [0.18, 0.30, 0.55, 0.84, 0.43, 0.24, 0.36];
  outputValues.forEach((value, i) => {
    const h = 0.18 + value * 0.55;
    const x = 2.12 + (i - 3) * 0.095;
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.035, h, 12, 2, false),
      i === 3 ? amberMat : (i % 2 ? cyanMat : violetMat)
    );
    bar.position.set(x, -0.42 + h / 2, 0.17);
    bar.castShadow = true;
    architectureGroup.add(bar);
  });
  const outputTitle = makeLabelPlane('OUTPUT PROJECTION', '#f0d0a6', 1.02, 0.14, 34);
  outputTitle.position.set(2.12, 0.72, 0.20);
  architectureGroup.add(outputTitle);
  const prediction = plate(architectureGroup, 0.54, 0.26, 0.12, frameMat, 2.12, 0.13, 0.07, 'NEXT', '#f6e1bf');
  prediction.material = frameMat;

  // Sparse edge lights, alignment pins and instrument-grade floor markers.
  [-2.32, -1.63, -0.88, 0.12, 1.12, 2.12].forEach((x, i) => {
    const pin = bead(architectureGroup, new THREE.Vector3(x, -0.79, -0.24), 0.026, i % 2 ? violetMat : cyanMat, 12);
    pin.scale.set(1.35, 0.35, 1.0);
  });
  const title = makeLabelPlane('TRANSFORMER  /  LAYERED COMPUTATION', '#9bb8c9', 2.35, 0.14, 31);
  title.position.set(0, 1.12, 0.0);
  architectureGroup.add(title);

  animated.push((t) => {
    blockRotors.forEach((ring, i) => {
      ring.rotation.z = t * (i % 2 ? -0.22 : 0.22);
      ring.material.opacity = 0.48 + (Math.sin(t * 2.1 + i) + 1) * 0.12;
    });
    embedBars.forEach((bar, i) => {
      bar.scale.y = 0.78 + (Math.sin(t * 1.7 + i * 0.8) + 1) * 0.13;
    });
    architectureGroup.rotation.y = Math.sin(t * 0.16) * 0.035;
  });
}
const attentionVocabulary = ['THE', 'CAT', 'SAT', 'ON', 'THE', 'MAT'];
const attentionWeightRows = [
  [0.46, 0.11, 0.09, 0.12, 0.08, 0.10],
  [0.08, 0.48, 0.13, 0.09, 0.07, 0.11],
  [0.08, 0.18, 0.43, 0.15, 0.05, 0.07],
  [0.06, 0.18, 0.33, 0.24, 0.06, 0.09],
  [0.11, 0.08, 0.09, 0.12, 0.47, 0.09],
  [0.08, 0.12, 0.16, 0.10, 0.09, 0.41]
];
const attentionTokenX = attentionVocabulary.map((_, i) => -2.45 + i * 0.98);
let attentionCore = null;
let attentionContextBars = [];
let attentionPods = [];

function roundedPanelShape(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function makeCanvasLabel(text, color = '#d9faff', fontSize = 74) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '600 ' + fontSize + 'px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function makeLabelPlane(text, color, width, height, fontSize = 74) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: makeCanvasLabel(text, color, fontSize),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  return mesh;
}

function makeAttentionToken(label, index) {
  const group = new THREE.Group();
  const accent = index === attentionQueryIndex ? 0x71e8f4 : 0x6a829c;
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x15243a,
    metalness: 0.42,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    emissive: new THREE.Color(accent),
    emissiveIntensity: index === attentionQueryIndex ? 0.28 : 0.06,
    transparent: true,
    opacity: 0.96
  });
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedPanelShape(0.76, 0.39, 0.12), {
      depth: 0.13,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      curveSegments: 14
    }),
    bodyMaterial
  );
  body.position.z = -0.08;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.tokenIndex = index;
  group.add(body);

  const labelMesh = makeLabelPlane(label, index === attentionQueryIndex ? '#d5fbff' : '#c1d0df', 0.57, 0.22, 72);
  labelMesh.position.z = 0.095;
  group.add(labelMesh);

  const selectionRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.008, 7, 72),
    new THREE.MeshBasicMaterial({ color: 0x64e4ef, transparent: true, opacity: index === attentionQueryIndex ? 0.88 : 0.13 })
  );
  selectionRing.position.z = -0.11;
  group.add(selectionRing);
  group.userData.selectionRing = selectionRing;
  group.userData.body = body;
  group.userData.tokenIndex = index;

  const score = makeLabelPlane('0.00', '#86dce7', 0.28, 0.105, 48);
  score.position.set(0, 0.36, 0.08);
  group.add(score);
  group.userData.scoreLabel = score;

  group.position.set(attentionTokenX[index], -1.48, 0.22);
  attentionGroup.add(group);
  attentionTokens.push(group);
  attentionPickMeshes.push(body);
  return group;
}

function clearAttentionArcs() {
  attentionArcMeshes.forEach((mesh) => {
    attentionGroup.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
  attentionArcMeshes.length = 0;
  attentionParticles.forEach((item) => {
    attentionGroup.remove(item.mesh);
    item.mesh.geometry.dispose();
    item.mesh.material.dispose();
  });
  attentionParticles.length = 0;
}

function refreshAttentionWeights() {
  clearAttentionArcs();
  attentionWeightBars.forEach((bar) => {
    if (bar) { attentionGroup.remove(bar); bar.geometry.dispose(); bar.material.dispose(); }
  });
  attentionWeightBars.length = 0;
  const weights = attentionWeightRows[attentionQueryIndex];

  attentionTokens.forEach((token, i) => {
    const selected = i === attentionQueryIndex;
    token.userData.selectionRing.material.opacity = selected ? 0.95 : 0.12 + weights[i] * 0.38;
    token.userData.selectionRing.material.color.set(selected ? 0x8bf6ff : 0x718ea8);
    token.userData.body.material.emissiveIntensity = selected ? 0.36 : 0.04 + weights[i] * 0.12;
    token.userData.scoreLabel.material.map.dispose();
    token.userData.scoreLabel.material.map = makeCanvasLabel(weights[i].toFixed(2), selected ? '#b9fbff' : '#94b6cb', 48);
    token.userData.scoreLabel.material.needsUpdate = true;

    const barHeight = 0.16 + weights[i] * 0.78;
    const barMaterial = new THREE.MeshStandardMaterial({
      color: selected ? 0x78eaf4 : (i % 2 ? 0x4c9db8 : 0x817dc8),
      metalness: 0.3,
      roughness: 0.26,
      emissive: selected ? 0x1c98a9 : 0x193b60,
      emissiveIntensity: 0.38 + weights[i] * 0.35
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.075, barHeight, 0.075), barMaterial);
    bar.position.set(attentionTokenX[i], -0.93 + barHeight / 2, -0.13);
    bar.castShadow = true;
    attentionGroup.add(bar);
    attentionWeightBars[i] = bar;
  });

  // Weighted links from the selected query to the other tokens.
  const queryPosition = attentionTokens[attentionQueryIndex].position.clone();
  weights.forEach((weight, i) => {
    const keyPosition = attentionTokens[i].position.clone();
    const height = 0.02 + weight * 0.95;
    const mid = new THREE.Vector3(
      (queryPosition.x + keyPosition.x) * 0.5,
      -0.18 + height,
      0.62 + weight * 0.22
    );
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(queryPosition.x, queryPosition.y + 0.1, 0.3),
      mid,
      new THREE.Vector3(keyPosition.x, keyPosition.y + 0.12, 0.3)
    ]);
    const colors = [0x62e3ee, 0xa39aff, 0xf0b77e];
    const color = colors[i % 3];
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 44, 0.004 + weight * 0.019, 7, false),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.2 + weight * 0.68,
        blending: THREE.AdditiveBlending
      })
    );
    attentionGroup.add(tube);
    attentionArcMeshes.push(tube);

    const particle = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.026 + weight * 0.018, 0),
      new THREE.MeshBasicMaterial({ color: 0xd7fbff, transparent: true, opacity: 0.95 })
    );
    attentionGroup.add(particle);
    attentionParticles.push({ mesh: particle, curve, offset: i / 6, speed: 0.055 + weight * 0.04 });
  });

  if (attentionCore) {
    attentionCore.material.emissiveIntensity = 0.42 + weights[attentionQueryIndex] * 0.4;
    attentionCore.scale.setScalar(1 + weights[attentionQueryIndex] * 0.1);
  }
}

function buildAttention() {
  const backgroundCount = 520;
  const positions = new Float32Array(backgroundCount * 3);
  const colors = new Float32Array(backgroundCount * 3);
  for (let i = 0; i < backgroundCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 9;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 5;
    positions[i * 3 + 2] = -2.2 - Math.random() * 2;
    const color = new THREE.Color(i % 3 === 0 ? 0x5ce1ee : i % 3 === 1 ? 0xa49bff : 0xe7b27c);
    colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.014, vertexColors: true, transparent: true, opacity: 0.58, sizeAttenuation: true }));
  attentionGroup.add(stars);
  animated.push((t) => { stars.rotation.y = Math.sin(t * 0.08) * 0.025; });

  // Six selectable tokens form the input sequence.
  attentionVocabulary.forEach((word, index) => makeAttentionToken(word, index));

  // Three-dimensional Query / Key / Value projection devices.
  const podSpecs = [
    { letter: 'Q', name: 'QUERY', x: -1.72, color: 0x6fe6f2 },
    { letter: 'K', name: 'KEY', x: 0, color: 0xa69cff },
    { letter: 'V', name: 'VALUE', x: 1.72, color: 0xf0b77e }
  ];
  podSpecs.forEach((spec, i) => {
    const pod = new THREE.Group();
    pod.position.set(spec.x, 0.06, 0.05);
    const shell = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.36, 1),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(spec.color).multiplyScalar(0.62),
        metalness: 0.62,
        roughness: 0.2,
        clearcoat: 1,
        emissive: spec.color,
        emissiveIntensity: 0.42,
        transparent: true,
        opacity: 0.92
      })
    );
    shell.castShadow = true;
    pod.add(shell);
    const wire = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.41, 1),
      new THREE.MeshBasicMaterial({ color: spec.color, wireframe: true, transparent: true, opacity: 0.34 })
    );
    pod.add(wire);
    const letter = makeLabelPlane(spec.letter, '#f4fbff', 0.24, 0.24, 104);
    letter.position.z = 0.39;
    pod.add(letter);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.006, 6, 96),
      new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.52 })
    );
    ring.rotation.x = Math.PI / 2.8;
    pod.add(ring);
    const title = makeLabelPlane(spec.name, i === 0 ? '#8df1f6' : i === 1 ? '#b8afff' : '#f1c79a', 0.72, 0.13, 38);
    title.position.y = -0.63;
    title.position.z = 0.04;
    pod.add(title);
    attentionGroup.add(pod);
    attentionPods.push(pod);
    animated.push((t) => {
      shell.rotation.y = t * (i % 2 ? -0.14 : 0.14);
      wire.rotation.y = -t * 0.1;
      ring.rotation.z = t * 0.07 * (i % 2 ? -1 : 1);
      pod.position.y = 0.06 + Math.sin(t * 0.8 + i) * 0.025;
    });
  });

  // Multi-head attention core with three separate orbital planes.
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x2b758f,
    metalness: 0.5,
    roughness: 0.17,
    transmission: 0.16,
    thickness: 0.6,
    clearcoat: 1,
    emissive: 0x0c809a,
    emissiveIntensity: 0.58
  });
  attentionCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52, 3), coreMat);
  attentionCore.position.set(0, 1.35, -0.18);
  attentionGroup.add(attentionCore);
  const coreWire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.58, 2),
    new THREE.MeshBasicMaterial({ color: 0x98f7ff, wireframe: true, transparent: true, opacity: 0.36 })
  );
  coreWire.position.copy(attentionCore.position);
  attentionGroup.add(coreWire);

  const ringSpecs = [
    { radius: 0.78, color: 0x5bdce9, rot: [0.4, 0.1, 0] },
    { radius: 0.98, color: 0xa49aff, rot: [1.0, 0.4, 0.5] },
    { radius: 1.18, color: 0xf0b77e, rot: [0.2, 1.0, 0.9] }
  ];
  ringSpecs.forEach((spec) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(spec.radius, 0.008, 7, 128),
      new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.66 })
    );
    ring.rotation.set(...spec.rot);
    ring.position.copy(attentionCore.position);
    attentionGroup.add(ring);
    attentionHeadRings.push(ring);
    animated.push((t) => { ring.rotation.z += 0.0015; ring.rotation.x += 0.0007; });
  });
  animated.push((t) => {
    attentionCore.rotation.y = t * 0.12;
    attentionCore.rotation.x = Math.sin(t * 0.16) * 0.08;
    coreWire.rotation.y = -t * 0.16;
    coreWire.rotation.x = t * 0.08;
  });

  // Output context vector: a sculptural column of learned value features.
  const contextGroup = new THREE.Group();
  contextGroup.position.set(2.42, 1.24, 0.05);
  const contextFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.006, 6, 80),
    new THREE.MeshBasicMaterial({ color: 0x71e7f2, transparent: true, opacity: 0.4 })
  );
  contextFrame.rotation.y = Math.PI / 2;
  contextGroup.add(contextFrame);
  for (let i = 0; i < 9; i++) {
    const height = 0.16 + ((i * 7) % 5) * 0.085;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, height, 0.055),
      new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0x62dce8 : i % 3 === 1 ? 0x9c93ed : 0xe2b27f,
        metalness: 0.28,
        roughness: 0.22,
        emissive: i % 3 === 0 ? 0x165869 : i % 3 === 1 ? 0x393363 : 0x5b3e22,
        emissiveIntensity: 0.48
      })
    );
    bar.position.set((i - 4) * 0.085, (height - 0.12) * 0.5, Math.sin(i * 0.7) * 0.06);
    bar.castShadow = true;
    contextGroup.add(bar);
    attentionContextBars.push(bar);
  }
  const contextLabel = makeLabelPlane('CONTEXT', '#9debf3', 1.0, 0.18, 42);
  contextLabel.position.set(0, -0.62, 0.04);
  contextGroup.add(contextLabel);
  attentionGroup.add(contextGroup);

  // Light projection rails tie Q/K/V to the attention core and output.
  const railMat = new THREE.MeshBasicMaterial({ color: 0x6cbed1, transparent: true, opacity: 0.16 });
  const railSpecs = [
    [new THREE.Vector3(-1.72, 0.48, 0.0), new THREE.Vector3(-0.35, 1.15, -0.06), attentionCore.position.clone()],
    [new THREE.Vector3(0, 0.48, 0.0), new THREE.Vector3(0, 0.88, -0.06), attentionCore.position.clone()],
    [new THREE.Vector3(1.72, 0.48, 0.0), new THREE.Vector3(0.9, 1.12, -0.06), attentionCore.position.clone()]
  ];
  railSpecs.forEach((points) => {
    const curve = new THREE.CatmullRomCurve3(points);
    attentionGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.006, 5, false), railMat));
  });

  // Low-profile weight bars and live attention arcs.
  refreshAttentionWeights();
}

function selectAttentionQuery(index) {
  if (index < 0 || index >= attentionTokens.length) return;
  attentionQueryIndex = index;
  refreshAttentionWeights();

  const token = attentionVocabulary[index];
  const note = document.getElementById('fieldNote');
  if (note) note.textContent = 'Query token: "' + token + '". The brighter and thicker links carry more attention weight; the model combines the value vectors into a context-aware representation.';
  const description = document.getElementById('detailDescription');
  if (description) description.textContent = 'The query is now "' + token.toLowerCase() + '". Watch how the attention weights and connection strengths change across the sentence.';
}
function buildGeneration() {
  const chassisMat = new THREE.MeshPhysicalMaterial({
    color: 0x12263a, metalness: 0.74, roughness: 0.22,
    clearcoat: 1, clearcoatRoughness: 0.16
  });
  const darkPanelMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b3950, metalness: 0.42, roughness: 0.2,
    emissive: 0x082b40, emissiveIntensity: 0.42, clearcoat: 1
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x287a8a, metalness: 0.25, roughness: 0.16,
    transparent: true, opacity: 0.3, clearcoat: 1, depthWrite: false
  });
  const cyanMat = new THREE.MeshPhysicalMaterial({
    color: 0x75eaf3, metalness: 0.35, roughness: 0.2,
    emissive: 0x147d8d, emissiveIntensity: 0.68, clearcoat: 1
  });
  const violetMat = new THREE.MeshPhysicalMaterial({
    color: 0xa9a0ff, metalness: 0.34, roughness: 0.2,
    emissive: 0x4a4299, emissiveIntensity: 0.5, clearcoat: 1
  });
  const amberMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2bd80, metalness: 0.3, roughness: 0.22,
    emissive: 0x77431b, emissiveIntensity: 0.42, clearcoat: 1
  });

  function panel(width, height, depth, material, x, y, z, label, color = '#d9faff') {
    const geometry = new THREE.ExtrudeGeometry(
      roundedPanelShape(width, height, Math.min(width, height) * 0.15),
      { depth, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.018, bevelThickness: 0.018, curveSegments: 12 }
    );
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    generationGroup.add(mesh);
    if (label) {
      const labelMesh = makeLabelPlane(label, color, width * 0.78, Math.min(height * 0.32, 0.15), 46);
      labelMesh.position.set(x, y, z + depth + 0.035);
      generationGroup.add(labelMesh);
    }
    return mesh;
  }

  function capsuleParticle(curve, offset, speed, index) {
    const material = index % 3 === 0 ? cyanMat : (index % 3 === 1 ? violetMat : amberMat);
    const particle = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 1), material);
    particle.castShadow = true;
    generationGroup.add(particle);
    aiFlowCurves.push({ mesh: particle, curve, offset, speed });
  }

  function stream(points, count, speed) {
    const curve = new THREE.CatmullRomCurve3(points);
    generationGroup.add(new THREE.Mesh(
      new THREE.TubeGeometry(curve, 90, 0.012, 7, false),
      new THREE.MeshBasicMaterial({ color: 0x66dce9, transparent: true, opacity: 0.26 })
    ));
    for (let i = 0; i < count; i++) capsuleParticle(curve, i / count, speed + (i % 4) * 0.003, i);
    return curve;
  }

  // Left: prompt tokens are real beveled plates, not cubes drifting through space.
  const promptTokens = [
    { word: 'A', y: 0.48 },
    { word: 'NEW', y: 0.04 },
    { word: 'IDEA', y: -0.40 }
  ];
  promptTokens.forEach((token, i) => {
    panel(0.54, 0.30, 0.15, chassisMat, -2.27, token.y, 0.06, token.word, '#b9dbe8');
    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.012, 0.014),
      new THREE.MeshBasicMaterial({ color: i === 1 ? 0xa99fff : 0x70e2ed, transparent: true, opacity: 0.72 })
    );
    accent.position.set(-2.27, token.y - 0.105, 0.235);
    generationGroup.add(accent);
  });
  const promptLabel = makeLabelPlane('PROMPT  /  CONTEXT', '#9bb8ca', 1.02, 0.14, 35);
  promptLabel.position.set(-2.25, 0.90, 0.04);
  generationGroup.add(promptLabel);

  // Token embedding matrix: a compact set of learned feature dimensions with
  // a clear depth profile and separate colour channels.
  const embeddingGroup = new THREE.Group();
  embeddingGroup.position.set(-1.48, 0.0, 0.02);
  generationGroup.add(embeddingGroup);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const height = 0.15 + ((row * 3 + col * 2) % 5) * 0.065;
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.021, 0.028, height, 12, 2, false),
        (row + col) % 3 === 0 ? cyanMat : ((row + col) % 3 === 1 ? violetMat : amberMat)
      );
      bar.position.set((col - 1) * 0.09, -0.34 + row * 0.17 + height * 0.35, (col - 1) * 0.045);
      bar.castShadow = true;
      embeddingGroup.add(bar);
    }
  }
  const embeddingHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.40, 0.006, 7, 80),
    new THREE.MeshBasicMaterial({ color: 0x69dce9, transparent: true, opacity: 0.48 })
  );
  embeddingHalo.rotation.x = Math.PI / 2.3;
  embeddingGroup.add(embeddingHalo);
  const embeddingLabel = makeLabelPlane('EMBEDDING', '#8cdae6', 0.84, 0.13, 36);
  embeddingLabel.position.set(-1.47, -0.76, 0.02);
  generationGroup.add(embeddingLabel);

  // Decoder chamber: a custom layered enclosure with attention, feed-forward,
  // and normalization stages. Its internals remain visible through the glass.
  panel(1.02, 1.68, 0.52, chassisMat, -0.36, 0.02, -0.34, null);
  panel(0.89, 1.53, 0.08, darkPanelMat, -0.36, 0.02, 0.19, null);
  panel(0.82, 0.36, 0.045, glassMat, -0.36, 0.48, 0.29, null);
  panel(0.82, 0.36, 0.045, glassMat, -0.36, 0.02, 0.29, null);
  panel(0.82, 0.36, 0.045, glassMat, -0.36, -0.44, 0.29, null);

  const decoderTitle = makeLabelPlane('DECODER STACK', '#d2f8fb', 0.95, 0.14, 39);
  decoderTitle.position.set(-0.36, 0.94, 0.06);
  generationGroup.add(decoderTitle);
  const layerLabels = [
    { text: 'CAUSAL ATTENTION', y: 0.48, color: '#91eff6' },
    { text: 'FEED-FORWARD', y: 0.02, color: '#c4baff' },
    { text: 'RESIDUAL / NORM', y: -0.44, color: '#f0c99e' }
  ];
  layerLabels.forEach((item) => {
    const tag = makeLabelPlane(item.text, item.color, 0.69, 0.095, 25);
    tag.position.set(-0.36, item.y - 0.12, 0.38);
    generationGroup.add(tag);
  });

  // Head assemblies in the causal-attention layer.
  const headRings = [];
  for (let i = 0; i < 4; i++) {
    const x = -0.36 + (i - 1.5) * 0.15;
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 16, 12),
      i % 2 ? violetMat : cyanMat
    );
    node.position.set(x, 0.57, 0.40);
    generationGroup.add(node);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.061, 0.004, 6, 28),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xaaa0ff : 0x73e7f1, transparent: true, opacity: 0.6 })
    );
    ring.position.copy(node.position);
    generationGroup.add(ring);
    headRings.push(ring);
  }

  // Feed-forward sublayer: a small but fully connected learned feature network.
  const feedNodes = [];
  for (let row = 0; row < 3; row++) {
    const rowNodes = [];
    for (let col = 0; col < 5; col++) {
      const p = new THREE.Vector3(-0.36 + (col - 2) * 0.125, -0.02 - row * 0.085, 0.405);
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 12, 10),
        row === 1 ? violetMat : cyanMat
      );
      node.position.copy(p);
      generationGroup.add(node);
      rowNodes.push(p);
    }
    feedNodes.push(rowNodes);
  }
  for (let row = 0; row < feedNodes.length - 1; row++) {
    feedNodes[row].forEach((p, i) => {
      feedNodes[row + 1].forEach((q, j) => {
        if ((i + j) % 2 === 0) {
          const link = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0028, 0.0028, p.distanceTo(q), 5, 1),
            new THREE.MeshBasicMaterial({ color: 0x9b9be8, transparent: true, opacity: 0.48 })
          );
          link.position.copy(p).add(q).multiplyScalar(0.5);
          link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
          generationGroup.add(link);
        }
      });
    });
  }

  const chamberRotor = new THREE.Mesh(
    new THREE.TorusGeometry(0.67, 0.006, 7, 112),
    new THREE.MeshBasicMaterial({ color: 0x65dce9, transparent: true, opacity: 0.48 })
  );
  chamberRotor.position.set(-0.36, 0.02, -0.30);
  chamberRotor.rotation.set(0.4, 0.2, 0.1);
  generationGroup.add(chamberRotor);

  // Logits and softmax are shown as a calibrated probability field with one
  // selected continuation, rather than a decorative floating wireframe orb.
  const logitsCenterX = 1.22;
  const logitsValues = [0.22, 0.35, 0.18, 0.78, 0.49, 0.28, 0.60, 0.15, 0.32];
  const probabilityBars = [];
  logitsValues.forEach((value, i) => {
    const height = 0.14 + value * 0.66;
    const x = logitsCenterX + (i - 4) * 0.115;
    const material = i === 3 ? amberMat : (i % 2 ? cyanMat : violetMat);
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.035, height, 12, 2, false),
      material
    );
    bar.position.set(x, -0.37 + height * 0.5, 0.12);
    bar.castShadow = true;
    generationGroup.add(bar);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.029, 12, 10),
      material
    );
    cap.position.set(x, -0.37 + height, 0.12);
    generationGroup.add(cap);
    probabilityBars.push({ bar, cap, baseHeight: height, selected: i === 3 });
  });
  const logitsLabel = makeLabelPlane('NEXT-TOKEN LOGITS', '#a8d7e4', 1.08, 0.14, 34);
  logitsLabel.position.set(logitsCenterX, 0.84, 0.10);
  generationGroup.add(logitsLabel);

  // The chosen next token sits in a separate, illuminated output capsule.
  panel(0.64, 0.46, 0.18, chassisMat, 2.31, 0.10, 0.05, 'LIGHT', '#f7e0b8');
  const outputHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.43, 0.007, 7, 96),
    new THREE.MeshBasicMaterial({ color: 0xf0bd80, transparent: true, opacity: 0.55 })
  );
  outputHalo.position.set(2.31, 0.10, -0.03);
  outputHalo.rotation.x = Math.PI / 2.2;
  generationGroup.add(outputHalo);
  const outputLabel = makeLabelPlane('NEXT TOKEN', '#f0c99e', 0.88, 0.13, 35);
  outputLabel.position.set(2.31, -0.48, 0.10);
  generationGroup.add(outputLabel);

  // A single continuous path shows autoregressive progression from context,
  // through the decoder and probability distribution, to the selected token.
  const generationPath = stream([
    new THREE.Vector3(-2.02, -0.70, 0.20),
    new THREE.Vector3(-1.58, -0.58, 0.28),
    new THREE.Vector3(-1.03, -0.12, 0.36),
    new THREE.Vector3(-0.62, -0.12, 0.42),
    new THREE.Vector3(0.34, -0.12, 0.42),
    new THREE.Vector3(0.78, -0.18, 0.34),
    new THREE.Vector3(1.73, -0.10, 0.28),
    new THREE.Vector3(2.02, 0.10, 0.24)
  ], 13, 0.046);

  // Thin optical rails make the order of operations legible without clutter.
  const railMaterial = new THREE.MeshBasicMaterial({ color: 0x5bcfdf, transparent: true, opacity: 0.18 });
  [
    [new THREE.Vector3(-1.92, 0.02, -0.20), new THREE.Vector3(-1.12, 0.02, -0.20)],
    [new THREE.Vector3(0.22, 0.02, -0.22), new THREE.Vector3(0.68, 0.02, -0.22)],
    [new THREE.Vector3(1.78, 0.02, -0.20), new THREE.Vector3(1.98, 0.02, -0.20)]
  ].forEach((pair) => {
    generationGroup.add(new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, pair[0].distanceTo(pair[1]), 6, 1),
      railMaterial
    ));
    const rail = generationGroup.children[generationGroup.children.length - 1];
    rail.position.copy(pair[0]).add(pair[1]).multiplyScalar(0.5);
    rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pair[1].clone().sub(pair[0]).normalize());
  });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(4.92, 0.045, 0.82),
    new THREE.MeshPhysicalMaterial({ color: 0x102236, metalness: 0.76, roughness: 0.26, clearcoat: 1 })
  );
  base.position.set(0, -0.96, -0.30);
  base.castShadow = true;
  generationGroup.add(base);
  const title = makeLabelPlane('AUTOREGRESSIVE GENERATION  /  TOKEN BY TOKEN', '#9cbccc', 2.9, 0.14, 30);
  title.position.set(0, 1.18, -0.05);
  generationGroup.add(title);

  animated.push((t) => {
    chamberRotor.rotation.z = t * 0.13;
    chamberRotor.rotation.x = 0.4 + Math.sin(t * 0.31) * 0.05;
    headRings.forEach((ring, i) => {
      ring.rotation.z = t * (i % 2 ? -0.19 : 0.19);
      ring.material.opacity = 0.43 + (Math.sin(t * 2 + i) + 1) * 0.13;
    });
    embeddingGroup.rotation.y = Math.sin(t * 0.36) * 0.08;
    probabilityBars.forEach((item, i) => {
      const pulse = item.selected ? 0.08 : 0.025;
      const scale = 1 + Math.sin(t * 1.5 + i * 0.55) * pulse;
      item.bar.scale.y = scale;
      item.cap.position.y = -0.37 + item.baseHeight * scale;
      if (item.selected) item.bar.material.emissiveIntensity = 0.42 + (Math.sin(t * 3.2) + 1) * 0.16;
    });
    outputHalo.scale.setScalar(1 + Math.sin(t * 2.2) * 0.045);
    generationGroup.rotation.y = Math.sin(t * 0.15 + 0.8) * 0.028;
  });
}
buildPerceptron();
buildArchitecture();
buildAttention();
buildGeneration();

const humanContent = {
  neuron: {
    kicker: 'BIOLOGICAL INTELLIGENCE / 001',
    title: 'A living <em>network.</em>',
    description: 'Explore a cortical neuron rebuilt from a published laboratory tracing, with measured soma, axon, basal dendrites and apical dendritic branches.',
    note: 'This 3D form is built from a published Golgi–Cox reconstruction: 492 measured bifurcations, 500 terminal tips, a soma, dendritic arbor and axon.',
    number: '001'
  },
  synapse: {
    kicker: 'BIOLOGICAL INTELLIGENCE / 002',
    title: 'The synaptic <em>junction.</em>',
    description: 'Follow a chemical signal from the presynaptic axon terminal to the postsynaptic dendrite: vesicles release neurotransmitters, which diffuse across the cleft and bind to receptors.',
    note: 'An arriving action potential opens voltage-gated calcium channels. Calcium helps trigger vesicle fusion; neurotransmitters cross the synaptic cleft and bind postsynaptic receptors, initiating a new response.',
    number: '002'
  },
  regions: {
    kicker: 'BIOLOGICAL INTELLIGENCE / 003',
    title: 'A map of <em>thought.</em>',
    description: 'Explore the frontal, parietal, temporal and occipital lobes on a detailed anatomical brain, alongside the cerebellum and brainstem.',
    note: 'Frontal: planning and movement · Parietal: touch and spatial awareness · Temporal: hearing and memory · Occipital: vision. The cerebellum coordinates movement; the brainstem supports vital functions.',
    number: '003'
  }
};
const aiContent = {
  perceptron: {
    kicker: 'ARTIFICIAL INTELLIGENCE / 001',
    title: 'One artificial <em>neuron.</em>',
    description: 'Follow four input signals as the perceptron weighs, combines and activates them to produce a single output.',
    note: 'A perceptron computes z = Σ(xᵢ × wᵢ) + b, then passes the result through an activation function.',
    number: '001'
  },
  architecture: {
    kicker: 'ARTIFICIAL INTELLIGENCE / 002',
    title: 'Inside the <em>machine.</em>',
    description: 'A modern AI model transforms inputs through layers of learned numerical representations.',
    note: 'Neural networks adjust weights during training so patterns in data can shape future predictions.',
    number: '002'
  },
  attention: {
    kicker: 'ARTIFICIAL INTELLIGENCE / 003',
    title: 'Where tokens <em>connect.</em>',
    description: 'Self-attention lets each token score the relevance of every other token, then blends their value vectors into a context-aware representation.',
    note: 'Select a token to change the query. Stronger and brighter links indicate greater attention weight; the weighted values form the context output.',
    number: '003'
  },
  generation: {
    kicker: 'ARTIFICIAL INTELLIGENCE / 004',
    title: 'From signal to <em>creation.</em>',
    description: 'Generative models learn patterns in data and use them to produce new sequences, images, audio and more.',
    note: 'Autoregressive language models generate text one token at a time, conditioned on the context before it.',
    number: '004'
  }
};

function setDetailTab(kind, tab) {
  currentTab = tab;
  const isHuman = kind === 'human';
  humanDetail.visible = isHuman;
  aiDetail.visible = !isHuman;
  if (isHuman) {
    neuronGroup.visible = tab === 'neuron';
    synapseGroup.visible = tab === 'synapse';
    synapseGroup.scale.setScalar(window.innerWidth < 600 ? 0.62 : 0.9);
    regionsGroup.visible = tab === 'regions';
    if (tab === 'regions') attachRegionBrain();
  } else {
    perceptronGroup.visible = tab === 'perceptron';
    architectureGroup.visible = tab === 'architecture';
    attentionGroup.visible = tab === 'attention';
    generationGroup.visible = tab === 'generation';
    const panel = document.getElementById('perceptronPanel');
    if (panel) panel.classList.toggle('is-hidden', tab !== 'perceptron');
    if (tab === 'perceptron') {
      const mobile = window.innerWidth < 600;
      perceptronGroup.scale.setScalar(mobile ? 0.52 : 0.88);
      perceptronGroup.position.set(mobile ? 0 : -0.85, mobile ? 0.65 : -0.58, 0);
      if (panel) {
        panel.classList.toggle('is-collapsed', mobile);
        const toggle = document.getElementById('perceptronTogglePanel');
        if (toggle) toggle.textContent = mobile ? 'TUNE +' : 'HIDE −';
      }
      camera.position.set(0, mobile ? 0.2 : 0.18, mobile ? 8.7 : 6.6);
      controls.target.set(0, mobile ? 0.9 : 0, 0);
      updatePerceptronVisuals();
    } else {
      perceptronGroup.scale.setScalar(1);
      perceptronGroup.position.set(0, 0, 0);
      camera.position.set(0, 0.18, 6.6);
      controls.target.set(0, 0, 0);
    }
    const compactAI = window.innerWidth < 600;
    attentionGroup.scale.setScalar(compactAI ? 0.48 : 1);
    architectureGroup.scale.setScalar(compactAI ? 0.48 : 1);
    generationGroup.scale.setScalar(compactAI ? 0.48 : 1);
    if (tab === 'architecture' || tab === 'generation') {
      camera.position.set(0, 0.18, compactAI ? 8.7 : 6.6);
      controls.target.set(0, 0, 0);
    }
    controls.update();
  }
  const content = (isHuman ? humanContent : aiContent)[tab];
  document.getElementById('detailKicker').textContent = content.kicker;
  document.getElementById('detailTitle').innerHTML = content.title;
  document.getElementById('detailDescription').textContent = content.description;
  document.getElementById('fieldNote').textContent = content.note;
  document.getElementById('noteNumber').textContent = content.number;
  document.getElementById('detailIndex').textContent = isHuman ? '01' : '02';
  const detailLegend = document.getElementById('detailLegend');
  detailLegend.classList.toggle('is-regions', isHuman && tab === 'regions');
  detailLegend.classList.toggle('is-synapse', isHuman && tab === 'synapse');
  detailLegend.innerHTML = isHuman && tab === 'regions'
    ? BRAIN_REGION_INFO.map((region) => '<span><i class="legend-dot" style="background:#' + region.color.toString(16).padStart(6, '0') + '"></i> ' + region.label.replace(' LOBE', '') + '</span>').join('')
    : (isHuman && tab === 'synapse'
      ? '<span><i class="legend-dot" style="background:#df8f94"></i> PRESYNAPTIC TERMINAL</span><span><i class="legend-dot" style="background:#a99acb"></i> SYNAPTIC VESICLES</span><span><i class="legend-dot" style="background:#7f9bd7"></i> CALCIUM CHANNELS</span><span><i class="legend-dot" style="background:#ffcf78"></i> NEUROTRANSMITTERS</span><span><i class="legend-dot" style="background:#d7b783"></i> SYNAPTIC CLEFT</span><span><i class="legend-dot" style="background:#83eff0"></i> POSTSYNAPTIC RECEPTORS</span><span><i class="legend-dot" style="background:#75b9c1"></i> DENDRITIC SPINE</span>'
      : (isHuman
        ? '<span><i class="legend-dot legend-dot--warm"></i> BIOLOGICAL SIGNAL</span><span><i class="legend-dot legend-dot--cool"></i> NEURAL ACTIVITY</span>'
        : (tab === 'attention'
        ? '<span><i class="legend-dot legend-dot--cool"></i> ATTENTION WEIGHTS</span><span><i class="legend-dot legend-dot--warm"></i> MULTI-HEAD FLOW</span>'
        : (tab === 'perceptron'
          ? '<span><i class="legend-dot legend-dot--cool"></i> INPUT SIGNALS</span><span><i class="legend-dot legend-dot--warm"></i> WEIGHTED OUTPUT</span>'
          : '<span><i class="legend-dot legend-dot--cool"></i> DATA FLOW</span><span><i class="legend-dot legend-dot--warm"></i> MODEL WEIGHTS</span>'))));
  const credit = document.getElementById('detailCredit');
  if (credit) {
    if (isHuman && tab === 'neuron') credit.innerHTML = 'MORPHOLOGY: <a href="https://neuromorpho.org/neuron_info.jsp?neuron_name=Fig-7" target="_blank" rel="noreferrer">NeuroMorpho.Org · NMO_10170 · CC BY 4.0</a> · Ranjan &amp; Mallick (2010)';
    else if (isHuman && tab === 'synapse') credit.textContent = 'CHEMICAL SYNAPSE · ORIGINAL GLB MODEL STORED IN THIS REPOSITORY';
    else if (!isHuman && tab === 'perceptron') credit.textContent = 'SINGLE ARTIFICIAL NEURON · LIVE INPUTS, WEIGHTS & ACTIVATION';
    else if (!isHuman && tab === 'attention') credit.textContent = 'INTERACTIVE TRANSFORMER SELF-ATTENTION EXPLORER · SELECT A TOKEN';
    else credit.textContent = '';
  }
  if (!isHuman && tab === 'attention') {
    const note = document.getElementById('fieldNote');
    if (note) note.textContent = attentionWeightRows[attentionQueryIndex][attentionQueryIndex] >= 0
      ? 'Select any token in the 3D sentence to change the query. The attention weights, links and context representation update together.'
      : 'Select a token to explore its attention weights.';
  }
  if (!isHuman && tab === 'perceptron') updatePerceptronVisuals();
  const tabRoot = document.getElementById(isHuman ? 'humanTabs' : 'aiTabs');
  tabRoot.querySelectorAll('.detail-tab').forEach((button) => button.classList.toggle('is-active', button.dataset.tab === tab));
}

function tweenCamera(position, target, duration, onComplete) {
  cameraTween = {
    fromPosition: camera.position.clone(),
    toPosition: position.clone(),
    fromTarget: controls.target.clone(),
    toTarget: target.clone(),
    started: performance.now(),
    duration,
    onComplete
  };
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
}

function setMainUiHidden(hidden) {
  [heroCopy, humanLabel, aiLabel, centerCaption, sceneFooter].forEach((element) => {
    element.classList.toggle('is-hidden-away', hidden);
  });
}

function enterExperience(kind) {
  if (currentExperience || readyCount < 2) return;
  currentExperience = kind;
  controls.enabled = false;
  setMainUiHidden(true);
  const isHuman = kind === 'human';
  detailUI.classList.toggle('ai-mode', !isHuman);
  document.getElementById('humanTabs').classList.toggle('is-hidden', !isHuman);
  document.getElementById('aiTabs').classList.toggle('is-hidden', isHuman);
  detailUI.setAttribute('aria-hidden', 'false');

  const source = isHuman ? new THREE.Vector3(-1.7, 0.1, 2.5) : new THREE.Vector3(1.72, 0.1, 2.5);
  tweenCamera(source, new THREE.Vector3(isHuman ? -1.7 : 1.72, 0, 0), 820, () => {
    transitionScreen.classList.add('active');
    setTimeout(() => {
      mainStage.visible = false;
      detailStage.visible = true;
      if (isHuman) setDetailTab('human', 'neuron');
      else setDetailTab('ai', 'perceptron');
      camera.position.set(0, 0.18, 6.6);
      controls.target.set(0, 0, 0);
      controls.enabled = false;
      setTimeout(() => {
        transitionScreen.classList.remove('active');
        detailUI.classList.add('is-visible');
        controls.enabled = true;
        controls.minDistance = 3.5;
        controls.maxDistance = 11;
        showToast(isHuman ? 'NEURAL SYSTEM / INTERACTIVE MODE' : 'AI ARCHITECTURE / INTERACTIVE MODE');
      }, 110);
    }, 350);
  });
}

function exitExperience() {
  if (!currentExperience) return;
  controls.enabled = false;
  detailUI.classList.remove('is-visible');
  transitionScreen.classList.add('active');
  setTimeout(() => {
    detailStage.visible = false;
    mainStage.visible = true;
    camera.position.set(0, 0.18, 6.6);
    controls.target.set(0, 0.05, 0);
    controls.minDistance = 4.4;
    controls.maxDistance = 12;
    tweenCamera(new THREE.Vector3(0, 0.25, homeCameraZ()), new THREE.Vector3(0, 0.1, 0), 700, () => {
      controls.enabled = true;
      currentExperience = null;
      currentTab = null;
      setMainUiHidden(false);
      detailUI.setAttribute('aria-hidden', 'true');
      setTimeout(() => transitionScreen.classList.remove('active'), 100);
    });
  }, 360);
}

document.querySelectorAll('[data-enter]').forEach((button) => {
  button.addEventListener('click', () => enterExperience(button.dataset.enter));
});
document.getElementById('backButton').addEventListener('click', exitExperience);
document.getElementById('homeBrand').addEventListener('click', (event) => {
  event.preventDefault();
  if (currentExperience) exitExperience();
});
document.getElementById('humanTabs').addEventListener('click', (event) => {
  const button = event.target.closest('[data-tab]');
  if (!button || !currentExperience) return;
  setDetailTab('human', button.dataset.tab);
});
document.getElementById('aiTabs').addEventListener('click', (event) => {
  const button = event.target.closest('[data-tab]');
  if (!button || !currentExperience) return;
  setDetailTab('ai', button.dataset.tab);
});

function syncPerceptronControls() {
  document.getElementById('perceptronPanel').querySelectorAll('input[type="range"]').forEach((input) => {
    const index = Number(input.dataset.index);
    if (input.dataset.kind === 'input') perceptronState.inputs[index] = Number(input.value);
    else if (input.dataset.kind === 'weight') perceptronState.weights[index] = Number(input.value);
    else if (input.dataset.kind === 'bias') perceptronState.bias = Number(input.value);
  });
  const activation = document.getElementById('pActivation');
  if (activation) perceptronState.activation = activation.value;
  updatePerceptronVisuals();
}

document.querySelectorAll('#perceptronPanel input[type="range"]').forEach((input) => {
  const id = input.id;
  if (id.startsWith('pInput')) {
    input.dataset.kind = 'input';
    input.dataset.index = id.slice('pInput'.length);
  } else if (id.startsWith('pWeight')) {
    input.dataset.kind = 'weight';
    input.dataset.index = id.slice('pWeight'.length);
  } else if (id === 'pBias') {
    input.dataset.kind = 'bias';
  }
  input.addEventListener('input', syncPerceptronControls);
});
document.getElementById('pActivation').addEventListener('change', syncPerceptronControls);
document.getElementById('perceptronReset').addEventListener('click', () => {
  perceptronState.inputs = [0.75, 0.55, 0.90, 0.40];
  perceptronState.weights = [0.80, -0.50, 1.10, 0.60];
  perceptronState.bias = -0.20;
  perceptronState.activation = 'sigmoid';
  updatePerceptronVisuals();
  showToast('PERCEPTRON PARAMETERS RESET');
});
document.getElementById('perceptronFire').addEventListener('click', () => {
  perceptronFireStart = clock.elapsedTime;
  showToast('SIGNAL PROPAGATING THROUGH THE NEURON');
});
document.getElementById('perceptronTogglePanel').addEventListener('click', () => {
  const panel = document.getElementById('perceptronPanel');
  const collapsed = panel.classList.toggle('is-collapsed');
  document.getElementById('perceptronTogglePanel').textContent = collapsed ? 'TUNE +' : 'HIDE −';
});

let pendingPick = null;

function getIntersections(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(selectable.map((item) => item.group), true);
}
renderer.domElement.addEventListener('pointermove', (event) => {
  if (currentExperience || readyCount < 2) return;
  const hits = getIntersections(event);
  document.body.style.cursor = hits.length ? 'pointer' : 'grab';
});
function getAttentionIntersections(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(attentionPickMeshes, false);
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (currentExperience === 'ai' && currentTab === 'attention') {
    const hits = getAttentionIntersections(event);
    pendingAttentionPick = hits.length ? hits[0].object.userData.tokenIndex : null;
    attentionPointerStart = { x: event.clientX, y: event.clientY };
    return;
  }
  if (currentExperience || readyCount < 2) return;
  const hits = getIntersections(event);
  if (!hits.length) { pendingPick = null; return; }
  const match = selectable.find((item) => {
    let node = hits[0].object;
    while (node) {
      if (node === item.group) return true;
      node = node.parent;
    }
    return false;
  });
  pendingPick = match ? { kind: match.kind, x: event.clientX, y: event.clientY } : null;
});
renderer.domElement.addEventListener('pointerup', (event) => {
  if (pendingAttentionPick !== null && attentionPointerStart) {
    const distance = Math.hypot(event.clientX - attentionPointerStart.x, event.clientY - attentionPointerStart.y);
    const index = pendingAttentionPick;
    pendingAttentionPick = null;
    attentionPointerStart = null;
    if (distance < 8) selectAttentionQuery(index);
    return;
  }
  if (!pendingPick || currentExperience) return;
  const distance = Math.hypot(event.clientX - pendingPick.x, event.clientY - pendingPick.y);
  const kind = pendingPick.kind;
  pendingPick = null;
  if (distance < 7) enterExperience(kind);
});
renderer.domElement.addEventListener('pointerleave', () => { document.body.style.cursor = 'default'; });

function homeCameraZ() {
  return window.innerWidth < 600 ? 10.2 : 8.8;
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const mobile = width < 600;
  camera.aspect = width / height;
  camera.fov = mobile ? 48 : 42;
  camera.updateProjectionMatrix();
  if (!currentExperience && !cameraTween) {
    camera.position.z = homeCameraZ();
    mainStage.scale.setScalar(mobile ? 0.72 : 1);
  } else {
    mainStage.scale.setScalar(mobile ? 0.72 : 1);
  }
  if (currentExperience === 'ai' && currentTab === 'attention') {
    attentionGroup.scale.setScalar(mobile ? 0.48 : 1);
  }
  if (currentExperience === 'ai' && (currentTab === 'architecture' || currentTab === 'generation')) {
    architectureGroup.scale.setScalar(mobile ? 0.48 : 1);
    generationGroup.scale.setScalar(mobile ? 0.48 : 1);
    camera.position.z = mobile ? 8.7 : 6.6;
    controls.target.set(0, 0, 0);
  }
  if (currentExperience === 'ai' && currentTab === 'perceptron') {
    perceptronGroup.scale.setScalar(mobile ? 0.52 : 0.88);
    perceptronGroup.position.set(mobile ? 0 : -0.85, mobile ? 0.65 : -0.58, 0);
    const panel = document.getElementById('perceptronPanel');
    if (panel) {
      panel.classList.toggle('is-collapsed', mobile);
      const toggle = document.getElementById('perceptronTogglePanel');
      if (toggle) toggle.textContent = mobile ? 'TUNE +' : 'HIDE −';
    }
    camera.position.z = mobile ? 8.7 : 6.6;
    controls.target.set(0, mobile ? 0.9 : 0, 0);
  }
  if (currentExperience === 'human' && currentTab === 'neuron') {
    neuronGroup.scale.setScalar(mobile ? 0.53 : 1);
  }
  if (currentExperience === 'human' && currentTab === 'synapse') {
    synapseGroup.scale.setScalar(mobile ? 0.62 : 0.9);
  }
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
}
window.addEventListener('resize', resize);
resize();

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  const t = clock.elapsedTime;

  if (cameraTween) {
    const tween = cameraTween;
    const raw = Math.min(1, (performance.now() - tween.started) / tween.duration);
    const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
    camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
    controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
    if (raw >= 1) {
      cameraTween = null;
      if (tween.onComplete) tween.onComplete();
    }
  }

  if (mainStage.visible) {
    if (brainAnchor.children.length) {
      brainAnchor.rotation.y = -0.2 + Math.sin(t * 0.22) * 0.055;
      brainAnchor.position.y = -0.02 + Math.sin(t * 0.8) * 0.035;
    }
    robotAnchor.rotation.y = 0.22 + Math.sin(t * 0.18 + 1.2) * 0.05;
    robotAnchor.position.y = -0.12 + Math.sin(t * 0.72 + 0.8) * 0.04;
  }

  neuronPulseMeshes.forEach((pulse, i) => {
    const u = (t * 0.12 + i / neuronPulseMeshes.length) % 1;
    pulse.position.copy(neuronAxonCurve.getPointAt(u));
    pulse.scale.setScalar(0.8 + (Math.sin(t * 8 + i) + 1) * 0.17);
  });
  synapseTransmitters.forEach((item) => {
    const phase = (t * item.speed + item.offset) % 1;
    item.mesh.position.copy(item.curve.getPointAt(phase));
    const swell = Math.sin(phase * Math.PI);
    item.mesh.scale.setScalar(0.72 + Math.max(0, swell) * 0.48);
  });
  synapseCalciumIons.forEach((item) => {
    const phase = (t * item.speed + item.offset) % 1;
    item.mesh.position.copy(item.curve.getPointAt(phase));
    item.mesh.scale.setScalar(0.7 + Math.sin(phase * Math.PI) * 0.38);
  });
  synapsePostsynapticPulses.forEach((item) => {
    const phase = (t * item.speed + item.offset) % 1;
    item.mesh.position.copy(item.curve.getPointAt(phase));
    item.mesh.scale.setScalar(0.8 + Math.sin(phase * Math.PI) * 0.5);
  });
  synapseResponseRings.forEach((item) => {
    const activity = (Math.sin(t * 2.2 + item.phase) + 1) * 0.5;
    item.mesh.material.opacity = 0.08 + activity * 0.3;
    item.mesh.scale.setScalar(0.88 + activity * 0.34);
  });
  attentionParticles.forEach((item) => {
    item.mesh.position.copy(item.curve.getPointAt((t * item.speed + item.offset) % 1));
  });
  aiFlowDots.forEach((item) => item.mesh.position.copy(item.curve.getPointAt((t * 0.11 + item.offset) % 1)));
  aiFlowCurves.forEach((item) => {
    item.mesh.position.copy(item.curve.getPointAt((t * item.speed + item.offset) % 1));
    item.mesh.rotation.x += delta * 0.5;
    item.mesh.rotation.y += delta * 0.7;
  });

  animated.forEach((fn) => fn(t));
  controls.update();
  renderer.render(scene, camera);
}
animate();

// A small hint on first interaction, and a graceful recovery when WebGL is unavailable.
if (!renderer.capabilities.isWebGL2 && !renderer.getContext()) {
  loadingStatus.textContent = 'WEBGL IS NOT AVAILABLE IN THIS BROWSER';
}
