import * as THREE from 'three';
import { type CampusWalk, onCampusPaving, type Paving } from './campusPaving';
import type { FlatPoints } from './data';
import { Part } from './drive/streetKit';
import type { Circle } from './drive/obstacles';
import { Sweep } from './extrude';
import { glowsAtNight } from './lampPosts';
import { binShape } from './litterBins';
import { addFlight, addHandrails, type Flight, RISE } from './outdoorStairs';
import { ConcreteSweep, paintedConcrete } from './paintedConcrete';
import { insideRing } from './parkingLots';
import { seededRandom } from './random';
import { densify } from './ribbons';
import { snowy } from './bulbOuts';
import { paintedFinish } from './storybook';
import { box } from './vehicleKit';

/**
 * What stands on WSU's malls and plazas: broad steps with handrails, seat walls, lamp posts,
 * slab benches, bins, boulders, and trees in their squares of bare soil. Where each stands is
 * traced by hand in `src/sites/`, over aerial photos and from pictures taken on the ground.
 * See docs/decisions/0219-campus-walks.md.
 */
export interface CampusGrounds {
  /** The paving, lowest first. */
  walks?: CampusWalk[];
  /** Broad steps, each from the middle of its bottom edge to the middle of its top edge, `w` metres wide. A climb shorter than the line ends in a landing, laid with `top` if it's given. `rails` puts handrails down both sides, or one black one down the `middle`. */
  flights?: { p: [number, number, number, number]; w: number; rails?: boolean | 'middle'; top?: Paving }[];
  /** Low walls to sit on, along their middle lines: `h` tall and `w` wide (0.45 unless given), of cast concrete, dark split stone or courses of pale split blocks. */
  seatWalls?: { p: FlatPoints; h: number; w?: number; m?: 'concrete' | 'stone' | 'block' }[];
  /** Lamp posts with an acorn globe, as x, z pairs; those in `bannered` have two crimson banners across the way `turn` runs. */
  lamps?: FlatPoints;
  bannered?: { p: FlatPoints; turn: number };
  /** Taller, plain pale poles with a flat lamp on top, as x, z pairs. */
  poles?: FlatPoints;
  /** Backless benches: a pale slab on two dark legs, its length running along `turn` (degrees clockwise from east). */
  benches?: { x: number; z: number; turn: number }[];
  /** Litter bins, as x, z pairs. */
  bins?: FlatPoints;
  /** Rough granite boulders: how long each is (metres) and which way it lies. */
  boulders?: { x: number; z: number; size: number; turn: number }[];
  /** Trees standing in the paving, as x, z pairs, each in a square of bare soil turned to match the rows. The lidar survey's nearest tree moves here. The last `spruces` of them are spruces. */
  trees?: { p: FlatPoints; turn: number; spruces?: number };
  /** Clipped evergreen shrubs, waist high, as x, z pairs. */
  shrubs?: FlatPoints;
}

type GroundAt = (x: number, z: number) => number;

/** Everything here stands on the paving, which floats this far over the ground. */
const PAVED = 0.05;
/** A step of the broad flights is this deep (metres). */
const TREAD = 0.38;
const LANDING = 0.03;

/**
 * A broad flight's steps: they climb at once from the bottom, a tread at a time, to the ground's
 * height at the top end, then run level. The map's ground is too coarse to show a short, steep
 * bank, so the steps can't simply follow it as the mapped ones do.
 */
