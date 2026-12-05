import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const BRAIN_URL = 'https://cdn.mint.gg/owned-artifacts/3d9baedfa0048146c5822d10afe9e1b92935e15fc7d230970c889ad32eab848c';
const ROBOT_URL = 'https://cdn.mint.gg/owned-artifacts/6d7df22600d8699c5498419ded3afe9d9590e64a450b80cfbb74620490ef23ab';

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

function createFallbackBrain() {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshPhysicalMaterial({ color: 0xe6a3a8, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.24 });
  const lobes = [
    [-0.38, 0.05, 0.08, 0.58, 0.48, 0.55], [0.35, 0.04, 0.1, 0.58, 0.49, 0.56],
    [-0.15, 0.18, -0.31, 0.55, 0.39, 0.46], [0.28, 0.2, -0.3, 0.53, 0.4, 0.45],
    [0, -0.36, -0.18, 0.38, 0.3, 0.35]
  ];
  lobes.forEach((v) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 32), baseMat);
    m.position.set(v[0], v[1], v[2]);
    m.scale.set(v[3], v[4], v[5]);
    group.add(m);
  });
  return group;
}

function createFallbackRobot() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x5ca7c4, metalness: 0.75, roughness: 0.24 });
  const darkMat = material(0x1b2b3c, 0.35, 0.8);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), bodyMat);
  head.position.y = 1.15; group.add(head);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.78, 0.34), bodyMat);
  torso.position.y = 0.45; group.add(torso);
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.32), darkMat);
  hips.position.y = -0.05; group.add(hips);
  [-0.22, 0.22].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.75, 20), darkMat);
    leg.position.set(x, -0.54, 0); group.add(leg);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.82, 20), bodyMat);
    arm.position.set(x * 2.3, 0.46, 0); arm.rotation.z = x > 0 ? -0.1 : 0.1; group.add(arm);
  });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.08), new THREE.MeshBasicMaterial({ color: 0x72efff }));
  visor.position.set(0, 1.16, 0.26); group.add(visor);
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
      centerAndScale(fallback, human ? 2.3 : 2.4);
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
    centerAndScale(model, human ? 2.35 : 2.5);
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
const synapseVesicles = [];
const neuronAxonCurve = new THREE.CatmullRomCurve3([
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

function buildNeuron() {
  const soma = new THREE.Mesh(new THREE.SphereGeometry(0.43, 48, 40), somaMat);
  soma.scale.set(1.05, 0.88, 0.92);
  soma.position.set(-0.78, 0.02, 0);
  soma.castShadow = true;
  neuronGroup.add(soma);
  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), nucleusMat);
  nucleus.position.set(-0.82, 0.03, 0.28);
  neuronGroup.add(nucleus);

  const start = new THREE.Vector3(-0.96, 0.08, 0);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    const direction = new THREE.Vector3(Math.cos(a) * (i < 5 ? -1 : 0.65), Math.sin(a), Math.sin(i * 3.1) * 0.45).normalize();
    addBranch(neuronGroup, start.clone(), direction, 0.88 + (i % 3) * 0.13, 0.052, 2, i + 0.3);
  }

  addTube(neuronGroup, [
    new THREE.Vector3(-0.38, -0.12, 0),
    new THREE.Vector3(0.15, -0.22, 0.03),
    new THREE.Vector3(0.92, -0.38, 0.02),
    new THREE.Vector3(1.7, -0.45, -0.03),
    new THREE.Vector3(2.42, -0.48, -0.04)
  ], 0.074, axonMat, 72, 12);

  const myelinMat = new THREE.MeshPhysicalMaterial({ color: 0xffc7b4, roughness: 0.24, metalness: 0.08, clearcoat: 0.8 });
  for (let i = 0; i < 8; i++) {
    const t = 0.12 + i * 0.098;
    const p = neuronAxonCurve.getPointAt(Math.min(0.96, t));
    const bead = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.18, 5, 12), myelinMat);
    bead.position.copy(p);
    bead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), neuronAxonCurve.getTangentAt(Math.min(0.96, t)).normalize());
    bead.scale.set(0.66, 0.95, 0.66);
    neuronGroup.add(bead);
  }

  const terminalMat = new THREE.MeshStandardMaterial({ color: 0xe9a6a8, roughness: 0.3, emissive: 0x7d263b, emissiveIntensity: 0.15 });
  const terminalStart = new THREE.Vector3(2.34, -0.48, -0.04);
  const terminalDirs = [
    new THREE.Vector3(0.6, 0.65, 0.1), new THREE.Vector3(0.7, -0.42, -0.1),
    new THREE.Vector3(0.5, 0.05, 0.7), new THREE.Vector3(0.55, -0.12, -0.65)
  ];
  terminalDirs.forEach((dir, i) => {
    const end = terminalStart.clone().add(dir);
    addTube(neuronGroup, [terminalStart.clone(), terminalStart.clone().add(dir.clone().multiplyScalar(0.5)).add(new THREE.Vector3(0, i % 2 ? -0.08 : 0.08, 0)), end], 0.035, terminalMat, 20, 7);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), terminalMat);
    bulb.position.copy(end);
    neuronGroup.add(bulb);
  });

  for (let i = 0; i < 6; i++) {
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), new THREE.MeshBasicMaterial({ color: 0xfff0cf, transparent: true, opacity: 0.95 }));
    neuronGroup.add(pulse);
    neuronPulseMeshes.push(pulse);
  }
  const halo = makeGlow(0xe77f9a, 0.075);
  halo.position.set(-0.78, 0.02, -0.15);
  halo.scale.set(0.83, 0.7, 0.72);
  neuronGroup.add(halo);
  animated.push((t) => { halo.material.opacity = 0.065 + (Math.sin(t * 1.2) + 1) * 0.025; });
}

