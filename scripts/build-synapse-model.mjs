import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const outputPath = resolve(process.cwd(), 'assets/chemical-synapse.glb');
const TAU = Math.PI * 2;

const materials = [
  { name: 'Presynaptic plasma membrane', baseColorFactor: [0.67, 0.31, 0.34, 1], metallicFactor: 0.02, roughnessFactor: 0.34 },
  { name: 'Inner membrane surface', baseColorFactor: [0.39, 0.17, 0.23, 1], metallicFactor: 0, roughnessFactor: 0.48 },
  { name: 'Phospholipid head groups', baseColorFactor: [0.96, 0.69, 0.65, 1], metallicFactor: 0.02, roughnessFactor: 0.28 },
  { name: 'Synaptic vesicle membrane', baseColorFactor: [0.62, 0.47, 0.76, 1], metallicFactor: 0.02, roughnessFactor: 0.26 },
  { name: 'Vesicle lumen', baseColorFactor: [0.24, 0.16, 0.38, 1], metallicFactor: 0, roughnessFactor: 0.56 },
  { name: 'Neurotransmitter molecules', baseColorFactor: [1, 0.68, 0.24, 1], metallicFactor: 0.02, roughnessFactor: 0.22 },
  { name: 'Voltage-gated calcium channel', baseColorFactor: [0.25, 0.36, 0.59, 1], metallicFactor: 0.12, roughnessFactor: 0.25 },
  { name: 'Channel protein domains', baseColorFactor: [0.51, 0.61, 0.83, 1], metallicFactor: 0.06, roughnessFactor: 0.3 },
  { name: 'Postsynaptic plasma membrane', baseColorFactor: [0.22, 0.49, 0.55, 1], metallicFactor: 0.02, roughnessFactor: 0.35 },
  { name: 'Ionotropic glutamate receptors', baseColorFactor: [0.28, 0.78, 0.76, 1], metallicFactor: 0.04, roughnessFactor: 0.24 },
  { name: 'Postsynaptic density scaffold', baseColorFactor: [0.19, 0.30, 0.43, 1], metallicFactor: 0.03, roughnessFactor: 0.43 },
  { name: 'Trans-synaptic adhesion proteins', baseColorFactor: [0.82, 0.68, 0.46, 1], metallicFactor: 0.03, roughnessFactor: 0.3 },
  { name: 'Actin cytoskeleton', baseColorFactor: [0.56, 0.38, 0.51, 1], metallicFactor: 0.02, roughnessFactor: 0.38 },
  { name: 'SNARE and active-zone proteins', baseColorFactor: [0.82, 0.55, 0.66, 1], metallicFactor: 0.03, roughnessFactor: 0.3 },
  { name: 'Axon and dendrite membrane rim', baseColorFactor: [0.82, 0.48, 0.51, 1], metallicFactor: 0.01, roughnessFactor: 0.32 }
];

const buckets = materials.map(() => ({ positions: [], normals: [], indices: [] }));

function pushVertex(bucket, p, n) {
  bucket.positions.push(p[0], p[1], p[2]);
  const length = Math.hypot(n[0], n[1], n[2]) || 1;
  bucket.normals.push(n[0] / length, n[1] / length, n[2] / length);
}

