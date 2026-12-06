import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const outputPath = resolve(process.cwd(), 'assets/chemical-synapse.glb');

const materials = [
  { name: 'Presynaptic terminal tissue', baseColorFactor: [0.73, 0.43, 0.43, 1], metallicFactor: 0, roughnessFactor: 0.62 },
  { name: 'Presynaptic plasma membrane', baseColorFactor: [0.88, 0.59, 0.56, 1], metallicFactor: 0.02, roughnessFactor: 0.42 },
  { name: 'Lipid head groups', baseColorFactor: [0.96, 0.73, 0.66, 1], metallicFactor: 0, roughnessFactor: 0.36 },
  { name: 'Synaptic vesicle membranes', baseColorFactor: [0.76, 0.58, 0.76, 1], metallicFactor: 0, roughnessFactor: 0.34 },
  { name: 'Neurotransmitter molecules', baseColorFactor: [0.98, 0.77, 0.38, 1], metallicFactor: 0, roughnessFactor: 0.25 },
  { name: 'Presynaptic calcium channels', baseColorFactor: [0.38, 0.33, 0.57, 1], metallicFactor: 0.08, roughnessFactor: 0.3 },
  { name: 'Postsynaptic plasma membrane', baseColorFactor: [0.39, 0.65, 0.69, 1], metallicFactor: 0.02, roughnessFactor: 0.43 },
  { name: 'Postsynaptic receptors', baseColorFactor: [0.32, 0.79, 0.82, 1], metallicFactor: 0.03, roughnessFactor: 0.29 },
  { name: 'Postsynaptic density', baseColorFactor: [0.25, 0.36, 0.51, 1], metallicFactor: 0.05, roughnessFactor: 0.55 },
  { name: 'Postsynaptic dendrite', baseColorFactor: [0.40, 0.61, 0.66, 1], metallicFactor: 0, roughnessFactor: 0.62 },
  { name: 'Scaffold and active-zone proteins', baseColorFactor: [0.69, 0.63, 0.75, 1], metallicFactor: 0.02, roughnessFactor: 0.4 }
];

const buckets = materials.map(() => ({ positions: [], normals: [], indices: [] }));
const TAU = Math.PI * 2;

function pushVertex(bucket, position, normal) {
  bucket.positions.push(position[0], position[1], position[2]);
  const length = Math.hypot(normal[0], normal[1], normal[2]) || 1;
  bucket.normals.push(normal[0] / length, normal[1] / length, normal[2] / length);
}

