import * as THREE from 'three';
import type { GroundPainter } from './ground';
import { seededRandom } from './random';

/** Where one tree stands (x, z on the ground at height y) and how big it is. */
export interface TreeSpot { x: number; z: number; y: number; height: number; radius: number; conifer: boolean; shade: number }

/**
 * Pullman's real trees, found in the 2024 USGS lidar survey by
 * `tools/fetch-trees.mjs`: each stands where the laser found its top, as tall
 * and as wide as it measured, and is an evergreen or a leafy tree by the shape
 * of its crown.
 */
export interface Forest {
  group: THREE.Group;
  broadleaf: TreeCrowns;
  conifers: TreeCrowns;
}

/**
 * One kind of tree: its crowns, with what's needed to recolour and resize
 * them for the seasons, and its trunks and spots (in the same order), so
 * drive mode can knock trees over.
 */
export interface TreeCrowns {
  crowns: THREE.InstancedMesh;
  shades: number[];
  matrices: Float32Array;
  trunks: THREE.InstancedMesh;
  spots: TreeSpot[];
}

/** `public/data/trees.json`, as written by `tools/fetch-trees.mjs`. */
export interface TreeData {
  source: string;
  /** Five numbers per tree: x, z, height (m), crown radius (m), evergreen (1) or leafy (0). */
  trees: number[];
}

/**
 * The trees in the file, standing on the ground. Each gets a shade from the
 * seeded generator, so every visitor sees the same colours.
 */
export function treeSpots(data: TreeData, groundAt: (x: number, z: number) => number): TreeSpot[] {
  const rand = seededRandom(1234);
  const spots: TreeSpot[] = [];
  for (let i = 0; i + 4 < data.trees.length; i += 5) {
    const [x, z, height, radius, evergreen] = data.trees.slice(i, i + 5);
    spots.push({ x, z, y: groundAt(x, z), height, radius, conifer: evergreen === 1, shade: rand() });
  }
  return spots;
}

export function plantTrees(spots: TreeSpot[], ground: GroundPainter, maxTrees: number): Forest {
  // If there are too many for this device, leave out the smallest first.
  const kept = spots.length <= maxTrees ? spots : [...spots].sort((a, b) => b.height - a.height).slice(0, maxTrees);
  for (const t of kept) ground.shadowAt(t.x, t.z, t.radius * 0.9, t.height);

  const group = new THREE.Group();
  group.name = 'trees';
  const broadleaf = makeInstances(kept.filter((t) => !t.conifer), false);
  const conifers = makeInstances(kept.filter((t) => t.conifer), true);
  group.add(broadleaf.crowns, broadleaf.trunks, conifers.crowns, conifers.trunks);
  return { group, broadleaf, conifers };
}

function makeInstances(trees: TreeSpot[], conifer: boolean): TreeCrowns {
  const crownGeometry = conifer ? new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0) : new THREE.IcosahedronGeometry(1, 0);
  const trunkGeometry = new THREE.CylinderGeometry(0.12, 0.18, 1, 5).translate(0, 0.5, 0);
  const crownMaterial = new THREE.MeshLambertMaterial({ flatShading: true });
  const trunkMaterial = new THREE.MeshLambertMaterial({ color: '#7a5a43', flatShading: true });
  const crowns = new THREE.InstancedMesh(crownGeometry, crownMaterial, trees.length);
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, trees.length);
  const greens = conifer ? ['#4f7f52', '#5a8a5a', '#476f4b', '#5d8f63'] : ['#79a95b', '#8bb862', '#6e9e57', '#9cc06a', '#87ad5e'];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const colour = new THREE.Color();
  trees.forEach((t, i) => {
    // Crowns reach the measured height and spread as wide as measured.
    const crownDepth = conifer ? t.height * 0.85 : Math.min(t.radius * 1.8, t.height * 0.75);
    const trunkHeight = t.height - crownDepth;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.shade * Math.PI * 2);
    if (conifer) {
      p.set(t.x, t.y + trunkHeight, t.z);
      s.set(t.radius, crownDepth, t.radius);
    } else {
      p.set(t.x, t.y + t.height - crownDepth / 2, t.z);
      s.set(t.radius, crownDepth / 2, t.radius);
    }
    crowns.setMatrixAt(i, m.compose(p, q, s));
    crowns.setColorAt(i, colour.set(greens[Math.floor(t.shade * greens.length)]));
    p.set(t.x, t.y - 0.3, t.z);
    s.set(1.6, trunkHeight + 0.6, 1.6);
    trunks.setMatrixAt(i, m.compose(p, q, s));
  });
  for (const mesh of [crowns, trunks]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return { crowns, trunks, spots: trees, shades: trees.map((t) => t.shade), matrices: crowns.instanceMatrix.array.slice() as Float32Array };
}
