import * as THREE from 'three';
import type { StreetSides } from './curbs';
import type { MapRoad } from './data';
import { pointAlong } from './drive/smashables';
import { Part } from './drive/streetKit';
import { hashString, seededRandom } from './random';
import { paintedFinish } from './storybook';
import { inTileOrder } from './townTiles';
import { box } from './vehicleKit';
import { NO_SHAPE } from './wildFlowers';

/**
 * What's set into the streets (decision 0298): manhole covers in the lanes, storm drains along the
 * curbs, and patches where the asphalt has been dug up and mended. All invented, but where such
 * things go. They lie on the street as it's drawn, tilted with it, and snow covers them.
 */
export type IronworkKind = 'manhole' | 'drain' | 'patch';
export interface Ironwork { kind: IronworkKind; x: number; y: number; z: number; /** the way the street runs, or for a drain, towards the middle of it */ heading: number; /** the street's slope there */ up: THREE.Vector3; long: number; wide: number }

/** About how far apart each is along a street, and how far from its ends (m), clear of the crosswalks. */
const APART: Record<IronworkKind, number> = { manhole: 62, drain: 78, patch: 95 }, FROM_END = 13;
/** How far a drain's middle is from the curb (m). */
const BY_CURB = 0.36;

/** Where everything goes. `sides` says which streets have curbs (all of them, if not given): there are no drains or manholes on a country road. `top` is the height of the street as drawn, or null off it. */
export function ironworkSpots(roads: readonly MapRoad[], top: (x: number, z: number) => number | null, sides?: readonly (StreetSides | null)[]): Ironwork[] {
  const spots: Ironwork[] = [];
  const lay = (kind: IronworkKind, x: number, z: number, heading: number, long: number, wide: number) => {
    const s = Math.sin(heading), c = Math.cos(heading), y = top(x, z);
    const ends = [[s * long, c * long], [-s * long, -c * long], [c * wide, -s * wide], [-c * wide, s * wide]].map(([dx, dz]) => top(x + dx / 2, z + dz / 2));
    if (y === null || ends.some((h) => h === null)) return;
    const [ahead, behind, right, left] = ends as number[];
    // Not across a crease or a step in the street, where a flat thing would float or sink.
    if (Math.abs((ahead + behind) / 2 - y) > 0.03 || Math.abs((right + left) / 2 - y) > 0.03) return;
    const along = new THREE.Vector3(s * long, ahead - behind, c * long), across = new THREE.Vector3(c * wide, right - left, -s * wide);
    spots.push({ kind, x, y, z, heading, up: along.cross(across).normalize(), long, wide });
  };
  roads.forEach((road, r) => {
    if ((road.k !== 'minor' && road.k !== 'major') || road.b) return;
    const rand = seededRandom(hashString(`ironwork:${r}`)), curbed = { left: sides?.[r]?.left !== 'n', right: sides?.[r]?.right !== 'n' };
    let length = 0;
    for (let i = 2; i < road.p.length; i += 2) length += Math.hypot(road.p[i] - road.p[i - 2], road.p[i + 1] - road.p[i - 1]);
    for (const kind of ['manhole', 'drain', 'patch'] as const) {
      for (let d = FROM_END + rand() * APART[kind] * 0.5; d < length - FROM_END; d += APART[kind] * (0.7 + rand() * 0.6)) {
        const at = pointAlong(road.p, d)!, way = Math.atan2(at.fx, at.fz);
        if (kind === 'drain') {
          for (const side of [-1, 1]) {
            if (!curbed[side < 0 ? 'left' : 'right']) continue;
            const out = (road.w / 2 - BY_CURB) * side;
            lay('drain', at.x - at.fz * out, at.z + at.fx * out, way + (side > 0 ? Math.PI : 0), 0.95, 0.5);
          }
          continue;
        }
        if (kind === 'manhole' && !curbed.left && !curbed.right) continue;
        const out = (kind === 'manhole' ? road.w * 0.23 : road.w * (0.12 + rand() * 0.2)) * (rand() < 0.5 ? -1 : 1);
        const long = kind === 'manhole' ? 1 : 1.6 + rand() * 3.2, wide = kind === 'manhole' ? 1 : 1 + rand() * 1.1;
        lay(kind, at.x - at.fz * out, at.z + at.fx * out, way + (kind === 'patch' ? (rand() - 0.5) * 0.08 : 0), long, wide);
      }
    }
  });
  return spots;
}

