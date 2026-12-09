import * as THREE from 'three';
import type { MapData } from './data';
import type { GroundPainter } from './ground';
import { seededRandom } from './random';
import type { Terrain } from './terrain';

/** Where one tree stands (x, z on the ground at height y) and how big it is. */
export interface TreeSpot { x: number; z: number; y: number; height: number; radius: number; conifer: boolean; shade: number }

/**
 * OpenStreetMap doesn't list Pullman's individual trees, so we plant them
 * where trees are likely: thick in woods, scattered in parks and between
 * houses, and kept off roads, buildings, fields and water.
 * Placement uses a fixed seed, so every visitor sees the same trees.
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

export function plantTrees(map: MapData, terrain: Terrain, ground: GroundPainter, maxTrees: number): Forest {
  const rand = seededRandom(1234);
  const nearHomes = buildingDensity(map, terrain);
  const spots: TreeSpot[] = [];
  const spacing = 7;
  for (let z = terrain.minZ; z < terrain.maxZ; z += spacing) {
    for (let x = terrain.minX; x < terrain.maxX; x += spacing) {
      const px = x + (rand() - 0.5) * spacing, pz = z + (rand() - 0.5) * spacing;
      const kind = ground.groundAt(px, pz);
      if (kind === 'blocked') continue;
      const chance = kind === 'wood' ? 0.6 : kind === 'park' ? 0.16 : nearHomes(px, pz) ? 0.14 : 0.006;
      if (rand() > chance) continue;
      const conifer = rand() < (kind === 'wood' ? 0.55 : 0.3);
      const height = conifer ? 10 + rand() * 10 : 7 + rand() * 7;
      spots.push({ x: px, z: pz, y: terrain.heightAt(px, pz), height, radius: conifer ? height * 0.2 : 2.2 + rand() * 2.4, conifer, shade: rand() });
    }
  }
  // If there are too many for this device, thin them out evenly.
  const keepEvery = Math.max(1, spots.length / maxTrees);
  const kept = spots.filter((_, i) => Math.floor(i % keepEvery) === 0).slice(0, maxTrees);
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
    const trunkHeight = conifer ? t.height * 0.25 : t.height * 0.45;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.shade * Math.PI * 2);
    if (conifer) {
      p.set(t.x, t.y + trunkHeight * 0.6, t.z);
      s.set(t.radius, t.height - trunkHeight * 0.6, t.radius);
    } else {
      p.set(t.x, t.y + trunkHeight + t.radius * 0.7, t.z);
      s.set(t.radius, t.radius * 0.9, t.radius);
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

/** True near where people live (has buildings within about 50 m). */
function buildingDensity(map: MapData, terrain: Terrain): (x: number, z: number) => boolean {
  const cell = 25;
  const cols = Math.ceil((terrain.maxX - terrain.minX) / cell) + 1;
  const rows = Math.ceil((terrain.maxZ - terrain.minZ) / cell) + 1;
  const near = new Uint8Array(cols * rows);
  for (const b of map.buildings) {
    const c = Math.floor((b.p[0] - terrain.minX) / cell), r = Math.floor((b.p[1] - terrain.minZ) / cell);
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && cc >= 0 && rr < rows && cc < cols) near[rr * cols + cc] = 1;
      }
    }
  }
  return (x, z) => {
    const c = Math.floor((x - terrain.minX) / cell), r = Math.floor((z - terrain.minZ) / cell);
    return c >= 0 && r >= 0 && c < cols && r < rows && near[r * cols + c] === 1;
  };
}