function addSphere(materialIndex, center, radii, latSegments = 16, lonSegments = 24) {
  const b = buckets[materialIndex];
  const base = b.positions.length / 3;
  for (let lat = 0; lat <= latSegments; lat++) {
    const theta = lat / latSegments * Math.PI;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let lon = 0; lon <= lonSegments; lon++) {
      const phi = lon / lonSegments * TAU;
      const ux = st * Math.cos(phi), uy = ct, uz = st * Math.sin(phi);
      const position = [center[0] + ux * radii[0], center[1] + uy * radii[1], center[2] + uz * radii[2]];
      const normal = [ux / Math.max(radii[0], 1e-5), uy / Math.max(radii[1], 1e-5), uz / Math.max(radii[2], 1e-5)];
      pushVertex(b, position, normal);
    }
  }
  for (let lat = 0; lat < latSegments; lat++) {
    for (let lon = 0; lon < lonSegments; lon++) {
      const a = base + lat * (lonSegments + 1) + lon;
      const c = a + lonSegments + 1;
      b.indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
}

function addDome(materialIndex, baseY, radius, height, direction = 1, radialSegments = 56, arcSegments = 30) {
  const b = buckets[materialIndex];
  const base = b.positions.length / 3;
  for (let arc = 0; arc <= arcSegments; arc++) {
    const theta = arc / arcSegments * Math.PI * 0.5;
    const radial = Math.cos(theta);
    const vertical = Math.sin(theta);
    for (let i = 0; i <= radialSegments; i++) {
      const phi = i / radialSegments * TAU;
      const ux = Math.cos(phi), uz = Math.sin(phi);
      const position = [
        radius * radial * ux,
        baseY + direction * height * vertical,
        radius * radial * uz
      ];
      const normal = [
        Math.cos(theta) * ux / radius,
        direction * Math.sin(theta) / height,
        Math.cos(theta) * uz / radius
      ];
      pushVertex(b, position, normal);
    }
  }
  for (let arc = 0; arc < arcSegments; arc++) {
    for (let i = 0; i < radialSegments; i++) {
      const a = base + arc * (radialSegments + 1) + i;
      const c = a + radialSegments + 1;
      if (direction > 0) b.indices.push(a, a + 1, c, a + 1, c + 1, c);
      else b.indices.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
}

function addCylinderY(materialIndex, x, z, bottomY, topY, bottomRadius, topRadius, radialSegments = 24, heightSegments = 3) {
  const b = buckets[materialIndex];
  const base = b.positions.length / 3;
  const height = topY - bottomY;
  for (let yIndex = 0; yIndex <= heightSegments; yIndex++) {
    const t = yIndex / heightSegments;
    const y = bottomY + height * t;
    const radius = bottomRadius + (topRadius - bottomRadius) * t;
    for (let i = 0; i <= radialSegments; i++) {
      const angle = i / radialSegments * TAU;
      const c = Math.cos(angle), s = Math.sin(angle);
      pushVertex(b, [x + radius * c, y, z + radius * s], [c, (bottomRadius - topRadius) / Math.max(height, 1e-5), s]);
    }
  }
  for (let yIndex = 0; yIndex < heightSegments; yIndex++) {
    for (let i = 0; i < radialSegments; i++) {
      const a = base + yIndex * (radialSegments + 1) + i;
      const c = a + radialSegments + 1;
      b.indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  // Flat end caps keep every structure watertight.
  const cap = (y, radius, reverse) => {
    const centerIndex = b.positions.length / 3;
    pushVertex(b, [x, y, z], [0, reverse ? -1 : 1, 0]);
    const ringStart = b.positions.length / 3;
    for (let i = 0; i < radialSegments; i++) {
      const angle = i / radialSegments * TAU;
      pushVertex(b, [x + radius * Math.cos(angle), y, z + radius * Math.sin(angle)], [0, reverse ? -1 : 1, 0]);
    }
    for (let i = 0; i < radialSegments; i++) {
      const a = ringStart + i, next = ringStart + (i + 1) % radialSegments;
      if (reverse) b.indices.push(centerIndex, next, a);
      else b.indices.push(centerIndex, a, next);
    }
  };
  cap(bottomY, bottomRadius, true);
  cap(topY, topRadius, false);
}

function addTubeSegment(materialIndex, start, end, startRadius, endRadius, radialSegments = 10, ringSegments = 3) {
  const direction = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
  const length = Math.hypot(...direction);
  if (length < 1e-5) return;
  const axis = direction.map((v) => v / length);
  const reference = Math.abs(axis[1]) < 0.84 ? [0, 1, 0] : [1, 0, 0];
  let u = [
    axis[1] * reference[2] - axis[2] * reference[1],
    axis[2] * reference[0] - axis[0] * reference[2],
    axis[0] * reference[1] - axis[1] * reference[0]
  ];
  const uLength = Math.hypot(...u);
  u = u.map((v) => v / uLength);
  const v = [
    axis[1] * u[2] - axis[2] * u[1],
    axis[2] * u[0] - axis[0] * u[2],
    axis[0] * u[1] - axis[1] * u[0]
  ];
  const b = buckets[materialIndex];
  const base = b.positions.length / 3;
  const slope = (startRadius - endRadius) / length;

  for (let ring = 0; ring <= ringSegments; ring++) {
    const t = ring / ringSegments;
    const radius = startRadius + (endRadius - startRadius) * t;
    const center = start.map((value, k) => value + direction[k] * t);
    for (let i = 0; i <= radialSegments; i++) {
      const angle = i / radialSegments * TAU;
      const c = Math.cos(angle), s = Math.sin(angle);
      const radial = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
      const position = center.map((value, k) => value + radial[k] * radius);
      const normal = [radial[0] + axis[0] * slope, radial[1] + axis[1] * slope, radial[2] + axis[2] * slope];
      pushVertex(b, position, normal);
    }
  }
  for (let ring = 0; ring < ringSegments; ring++) {
    for (let i = 0; i < radialSegments; i++) {
      const a = base + ring * (radialSegments + 1) + i;
      const c = a + radialSegments + 1;
      b.indices.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
}

function addTorusY(materialIndex, ringRadius, y, tubeRadius, radialSegments = 64, tubularSegments = 10) {
  const b = buckets[materialIndex];
  const base = b.positions.length / 3;
  for (let i = 0; i <= radialSegments; i++) {
    const theta = i / radialSegments * TAU;
    const ct = Math.cos(theta), st = Math.sin(theta);
    for (let j = 0; j <= tubularSegments; j++) {
      const phi = j / tubularSegments * TAU;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const radial = [ct * cp, sp, st * cp];
      const position = [ct * (ringRadius + tubeRadius * cp), y + tubeRadius * sp, st * (ringRadius + tubeRadius * cp)];
      pushVertex(b, position, radial);
    }
  }
  for (let i = 0; i < radialSegments; i++) {
    for (let j = 0; j < tubularSegments; j++) {
      const a = base + i * (tubularSegments + 1) + j;
      const c = a + tubularSegments + 1;
      b.indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
}

// Presynaptic axon and bouton: a tapered process widens into a rounded terminal.
addCylinderY(0, 0, 0, 1.12, 2.15, 0.45, 0.30, 40, 8);
addDome(0, 0.24, 0.96, 1.16, 1, 64, 36);

// Postsynaptic dendritic spine: a rounded head narrows into its connecting neck.
addDome(9, -0.24, 0.86, 0.96, -1, 64, 36);
addCylinderY(9, 0, 0, -2.15, -1.08, 0.31, 0.45, 40, 8);

// Opposing phospholipid membranes and their visible bilayer head groups.
addCylinderY(1, 0, 0, 0.18, 0.255, 0.99, 0.99, 64, 2);
addCylinderY(6, 0, 0, -0.255, -0.18, 0.88, 0.88, 64, 2);
addTorusY(1, 0.97, 0.22, 0.025, 72, 10);
addTorusY(6, 0.86, -0.22, 0.025, 72, 10);

for (let i = 0; i < 64; i++) {
  const angle = i / 64 * TAU;
  const x = Math.cos(angle), z = Math.sin(angle);
  addSphere(2, [x * 0.99, 0.202, z * 0.99], [0.022, 0.022, 0.022], 7, 9);
  addSphere(2, [x * 0.99, 0.245, z * 0.99], [0.018, 0.018, 0.018], 7, 9);
  addSphere(2, [x * 0.88, -0.245, z * 0.88], [0.02, 0.02, 0.02], 7, 9);
  addSphere(2, [x * 0.88, -0.201, z * 0.88], [0.018, 0.018, 0.018], 7, 9);
}

// Synaptic vesicles, distributed through the presynaptic bouton and clustered near release sites.
const vesicleLayers = [
  { y: 0.48, radius: 0.49, count: 8, size: 0.095 },
  { y: 0.78, radius: 0.34, count: 6, size: 0.088 },
  { y: 1.02, radius: 0.17, count: 3, size: 0.082 }
];
let vesicleCount = 0;
for (const layer of vesicleLayers) {
  for (let i = 0; i < layer.count; i++) {
    const angle = i / layer.count * TAU + layer.y * 1.9;
    const center = [Math.cos(angle) * layer.radius, layer.y, Math.sin(angle) * layer.radius];
    addSphere(3, center, [layer.size, layer.size, layer.size], 14, 20);
    addTorusY(3, layer.size * 0.9, layer.y, 0.008, 20, 6);
    // Small molecules inside each vesicle make the contents readable at close range.
    for (let m = 0; m < 3; m++) {
      const ma = m / 3 * TAU + i;
      addSphere(4, [
        center[0] + Math.cos(ma) * layer.size * 0.35,
        center[1] + Math.sin(ma * 1.7) * layer.size * 0.28,
        center[2] + Math.sin(ma) * layer.size * 0.35
      ], [0.018, 0.018, 0.018], 6, 8);
    }
    vesicleCount++;
  }
}

// Presynaptic active zone: docked vesicles, calcium channels and release machinery.
for (let i = 0; i < 8; i++) {
  const angle = i / 8 * TAU;
  const x = Math.cos(angle) * 0.61;
  const z = Math.sin(angle) * 0.61;
  addCylinderY(5, x, z, 0.12, 0.35, 0.055, 0.052, 14, 3);
  addCylinderY(10, x, z, 0.31, 0.42, 0.082, 0.055, 14, 2);
  addSphere(5, [x, 0.39, z], [0.075, 0.05, 0.075], 9, 12);
  addSphere(4, [x * 0.9, 0.48 + (i % 3) * 0.035, z * 0.9], [0.035, 0.035, 0.035], 8, 10);
}
for (let i = 0; i < 11; i++) {
  const angle = i * 2.399963229728653;
  const radius = 0.18 + (i % 3) * 0.095;
  addTubeSegment(10,
    [Math.cos(angle) * radius, 0.32, Math.sin(angle) * radius],
    [Math.cos(angle) * radius * 0.82, 0.43, Math.sin(angle) * radius * 0.82],
    0.018, 0.012, 7, 2);
}

// The synaptic cleft is an extracellular gap, not a solid bridge between the cells.
// A few separate transmitter molecules show diffusion across the gap.
for (let i = 0; i < 15; i++) {
  const angle = i * 2.399963229728653;
  const radius = 0.16 + (i % 4) * 0.12;
  const y = -0.12 + (i % 5) * 0.058;
  addSphere(4, [Math.cos(angle) * radius, y, Math.sin(angle) * radius], [0.023, 0.023, 0.023], 8, 10);
}

// Postsynaptic receptors: ligand-binding heads, transmembrane channels and intracellular tails.
const receptorPositions = [];
for (let i = 0; i < 10; i++) {
  const angle = i / 10 * TAU + 0.18;
  const radius = i < 6 ? 0.57 : 0.34;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  receptorPositions.push([x, z]);
  addCylinderY(7, x, z, -0.34, -0.075, 0.043, 0.052, 14, 4);
  addSphere(7, [x, -0.09, z], [0.082, 0.052, 0.074], 12, 16);
  addSphere(7, [x - 0.055, -0.075, z + 0.018], [0.04, 0.065, 0.046], 10, 12);
  addSphere(7, [x + 0.055, -0.075, z - 0.018], [0.04, 0.065, 0.046], 10, 12);
  addTorusY(10, 0.055, -0.035, 0.009, 16, 6);
  addTubeSegment(10, [x, -0.32, z], [x, -0.48, z], 0.026, 0.018, 7, 2);
}

// Postsynaptic density: a protein-rich layer supporting receptor anchoring and signaling.
addCylinderY(8, 0, 0, -0.43, -0.32, 0.65, 0.65, 52, 2);
addTorusY(8, 0.62, -0.375, 0.018, 56, 8);
for (let i = 0; i < 22; i++) {
  const angle = i * 2.399963229728653;
  const radius = 0.18 + (i % 4) * 0.105;
  const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
  addTubeSegment(10, [x, -0.62, z], [x * 0.94, -0.35, z * 0.94], 0.018, 0.014, 7, 3);
  addSphere(10, [x, -0.34, z], [0.027, 0.027, 0.027], 7, 9);
}

// Align geometry and pack it into a standards-compliant glTF 2.0 binary container.
function align4(value) { return (value + 3) & ~3; }
const binaryParts = [];
const bufferViews = [];
const accessors = [];
let byteOffset = 0;

function addBinary(data, target) {
  const padding = align4(byteOffset) - byteOffset;
  if (padding) {
    binaryParts.push(Buffer.alloc(padding));
    byteOffset += padding;
  }
  const viewOffset = byteOffset;
  binaryParts.push(data);
  byteOffset += data.length;
  const view = { buffer: 0, byteOffset: viewOffset, byteLength: data.length };
  if (target) view.target = target;
  bufferViews.push(view);
  return bufferViews.length - 1;
}

function addAccessor(view, componentType, count, type, min, max) {
  const accessor = { bufferView: view, byteOffset: 0, componentType, count, type };
  if (min) accessor.min = min;
  if (max) accessor.max = max;
  accessors.push(accessor);
  return accessors.length - 1;
}

const primitives = [];
const componentStats = [];
for (let materialIndex = 0; materialIndex < buckets.length; materialIndex++) {
  const bucket = buckets[materialIndex];
  if (!bucket.indices.length) continue;
  const positionArray = new Float32Array(bucket.positions);
  const normalArray = new Float32Array(bucket.normals);
  const indexArray = new Uint32Array(bucket.indices);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positionArray.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], positionArray[i + axis]);
      max[axis] = Math.max(max[axis], positionArray[i + axis]);
    }
  }
  const positionView = addBinary(Buffer.from(positionArray.buffer), 34962);
  const normalView = addBinary(Buffer.from(normalArray.buffer), 34962);
  const indexView = addBinary(Buffer.from(indexArray.buffer), 34963);
  const positionAccessor = addAccessor(positionView, 5126, positionArray.length / 3, 'VEC3', min, max);
  const normalAccessor = addAccessor(normalView, 5126, normalArray.length / 3, 'VEC3');
  const indexAccessor = addAccessor(indexView, 5125, indexArray.length, 'SCALAR');
  primitives.push({
    attributes: { POSITION: positionAccessor, NORMAL: normalAccessor },
    indices: indexAccessor,
    material: materialIndex,
    mode: 4
  });
  componentStats.push({ material: materials[materialIndex].name, vertices: positionArray.length / 3, triangles: indexArray.length / 3 });
}

const binary = Buffer.concat(binaryParts, byteOffset);
const jsonObject = {
  asset: {
    version: '2.0',
    generator: 'NeuroVerse chemical-synapse model builder',
    extras: {
      model: 'Chemical synapse',
      components: ['presynaptic axon terminal', 'synaptic vesicles', 'active zone', 'calcium channels', 'synaptic cleft', 'neurotransmitters', 'postsynaptic receptors', 'postsynaptic density', 'dendritic spine']
    }
  },
  scene: 0,
  scenes: [{ nodes: [0], name: 'Chemical synapse cross-section' }],
  nodes: [{ mesh: 0, name: 'Chemical synapse — presynaptic to postsynaptic connection' }],
  meshes: [{ name: 'Chemical synapse', primitives }],
  materials: materials.map((material) => ({
    name: material.name,
    pbrMetallicRoughness: {
      baseColorFactor: material.baseColorFactor,
      metallicFactor: material.metallicFactor,
      roughnessFactor: material.roughnessFactor
    },
    doubleSided: true
  })),
  accessors,
  bufferViews,
  buffers: [{ byteLength: binary.length }]
};

const json = Buffer.from(JSON.stringify(jsonObject), 'utf8');
const jsonChunk = Buffer.concat([json, Buffer.alloc(align4(json.length) - json.length, 0x20)]);
const binChunk = Buffer.concat([binary, Buffer.alloc(align4(binary.length) - binary.length)]);
const totalLength = 12 + 8 + jsonChunk.length + 8 + binChunk.length;

const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(totalLength, 8);
const jsonHeader = Buffer.alloc(8);
jsonHeader.writeUInt32LE(jsonChunk.length, 0);
jsonHeader.writeUInt32LE(0x4e4f534a, 4);
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(binChunk.length, 0);
binHeader.writeUInt32LE(0x004e4942, 4);

writeFileSync(outputPath, Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binChunk], totalLength));
console.log(JSON.stringify({
  output: 'assets/chemical-synapse.glb',
  bytes: totalLength,
  vesicles: vesicleCount,
  postsynapticReceptors: receptorPositions.length,
  presynapticCalciumChannels: 8,
  materials: materials.length,
  components: componentStats.reduce((sum, item) => sum + item.triangles, 0),
  byMaterial: componentStats
}, null, 2));
