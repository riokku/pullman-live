import * as THREE from 'three';
import { insideRing } from './parkingLots';
import type { FlatPoints, MapRoad } from './data';
import { clumpShape, flowerMaterial, spireShape } from './houseFlowers';
import type { RGB } from './houseKit';
import { distanceToSegment } from './lines';
import { snowOnTops, stepped, sweep } from './parkSurfaces';
import { hashString, seededRandom } from './random';
import { patchShader } from './shaderPatch';
import type { Season } from './seasons';
import { paintedFinish } from './storybook';

/**
 * What grows in the parks' beds (see `parks.ts`): roses, bedding flowers and perennials, clipped
 * hedges and rounded shrubs. Photos show what kind of plants each bed holds and their colours; where
 * each single plant stands is worked out here.
 */

interface Kind {
  shape: 'clump' | 'spire';
  /** How far apart the plants stand, their size against the shape's own (0.4 m a clump, 0.75 m a spire), and how tall for their width. */
  apart: number;
  size: number;
  tall: number;
  blooms: Partial<Record<Season, string[]>>;
  leaf: Record<Season, string>;
  /** Whether bare stems stand through the winter; otherwise the bed is cleared. */
  stands: boolean;
}

const GREEN = { spring: '#6fae4a', summer: '#4b8740', fall: '#76803a', winter: '#7d6a4c' };

const KINDS = {
  rose: {
    shape: 'clump', apart: 1.05, size: 2, tall: 1.15, stands: true, leaf: { ...GREEN, summer: '#3f7a3e', fall: '#6d7b3a' },
    blooms: { summer: ['#d8344a', '#f07a9a', '#fff0dc', '#f6c13c', '#f2905c', '#e4508a', '#b8203a'], fall: ['#d8344a', '#f07a9a', '#fff0dc', '#f2905c'] },
  },
  annual: {
    shape: 'clump', apart: 0.5, size: 1.1, tall: 0.8, stands: false, leaf: GREEN,
    blooms: { spring: ['#ffd23a', '#e8453c', '#fff3d6'], summer: ['#d92f3c', '#e4485a', '#c9244a'], fall: ['#d92f3c', '#e4485a'] },
  },
  whiteRed: {
    shape: 'clump', apart: 0.45, size: 1, tall: 0.75, stands: false, leaf: GREEN,
    blooms: { spring: ['#fff3d6', '#e8453c'], summer: ['#fffaf0', '#fffaf0', '#dc3340'], fall: ['#fffaf0', '#dc3340'] },
  },
  susan: { shape: 'clump', apart: 0.75, size: 1.6, tall: 1.2, stands: true, leaf: GREEN, blooms: { summer: ['#f7b928', '#f2a81e'], fall: ['#dfa02a'] } },
  coneflower: { shape: 'clump', apart: 0.8, size: 1.6, tall: 1.35, stands: true, leaf: GREEN, blooms: { summer: ['#c95aa0', '#d873b0'], fall: ['#a05a80'] } },
  sage: { shape: 'spire', apart: 0.8, size: 1.5, tall: 1, stands: true, leaf: { ...GREEN, summer: '#8aa38c', fall: '#94a08a' }, blooms: { summer: ['#8a7fd0', '#7a78c8'], fall: ['#8f8ac0'] } },
  sedum: { shape: 'clump', apart: 0.7, size: 1.3, tall: 0.9, stands: true, leaf: GREEN, blooms: { summer: ['#e79ab0'], fall: ['#b0485a', '#9a3a4c'] } },
} satisfies Record<string, Kind>;
export type PlantKind = keyof typeof KINDS;

/** A planted bed. Several kinds grow in drifts. `round` sets the rows in rings about a middle; `share` leaves some of the places bare. */
export interface Bed { p: FlatPoints; plants: PlantKind[]; round?: [number, number]; share?: number; soil?: false; over?: true }

export interface ParkFlower { x: number; z: number; kind: PlantKind; size: number; turn: number; pick: number }

const EDGE = 0.25;

function fromLine(x: number, z: number, p: FlatPoints): number {
  let near = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) near = Math.min(near, distanceToSegment(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]));
  return near;
}