function buildSynapse() {
  const membraneMat = new THREE.MeshPhysicalMaterial({ color: 0xe9a5ad, roughness: 0.27, metalness: 0.06, clearcoat: 0.85, transparent: true, opacity: 0.92 });
  const receptorMat = new THREE.MeshStandardMaterial({ color: 0x6ecbd2, roughness: 0.25, metalness: 0.2, emissive: 0x14515a, emissiveIntensity: 0.32 });
  const pre = new THREE.Mesh(new THREE.SphereGeometry(0.85, 40, 32), membraneMat);
  pre.scale.set(1.28, 0.8, 0.85);
  pre.position.set(-1.28, 0.14, 0);
  synapseGroup.add(pre);
  const post = new THREE.Mesh(new THREE.SphereGeometry(0.9, 40, 32), new THREE.MeshPhysicalMaterial({ color: 0xb0c3d2, roughness: 0.25, metalness: 0.12, clearcoat: 0.8 }));
  post.scale.set(1.05, 0.8, 0.85);
  post.position.set(1.35, -0.15, 0);
  synapseGroup.add(post);

  const gap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, 1.2), new THREE.MeshBasicMaterial({ color: 0x65ddea, transparent: true, opacity: 0.045 }));
  gap.position.set(0.03, 0, 0);
  synapseGroup.add(gap);

  for (let i = 0; i < 7; i++) {
    const x = -0.55 + Math.random() * 1.12;
    const y = -0.35 + Math.random() * 0.7;
    const z = -0.42 + Math.random() * 0.84;
    const vesicle = new THREE.Mesh(new THREE.SphereGeometry(0.045 + Math.random() * 0.02, 12, 12), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd0ae : 0x82eef5, transparent: true, opacity: 0.9 }));
    vesicle.position.set(x, y, z);
    synapseGroup.add(vesicle);
    synapseVesicles.push(vesicle);
  }
  for (let i = 0; i < 6; i++) {
    const receptor = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.15, 4, 8), receptorMat);
    receptor.position.set(0.72, -0.42 + i * 0.16, 0.58);
    receptor.rotation.z = Math.PI / 2;
    synapseGroup.add(receptor);
  }
  const synapseLine = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.005, 5, 80), new THREE.MeshBasicMaterial({ color: 0x64e2ee, transparent: true, opacity: 0.26 }));
  synapseLine.position.set(0.03, 0, -0.1);
  synapseGroup.add(synapseLine);
  animated.push((t) => { synapseLine.rotation.z = t * 0.13; });
}

