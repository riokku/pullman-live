import * as THREE from 'three';
import type { StreetSides } from './curbs';
import type { MapData, MapRoad } from './data';
import { pointAlong } from './drive/smashables';
import { Part } from './drive/streetKit';
import { pointInRing } from './houseKit';
import { directionAt, distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { hashString, seededRandom } from './random';
import { densify, RibbonBuilder } from './ribbons';
import type { Season } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import { strawClumpShape } from './strawClumps';
import type { Terrain } from './terrain';
import { inTileOrder } from './townTiles';
import { box } from './vehicleKit';

/**
 * The sides of the country roads (decision 0306): a gravel shoulder, a rough verge with tall grass
 * nobody mows, and white reflector posts along the highways. They run wherever a street has no curb
 * (`streetSides`) and nothing is built beside it. Invented, but the way the Palouse's roads are.
 */

/** A stretch of open roadside: a line down the middle of its verge, with the road on its left. */
export interface Roadside { p: number[]; major: boolean }

/** How wide the shoulder and verge are together (m), how much of that is tucked under the street's edge, and how much is gravel. */
export const VERGE = 5, TUCKED = 0.5, GRAVEL = 1.5;
/** From the street's edge to the middle of the verge (m). */
const TO_MIDDLE = VERGE / 2 - TUCKED;
/** The roadside is looked at this often (m). */
const STEP = 8;
/** It's open where no building's middle is within this far (m). */
const NO_HOMES = 42;
/** A verge keeps this far from other streets' edges, and from lanes and paths (m). */
const CLEAR = 1.2;
const LIFT = 0.12;

const mid = (p: readonly number[]) => {
  let x = 0, z = 0;
  for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; }
  return { x: (x * 2) / p.length, z: (z * 2) / p.length };
};

/** Every stretch of open roadside. `taken` says where something else is laid: a lot, a pitch, water. */
export function openRoadsides(map: Pick<MapData, 'roads' | 'buildings'>, sides: readonly (StreetSides | null)[], taken: (x: number, z: number) => boolean): Roadside[] {
  const homes = new SpatialGrid<{ x: number; z: number }>(NO_HOMES), ways = stretchGrid(map.roads.map((r: MapRoad, owner) => ({ p: r.p, half: r.w / 2 + CLEAR, owner })));
  for (const { p } of map.buildings) { const { x, z } = mid(p); homes.add(x - NO_HOMES, z - NO_HOMES, x + NO_HOMES, z + NO_HOMES, { x, z }); }
  const found: Roadside[] = [];
  map.roads.forEach((road, r) => {
    const side = sides[r];
    if (!side || road.b) return;
    const line = densify(road.p, STEP), count = line.length / 2;
    for (const way of ['left', 'right'] as const) {
      if (side[way] !== 'n') continue;
      const out = (road.w / 2 + TO_MIDDLE) * (way === 'left' ? 1 : -1);
      let run: number[] = [];
      const close = () => {
        if (run.length >= 6) found.push({ p: way === 'left' ? flipped(run) : run, major: road.k === 'major' });
        run = [];
      };
      for (let i = 0; i < count; i++) {
        const { dx, dz } = directionAt(line, i), x = line[i * 2] + dz * out, z = line[i * 2 + 1] - dx * out;
        const open = !taken(x, z) && homes.at(x, z).every((h) => Math.hypot(h.x - x, h.z - z) > NO_HOMES)
          && ways.at(x, z).every((s) => s.owner === r || distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) > s.half);
        if (open) run.push(x, z);
        else close();
      }
      close();
    }
  });
  return found;
}

/** Says where there's water, a pitch or a parking lot. */
export function laidOver(areas: MapData['areas']): (x: number, z: number) => boolean {
  const grid = new SpatialGrid<[number, number][]>(100);
  for (const { k, p } of areas) {
    if (k !== 'water' && k !== 'pitch' && k !== 'parking') continue;
    const ring = Array.from({ length: p.length / 2 }, (_, i): [number, number] => [p[i * 2], p[i * 2 + 1]]), xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z);
    grid.add(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), ring);
  }
  return (x, z) => grid.at(x, z).some((ring) => pointInRing([x, z], ring));
}