/** Rows of spots `apart` from each other over a bed: staggered rows, or rings about a middle. */
function spotsIn(bed: Bed, apart: number): [number, number][] {
  const xs = bed.p.filter((_, i) => i % 2 === 0), zs = bed.p.filter((_, i) => i % 2 === 1), spots: [number, number][] = [];
  if (bed.round) {
    const [cx, cz] = bed.round, far = Math.max(...xs.map((x, i) => Math.hypot(x - cx, zs[i] - cz)));
    for (let r = apart; r < far; r += apart * 0.9) {
      const count = Math.floor((Math.PI * 2 * r) / apart);
      for (let k = 0; k < count; k++) spots.push([cx + Math.cos((k / count) * Math.PI * 2) * r, cz + Math.sin((k / count) * Math.PI * 2) * r]);
    }
    return spots;
  }
  const maxX = Math.max(...xs), maxZ = Math.max(...zs);
  for (let z = Math.min(...zs), row = 0; z < maxZ; z += apart * 0.87, row++) for (let x = Math.min(...xs) + (row % 2) * apart * 0.5; x < maxX; x += apart) spots.push([x, z]);
  return spots;
}

/** The plants of one bed, clear of its edge, the walks through it and the trees' trunks: the same on every visit. */
export function plantParkBed(bed: Bed, roads: readonly MapRoad[], trunks: readonly { x: number; z: number }[], share = 1): ParkFlower[] {
  const rand = seededRandom(hashString(`park bed ${bed.p[0]} ${bed.p[1]}`)), outline = [...bed.p, bed.p[0], bed.p[1]];
  const xs = bed.p.filter((_, i) => i % 2 === 0), zs = bed.p.filter((_, i) => i % 2 === 1);
  const near = (x: number, z: number) => x > Math.min(...xs) - 2 && x < Math.max(...xs) + 2 && z > Math.min(...zs) - 2 && z < Math.max(...zs) + 2;
  const walks = roads.filter((r) => r.k === 'path' && r.p.some((_, i) => i % 2 === 0 && fromBox(r.p, i, xs, zs)));
  const stems = trunks.filter((t) => near(t.x, t.z));
  // Drifts: each patch of the bed belongs to the nearest of a few scattered middles.
  const drifts = Array.from({ length: bed.plants.length === 1 ? 1 : Math.max(bed.plants.length, Math.round(bed.p.length / 2)) + bed.plants.length * 2 }, (_, k) => ({
    x: Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs)), z: Math.min(...zs) + rand() * (Math.max(...zs) - Math.min(...zs)), kind: bed.plants[k % bed.plants.length],
  }));
  const apart = Math.min(...bed.plants.map((k) => KINDS[k].apart)), flowers: ParkFlower[] = [];
  for (const [sx, sz] of spotsIn(bed, apart)) {
    const x = sx + (rand() - 0.5) * apart * 0.3, z = sz + (rand() - 0.5) * apart * 0.3, turn = rand() * Math.PI * 2, pick = rand(), size = 0.85 + rand() * 0.3;
    if (rand() > (bed.share ?? 1) * share) continue;
    if (!insideRing(x, z, bed.p) || fromLine(x, z, outline) < EDGE) continue;
    if (walks.some((r) => fromLine(x, z, r.p) < r.w / 2 + 0.3) || stems.some((t) => Math.hypot(t.x - x, t.z - z) < 0.6)) continue;
    const drift = drifts.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
    flowers.push({ x, z, kind: drift.kind, size, turn, pick });
  }
  return flowers;
}

/** Whether a stretch of a walk comes near a bed's box. */
function fromBox(p: FlatPoints, i: number, xs: number[], zs: number[]): boolean {
  if (i + 3 >= p.length) return false;
  return Math.max(p[i], p[i + 2]) > Math.min(...xs) - 3 && Math.min(p[i], p[i + 2]) < Math.max(...xs) + 3 && Math.max(p[i + 1], p[i + 3]) > Math.min(...zs) - 3 && Math.min(p[i + 1], p[i + 3]) < Math.max(...zs) + 3;
}

/** Whole plants are drawn within this far of the camera, plain tufts of their colour out to the next, and nothing past it (metres). */
const WHOLE = 75, TUFT = 650;
/** Plants are drawn in groups this far across. */
const GROUP = 24;