const IRON = '#4f4a4c', IRON_LIGHT = '#6f686a', IRON_DARK = '#363235', HOLE = '#1f1c20';

/** A round iron cover in its frame, with a ring of raised studs and two lifting holes. A metre across, a bit bigger than life. */
function manhole(): THREE.BufferGeometry {
  const part = new Part(), disc = (r: number, y: number, colour: string) => part.add(new THREE.CircleGeometry(r, 16).rotateX(-Math.PI / 2).translate(0, y, 0), colour);
  disc(0.5, 0.008, IRON_DARK);
  disc(0.45, 0.012, IRON_LIGHT);
  disc(0.41, 0.016, IRON);
  for (const [n, r] of [[10, 0.32], [5, 0.16]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    part.add(new THREE.PlaneGeometry(0.1, 0.06).rotateX(-Math.PI / 2).rotateY(a).translate(Math.sin(a) * r, 0.02, Math.cos(a) * r), IRON_LIGHT);
  }
  for (const x of [-0.37, 0.37]) part.add(new THREE.CircleGeometry(0.03, 6).rotateX(-Math.PI / 2).translate(x, 0.022, 0), HOLE);
  return part.finish(0.4);
}

/** A storm drain: an iron grating of bars over a dark hole, its long side along the curb (z). */
function drain(): THREE.BufferGeometry {
  const part = new Part(), flat = (w: number, l: number, x: number, y: number, z: number, colour: string) => part.add(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(x, y, z), colour);
  flat(0.56, 1.02, 0, 0.006, 0, IRON_DARK);
  flat(0.46, 0.92, 0, 0.01, 0, HOLE);
  for (let i = 0; i < 8; i++) part.add(box(0.46, 0.016, 0.055, 0, 0.008, -0.4 + i * 0.114), IRON_LIGHT);
  part.add(box(0.05, 0.02, 0.92, 0, 0.008, 0), IRON);
  return part.finish(0.4);
}

/** A mended patch, a metre each way (stretched to size): newer, darker asphalt with a sealed black edge. */
function patch(): THREE.BufferGeometry {
  const part = new Part(), flat = (s: number, y: number, colour: string) => part.add(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2).translate(0, y, 0), colour);
  flat(1, 0.004, '#4d444a');
  flat(0.93, 0.007, '#62585b');
  return part.finish(0.4);
}

/** They're drawn a block at a time by `TownTiles`, and not at all far off. */
export class StreetIronwork {
  readonly kinds: { mesh: THREE.InstancedMesh; spots: Ironwork[] }[];
  private readonly shapes = { manhole: manhole(), drain: drain(), patch: patch() };

  constructor(all: readonly Ironwork[], shadows: boolean) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    paintedFinish(material);
    const side = new THREE.Vector3(), ahead = new THREE.Vector3(), m = new THREE.Matrix4();
    this.kinds = (['patch', 'manhole', 'drain'] as const).map((kind) => {
      const spots = inTileOrder(all.filter((s) => s.kind === kind)), mesh = new THREE.InstancedMesh(this.shapes[kind], material, spots.length);
      mesh.name = `street-${kind}s`;
      mesh.receiveShadow = shadows;
      spots.forEach((s, i) => {
        side.crossVectors(s.up, ahead.set(Math.sin(s.heading), 0, Math.cos(s.heading))).normalize();
        m.makeBasis(side, s.up, ahead.crossVectors(side, s.up));
        if (kind === 'patch') m.scale(new THREE.Vector3(s.wide, 1, s.long));
        mesh.setMatrixAt(i, m.setPosition(s.x, s.y, s.z));
      });
      return { mesh, spots };
    });
  }

  /** Snow covers them. */
  setSeason(snow: boolean): void {
    for (const [i, kind] of (['patch', 'manhole', 'drain'] as const).entries()) this.kinds[i].mesh.geometry = snow ? NO_SHAPE : this.shapes[kind];
  }
}