function buildRegions() {
  const labelRing = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.008, 6, 120), new THREE.MeshBasicMaterial({ color: 0xe8a0a9, transparent: true, opacity: 0.38 }));
  labelRing.rotation.x = Math.PI / 2.4;
  regionsGroup.add(labelRing);
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.82, 48, 36), new THREE.MeshPhysicalMaterial({ color: 0xd88e9c, roughness: 0.36, metalness: 0.04, clearcoat: 0.65, transparent: true, opacity: 0.88 }));
  center.scale.set(1.25, 0.86, 0.95);
  regionsGroup.add(center);
  const regionColors = [0xffc7ae, 0xd9849e, 0xb47caa, 0x84b9c9, 0xefb3a5];
  for (let i = 0; i < 5; i++) {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), new THREE.MeshBasicMaterial({ color: regionColors[i] }));
    const a = i / 5 * Math.PI * 2;
    marker.position.set(Math.cos(a) * 1.25, Math.sin(a * 1.7) * 0.75, Math.sin(a) * 0.72);
    regionsGroup.add(marker);
    const leader = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(marker.position.clone(), marker.position.clone().multiplyScalar(1.25)), 16, 0.006, 5, false), new THREE.MeshBasicMaterial({ color: regionColors[i], transparent: true, opacity: 0.55 }));
    regionsGroup.add(leader);
  }
}

buildNeuron();
buildSynapse();
buildRegions();
synapseGroup.visible = false;
regionsGroup.visible = false;

// Reuse the downloaded anatomical brain for the region view when it is available.
let regionBrainModel = null;
function attachRegionBrain() {
  if (!brainAnchor.userData.model || regionBrainModel) return;
  regionBrainModel = brainAnchor.userData.model.clone(true);
  centerAndScale(regionBrainModel, 2.35);
  regionBrainModel.position.y = 0.03;
  regionsGroup.add(regionBrainModel);
  const glow = makeGlow(0xe88e9e, 0.055);
  glow.scale.set(1.3, 1.15, 1.05);
  regionsGroup.add(glow);
}

const aiDetail = new THREE.Group();
const architectureGroup = new THREE.Group();
const attentionGroup = new THREE.Group();
const generationGroup = new THREE.Group();
aiDetail.add(architectureGroup, attentionGroup, generationGroup);
detailStage.add(aiDetail);
attentionGroup.visible = false;
generationGroup.visible = false;
const aiOrbitRings = [];
const aiFlowDots = [];

function buildArchitecture() {
  const coreMat = new THREE.MeshPhysicalMaterial({ color: 0x4ecfe3, metalness: 0.55, roughness: 0.18, transmission: 0.28, thickness: 0.55, emissive: 0x064c68, emissiveIntensity: 0.65, transparent: true, opacity: 0.92, clearcoat: 1 });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 3), coreMat);
  architectureGroup.add(core);
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.79, 2), new THREE.MeshBasicMaterial({ color: 0x8bf2ff, wireframe: true, transparent: true, opacity: 0.42 }));
  architectureGroup.add(wire);
  const halo = makeGlow(0x1ec5eb, 0.12);
  halo.scale.set(1.2, 1.2, 1.2);
  architectureGroup.add(halo);

  for (let r = 0; r < 4; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05 + r * 0.26, 0.006 + (r === 0 ? 0.002 : 0), 6, 128), new THREE.MeshBasicMaterial({ color: r % 2 ? 0x59dff1 : 0x4f90bb, transparent: true, opacity: 0.35 - r * 0.045 }));
    ring.rotation.set(0.45 + r * 0.25, r * 0.3, r * 0.42);
    architectureGroup.add(ring);
    aiOrbitRings.push(ring);
  }

  const layers = [
    { z: -1.55, count: 10, radius: 1.26 },
    { z: -0.65, count: 9, radius: 1.08 },
    { z: 0.55, count: 9, radius: 1.08 },
    { z: 1.55, count: 10, radius: 1.26 }
  ];
  const nodeLayers = [];
  layers.forEach((layer, layerIndex) => {
    const nodes = [];
    for (let i = 0; i < layer.count; i++) {
      const a = i / layer.count * Math.PI * 2 + (layerIndex % 2) * 0.16;
      const pos = new THREE.Vector3(Math.cos(a) * layer.radius, Math.sin(a) * layer.radius, layer.z);
      const node = new THREE.Mesh(new THREE.SphereGeometry(0.055 + Math.random() * 0.018, 16, 12), new THREE.MeshStandardMaterial({ color: 0x72e7f2, metalness: 0.15, roughness: 0.2, emissive: 0x167b9b, emissiveIntensity: 0.65 }));
      node.position.copy(pos);
      architectureGroup.add(node);
      nodes.push(pos);
    }
    nodeLayers.push(nodes);
  });
  for (let l = 0; l < nodeLayers.length - 1; l++) {
    const a = nodeLayers[l];
    const b = nodeLayers[l + 1];
    a.forEach((p, i) => {
      [i % b.length, (i + 2) % b.length, (i + 5) % b.length].forEach((j) => {
        const q = b[j];
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, q]), new THREE.LineBasicMaterial({ color: 0x4dcce4, transparent: true, opacity: 0.15 }));
        architectureGroup.add(line);
      });
    });
  }

  const dataCurveA = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.2, 0.2, -1.5), new THREE.Vector3(-1.2, 0.5, -0.7), new THREE.Vector3(0, 0, 0), new THREE.Vector3(1.2, -0.25, 0.7), new THREE.Vector3(2.2, 0.25, 1.4)]);
  const dataCurveB = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.1, -0.45, 1.3), new THREE.Vector3(-1.1, -0.35, 0.7), new THREE.Vector3(0, 0.25, 0), new THREE.Vector3(1.2, 0.35, -0.7), new THREE.Vector3(2.1, -0.3, -1.4)]);
  [dataCurveA, dataCurveB].forEach((curve) => {
    addTube(architectureGroup, curve.getPoints(70), 0.006, new THREE.MeshBasicMaterial({ color: 0x6ce8f4, transparent: true, opacity: 0.28 }), 70, 5);
    for (let i = 0; i < 4; i++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), new THREE.MeshBasicMaterial({ color: 0xc3fbff }));
      architectureGroup.add(dot);
      aiFlowDots.push({ mesh: dot, curve, offset: i / 4 });
    }
  });
  animated.push((t) => {
    core.rotation.y = t * 0.1;
    wire.rotation.y = -t * 0.14;
    wire.rotation.x = t * 0.07;
    halo.scale.setScalar(1.18 + Math.sin(t * 1.5) * 0.04);
    aiOrbitRings.forEach((r, i) => { r.rotation.z += 0.001 * (i % 2 ? -1 : 1); r.rotation.x += 0.0007; });
  });
}