/** A plant from far off: a low six-sided dome, its crown in the flower's colour and its foot in the leaves'. */
function tuftShape(tall: number): THREE.BufferGeometry {
  const positions: number[] = [], colours: number[] = [], petals: number[] = [];
  const at = (r: number, k: number, y: number) => [Math.cos((k / 6) * Math.PI * 2) * r, y, Math.sin((k / 6) * Math.PI * 2) * r];
  for (let k = 0; k < 6; k++) {
    for (const [corners, petal, light] of [[[at(0.24, k, 0), at(0.19, k + 1, tall * 0.65), at(0.24, k + 1, 0)], 0, 0.8], [[at(0.24, k, 0), at(0.19, k, tall * 0.65), at(0.19, k + 1, tall * 0.65)], 0, 0.95], [[at(0.19, k, tall * 0.65), [0, tall, 0], at(0.19, k + 1, tall * 0.65)], k % 3 ? 1 : 0, 0.95]] as const) {
      for (const p of corners) { positions.push(...p); colours.push(light, light, light); petals.push(petal); }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((v, i) => [v, 0.55, v + 0.2][i % 3]), 3));
  shape.setAttribute('aPetal', new THREE.Float32BufferAttribute(petals, 1));
  return shape;
}

const rgb = (c: string): RGB => { const { r, g, b } = new THREE.Color(c); return [r, g, b]; };

/** Draws the parks' flowers, a group at a time, in the season's colours. */
export function buildParkFlowers(flowers: readonly ParkFlower[], groundAt: (x: number, z: number) => number): { group: THREE.Group; setSeason: (season: Season, snow: boolean) => void } {
  const group = new THREE.Group(), material = flowerMaterial(1e5);
  group.name = 'park-flowers';
  const shapes = { clump: [clumpShape(), tuftShape(0.38)], spire: [spireShape(), tuftShape(0.72)] };
  const cells = new Map<string, ParkFlower[]>();
  for (const f of flowers) {
    const key = `${Math.floor(f.x / GROUP)},${Math.floor(f.z / GROUP)},${KINDS[f.kind].shape}`, cell = cells.get(key);
    if (cell) cell.push(f);
    else cells.set(key, [f]);
  }
  const tints: { of: ParkFlower[]; bloom: THREE.InstancedBufferAttribute; leaf: THREE.InstancedBufferAttribute }[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const of of cells.values()) {
    const x = of.reduce((s, f) => s + f.x, 0) / of.length, z = of.reduce((s, f) => s + f.z, 0) / of.length, y = groundAt(x, z);
    const bloom = new THREE.InstancedBufferAttribute(new Float32Array(of.length * 3), 3), leaf = new THREE.InstancedBufferAttribute(new Float32Array(of.length * 3), 3);
    const lod = new THREE.LOD();
    lod.position.set(x, y, z);
    shapes[KINDS[of[0].kind].shape].forEach((shape, level) => {
      const own = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(shape.attributes)) own.setAttribute(name, attribute);
      own.setAttribute('aBloom', bloom);
      own.setAttribute('aLeaf', leaf);
      const mesh = new THREE.InstancedMesh(own, material, of.length);
      mesh.raycast = () => {}; // never picked by taps or clicks
      of.forEach((f, i) => {
        const { size, tall } = KINDS[f.kind], s = size * f.size;
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(f.x - x, groundAt(f.x, f.z) + 0.03 - y, f.z - z), q.setFromAxisAngle(up, f.turn), new THREE.Vector3(s, s * tall, s)));
      });
      lod.addLevel(mesh, level ? WHOLE : 0);
    });
    lod.addLevel(new THREE.Object3D(), TUFT);
    group.add(lod);
    tints.push({ of, bloom, leaf });
  }
  return {
    group,
    setSeason(season, snow) {
      // Under snow the cut-back beds are out of sight.
      group.visible = !snow;
      for (const { of, bloom, leaf } of tints) {
        of.forEach((f, i) => {
          const kind: Kind = KINDS[f.kind], choices = kind.blooms[season];
          bloom.setXYZ(i, ...(choices ? rgb(choices[Math.floor(f.pick * choices.length)]) : [-1, 0, 0] as RGB)); // below nothing: no petals
          leaf.setXYZ(i, ...rgb(kind.leaf[season]));
        });
        bloom.needsUpdate = leaf.needsUpdate = true;
      }
      // Bedding plants are lifted for the winter: groups are all one shape, so hide only those with nothing left standing.
      group.children.forEach((lod, i) => { lod.visible = season !== 'winter' || tints[i].of.some((f) => KINDS[f.kind].stands); });
    },
  };
}

