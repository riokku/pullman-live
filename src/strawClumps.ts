import * as THREE from 'three';
import { Part } from './drive/streetKit';
import { hashString, seededRandom } from './random';
import type { Season } from './seasons';
import { inTileOrder } from './townTiles';
import { WILD_CELL, type WildGround } from './wildGround';
import { NO_SHAPE } from './wildFlowers';

/**
 * Last summer's bunchgrass, dried to straw and still standing on the open slopes in winter, tall
 * enough to show above the snow (decision 0300). Invented, like the wildflowers (`wildFlowers.ts`).
 */
export interface StrawClump { x: number; y: number; z: number; turn: number; size: number; shade: number }

/** The share of the wild ground's 6 m squares with a clump, where it grows thick and where it's thin. */
const THICK = 0.95, THIN = 0.2;
/** Thick and thin patches are about this many squares across. */
const PATCH = 7;

/** Where the clumps stand, the same on every visit. `share` thins them out. */
export function strawClumpSpots(wild: WildGround, groundAt: (x: number, z: number) => number, share = 1): StrawClump[] {
  const rand = seededRandom(300), spots: StrawClump[] = [], patches = new Map<string, number>();
  const patchAt = (c: number, r: number) => {
    const key = `${Math.floor(c / PATCH)}:${Math.floor(r / PATCH)}`;
    if (!patches.has(key)) patches.set(key, seededRandom(hashString(`straw:${key}`))());
    return patches.get(key)!;
  };
  for (let r = 0; r < wild.rows; r++) {
    for (let c = 0; c < wild.cols; c++) {
      if (wild.cells[r * wild.cols + c] < 180) continue;
      // (A ragged edge to the patches: each square may take its neighbour's.)
      const thick = patchAt(c + Math.floor(rand() * 5) - 2, r + Math.floor(rand() * 5) - 2) > 0.55;
      if (rand() > (thick ? THICK : THIN) * share) continue;
      const x = wild.minX + (c + rand()) * WILD_CELL, z = wild.minZ + (r + rand()) * WILD_CELL;
      spots.push({ x, y: groundAt(x, z), z, turn: rand() * Math.PI * 2, size: 1 + 0.7 * rand(), shade: rand() });
    }
  }
  return spots;
}

/** One clump: blades fanning out and bending over at the tips, darker at the foot. About 80 cm tall, before its `size`. */
export function strawClumpShape(): THREE.BufferGeometry {
  const part = new Part(), rand = seededRandom(301), blades = 11;
  for (let k = 0; k < blades; k++) {
    const round = (k / blades) * Math.PI * 2 + rand() * 0.5, out = 0.2 + 0.4 * rand(), tall = 0.45 + 0.4 * rand(), w = 0.035;
    const c = Math.cos(round), s = Math.sin(round), foot = 0.07 * rand();
    const blade = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
      c * foot + s * w, -0.05, s * foot - c * w, c * foot - s * w, -0.05, s * foot + c * w, c * (foot + out), tall, s * (foot + out)], 3));
    // Lit from above like the grass round it, whichever way it leans.
    blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    part.add(blade, k % 3 ? '#ffffff' : '#d9cdb8');
  }
  return part.finish(1);
}

export class StrawClumps {
  readonly mesh: THREE.InstancedMesh;
  readonly spots: StrawClump[];
  private readonly shape = strawClumpShape();

  constructor(spots: readonly StrawClump[]) {
    this.spots = inTileOrder([...spots]);
    this.mesh = new THREE.InstancedMesh(this.shape, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), this.spots.length);
    this.mesh.name = 'straw-clumps';
    const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pale = new THREE.Color('#d8bf8a'), dark = new THREE.Color('#a98a58'), colour = new THREE.Color();
    this.spots.forEach(({ x, y, z, turn: way, size, shade }, i) => {
      this.mesh.setMatrixAt(i, at.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(up, way), new THREE.Vector3(size, size, size)));
      this.mesh.setColorAt(i, colour.copy(pale).lerp(dark, shade));
    });
  }

  /** They stand all winter, and whenever there's snow. */
  setSeason(season: Season, snow: boolean): void {
    this.mesh.geometry = season === 'winter' || snow ? this.shape : NO_SHAPE;
  }
}