function buildAttention() {
  const plane = new THREE.Group();
  attentionGroup.add(plane);
  const cellMaterials = [];
  const count = 7;
  const size = 0.42;
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const weight = Math.max(0.08, 1 - Math.abs(row - col) / 5) * (0.4 + Math.random() * 0.6);
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x16465e).lerp(new THREE.Color(0x64e9f4), weight), transparent: true, opacity: 0.25 + weight * 0.58 });
      const cell = new THREE.Mesh(new THREE.BoxGeometry(size * 0.88, size * 0.88, 0.035), mat);
      cell.position.set((col - (count - 1) / 2) * size, ((count - 1) / 2 - row) * size, 0);
      plane.add(cell);
      cellMaterials.push(mat);
    }
  }
  plane.rotation.set(-0.18, 0.12, -0.06);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.006, 6, 120), new THREE.MeshBasicMaterial({ color: 0x5ce3f2, transparent: true, opacity: 0.3 }));
  ring.rotation.x = Math.PI / 2.8;
  attentionGroup.add(ring);
  animated.push((t) => {
    cellMaterials.forEach((m, i) => { m.opacity = 0.25 + (0.5 + 0.5 * Math.sin(t * 1.1 + i * 0.7)) * 0.3; });
    ring.rotation.z = t * 0.08;
  });
}

function buildGeneration() {
  const inputMat = new THREE.MeshStandardMaterial({ color: 0x5e95b7, metalness: 0.35, roughness: 0.3, emissive: 0x164258, emissiveIntensity: 0.4 });
  const outputMat = new THREE.MeshStandardMaterial({ color: 0x76e5ec, metalness: 0.2, roughness: 0.24, emissive: 0x1b8c9f, emissiveIntensity: 0.65 });
  const tokenPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.5, 0, 0),
    new THREE.Vector3(-1.55, 0.3, 0.1),
    new THREE.Vector3(-0.6, 0.1, 0),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.8, -0.15, 0),
    new THREE.Vector3(1.65, 0.2, 0),
    new THREE.Vector3(2.55, 0, 0)
  ]);
  addTube(generationGroup, tokenPath.getPoints(80), 0.012, new THREE.MeshBasicMaterial({ color: 0x55d7e8, transparent: true, opacity: 0.35 }), 80, 5);
  for (let i = 0; i < 16; i++) {
    const token = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), i < 6 ? inputMat : outputMat);
    token.position.copy(tokenPath.getPointAt((i / 16) % 1));
    token.rotation.set(Math.random(), Math.random(), Math.random());
    generationGroup.add(token);
    aiFlowCurves.push({ mesh: token, curve: tokenPath, offset: i / 16, speed: 0.035 + (i % 4) * 0.006 });
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 2), new THREE.MeshBasicMaterial({ color: 0x3cc7e0, wireframe: true, transparent: true, opacity: 0.45 }));
  generationGroup.add(core);
  animated.push((t) => { core.rotation.y = t * 0.13; core.rotation.x = t * 0.08; });
}