/** The same line, run the other way. */
function flipped(p: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i], p[i + 1]);
  return out;
}

const lengthOf = (p: readonly number[]) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };

export interface Tuft { x: number; y: number; z: number; turn: number; size: number; shade: number }
export interface Post { x: number; y: number; z: number; heading: number }

/** A tuft about this often along a verge (m), and a reflector post along a highway. */
const TUFT_EVERY = 0.75, POST_EVERY = 56;

/** Tall grass along the verges, thicker in some places than others. `share` thins it out. */
export function vergeTufts(roadsides: readonly Roadside[], groundAt: (x: number, z: number) => number, share = 1): Tuft[] {
  const tufts: Tuft[] = [];
  for (const { p } of roadsides) {
    const rand = seededRandom(hashString(`verge:${Math.round(p[0])}:${Math.round(p[1])}`)), length = lengthOf(p);
    let thick = rand();
    for (let d = 1 + rand(), next = 0; d < length - 1; d += TUFT_EVERY * (0.4 + 1.2 * rand())) {
      if (d > next) { thick = rand(); next = d + 15 + 35 * rand(); }
      if (rand() > share * (0.15 + 0.85 * thick)) continue;
      const at = pointAlong(p, d);
      if (!at) break;
      // Across the grassy part: from the gravel's edge outwards.
      const out = GRAVEL + TUCKED + 0.3 + rand() * (VERGE - GRAVEL - TUCKED - 0.5) - VERGE / 2, x = at.x - at.fz * out, z = at.z + at.fx * out;
      tufts.push({ x, y: groundAt(x, z), z, turn: rand() * Math.PI * 2, size: 0.55 + 0.65 * rand(), shade: rand() });
    }
  }
  return tufts;
}

/** White posts with a reflector, just past the gravel along the highways, facing the traffic. */
export function reflectorPosts(roadsides: readonly Roadside[], groundAt: (x: number, z: number) => number): Post[] {
  const posts: Post[] = [];
  for (const { p, major } of roadsides) {
    const length = lengthOf(p);
    if (!major || length < POST_EVERY) continue;
    for (let d = POST_EVERY / 2; d < length; d += POST_EVERY) {
      const at = pointAlong(p, d)!, out = GRAVEL + TUCKED + 0.25 - VERGE / 2, x = at.x - at.fz * out, z = at.z + at.fx * out;
      posts.push({ x, y: groundAt(x, z), z, heading: Math.atan2(at.fx, at.fz) });
    }
  }
  return posts;
}

function postShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(0.13, 1.25, 0.04, 0, -0.05, 0), '#ffffff');
  for (const face of [-1, 1]) part.add(box(0.1, 0.18, 0.012, 0, 0.94, face * 0.025), '#ffd34d');
  return part.finish(0.1);
}

/** The verge's grass and its tufts through the year. */
const VERGE_GRASS: Record<Season, string> = { spring: '#8fb35c', summer: '#bdb069', fall: '#ae9a60', winter: '#a59766' };
const TUFT_GRASS: Record<Season, string> = { spring: '#a9c46c', summer: '#ead592', fall: '#d9bd7c', winter: '#d8c394' };