/** A clipped hedge along a line. */
export interface Hedge { p: FlatPoints; w: number; h: number; c?: string }
/** A single rounded shrub. */
export interface ShrubMound { x: number; z: number; r: number; h?: number; c?: string }

const BOX_GREEN = '#4c7a3c';

/** Collects triangles in a colour, lighter towards the top. */
function greenery(parts: { positions: number[]; colour: string; foot: number[]; tall: number }[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry(), colours: number[] = [], c = new THREE.Color();
  for (const { positions, colour, foot, tall } of parts) {
    c.set(colour);
    for (let i = 0; i < positions.length; i += 3) {
      const light = 0.62 + 0.5 * Math.min(1, Math.max(0, (positions[i + 1] - foot[i / 3]) / tall));
      colours.push(c.r * light, c.g * light, c.b * light);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(parts.flatMap((p) => p.positions), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  softenNormals(geometry);
  return geometry;
}

/** Corners that meet share one direction, so leaves look soft rather than cut. */
function softenNormals(geometry: THREE.BufferGeometry): void {
  const at = geometry.getAttribute('position'), normal = geometry.getAttribute('normal'), sums = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${at.getX(i).toFixed(2)},${at.getY(i).toFixed(2)},${at.getZ(i).toFixed(2)}`, n = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    const sum = sums.get(key(i));
    n.fromBufferAttribute(normal, i);
    if (sum) sum.add(n);
    else sums.set(key(i), n.clone());
  }
  for (let i = 0; i < at.count; i++) normal.setXYZ(i, ...n.copy(sums.get(key(i))!).normalize().toArray());
}

export function hedgeGeometry(hedges: readonly Hedge[], groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  return greenery(hedges.map(({ p, w, h, c }) => {
    const half = w / 2, soft = Math.min(0.12, half * 0.4), positions: number[] = [];
    sweep(positions, stepped(p, 0.9), [[-half, -0.1], [-half * 1.04, h * 0.5], [-half, h - soft], [-half + soft, h], [half - soft, h], [half, h - soft], [half * 1.04, h * 0.5], [half, -0.1]], groundAt);
    // Clipped by hand: nothing is quite straight. (By place, so neighbouring triangles still meet.)
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = positions.slice(i, i + 3);
      positions[i] += Math.sin(z * 5.1 + y * 3) * 0.03;
      positions[i + 1] += Math.sin(x * 4.3 + z * 3.7) * 0.025;
      positions[i + 2] += Math.sin(x * 5.7 + y * 4) * 0.03;
    }
    return { positions, colour: c ?? BOX_GREEN, tall: h, foot: Array.from({ length: positions.length / 3 }, (_, k) => groundAt(positions[k * 3], positions[k * 3 + 2])) };
  }));
}

export function shrubMounds(shrubs: readonly ShrubMound[], groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, 2).getAttribute('position');
  return greenery(shrubs.map(({ x, z, r, h = r * 1.3, c }) => {
    const positions: number[] = [], foot: number[] = [], y0 = groundAt(x, z);
    for (let i = 0; i < ball.count; i++) {
      const bx = ball.getX(i), by = ball.getY(i), bz = ball.getZ(i);
      const lump = 1 + 0.11 * Math.sin(bx * 5 + x) * Math.sin(by * 6 + z) + 0.07 * Math.sin(bz * 9 + x * 2);
      positions.push(x + bx * r * lump, y0 + h * 0.42 + by * h * 0.58 * lump, z + bz * r * lump);
      foot.push(y0);
    }
    return { positions, colour: c ?? BOX_GREEN, tall: h, foot };
  }));
}

/** Close-set leaves: dapples of light and shade that soften further off, and snow lying on top. */
export function leafyFinish(material: THREE.Material): void {
  material.side = THREE.DoubleSide;
  snowOnTops(material, 'park-hedge-snow', 0.85);
  patchShader(material, 'park-leaves', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 p = vStoryWorld;
  float near = 1.0 - smoothstep(0.02, 0.14, length(fwidth(p)));
  float leaf = storyNoise(p.xz * 11.0 + p.y * 9.0) * 0.6 + storyNoise(vec2(p.x + p.z, p.y) * 19.0) * 0.4;
  diffuseColor.rgb *= 1.0 + (smoothstep(0.3, 0.7, leaf) - 0.5) * 0.6 * near;
  diffuseColor.rgb *= 0.9 + 0.2 * storyNoise(p.xz * 1.3);
}`);
  });
  paintedFinish(material);
}