function addSphere(materialIndex, center, radii, latSegments = 22, lonSegments = 30, seed = 0) {
  const b = buckets[materialIndex];
  const base = b.positions.length / 3;
  for (let lat = 0; lat <= latSegments; lat++) {
    const theta = lat / latSegments * Math.PI;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let lon = 0; lon <= lonSegments; lon++) {
      const phi = lon / lonSegments * TAU;
      const ux = st * Math.cos(phi), uy = ct, uz = st * Math.sin(phi);
      const organic = 1
        + 0.012 * Math.sin(phi * 3.1 + theta * 4.2 + seed)
        + 0.006 * Math.cos(phi * 6.0 - theta * 2.7 + seed * 0.7);
      const p = [
        center[0] + ux * radii[0] * organic,
        center[1] + uy * radii[1] * organic,
        center[2] + uz * radii[2] * organic
      ];
      const n = [ux / radii[0], uy / radii[1], uz / radii[2]];
      pushVertex(b, p, n);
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

function addTubeSegment(materialIndex, start, end, startRadius, endRadius = startRadius, radialSegments = 10, ringSegments = 5) {
  const direction = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
  const length = Math.hypot(direction[0], direction[1], direction[2]);
  if (length < 1e-5) return;
  const axis = direction.map((v) => v / length);
  const reference = Math.abs(axis[1]) < 0.84 ? [0, 1, 0] : [1, 0, 0];
  let u = [
    axis[1] * reference[2] - axis[2] * reference[1],
    axis[2] * reference[0] - axis[0] * reference[2],
    axis[0] * reference[1] - axis[1] * reference[0]
  ];
  const uLength = Math.hypot(u[0], u[1], u[2]);
  u = u.map((v) => v / uLength);
  const v = [
    axis[1] * u[2] - axis[2] * u[1],
    axis[2] * u[0] - axis[0] * u[2],
    axis[0] * u[1] - axis[1] * u[0]
  ];
  const b = buckets[materialIndex];
  const base = b.positions.length / 3;
  for (let ring = 0; ring <= ringSegments; ring++) {
    const t = ring / ringSegments;
    const radius = startRadius + (endRadius - startRadius) * t;
    const center = start.map((value, k) => value + direction[k] * t);
    for (let i = 0; i <= radialSegments; i++) {
      const angle = i / radialSegments * TAU;
      const c = Math.cos(angle), s = Math.sin(angle);
      const radial = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
      const p = center.map((value, k) => value + radial[k] * radius);
      const slope = (startRadius - endRadius) / length;
      const n = [radial[0] + axis[0] * slope, radial[1] + axis[1] * slope, radial[2] + axis[2] * slope];
      pushVertex(b, p, n);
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

function addPolyline(materialIndex, points, radius, endRadius = radius, radialSegments = 8, ringSegments = 3) {
  for (let i = 0; i < points.length - 1; i++) {
    const t0 = i / (points.length - 1);
    const t1 = (i + 1) / (points.length - 1);
    addTubeSegment(materialIndex, points[i], points[i + 1],
      radius + (endRadius - radius) * t0,
      radius + (endRadius - radius) * t1,
      radialSegments, ringSegments);
  }
}

function addTorusY(materialIndex, ringRadius, y, tubeRadius, radialSegments = 56, tubularSegments = 10, centerX = 0, centerZ = 0) {
  const b = buckets[materialIndex];
  const base = b.positions.length / 3;
  for (let i = 0; i <= radialSegments; i++) {
    const theta = i / radialSegments * TAU;
    const ct = Math.cos(theta), st = Math.sin(theta);
    for (let j = 0; j <= tubularSegments; j++) {
      const phi = j / tubularSegments * TAU;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const n = [ct * cp, sp, st * cp];
      const p = [
        centerX + ct * (ringRadius + tubeRadius * cp),
        y + tubeRadius * sp,
        centerZ + st * (ringRadius + tubeRadius * cp)
      ];
      pushVertex(b, p, n);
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

function addOrganicShell(materialIndex, center, radii, thetaMin, thetaMax, seed, edgeMaterialIndex = 14, thetaSegments = 58, phiSegments = 46, edgeSegments = 42, edgeRadialSegments = 9, edgeRingSegments = 3) {
  const b = buckets[materialIndex];
  const intervals = [[0.0, 0.72], [2.42, TAU]];
  const thickness = Math.min(0.038, Math.min(radii[0], radii[1], radii[2]) * 0.12);
  const edgeRadius = Math.min(0.022, Math.min(radii[0], radii[1], radii[2]) * 0.18);

  function surfacePoint(theta, phi, inner) {
    const st = Math.sin(theta), ct = Math.cos(theta);
    const organic = 1
      + 0.014 * Math.sin(phi * 3.0 + theta * 4.1 + seed)
      + 0.006 * Math.cos(phi * 7.0 - theta * 2.3 + seed * 0.5);
    const inset = inner ? thickness : 0;
    const rx = radii[0] - inset;
    const ry = radii[1] - inset;
    const rz = radii[2] - inset;
    return {
      p: [
        center[0] + st * Math.cos(phi) * rx * organic,
        center[1] + ct * ry * organic,
        center[2] + st * Math.sin(phi) * rz * organic
      ],
      n: [
        st * Math.cos(phi) / rx,
        ct / ry,
        st * Math.sin(phi) / rz
      ]
    };
  }

  for (const interval of intervals) {
    for (const inner of [false, true]) {
      const base = b.positions.length / 3;
      for (let ti = 0; ti <= thetaSegments; ti++) {
        const theta = thetaMin + (thetaMax - thetaMin) * ti / thetaSegments;
        for (let pi = 0; pi <= phiSegments; pi++) {
          const phi = interval[0] + (interval[1] - interval[0]) * pi / phiSegments;
          const point = surfacePoint(theta, phi, inner);
          const normal = inner ? point.n.map((v) => -v) : point.n;
          pushVertex(b, point.p, normal);
        }
      }
      for (let ti = 0; ti < thetaSegments; ti++) {
        for (let pi = 0; pi < phiSegments; pi++) {
          const a = base + ti * (phiSegments + 1) + pi;
          const c = a + phiSegments + 1;
          b.indices.push(a, a + 1, c, a + 1, c + 1, c);
        }
      }
    }

    // Rounded membrane edges make the cutaway read as a real membrane, not a flat disk.
    for (const phi of [interval[0], interval[1]]) {
      const edge = [];
      for (let i = 0; i <= edgeSegments; i++) {
        const theta = thetaMin + (thetaMax - thetaMin) * i / edgeSegments;
        edge.push(surfacePoint(theta, phi, false).p);
      }
      addPolyline(edgeMaterialIndex, edge, edgeRadius, edgeRadius * 0.72, edgeRadialSegments, edgeRingSegments);
    }

    for (const theta of [thetaMin, thetaMax]) {
      const edge = [];
      for (let i = 0; i <= edgeSegments + 2; i++) {
        const phi = interval[0] + (interval[1] - interval[0]) * i / (edgeSegments + 2);
        edge.push(surfacePoint(theta, phi, false).p);
      }
      addPolyline(edgeMaterialIndex, edge, edgeRadius, edgeRadius * 0.82, edgeRadialSegments, edgeRingSegments);
    }
  }
}

function addMembraneLipids(center, radii, theta, count, direction) {
  for (let i = 0; i < count; i++) {
    const phi = i / count * TAU;
    const st = Math.sin(theta), ct = Math.cos(theta);
    const x = center[0] + st * Math.cos(phi) * radii[0];
    const y = center[1] + ct * radii[1];
    const z = center[2] + st * Math.sin(phi) * radii[2];
    addSphere(2, [x, y, z], [0.026, 0.024, 0.026], 8, 10, i * 0.21);
    for (let tail = 0; tail < 2; tail++) {
      const offset = (tail - 0.5) * 0.022;
      addTubeSegment(2,
        [x + offset, y + direction * 0.014, z],
        [x + offset * 1.3, y + direction * 0.075, z + Math.sin(phi + tail) * 0.012],
        0.008, 0.005, 6, 2);
    }
  }
}

function addChannel(x, z, y, rotation) {
  const c = Math.cos(rotation), s = Math.sin(rotation);
  for (let sub = 0; sub < 4; sub++) {
    const angle = sub / 4 * TAU + rotation;
    const sx = x + Math.cos(angle) * 0.062;
    const sz = z + Math.sin(angle) * 0.062;
    addTubeSegment(6, [sx, y - 0.14, sz], [sx * 0.99, y + 0.13, sz * 0.99], 0.026, 0.022, 10, 5);
    addSphere(7, [sx, y + 0.15, sz], [0.048, 0.045, 0.048], 10, 14, sub);
    addSphere(7, [sx, y - 0.15, sz], [0.035, 0.04, 0.035], 9, 12, sub + 1);
  }
  addTorusY(6, 0.075, y + 0.02, 0.018, 24, 7, x, z);
  addTorusY(7, 0.085, y - 0.09, 0.012, 24, 6, x, z);
  addSphere(6, [x, y + 0.02, z], [0.032, 0.09, 0.032], 12, 14, rotation);
}

function addReceptor(x, z, y, rotation) {
  for (let sub = 0; sub < 4; sub++) {
    const angle = sub / 4 * TAU + rotation;
    const sx = x + Math.cos(angle) * 0.074;
    const sz = z + Math.sin(angle) * 0.074;
    addTubeSegment(9, [sx, y - 0.21, sz], [sx * 0.99, y + 0.13, sz * 0.99], 0.032, 0.037, 10, 5);
    addSphere(9, [sx, y + 0.15, sz], [0.069, 0.066, 0.064], 12, 16, sub + 0.3);
    addSphere(9, [sx + Math.cos(angle) * 0.024, y + 0.21, sz + Math.sin(angle) * 0.024],
      [0.039, 0.044, 0.039], 9, 12, sub + 0.7);
    addTubeSegment(10, [sx, y - 0.19, sz], [sx * 0.94, y - 0.38, sz * 0.94], 0.018, 0.012, 7, 3);
  }
  addTorusY(9, 0.09, y + 0.055, 0.014, 24, 7, x, z);
}

function addMolecule(center, scale, seed) {
  const atoms = [
    [0, 0, 0, 1.0],
    [0.62, 0.22, 0.12, 0.72],
    [-0.48, 0.38, -0.14, 0.68],
    [0.18, -0.54, 0.3, 0.62],
    [-0.24, -0.26, -0.52, 0.58]
  ];
  for (let i = 0; i < atoms.length; i++) {
    const a = atoms[i];
    const p = [center[0] + a[0] * scale, center[1] + a[1] * scale, center[2] + a[2] * scale];
    addSphere(5, p, [scale * 0.23 * a[3], scale * 0.21 * a[3], scale * 0.22 * a[3]], 8, 10, seed + i);
    if (i > 0) {
      const prev = atoms[i - 1];
      addTubeSegment(5,
        [center[0] + prev[0] * scale, center[1] + prev[1] * scale, center[2] + prev[2] * scale],
        p, scale * 0.07, scale * 0.055, 6, 2);
    }
  }
}

// Presynaptic terminal: a sculpted, open-front membrane shell with a curved axon neck.
const upperCenter = [0, 1.12, 0];
const upperRadii = [1.12, 0.91, 0.83];
const upperCutY = 0.43;
const upperTheta = Math.acos((upperCutY - upperCenter[1]) / upperRadii[1]);
addOrganicShell(0, upperCenter, upperRadii, 0, upperTheta, 1.7);
addPolyline(0, [
  [-0.06, 1.83, -0.02], [-0.04, 1.96, -0.015], [0.02, 2.12, 0.015], [0.06, 2.26, 0.04]
], 0.29, 0.20, 16);
addSphere(0, [0.04, 2.16, 0.02], [0.22, 0.21, 0.20], 22, 30, 3);

// Postsynaptic dendritic spine head and tapering neck.
const lowerCenter = [0.015, -0.82, 0.015];
const lowerRadii = [0.91, 0.69, 0.77];
const lowerCutY = -0.27;
const lowerTheta = Math.acos((lowerCutY - lowerCenter[1]) / lowerRadii[1]);
addOrganicShell(8, lowerCenter, lowerRadii, lowerTheta, Math.PI, 3.4);
addPolyline(8, [
  [0.02, -1.31, 0.02], [0.07, -1.51, 0.03], [0.06, -1.76, 0.01], [0.12, -2.02, -0.02], [0.16, -2.22, -0.04]
], 0.35, 0.22, 18);

// The lipid bilayers are curved with the cell boundaries; no solid plate spans the cleft.
addMembraneLipids(upperCenter, upperRadii, upperTheta, 72, 1);
addMembraneLipids(lowerCenter, lowerRadii, lowerTheta, 64, -1);

// Internal vesicle pool: double-contoured spherical vesicles with a visible lumen and molecular cargo.
const vesicles = [
  [-0.44, 0.68, -0.22, 0.125], [-0.10, 0.70, 0.27, 0.112], [0.39, 0.69, -0.25, 0.122],
  [0.26, 0.91, 0.31, 0.116], [-0.46, 1.02, 0.12, 0.13], [0.52, 1.10, 0.12, 0.12],
  [-0.52, 1.32, -0.10, 0.12], [0.05, 1.32, -0.47, 0.115], [0.47, 1.43, 0.30, 0.13],
  [-0.25, 1.53, 0.17, 0.12], [0.06, 1.72, 0.26, 0.10], [-0.69, 1.07, -0.30, 0.09],
  [0.69, 0.92, -0.05, 0.09], [-0.13, 1.08, -0.52, 0.095], [0.26, 1.12, -0.54, 0.09],
  [-0.63, 1.48, 0.12, 0.10], [0.69, 1.27, -0.16, 0.10], [-0.35, 0.91, -0.48, 0.095],
  [0.13, 0.84, -0.56, 0.09], [0.35, 1.63, -0.30, 0.10], [-0.52, 1.67, -0.02, 0.095],
  [0.55, 0.81, -0.34, 0.09], [-0.24, 1.25, 0.46, 0.09], [0.57, 1.57, 0.02, 0.10]
];
for (let i = 0; i < vesicles.length; i++) {
  const [x, y, z, r] = vesicles[i];
  addOrganicShell(3, [x, y, z], [r, r * 0.97, r], 0, Math.PI, i * 0.61, 3, 18, 18, 14, 5, 2);
  addSphere(4, [x, y, z], [r * 0.72, r * 0.70, r * 0.72], 18, 24, i * 0.37);
  for (let m = 0; m < 3; m++) {
    const angle = m / 3 * TAU + i * 0.4;
    addMolecule([
      x + Math.cos(angle) * r * 0.24,
      y + Math.sin(angle * 2) * r * 0.18,
      z + Math.sin(angle) * r * 0.24
    ], r * 0.20, i + m);
  }
}

// Docked vesicles and fusion profiles at the presynaptic active zone.
const docked = [[-0.27, 0.56, 0.12], [0.08, 0.55, 0.25], [0.36, 0.58, -0.10], [-0.48, 0.59, -0.18]];
for (let i = 0; i < docked.length; i++) {
  const [x, y, z] = docked[i];
  const r = 0.145 + (i % 2) * 0.012;
  addOrganicShell(3, [x, y, z], [r, r * 0.94, r], 0, Math.PI, 7 + i, 3, 18, 18, 14, 5, 2);
  addSphere(4, [x, y, z], [r * 0.70, r * 0.68, r * 0.70], 20, 26, i);
  addTorusY(13, r * 0.72, y - r * 0.62, 0.015, 26, 8, x, z);
  for (let strand = 0; strand < 3; strand++) {
    const a = strand / 3 * TAU + i * 0.9;
    addPolyline(13, [
      [x + Math.cos(a) * 0.13, y - 0.03, z + Math.sin(a) * 0.13],
      [x + Math.cos(a + 0.25) * 0.11, 0.47, z + Math.sin(a + 0.25) * 0.11],
      [x + Math.cos(a + 0.45) * 0.09, 0.40, z + Math.sin(a + 0.45) * 0.09]
    ], 0.012, 0.007, 6);
  }
}

// Calcium channels embedded in the presynaptic membrane, arranged around the active zone.
for (let i = 0; i < 9; i++) {
  const angle = i / 9 * TAU + 0.15;
  const x = Math.cos(angle) * 0.69;
  const z = Math.sin(angle) * 0.53;
  addChannel(x, z, 0.43, angle);
}

// A fibrous active-zone scaffold tethers docked vesicles to calcium-channel sites.
for (let i = 0; i < 19; i++) {
  const angle = i * 2.399963229728653;
  const radius = 0.16 + (i % 5) * 0.095;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  addPolyline(13, [
    [x * 1.24, 0.88 + (i % 3) * 0.05, z * 1.24],
    [x * 0.92, 0.68, z * 0.92],
    [x * 0.74, 0.51, z * 0.74],
    [x * 0.60, 0.43, z * 0.60]
  ], 0.012, 0.007, 6);
}

// Fine actin filaments give the terminal a cytoskeletal interior rather than a hollow toy-like shell.
for (let i = 0; i < 26; i++) {
  const angle = i * 2.399963229728653;
  const radius = 0.18 + (i % 6) * 0.085;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  addPolyline(12, [
    [x * 0.35, 0.55 + (i % 4) * 0.07, z * 0.35],
    [x * 0.74 + 0.05, 0.84 + (i % 3) * 0.11, z * 0.72],
    [x * 0.92 - 0.04, 1.16 + (i % 5) * 0.08, z * 0.92],
    [x * 0.70, 1.49 + (i % 4) * 0.06, z * 0.84]
  ], 0.009, 0.005, 6);
}

// Trans-synaptic adhesion complexes span the extracellular cleft at the perimeter.
for (let i = 0; i < 7; i++) {
  const angle = i / 7 * TAU + 0.25;
  const x = Math.cos(angle) * 0.76;
  const z = Math.sin(angle) * 0.60;
  addTubeSegment(11, [x, 0.38, z], [x * 0.96, -0.27, z * 0.94], 0.018, 0.016, 8, 7);
  addSphere(11, [x, 0.34, z], [0.052, 0.075, 0.052], 12, 16, i);
  addSphere(11, [x * 0.96, -0.23, z * 0.94], [0.055, 0.073, 0.055], 12, 16, i + 2);
  addSphere(11, [x * 0.98, 0.04, z * 0.97], [0.032, 0.046, 0.032], 10, 14, i + 4);
}

// Neurotransmitter clusters within the cleft. Dynamic molecules are added by the site runtime.
for (let i = 0; i < 17; i++) {
  const angle = i * 2.399963229728653;
  const radius = 0.11 + (i % 5) * 0.105;
  addMolecule([
    Math.cos(angle) * radius,
    -0.16 + (i % 4) * 0.115,
    Math.sin(angle) * radius * 0.78
  ], 0.035 + (i % 3) * 0.004, i * 0.7);
}

// Postsynaptic AMPA/NMDA-like receptor assemblies embedded in the lower membrane.
for (let i = 0; i < 9; i++) {
  const angle = i / 9 * TAU + 0.18;
  const x = Math.cos(angle) * 0.43;
  const z = Math.sin(angle) * 0.36;
  addReceptor(x, z, -0.25, angle);
}

// Postsynaptic density: a dense, irregular mesh of scaffold strands and anchoring proteins.
const psdNodes = [];
for (let i = 0; i < 28; i++) {
  const angle = i * 2.399963229728653;
  const radius = 0.14 + (i % 5) * 0.095;
  const node = [Math.cos(angle) * radius, -0.60 - (i % 4) * 0.025, Math.sin(angle) * radius * 0.8];
  psdNodes.push(node);
  addSphere(10, node, [0.026, 0.028, 0.026], 8, 10, i);
}
for (let i = 0; i < psdNodes.length; i++) {
  const next = psdNodes[(i + 1) % psdNodes.length];
  const skip = psdNodes[(i + 5) % psdNodes.length];
  addTubeSegment(10, psdNodes[i], next, 0.014, 0.012, 7, 3);
  addTubeSegment(10, psdNodes[i], skip, 0.011, 0.009, 7, 3);
}
for (let i = 0; i < 10; i++) {
  const angle = i / 10 * TAU;
  const x = Math.cos(angle) * 0.38;
  const z = Math.sin(angle) * 0.30;
  addPolyline(10, [
    [x, -0.48, z],
    [x * 0.92, -0.62, z * 0.92],
    [x * 0.76, -0.82, z * 0.76]
  ], 0.015, 0.008, 7);
}

// A sparse actin core continues through the dendritic spine neck.
for (let i = 0; i < 11; i++) {
  const angle = i / 11 * TAU;
  const x = Math.cos(angle) * (0.09 + (i % 3) * 0.025);
  const z = Math.sin(angle) * (0.09 + (i % 3) * 0.025);
  addPolyline(12, [
    [x * 1.7, -0.94, z * 1.7],
    [x * 1.15, -1.28, z * 1.15],
    [x, -1.68, z],
    [x * 0.75, -2.08, z * 0.75]
  ], 0.011, 0.006, 6);
}

// Pack the meshes into a standards-compliant glTF 2.0 binary container.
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
  const positions = new Float32Array(bucket.positions);
  const normals = new Float32Array(bucket.normals);
  const indices = new Uint32Array(bucket.indices);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], positions[i + axis]);
      max[axis] = Math.max(max[axis], positions[i + axis]);
    }
  }
  const positionView = addBinary(Buffer.from(positions.buffer), 34962);
  const normalView = addBinary(Buffer.from(normals.buffer), 34962);
  const indexView = addBinary(Buffer.from(indices.buffer), 34963);
  const positionAccessor = addAccessor(positionView, 5126, positions.length / 3, 'VEC3', min, max);
  const normalAccessor = addAccessor(normalView, 5126, normals.length / 3, 'VEC3');
  const indexAccessor = addAccessor(indexView, 5125, indices.length, 'SCALAR');
  primitives.push({
    attributes: { POSITION: positionAccessor, NORMAL: normalAccessor },
    indices: indexAccessor,
    material: materialIndex,
    mode: 4
  });
  componentStats.push({
    material: materials[materialIndex].name,
    vertices: positions.length / 3,
    triangles: indices.length / 3
  });
}

const binary = Buffer.concat(binaryParts, byteOffset);
const jsonObject = {
  asset: {
    version: '2.0',
    generator: 'NeuroVerse anatomical chemical-synapse model builder',
    extras: {
      model: 'Anatomically informed chemical synapse cutaway',
      components: [
        'organic presynaptic terminal membrane and axon shaft',
        'synaptic vesicles with lumens and molecular cargo',
        'docked vesicles, fusion profiles and SNARE proteins',
        'voltage-gated calcium channel complexes',
        'curved extracellular synaptic cleft',
        'trans-synaptic adhesion molecules',
        'neurotransmitter molecules',
        'postsynaptic ionotropic glutamate receptor assemblies',
        'postsynaptic density protein scaffold',
        'dendritic spine head, neck and actin cytoskeleton'
      ]
    }
  },
  scene: 0,
  scenes: [{ nodes: [0], name: 'Chemical synapse anatomical cutaway' }],
  nodes: [{ mesh: 0, name: 'Presynaptic bouton — synaptic cleft — postsynaptic spine' }],
  meshes: [{ name: 'Anatomical chemical synapse', primitives }],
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
  vesicles: vesicles.length,
  dockedVesicles: docked.length,
  calciumChannelComplexes: 9,
  postsynapticReceptorAssemblies: 9,
  adhesionComplexes: 7,
  materials: materials.length,
  triangles: componentStats.reduce((sum, item) => sum + item.triangles, 0),
  byMaterial: componentStats
}, null, 2));