export function broadFlight([x0, z0, x1, z1]: readonly [number, number, number, number], width: number, groundAt: GroundAt): { flight: Flight; steps: number } {
  const long = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / long, dz = (z1 - z0) / long, half = width / 2;
  const across = (x: number, z: number) => Math.max(...[-half, -half / 2, 0, half / 2, half].map((s) => groundAt(x - dz * s, z + dx * s))) + PAVED;
  // The landing lies a finger's breadth over the paving, or the two would flicker through each other.
  const from = across(x0, z0), to = across(x1, z1) + LANDING;
  const risers = Math.max(1, Math.round((to - from) / RISE)), rise = (to - from) / risers;
  const flight: Flight = { xs: [], zs: [], tops: [], ground: [], width, handrails: false };
  const n = Math.max(2, Math.round(long / (TREAD / 2)));
  let steps = 0;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, step = Math.min(risers, Math.floor(i / 2) + 1);
    flight.xs.push(x);
    flight.zs.push(z);
    flight.ground.push(Math.min(...[-half, 0, half].map((s) => groundAt(x - dz * s, z + dx * s))));
    flight.tops.push(Math.max(from + step * rise, across(x, z) + LANDING));
    if (step < risers) steps = i + 2;
  }
  return { flight, steps: Math.min(n, Math.max(2, steps)) };
}

const RAIL = '#9aa0a4', BLACK_RAIL = '#2f3135', STEP = '#d9d3c6';
/** Flights wider than this have a handrail down the middle too (metres). */
const MIDDLE_RAIL = 6;

function buildFlights(places: readonly CampusGrounds[], groundAt: GroundAt): THREE.Object3D[] {
  const concrete = new Sweep(), rails = new Sweep(), black = new Sweep();
  for (const { p, w, rails: railed } of places.flatMap((g) => g.flights ?? [])) {
    const { flight, steps } = broadFlight(p, w, groundAt);
    addFlight(concrete, flight);
    if (!railed) continue;
    // Only beside the steps, not along the landing.
    const cut = <T>(list: readonly T[]) => list.slice(0, steps + 1);
    const climb = { ...flight, xs: cut(flight.xs), zs: cut(flight.zs), tops: cut(flight.tops), ground: cut(flight.ground) };
    if (railed === 'middle') { addHandrails(black, { ...climb, width: 0.24 }); continue; }
    addHandrails(rails, climb);
    if (w > MIDDLE_RAIL) addHandrails(rails, { ...climb, width: 0.24 });
  }
  if (concrete.empty) return [];
  const material = new THREE.MeshLambertMaterial({ color: STEP, flatShading: true, side: THREE.DoubleSide });
  snowy(material, 'campus-step-snow', 0.35);
  paintedFinish(material);
  const out = [concrete.build(material, 'campus-steps')];
  for (const [sweep, color, name] of [[rails, RAIL, 'campus-handrails'], [black, BLACK_RAIL, 'campus-black-handrails']] as const) {
    if (!sweep.empty) out.push(sweep.build(new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide }), name));
  }
  return out;
}

/** The seat walls' width (metres) unless one says otherwise, and how far each goes into the ground. */
const SEAT_WIDTH = 0.45, SEAT_SINK = 0.4;

