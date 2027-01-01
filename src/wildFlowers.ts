import * as THREE from 'three';
import { Part } from './drive/streetKit';
import { hashString, seededRandom } from './random';
import type { Season } from './seasons';
import { inTileOrder } from './townTiles';
import { WILD_CELL, type WildGround } from './wildGround';

/**
 * Wildflowers standing in the tall grass on the open slopes (decision 0293), in drifts of one kind:
 * spikes (lupine) and daisies (balsamroot), as on the Palouse's uncut hills. Invented: nobody has
 * mapped the real ones. They change with the seasons, and snow buries them.
 */

export type WildFlowerKind = 'spikes' | 'daisies';
export interface WildFlowerSpot { kind: WildFlowerKind; x: number; y: number; z: number; turn: number; size: number; /** 0 to 1: the lower it is, the more seasons it blooms in. */ rank: number; shade: number }

/** The colours and the share in flower. In winter only a few dried stalks stand. */
export const WILD_BLOOMS: Record<Season, Record<WildFlowerKind, { share: number; colours: [string, string] }>> = {
  spring: { spikes: { share: 1, colours: ['#7b63cf', '#9a7fdc'] }, daisies: { share: 1, colours: ['#f6c62c', '#f9d654'] } },
  summer: { spikes: { share: 0.45, colours: ['#a988cf', '#c98fc0'] }, daisies: { share: 0.5, colours: ['#f0a63a', '#f4d35c'] } },
  fall: { spikes: { share: 0.35, colours: ['#d9a62c', '#c98f2e'] }, daisies: { share: 0.3, colours: ['#a794d6', '#8d7cc4'] } },
  winter: { spikes: { share: 0.3, colours: ['#8d7350', '#7a6242'] }, daisies: { share: 0, colours: ['#8d7350', '#8d7350'] } },
};

/** A drift is about this far across (m), and this share of the wild ground has one. */
const DRIFT = 46, DRIFTS = 0.34;
/** Clumps are this far apart in the middle of a drift (m). */
const APART = 4.2;

/** Where the clumps stand, in drifts on the wild ground, the same on every visit. `share` thins them out. */
export function wildFlowerSpots(wild: WildGround, groundAt: (x: number, z: number) => number, share = 1): WildFlowerSpot[] {
  const spots: WildFlowerSpot[] = [], width = wild.cols * WILD_CELL, depth = wild.rows * WILD_CELL;
  for (let j = 0; j * DRIFT < depth; j++) {
    for (let i = 0; i * DRIFT < width; i++) {
      const rand = seededRandom(hashString(`wildflowers:${i}:${j}`));
      if (rand() > DRIFTS) continue;
      const kind: WildFlowerKind = rand() < 0.5 ? 'spikes' : 'daisies';
      const cx = wild.minX + (i + rand()) * DRIFT, cz = wild.minZ + (j + rand()) * DRIFT, reach = DRIFT * (0.3 + 0.35 * rand());
      for (let n = Math.round(((Math.PI * reach * reach) / APART ** 2) * 0.5 * share); n > 0; n--) {
        // Thicker towards the middle.
        const out = reach * rand(), round = rand() * Math.PI * 2, x = cx + Math.cos(round) * out, z = cz + Math.sin(round) * out;
        const spot = { kind, x, z, turn: rand() * Math.PI * 2, size: 0.9 + 0.5 * rand(), rank: rand(), shade: rand() };
        if (wild.at(x, z) > 0.7) spots.push({ ...spot, y: groundAt(x, z) });
      }
    }
  }
  return spots;
}

/** Nothing to draw, for blocks too far off to see a flower in (the ground's paint shows their drifts). */
export const NO_SHAPE = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3))
  .setAttribute('normal', new THREE.Float32BufferAttribute(9, 3)).setAttribute('color', new THREE.Float32BufferAttribute(9, 3));

/** A lupine's outline from the bottom up, out and in: whorls of little flowers, smaller towards the tip. */
const TIERS = [[0.085, 0], [0.04, 0.12], [0.075, 0.15], [0.03, 0.27], [0.055, 0.3], [0, 0.48]].map(([r, y]) => new THREE.Vector2(r, y));

const PETAL = '#ffffff', STEM = '#5d7a3a', HEART = '#7a4a1c';

/** A clump of either kind, about a metre tall, its petals white to take their colour. */
export function wildFlowerShape(kind: WildFlowerKind): THREE.BufferGeometry {
  const part = new Part(), rand = seededRandom(kind === 'spikes' ? 293 : 294);
  for (let k = 0; k < 6; k++) {
    const round = (k / 6) * Math.PI * 2 + rand(), out = 0.14 + 0.3 * rand(), x = Math.cos(round) * out, z = Math.sin(round) * out, tall = 0.6 + 0.35 * rand();
    part.add(new THREE.CylinderGeometry(0.012, 0.018, tall, 3, 1, true).translate(x, tall / 2, z), STEM);
    if (kind === 'spikes') part.add(new THREE.LatheGeometry(TIERS, 4).rotateY(rand() * 3).translate(x, tall - 0.15, z), PETAL);
    else {
      const face = (shape: THREE.BufferGeometry) => shape.rotateX(0.35 * Math.sin(round)).rotateZ(-0.35 * Math.cos(round)).translate(x, tall, z);
      part.add(face(new THREE.ConeGeometry(0.17, 0.05, 7, 1, true).rotateX(Math.PI)), PETAL);
      part.add(face(new THREE.ConeGeometry(0.055, 0.05, 5, 1, true).translate(0, 0.045, 0)), HEART);
    }
  }
  return part.finish(1);
}

export class WildFlowers {
  readonly kinds: { kind: WildFlowerKind; mesh: THREE.InstancedMesh; spots: WildFlowerSpot[] }[];

  constructor(spots: readonly WildFlowerSpot[]) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.kinds = (['spikes', 'daisies'] as const).map((kind) => {
      const own = inTileOrder(spots.filter((s) => s.kind === kind));
      const mesh = new THREE.InstancedMesh(wildFlowerShape(kind), material, own.length);
      mesh.name = `wild-${kind}`;
      return { kind, mesh, spots: own };
    });
  }

  /** Puts in flower what blooms in `season` (nothing under snow). */
  setSeason(season: Season, snow: boolean): void {
    const at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), colour = new THREE.Color(), other = new THREE.Color();
    for (const { kind, mesh, spots } of this.kinds) {
      const { share, colours } = WILD_BLOOMS[season][kind];
      spots.forEach(({ x, y, z, turn: way, size, rank, shade }, i) => {
        const big = snow || rank > share ? 0 : size;
        mesh.setMatrixAt(i, at.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(up, way), new THREE.Vector3(big, big, big)));
        mesh.setColorAt(i, colour.set(colours[0]).lerp(other.set(colours[1]), shade));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