buildArchitecture();
buildAttention();
buildGeneration();

const humanContent = {
  neuron: {
    kicker: 'BIOLOGICAL INTELLIGENCE / 001',
    title: 'The neural <em>landscape.</em>',
    description: 'A neuron is a living information unit. Follow the pathways that turn electrical activity into communication.',
    note: 'Dendrites receive incoming information. The axon carries an electrical impulse toward the next cell.',
    number: '001'
  },
  synapse: {
    kicker: 'BIOLOGICAL INTELLIGENCE / 002',
    title: 'Between two <em>worlds.</em>',
    description: 'Zoom into the synaptic cleft, where one neuron passes a chemical message to another.',
    note: 'Neurotransmitters cross the synaptic cleft and bind to receptors on the receiving neuron.',
    number: '002'
  },
  regions: {
    kicker: 'BIOLOGICAL INTELLIGENCE / 003',
    title: 'A map of <em>thought.</em>',
    description: 'The brain is a coordinated system of regions, each contributing to perception, movement, memory and more.',
    note: 'Brain functions emerge from connected networks; most complex tasks involve multiple regions working together.',
    number: '003'
  }
};
const aiContent = {
  architecture: {
    kicker: 'ARTIFICIAL INTELLIGENCE / 001',
    title: 'Inside the <em>machine.</em>',
    description: 'A modern AI model transforms inputs through layers of learned numerical representations.',
    note: 'Neural networks adjust weights during training so patterns in data can shape future predictions.',
    number: '001'
  },
  attention: {
    kicker: 'ARTIFICIAL INTELLIGENCE / 002',
    title: 'The power of <em>attention.</em>',
    description: 'Attention mechanisms let a model relate each element of an input to other relevant elements.',
    note: 'Self-attention computes contextual relationships between tokens, helping a model focus on useful information.',
    number: '002'
  },
  generation: {
    kicker: 'ARTIFICIAL INTELLIGENCE / 003',
    title: 'From signal to <em>creation.</em>',
    description: 'Generative models learn patterns in data and use them to produce new sequences, images, audio and more.',
    note: 'Autoregressive language models generate text one token at a time, conditioned on the context before it.',
    number: '003'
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
    regionsGroup.visible = tab === 'regions';
    if (tab === 'regions') attachRegionBrain();
  } else {
    architectureGroup.visible = tab === 'architecture';
    attentionGroup.visible = tab === 'attention';
    generationGroup.visible = tab === 'generation';
  }
  const content = (isHuman ? humanContent : aiContent)[tab];
  document.getElementById('detailKicker').textContent = content.kicker;
  document.getElementById('detailTitle').innerHTML = content.title;
  document.getElementById('detailDescription').textContent = content.description;
  document.getElementById('fieldNote').textContent = content.note;
  document.getElementById('noteNumber').textContent = content.number;
  document.getElementById('detailIndex').textContent = isHuman ? '01' : '02';
  document.getElementById('detailLegend').innerHTML = isHuman
    ? '<span><i class="legend-dot legend-dot--warm"></i> BIOLOGICAL SIGNAL</span><span><i class="legend-dot legend-dot--cool"></i> NEURAL ACTIVITY</span>'
    : '<span><i class="legend-dot legend-dot--cool"></i> DATA FLOW</span><span><i class="legend-dot legend-dot--warm"></i> MODEL WEIGHTS</span>';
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
      else setDetailTab('ai', 'architecture');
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
renderer.domElement.addEventListener('pointerdown', (event) => {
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
  synapseVesicles.forEach((v, i) => {
    const phase = (t * 0.19 + i / synapseVesicles.length) % 1;
    v.position.x = -0.52 + phase * 1.08;
    v.position.y += Math.sin(t * 2.3 + i) * 0.0008;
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