/** A wall's cross-sections along its line: foot, top, top, foot, with its ends squared off and its corners mitred. */
function wallSections(p: FlatPoints, h: number, w: number, groundAt: GroundAt): number[][][] {
  const line = densify(p, 2), n = line.length / 2, closed = Math.hypot(p[0] - p[p.length - 2], p[1] - p[p.length - 1]) < 0.01;
  return Array.from({ length: n }, (_, i) => {
    const at = (k: number) => [line[k * 2], line[k * 2 + 1]];
    const [x, z] = at(i);
    const before = i > 0 ? at(i - 1) : closed ? at(n - 2) : null, after = i < n - 1 ? at(i + 1) : closed ? at(1) : null;
    const way = (a: number[], b: number[]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const a = way(before ?? at(i), before ? at(i) : after!), b = way(after ? at(i) : before!, after ?? at(i));
    const mx = a[0] + b[0], mz = a[1] + b[1], ml = Math.hypot(mx, mz) || 1;
    const nx = -mz / ml, nz = mx / ml, reach = w / 2 / Math.max(0.5, nx * -a[1] + nz * a[0]);
    const y = groundAt(x, z) + PAVED;
    const side = (s: number, up: number) => [x + nx * reach * s, y + up, z + nz * reach * s];
    return [side(1, -SEAT_SINK), side(1, h), side(-1, h), side(-1, -SEAT_SINK)];
  });
}

function buildSeatWalls(places: readonly CampusGrounds[], groundAt: GroundAt): THREE.Object3D[] {
  const walls = places.flatMap((g) => g.seatWalls ?? []), cast = new ConcreteSweep(), stone = new Sweep(), block = new Sweep();
  for (const { p, h, w = SEAT_WIDTH, m } of walls) {
    const sections = wallSections(p, h, w, groundAt);
    if (m === 'stone' || m === 'block') (m === 'stone' ? stone : block).add(sections, true);
    else cast.add(sections, { front: SEAT_SINK, back: SEAT_SINK });
  }
  const out: THREE.Object3D[] = [];
  if (walls.some((s) => !s.m || s.m === 'concrete')) {
    const material = new THREE.MeshLambertMaterial({ color: '#d2cabb', flatShading: true, side: THREE.DoubleSide });
    paintedFinish(material);
    paintedConcrete(material, { length: 2.4, width: SEAT_WIDTH });
    out.push(cast.build(material, 'campus-seat-walls'));
  }
  if (!stone.empty) out.push(stone.build(splitStone(), 'campus-stone-walls'));
  if (!block.empty) out.push(block.build(splitStone('#c4beb1', COURSE), 'campus-block-walls'));
  return out;
}

/** Each course of a block wall is this tall (metres). */
const COURSE = 0.24;

/** Stone split rough: broken facets of lighter and darker grey, sharp close up. Dark granite, or `color`, in courses `course` metres tall. */
function splitStone(color = '#77797d', course = 0): THREE.Material {
  const material = new THREE.MeshLambertMaterial({ vertexColors: false, color, flatShading: true, side: THREE.DoubleSide });
  snowy(material, 'campus-stone-snow', 0.3);
  paintedFinish(material);
  roughStone(material, course);
  return material;
}

/** Dabs rough facets over a stone surface, a hand's breadth across, plain from far off. */
function roughStone(material: THREE.Material, course: number): void {
  const before = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 q = vStoryWorld;
  float close = 1.0 - smoothstep(0.03, 0.15, length(fwidth(q)));
  float facet = storyNoise(vec2(q.x + q.z, q.y * 1.3) * 6.0) * 0.6 + storyNoise(vec2(q.x - q.z, q.y + q.x) * 17.0) * 0.4;
  diffuseColor.rgb *= 1.0 + (smoothstep(0.3, 0.7, facet) - 0.5) * ${course ? '0.22' : '0.55'} * close;
${course ? `  float px = fwidth(q.y), row = q.y / ${course.toFixed(2)}, joint = abs(fract(row) - 0.5) * ${course.toFixed(2)};
  float level = 1.0 - smoothstep(0.2, 0.7, px / ${course.toFixed(2)} + smoothstep(0.6, 0.9, abs(normalize(cross(dFdx(q), dFdy(q))).y)));
  float along = abs(fract((q.x + q.z) / 0.6 + floor(row + 0.5) * 0.5) - 0.5) * 0.6;
  diffuseColor.rgb *= 1.0 - 0.32 * level * max(1.0 - smoothstep(0.008, 0.02 + px, joint), 1.0 - smoothstep(0.008, 0.02 + px, along));
` : ''}}`);
  };
  material.customProgramCacheKey = () => `${key()}+rough-stone${course}`;
}

const POST = '#23352f', FOOT = '#c9c2b4', CRIMSON = '#8f2137', GREY = '#4d4a4c';
/** The middle of an acorn globe, over the paving (metres). */
export const ACORN_HEIGHT = 4.55;
const LAMP_TALL = 5.2;

/** A campus lamp post: a round concrete foot, a fluted dark green post and the ring and cap that hold its acorn globe. */
export function campusLampShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.34, 0.36, 0.4, 14).translate(0, 0.2, 0), FOOT);
  part.add(new THREE.CylinderGeometry(0.2, 0.26, 0.24, 12).translate(0, 0.52, 0), POST);
  part.add(new THREE.CylinderGeometry(0.12, 0.18, 0.75, 12).translate(0, 1.0, 0), POST);
  part.add(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12).translate(0, 1.4, 0), POST);
  part.add(new THREE.CylinderGeometry(0.065, 0.085, 2.75, 8).translate(0, 2.8, 0), POST);
  part.add(new THREE.CylinderGeometry(0.2, 0.08, 0.2, 12).translate(0, 4.2, 0), POST);
  part.add(new THREE.CylinderGeometry(0.21, 0.27, 0.07, 12).translate(0, 4.82, 0), POST);
  part.add(new THREE.ConeGeometry(0.21, 0.24, 12).translate(0, 4.97, 0), POST);
  part.add(new THREE.SphereGeometry(0.045, 6, 4).translate(0, 5.12, 0), POST);
  return part.finish(LAMP_TALL);
}

/** The middle of a tall pole's lamp, over the paving (metres). */
const POLE_LAMP = 7.1;

/** A tall pole: a short concrete foot, a slim pale post and a flat round lamp head. */
export function campusPoleShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.25, 0.27, 0.5, 12).translate(0, 0.25, 0), FOOT);
  part.add(new THREE.CylinderGeometry(0.055, 0.1, 6.6, 8).translate(0, 3.8, 0), '#c3c7c8');
  part.add(new THREE.CylinderGeometry(0.34, 0.26, 0.12, 14).translate(0, POLE_LAMP + 0.12, 0), '#aeb3b5');
  return part.finish(7.4);
}

/** Two plain banners, crimson with a grey foot, one out each side of the post along x. */
export function campusBannerShape(): THREE.BufferGeometry {
  const part = new Part();
  for (const side of [-1, 1]) {
    for (const y of [2.72, 3.86]) part.add(box(0.72, 0.035, 0.035, side * 0.42, y, 0), POST);
    part.add(box(0.6, 1.1, 0.03, side * 0.44, 2.75, 0), CRIMSON);
    part.add(box(0.6, 0.2, 0.036, side * 0.44, 2.75, 0), GREY);
  }
  return part.finish(LAMP_TALL);
}

/** A backless slab bench, its length along x. */
export function slabBenchShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(1.75, 0.13, 0.5, 0, 0.36, 0), '#cfcabf');
  for (const x of [-0.55, 0.55]) {
    part.add(box(0.14, 0.36, 0.4, x, 0, 0), '#3b3e40');
    part.add(box(0.2, 0.05, 0.46, x, 0, 0), '#3b3e40');
  }
  return part.finish(0.5);
}

/** A rough boulder a metre long, flat-faced where it split. */
export function boulderShape(): THREE.BufferGeometry {
  const rand = seededRandom(219), geometry = new THREE.IcosahedronGeometry(0.5, 1), at = geometry.getAttribute('position');
  const moved = new Map<string, number>();
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)], key = [x, y, z].map((v) => v.toFixed(3)).join();
    if (!moved.has(key)) moved.set(key, 0.78 + rand() * 0.38);
    const by = moved.get(key)!;
    at.setXYZ(i, x * by, Math.min(0.62, Math.max(-0.1, y * by * 0.8 + 0.26)), z * by * 0.62);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Everywhere the lamps, walls, benches and boulders are solid to drive into. */
export function campusCircles(places: readonly CampusGrounds[]): Circle[] {
  const pairs = (p: FlatPoints = [], r: number) => Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[i * 2], z: p[i * 2 + 1], r }));
  return places.flatMap((g) => [
    ...pairs(g.lamps, 0.36), ...pairs(g.bannered?.p, 0.36), ...pairs(g.poles, 0.28), ...pairs(g.bins, 0.32),
    ...(g.seatWalls ?? []).flatMap((s) => pairs(densify(s.p, 0.5), (s.w ?? SEAT_WIDTH) / 2 + 0.05)),
    ...(g.benches ?? []).flatMap(({ x, z, turn }) => [-0.55, 0, 0.55].map((t) => ({ x: x + Math.cos(turn * DEGREE) * t, z: z + Math.sin(turn * DEGREE) * t, r: 0.32 }))),
    ...(g.boulders ?? []).map(({ x, z, size }) => ({ x, z, r: size * 0.38 })),
  ]);
}

const DEGREE = Math.PI / 180;

/** Every lamp's globe, for its glow and its pool of light after dark. */
export function campusGlobes(places: readonly CampusGrounds[], groundAt: GroundAt): THREE.Vector3[] {
  const over = (p: FlatPoints = [], up: number) => Array.from({ length: p.length / 2 }, (_, i) => new THREE.Vector3(p[i * 2], groundAt(p[i * 2], p[i * 2 + 1]) + PAVED + up, p[i * 2 + 1]));
  return places.flatMap((g) => [...over(g.lamps, ACORN_HEIGHT), ...over(g.bannered?.p, ACORN_HEIGHT), ...over(g.poles, POLE_LAMP)]);
}

/** The surveyed tree nearest a traced one moves to it if it's this near (metres); otherwise a young one is planted. */
const SAME_TREE = 5.5;
const YOUNG_TREE = [7.5, 2.6, 0] as const;
/** A clipped shrub: its height and reach (metres), and the survey's mark for an evergreen. */
const SHRUB = [1, 1.05, 1] as const;

/**
 * Puts the surveyed trees where the photos show them on the paving, and takes away the trees and
 * bushes the survey put on bare paving (mostly lamps, people and banners). Changes both lists
 * (five numbers each, x and z first); `beds` are the planted beds left in the paving.
 */
export function plantCampus(places: readonly CampusGrounds[], trees: number[], bushes: number[], beds: readonly FlatPoints[]): void {
  const paved = onCampusPaving(places.flatMap((g) => g.walks ?? []));
  const bare = (x: number, z: number) => paved(x, z) && !beds.some((ring) => insideRing(x, z, ring));
  const planted: number[][] = [];
  for (const { p, spruces = 0 } of places.flatMap((g) => g.trees ?? [])) {
    for (let i = 0; i < p.length; i += 2) {
      let near = SAME_TREE, found = -1;
      for (let t = 0; t < trees.length; t += 5) {
        const away = Math.hypot(trees[t] - p[i], trees[t + 1] - p[i + 1]);
        if (away < near) { near = away; found = t; }
      }
      const [height, radius, evergreen] = found < 0 ? YOUNG_TREE : trees.splice(found, 5).slice(2);
      // No lower than it is on the ground: some were caught at their edge.
      planted.push([p[i], p[i + 1], Math.max(6.2, height), Math.max(2.2, radius), i >= p.length - spruces * 2 ? 2 : evergreen]);
    }
  }
  for (const list of [trees, bushes]) for (let i = list.length - 5; i >= 0; i -= 5) if (bare(list[i], list[i + 1])) list.splice(i, 5);
  trees.push(...planted.flat());
  for (const { shrubs = [] } of places) for (let i = 0; i < shrubs.length; i += 2) bushes.push(shrubs[i], shrubs[i + 1], ...SHRUB);
}

/** The traced trees' places, as `x,z`, so no device leaves them out. */
export function campusTrees(places: readonly CampusGrounds[]): Set<string> {
  const out = new Set<string>();
  for (const { p } of places.flatMap((g) => g.trees ?? [])) for (let i = 0; i < p.length; i += 2) out.add(`${p[i]},${p[i + 1]}`);
  return out;
}

/** Half the width of the square of bare soil each tree stands in (metres). */
const SOIL = 0.75;

/** The paved landings at the tops of the flights: each from its last step to its top end. */
function landings(places: readonly CampusGrounds[], groundAt: GroundAt): CampusWalk[] {
  return places.flatMap((g) => g.flights ?? []).flatMap(({ p, w, top }): CampusWalk[] => {
    if (!top) return [];
    const { flight, steps } = broadFlight(p, w, groundAt), last = flight.xs.length - 1;
    const [x0, z0, x1, z1] = p, long = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / long) * (w / 2), nz = ((x1 - x0) / long) * (w / 2);
    const ax = flight.xs[steps], az = flight.zs[steps], bx = flight.xs[last], bz = flight.zs[last];
    return [{ m: top, turn: (Math.atan2(nz, nx) * 180) / Math.PI, level: flight.tops[last] + LANDING / 3, p: [ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz].map((v) => +v.toFixed(2)) }];
  });
}

/** Everything laid on the ground: the paving, then a square of bare soil round each tree in it, and with the ground's heights the landings of the flights. */
export function campusWalks(places: readonly CampusGrounds[], groundAt?: GroundAt): CampusWalk[] {
  const squares = places.flatMap((g) => g.trees ?? []).flatMap(({ p, turn }) => {
    const c = Math.cos(turn * DEGREE) * SOIL, s = Math.sin(turn * DEGREE) * SOIL;
    return Array.from({ length: p.length / 2 }, (_, i): CampusWalk => {
      const x = p[i * 2], z = p[i * 2 + 1];
      return { m: 'soil', over: 2, p: [x - c + s, z - s - c, x + c + s, z + s - c, x + c - s, z + s + c, x - c - s, z - s + c] };
    });
  });
  return [...places.flatMap((g) => g.walks ?? []), ...squares, ...(groundAt ? landings(places, groundAt) : [])];
}

/** Everything standing on the campus's malls and plazas. */
export function buildCampusGrounds(places: readonly CampusGrounds[], groundAt: GroundAt): THREE.Group {
  const group = new THREE.Group();
  group.name = 'campus-grounds';
  group.add(...buildFlights(places, groundAt), ...buildSeatWalls(places, groundAt));
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(painted);
  const put = (name: string, shape: THREE.BufferGeometry, material: THREE.Material, spots: readonly (readonly [x: number, z: number, turn: number, size?: number])[]) => {
    if (!spots.length) return;
    const mesh = new THREE.InstancedMesh(shape, material, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    spots.forEach(([x, z, turn, size = 1], i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, groundAt(x, z) + PAVED, z), q.setFromAxisAngle(up, -turn * DEGREE), new THREE.Vector3(size, size, size))));
    mesh.name = name;
    mesh.raycast = () => {}; // never picked by taps or clicks
    group.add(mesh);
    return mesh;
  };
  const pairs = (p: FlatPoints = [], turn = 0) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1], turn] as const);
  const bannered = places.flatMap((g) => pairs(g.bannered?.p, (g.bannered?.turn ?? 0) + 90));
  const lamps = [...places.flatMap((g) => pairs(g.lamps)), ...bannered];
  put('campus-lamps', campusLampShape(), painted, lamps);
  put('campus-banners', campusBannerShape(), painted, bannered);
  const glass = new THREE.MeshLambertMaterial({ color: '#f6f2e6' });
  glowsAtNight(glass);
  const globes = put('campus-globes', new THREE.SphereGeometry(0.25, 12, 8).scale(1, 1.2, 1).translate(0, ACORN_HEIGHT, 0), glass, lamps);
  const poles = places.flatMap((g) => pairs(g.poles));
  put('campus-poles', campusPoleShape(), painted, poles);
  const lens = put('campus-pole-lamps', new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12).translate(0, POLE_LAMP, 0), glass, poles);
  put('campus-benches', slabBenchShape(), painted, places.flatMap((g) => (g.benches ?? []).map((b) => [b.x, b.z, b.turn] as const)));
  put('campus-bins', binShape(), painted, places.flatMap((g) => pairs(g.bins)));
  put('campus-boulders', boulderShape(), splitStone(), places.flatMap((g) => (g.boulders ?? []).map((b) => [b.x, b.z, b.turn, b.size] as const)));
  group.traverse((o) => { o.castShadow = o !== globes && o !== lens; o.receiveShadow = true; });
  return group;
}