/** Gravel by the road, then rough grass, ragged at both edges. */
function vergeMaterial(grass: THREE.Color): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  patchShader(material, 'roadside-verge', (shader) => {
    shader.uniforms.uVergeGrass = { value: grass };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 roadCoord;\nattribute float roadEnd;\nvarying vec4 vVerge;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvVerge = vec4(position.xz, (roadCoord.y * 0.5 + 0.5) * ${VERGE.toFixed(1)}, roadEnd);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vVerge;
uniform vec3 uVergeGrass;
float vergeHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vergeNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vergeHash(i), vergeHash(i + vec2(1, 0)), f.x), mix(vergeHash(i + vec2(0, 1)), vergeHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float broad = vergeNoise(vVerge.xy * 0.35), fine = vergeNoise(vVerge.xy * 2.3), near = 1.0 - smoothstep(25.0, 90.0, length(vViewPosition));
float grassy = smoothstep(-0.35, 0.35, vVerge.z - ${(GRAVEL + TUCKED).toFixed(2)} + (broad - 0.5) * 1.1 + (fine - 0.5) * 0.5);
// Pale crushed basalt, with stones you can pick out up close.
vec3 gravel = mix(vec3(0.36, 0.33, 0.29), vec3(0.52, 0.47, 0.39), broad) * (1.0 + near * 0.35 * (vergeNoise(vVerge.xy * 11.0) - 0.5));
vec3 rough = uVergeGrass * (0.82 + 0.3 * broad + 0.16 * (fine - 0.5));
diffuseColor.rgb = mix(gravel, rough, grassy);
diffuseColor.a = smoothstep(0.0, 1.6, ${VERGE.toFixed(1)} - vVerge.z + (broad - 0.5) * 1.2) * smoothstep(0.0, 5.0, vVerge.w) * mix(1.0, 0.62, grassy);`);
  });
  return material;
}

export class Roadsides {
  /** The gravel and grass, laid on the ground. */
  readonly verges: THREE.Mesh;
  /** The tufts and posts, in block order for `TownTiles`. */
  readonly kinds: { mesh: THREE.InstancedMesh; spots: readonly { x: number; z: number }[] }[];
  private readonly grass = new THREE.Color();
  private readonly tuftLook = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

  constructor(roadsides: readonly Roadside[], terrain: Terrain, groundAt: (x: number, z: number) => number, share = 1) {
    const ribbon = new RibbonBuilder(terrain), white = new THREE.Color('#ffffff');
    for (const { p } of roadsides) ribbon.add(p, VERGE, white, LIFT);
    this.verges = ribbon.build(vergeMaterial(this.grass));
    // Both sides of a blade are lit from above, like the grass round it.
    patchShader(this.tuftLook, 'lit-from-above', (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    });
    this.verges.name = 'roadside-verges';
    // Under the streets, lanes and paths it meets.
    this.verges.renderOrder = -1;
    const at = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion(), colour = new THREE.Color(), pale = new THREE.Color('#ffffff'), dark = new THREE.Color('#d2c6a4');
    const tufts = inTileOrder(vergeTufts(roadsides, groundAt, share)), tuftMesh = new THREE.InstancedMesh(strawClumpShape(), this.tuftLook, tufts.length);
    tuftMesh.name = 'roadside-grass';
    tufts.forEach(({ x, y, z, turn: way, size, shade }, i) => {
      tuftMesh.setMatrixAt(i, at.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(up, way), new THREE.Vector3(size, size, size)));
      tuftMesh.setColorAt(i, colour.copy(pale).lerp(dark, shade));
    });
    const posts = inTileOrder(reflectorPosts(roadsides, groundAt)), look = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    paintedFinish(look);
    const postMesh = new THREE.InstancedMesh(postShape(), look, posts.length);
    postMesh.name = 'reflector-posts';
    posts.forEach(({ x, y, z, heading }, i) => postMesh.setMatrixAt(i, at.makeRotationY(heading).setPosition(x, y, z)));
    this.kinds = [{ mesh: tuftMesh, spots: tufts }, { mesh: postMesh, spots: posts }];
  }

  /** Green in spring, gold in summer. Snow covers the ground, and the tall grass stands out of it. */
  setSeason(season: Season, snow: boolean): void {
    this.grass.set(VERGE_GRASS[season]);
    this.tuftLook.color.set(TUFT_GRASS[snow ? 'winter' : season]);
    this.verges.visible = !snow;
  }
}

