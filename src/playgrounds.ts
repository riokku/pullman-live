import * as THREE from 'three';
import type { FlatPoints, MapBuilding, MapRoad } from './data';
import { Part } from './drive/streetKit';
import { box } from './vehicleKit';
import { paintedFinish } from './storybook';
import { inside } from './gatherings';
import { seededRandom } from './random';

/**
 * Play equipment in the town's playgrounds. OpenStreetMap outlines 30 of them, in the parks and
 * school yards. Aerial photos show each as a patch of tan wood chips with play equipment among the
 * park's trees. The 2024 lidar survey picked that equipment up as "bushes": at Mary's Park they
 * trace the long timber swing frame and the red slide. So the survey's bushes inside a playground
 * aren't drawn as bushes, and mark where its equipment goes instead. The photos can't say what
 * each piece is, so every playground gets a storybook set: a tower with a slide where the survey
 * found the most, swings at the next, and a mix of a climbing frame, a see-saw and spring riders,
 * different from the playgrounds nearby. See docs/decisions/0049-playgrounds.md and 0057.
 */

export type PlayKind = 'tower' | 'swings' | 'climber' | 'seesaw' | 'rider';

/**
 * How much room each piece needs around its middle (metres): the tower and its slide, the swings
 * as they swing, the climbing frame, the see-saw's plank, a rider.
 */
export const ROOM: Record<PlayKind, number> = { tower: 3, swings: 3.2, climber: 1.4, seesaw: 1.7, rider: 0.8 };
/** Keep this far inside the playground's edge, where the timber edging runs (metres). */
export const CLEAR_OF_EDGE = 0.4;
/** Keep this far from a tree's trunk (metres). */
export const CLEAR_OF_TRUNKS = 1;
/** Keep pieces this far apart, so children can run between them (metres). */
export const APART = 0.6;
/** One smaller piece (a climbing frame, a see-saw or a spring rider) for about this much playground (square metres), from one to three. */
export const RIDER_ROOM = 250;
/**
 * The mixes of smaller pieces a playground can have, by how many it has room for. A playground
 * takes a mix none of the playgrounds within `NEIGHBOURS` has, where it can.
 */
export const MIXES: readonly (readonly PlayKind[])[][] = [
  [['climber'], ['seesaw'], ['rider']],
  [['climber', 'rider'], ['seesaw', 'rider'], ['climber', 'seesaw']],
  [['climber', 'seesaw', 'rider'], ['climber', 'rider', 'rider'], ['seesaw', 'rider', 'rider']],
];
/** Playgrounds this close together (metres, middle to middle) get different mixes. */
export const NEIGHBOURS = 600;
/** How far apart the spots tried for each piece are (metres). */
const STEP = 0.5;

/** One piece of play equipment: where it stands, which way it turns, and for a rider which colour. */
export interface PlayPiece {
  kind: PlayKind;
  x: number;
  z: number;
  heading: number;
  colour: number;
}

/** Something round to keep clear of: a tree's trunk, a bush. */
export interface RoundThing {
  x: number;
  z: number;
  radius: number;
}

/** How close the survey's points must be to count as one piece of equipment (metres). */
export const ONE_PIECE = 4;
/** How far a piece may move from where the survey found it, to fit (metres). */
export const NUDGE = 6;

/** Whether (x, z) is inside any of the playgrounds. */
export function inPlayground(x: number, z: number, outlines: readonly FlatPoints[]): boolean {
  return outlines.some((p) => inside(x, z, p));
}

/** A quick test of whether a point is in any of the playgrounds, for testing many points. */
export function playgroundTest(outlines: readonly FlatPoints[]): (x: number, z: number) => boolean {
  const boxes = outlines.map((p) => ({ p, box: bounds(p) }));
  return (x, z) => boxes.some(({ p, box }) => x >= box[0] && z >= box[1] && x <= box[2] && z <= box[3] && inside(x, z, p));
}

/**
 * Where each piece of every playground stands. For each playground, in turn: the tower, the swings
 * and its riders. The swings go to the biggest long group of the survey's points inside the
 * playground, and the others to the biggest of the rest, in turn (each to the nearest spot where it
 * fits); once the groups run out, to the spot nearest the playground's middle.
 *
 * @param bushes the survey's bushes: those inside a playground mark its equipment; the rest are kept clear of
 */
export function playgroundPieces(
  outlines: readonly FlatPoints[],
  trunks: readonly { x: number; z: number }[],
  bushes: readonly RoundThing[],
  roads: readonly MapRoad[],
  buildings: readonly MapBuilding[],
): PlayPiece[] {
  const pieces: PlayPiece[] = [];
  // What's near each playground, sorted out in one pass over each list.
  const boxes = outlines.map(bounds);
  const nearTrunks = nearEach(boxes, trunks, (t) => [t.x, t.z, t.x, t.z]);
  const nearBushesOf = nearEach(boxes, bushes, (b) => [b.x, b.z, b.x, b.z]);
  const nearRoads = nearEach(boxes, roads, (r) => bounds(r.p));
  const nearBuildings = nearEach(boxes, buildings, (b) => bounds(b.p));
  const mixes = playgroundMixes(outlines);
  outlines.forEach((outline, n) => {
    const rand = seededRandom(9000 + n);
    const [minX, minZ, maxX, maxZ] = boxes[n];
    const near = (x: number, z: number) => x > minX - NEARBY && x < maxX + NEARBY && z > minZ - NEARBY && z < maxZ + NEARBY;
    const nearBushes = nearBushesOf[n];
    const round: RoundThing[] = [
      ...nearTrunks[n].map((t) => ({ x: t.x, z: t.z, radius: CLEAR_OF_TRUNKS })),
      ...nearBushes.filter((b) => !inPlayground(b.x, b.z, outlines)),
      // Pieces already placed, in this playground or one overlapping it.
      ...pieces.filter((p) => near(p.x, p.z)).map((p) => ({ x: p.x, z: p.z, radius: ROOM[p.kind] + APART })),
    ];
    const open = openGround(outline, nearRoads[n], nearBuildings[n]);
    const [cx, cz] = middle(outline);
    const kinds: PlayKind[] = ['tower', 'swings', ...mixes[n]];
    const groups = surveyGroups(nearBushes.filter((b) => inside(b.x, b.z, outline)));
    const along = longestSide(outline);
    // A swing set is a long frame, so the swings go to the biggest long group; the rest take the others, biggest first.
    const long = groups.find((g) => g.long);
    const others = groups.filter((g) => g !== long);
    const targets = kinds.map((kind) => (kind === 'swings' && long ? long : others.shift()));
    kinds.forEach((wanted, k) => {
      const group = targets[k];
      const fit = (kind: PlayKind) => (group && bestSpot(kind, open, round, group.x, group.z, NUDGE)) || bestSpot(kind, open, round, cx, cz, Infinity);
      // A climbing frame or see-saw with no room becomes a spring rider, which needs less.
      let kind = wanted;
      let spot = fit(kind);
      if (!spot && (kind === 'climber' || kind === 'seesaw')) spot = fit((kind = 'rider'));
      if (!spot) return;
      // Swings run along a long group of points; otherwise squared up with the playground's longest side, turned a quarter at random.
      const turn = Math.floor(rand() * 4) * (Math.PI / 2);
      const heading = kind === 'swings' && group?.long ? group.heading : along + turn;
      const piece = { kind, x: spot[0], z: spot[1], heading, colour: Math.floor(rand() * RIDER_COLOURS.length) };
      pieces.push(piece);
      round.push({ x: piece.x, z: piece.z, radius: ROOM[kind] + APART });
    });
  });
  return pieces;
}

/**
 * Each playground's smaller pieces, by its size: one of the mixes for that many, picked at random
 * from those no playground nearby already has. (Its own random numbers, so the mix doesn't change
 * which way the other pieces turn.)
 */
export function playgroundMixes(outlines: readonly FlatPoints[]): (readonly PlayKind[])[] {
  const chosen: { x: number; z: number; mix: readonly PlayKind[] }[] = [];
  return outlines.map((outline, n) => {
    const [x, z] = middle(outline);
    const options = MIXES[Math.min(3, Math.max(1, Math.round(Math.abs(ringArea(outline)) / RIDER_ROOM))) - 1];
    const start = Math.floor(seededRandom(19000 + n)() * options.length);
    const inOrder = options.map((_, k) => options[(start + k) % options.length]);
    const nearby = chosen.filter((c) => Math.hypot(c.x - x, c.z - z) < NEIGHBOURS).map((c) => c.mix.join());
    const mix = inOrder.find((m) => !nearby.includes(m.join())) ?? inOrder[0];
    chosen.push({ x, z, mix });
    return mix;
  });
}

/** How far around a playground to look for things to keep clear of (metres). */
const NEARBY = 20;

/** For each box, the things whose own box comes within `NEARBY` of it. */
function nearEach<T>(boxes: readonly number[][], things: readonly T[], boxOf: (thing: T) => readonly number[]): T[][] {
  const lists: T[][] = boxes.map(() => []);
  for (const thing of things) {
    const [x0, z0, x1, z1] = boxOf(thing);
    boxes.forEach((b, n) => {
      if (x1 > b[0] - NEARBY && x0 < b[2] + NEARBY && z1 > b[1] - NEARBY && z0 < b[3] + NEARBY) lists[n].push(thing);
    });
  }
  return lists;
}

/** A group of the survey's points close together: one piece of equipment. */
interface SurveyGroup {
  x: number;
  z: number;
  count: number;
  /** whether the group is much longer than it is wide, and the heading along it */
  long: boolean;
  heading: number;
}

/** The survey's points gathered into groups (each point within `ONE_PIECE` of another in its group), biggest first. */
export function surveyGroups(points: readonly { x: number; z: number }[]): SurveyGroup[] {
  const groupOf = points.map((_, i) => i);
  const find = (i: number): number => (groupOf[i] === i ? i : (groupOf[i] = find(groupOf[i])));
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z) <= ONE_PIECE) groupOf[find(i)] = find(j);
    }
  }
  const members = new Map<number, { x: number; z: number }[]>();
  points.forEach((p, i) => {
    const g = find(i);
    if (!members.has(g)) members.set(g, []);
    members.get(g)!.push(p);
  });
  const groups = [...members.values()].map((m): SurveyGroup => {
    const x = m.reduce((s, p) => s + p.x, 0) / m.length, z = m.reduce((s, p) => s + p.z, 0) / m.length;
    // Its long axis, from how the points spread.
    let xx = 0, zz = 0, xz = 0;
    for (const p of m) { xx += (p.x - x) ** 2; zz += (p.z - z) ** 2; xz += (p.x - x) * (p.z - z); }
    const angle = Math.atan2(2 * xz, xx - zz) / 2;
    const spread = Math.sqrt((xx - zz) ** 2 + 4 * xz * xz);
    const long = m.length >= 3 && spread > 0.5 * (xx + zz);
    return { x, z, count: m.length, long, heading: -angle };
  });
  // Biggest first; ties by place, so the order never depends on the file's order.
  return groups.sort((a, b) => b.count - a.count || a.x - b.x || a.z - b.z);
}

/** A spot on the grid inside a playground, and how much room it has before the edge, a path or a building. */
interface OpenSpot {
  x: number;
  z: number;
  room: number;
}

/** Every spot on the grid inside the playground, with its room (worked out once for each playground). */
function openGround(outline: FlatPoints, roads: readonly MapRoad[], buildings: readonly MapBuilding[]): OpenSpot[] {
  const [minX, minZ, maxX, maxZ] = bounds(outline);
  const reach = Math.max(...Object.values(ROOM)) + 5;
  const nearBox = (x0: number, z0: number, x1: number, z1: number) =>
    Math.max(x0, x1) > minX - reach && Math.min(x0, x1) < maxX + reach && Math.max(z0, z1) > minZ - reach && Math.min(z0, z1) < maxZ + reach;
  // The stretches of paths and streets nearby, each with half its width; and the buildings nearby.
  const stretches: [number, number, number, number, number][] = [];
  for (const road of roads) {
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      if (nearBox(road.p[i], road.p[i + 1], road.p[i + 2], road.p[i + 3])) stretches.push([road.p[i], road.p[i + 1], road.p[i + 2], road.p[i + 3], road.w / 2]);
    }
  }
  const walls = buildings.filter((b) => b.p.some((v, i) => i % 2 === 0 && nearBox(v, b.p[i + 1], v, b.p[i + 1])));
  const spots: OpenSpot[] = [];
  for (let x = Math.ceil(minX / STEP) * STEP; x <= maxX; x += STEP) {
    for (let z = Math.ceil(minZ / STEP) * STEP; z <= maxZ; z += STEP) {
      if (!inside(x, z, outline) || walls.some((b) => inside(x, z, b.p))) continue;
      let room = toOutline(x, z, outline, true) - CLEAR_OF_EDGE;
      for (const [x0, z0, x1, z1, half] of stretches) room = Math.min(room, Math.sqrt(toSegment2(x, z, x0, z0, x1, z1)) - half);
      for (const b of walls) room = Math.min(room, toOutline(x, z, b.p, true));
      if (room > 0) spots.push({ x, z, room });
    }
  }
  return spots;
}

/** The open spot nearest (tx, tz), no further than `reach`, where a piece of this kind fits, if any. */
function bestSpot(kind: PlayKind, open: readonly OpenSpot[], round: readonly RoundThing[], tx: number, tz: number, reach: number): [number, number] | null {
  const room = ROOM[kind];
  let best: [number, number] | null = null;
  let bestDistance = reach * reach;
  for (const spot of open) {
    if (spot.room < room) continue;
    const distance = (spot.x - tx) ** 2 + (spot.z - tz) ** 2;
    if (distance >= bestDistance) continue;
    // Clear of the trees, bushes and other pieces.
    if (round.some((t) => (t.x - spot.x) ** 2 + (t.z - spot.z) ** 2 < (t.radius + room) ** 2)) continue;
    best = [spot.x, spot.z];
    bestDistance = distance;
  }
  return best;
}

function toOutline(x: number, z: number, p: FlatPoints, closed: boolean): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) best = Math.min(best, toSegment2(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]));
  if (closed && p.length >= 4) best = Math.min(best, toSegment2(x, z, p[p.length - 2], p[p.length - 1], p[0], p[1]));
  return Math.sqrt(best);
}

/** The square of the distance from (x, z) to a segment (`Math.hypot` is slow for the many spots tried here). */
function toSegment2(x: number, z: number, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0, dz = z1 - z0;
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / len2)) : 0;
  const ex = x - x0 - dx * t, ez = z - z0 - dz * t;
  return ex * ex + ez * ez;
}

function bounds(p: FlatPoints): [number, number, number, number] {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 0; i + 1 < p.length; i += 2) {
    minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]);
    minZ = Math.min(minZ, p[i + 1]); maxZ = Math.max(maxZ, p[i + 1]);
  }
  return [minX, minZ, maxX, maxZ];
}

function ringArea(p: FlatPoints): number {
  let s = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1];
  return s / 2;
}

/** The middle of the outline's bounding box. */
function middle(p: FlatPoints): [number, number] {
  const [minX, minZ, maxX, maxZ] = bounds(p);
  return [(minX + maxX) / 2, (minZ + maxZ) / 2];
}

/** The heading that turns a piece's local x along the outline's longest side. */
function longestSide(p: FlatPoints): number {
  let best = 0, heading = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1];
    const length = Math.hypot(dx, dz);
    if (length > best) { best = length; heading = Math.atan2(-dz, dx); }
  }
  return heading;
}

const POST = '#3f8f5a';
const DECK = '#8a6a4a';
const ROOF = '#d94b3a';
const PANEL = '#f2c23a';
const SLIDE = '#f2c23a';
const BEAM = '#3d79b8';
const CHAIN = '#5a5d63';
const SEAT = '#2b2d31';
const SPRING = '#3a3c40';
/** The riders' bodies: red, green, blue and yellow. */
export const RIDER_COLOURS = ['#d94b3a', '#4f9e4a', '#3d79b8', '#f2c23a'];

/** How high the tower's deck is (metres). */
export const DECK_HEIGHT = 1.2;

/**
 * The play tower: a square deck on four green posts under a red pyramid roof, yellow panels on
 * two sides, a ladder up the back (-z) and a yellow slide down the front (+z). Centred on its
 * footprint, so the deck is a little behind the middle.
 */
export function towerShape(): THREE.BufferGeometry {
  const part = new Part();
  const zd = -0.9, half = 0.8, top = 2.6;
  for (const x of [-half, half]) for (const z of [zd - half, zd + half]) part.add(box(0.14, top, 0.14, x, 0, z), POST);
  part.add(box(2 * half + 0.1, 0.1, 2 * half + 0.1, 0, DECK_HEIGHT - 0.1, zd), DECK);
  // The roof: a four-sided pyramid, its corners over the posts.
  part.add(new THREE.CylinderGeometry(0, 1.6, 0.9, 4, 1).rotateY(Math.PI / 4).translate(0, top + 0.45, zd), ROOF);
  // Yellow panels on the two open sides, with a round window in each (a darker disc).
  for (const x of [-half, half]) {
    part.add(box(0.05, 0.7, 2 * half - 0.1, x, DECK_HEIGHT, zd), PANEL);
    part.add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12).rotateZ(Math.PI / 2).translate(x * 1.02, DECK_HEIGHT + 0.38, zd), POST);
  }
  // The slide: a shallow chute from the deck's front edge down to the ground, with a flat run-out.
  const start = zd + half, run = 2.2, drop = DECK_HEIGHT - 0.35;
  const length = Math.hypot(run, drop), tilt = Math.atan2(drop, run);
  const chute = (w: number, h: number, x: number, y: number) =>
    new THREE.BoxGeometry(w, h, length).translate(x, y, length / 2).rotateX(tilt).translate(0, DECK_HEIGHT - 0.05, start);
  part.add(chute(0.6, 0.05, 0, 0), SLIDE);
  part.add(chute(0.05, 0.22, -0.3, 0.1), SLIDE);
  part.add(chute(0.05, 0.22, 0.3, 0.1), SLIDE);
  part.add(box(0.6, 0.05, 0.5, 0, 0.3, start + run + 0.25), SLIDE);
  part.add(box(0.08, 0.3, 0.08, 0, 0, start + run + 0.4), POST);
  // The ladder up the back: two rails and four rungs, leaning a little.
  const back = zd - half;
  for (const x of [-0.3, 0.3]) part.add(new THREE.BoxGeometry(0.07, 1.5, 0.07).translate(0, 0.75, 0).rotateX(0.35).translate(x, 0, back - 0.5), POST);
  for (let k = 1; k <= 4; k++) {
    const y = k * 0.28;
    part.add(box(0.6, 0.05, 0.06, 0, y, back - 0.5 + Math.tan(0.35) * y), DECK);
  }
  return part.finish(top + 0.9);
}

/** How high the swings' top beam is (metres). */
export const BEAM_HEIGHT = 2.4;

/** The swing set: a blue top beam on splayed legs at each end, and two swings on chains. Its beam runs along x. */
export function swingsShape(): THREE.BufferGeometry {
  const part = new Part();
  const end = 2.1, splay = 0.9;
  const leg = Math.hypot(BEAM_HEIGHT, splay), lean = Math.atan2(splay, BEAM_HEIGHT);
  part.add(box(2 * end + 0.3, 0.14, 0.14, 0, BEAM_HEIGHT - 0.07, 0), BEAM);
  for (const x of [-end, end]) {
    for (const side of [-1, 1]) {
      part.add(new THREE.BoxGeometry(0.12, leg, 0.12).translate(0, leg / 2, 0).rotateX(side * lean).translate(x, 0, -side * splay), BEAM);
    }
    // A cross bar between the legs, a third of the way up.
    part.add(box(0.08, 0.08, 1.3 * splay, x, BEAM_HEIGHT / 3, 0), BEAM);
  }
  for (const x of [-0.85, 0.85]) {
    for (const side of [-0.2, 0.2]) part.add(box(0.025, BEAM_HEIGHT - 0.5, 0.025, x + side, 0.5, 0), CHAIN);
    part.add(box(0.48, 0.05, 0.2, x, 0.45, 0), SEAT);
  }
  return part.finish(BEAM_HEIGHT);
}

/** A spring rider: a fat round body on a dark coil spring, a head at the front (+x) with ears, and handles. */
export function riderShape(colour: string): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 10).translate(0, 0.025, 0), SPRING);
  for (let k = 0; k < 5; k++) part.add(new THREE.TorusGeometry(0.1, 0.025, 4, 10).rotateX(Math.PI / 2).translate(0, 0.1 + k * 0.08, 0), SPRING);
  part.add(new THREE.SphereGeometry(0.3, 10, 7).scale(1.3, 0.75, 0.8).translate(0, 0.62, 0), colour);
  part.add(new THREE.SphereGeometry(0.19, 9, 6).translate(0.36, 0.86, 0), colour);
  for (const z of [-0.1, 0.1]) part.add(new THREE.ConeGeometry(0.06, 0.14, 5).translate(0.33, 1.06, z), colour);
  part.add(new THREE.SphereGeometry(0.045, 6, 4).translate(0.53, 0.88, 0), SEAT);
  part.add(box(0.04, 0.04, 0.36, 0.2, 0.86, 0), SEAT);
  return part.finish(1.1);
}

const CLIMBER_BARS = '#d94b3a';
const CLIMBER_POSTS = '#4f9e4a';
/** How high the climbing frame is (metres). */
export const CLIMBER_HEIGHT = 1.5;

/**
 * The climbing frame: a cube of green posts, three by three, with red bars across at three heights
 * in both directions, for climbing through and over.
 */
export function climberShape(): THREE.BufferGeometry {
  const part = new Part();
  const half = 0.9, bar = 0.07;
  const lines = [-half, 0, half];
  for (const x of lines) for (const z of lines) part.add(box(0.11, CLIMBER_HEIGHT, 0.11, x, 0, z), CLIMBER_POSTS);
  for (const y of [0.5, 1.0, CLIMBER_HEIGHT - bar]) {
    for (const z of lines) part.add(box(2 * half, bar, bar, 0, y, z), CLIMBER_BARS);
    for (const x of lines) part.add(box(bar, bar, 2 * half, x, y, 0), CLIMBER_BARS);
  }
  // A ball on top of each corner post.
  for (const x of [-half, half]) for (const z of [-half, half]) part.add(new THREE.SphereGeometry(0.09, 8, 5).translate(x, CLIMBER_HEIGHT + 0.04, z), CLIMBER_BARS);
  return part.finish(CLIMBER_HEIGHT + 0.12);
}

const SEESAW_PLANK = '#3d79b8';
const SEESAW_PIVOT = '#f2c23a';
/** The see-saw's plank: this long (metres), and tipped this far (radians), one end down on its bumper. */
export const SEESAW_LENGTH = 3;
const SEESAW_TIP = 0.26;
/** How high the see-saw's pivot is (metres). */
const PIVOT_HEIGHT = 0.5;

/**
 * The see-saw: a blue plank along x on a yellow pivot, tipped so its -x end rests on a dark bumper,
 * with a seat and a handle at each end.
 */
export function seesawShape(): THREE.BufferGeometry {
  const part = new Part();
  // The pivot: two yellow uprights with a round bar across between them.
  for (const z of [-0.24, 0.24]) part.add(box(0.16, PIVOT_HEIGHT + 0.06, 0.1, 0, 0, z), SEESAW_PIVOT);
  part.add(new THREE.CylinderGeometry(0.07, 0.07, 0.58, 8).rotateX(Math.PI / 2).translate(0, PIVOT_HEIGHT, 0), SEESAW_PIVOT);
  // The plank and what's on it, built level, then tipped about the pivot.
  const plank = (geometry: THREE.BufferGeometry) => geometry.translate(0, 0.06, 0).rotateZ(SEESAW_TIP).translate(0, PIVOT_HEIGHT, 0);
  const end = SEESAW_LENGTH / 2;
  part.add(plank(new THREE.BoxGeometry(SEESAW_LENGTH, 0.1, 0.34)), SEESAW_PLANK);
  for (const side of [-1, 1]) {
    part.add(plank(new THREE.BoxGeometry(0.4, 0.04, 0.34).translate(side * (end - 0.3), 0.06, 0)), SEAT);
    part.add(plank(new THREE.BoxGeometry(0.05, 0.3, 0.05).translate(side * (end - 0.6), 0.19, 0)), SEAT);
    part.add(plank(new THREE.BoxGeometry(0.05, 0.05, 0.36).translate(side * (end - 0.6), 0.34, 0)), SEAT);
  }
  // The bumper under the low end, where it meets the ground.
  const low = end * Math.cos(SEESAW_TIP);
  part.add(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 8).translate(-low + 0.08, 0.06, 0), SPRING);
  return part.finish(PIVOT_HEIGHT + end * Math.sin(SEESAW_TIP) + 0.5);
}

/** The timber edging around each playground (metres): its height above the ground and its width. */
const EDGING_HEIGHT = 0.15;
const EDGING_WIDTH = 0.14;
const EDGING_PIECE = 2;
const TIMBER = '#7a5a3a';

/** A one-metre board of the edging, sunk a little into the ground; stretched along each side. */
function boardShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(1, EDGING_HEIGHT + 0.1, EDGING_WIDTH, 0, -0.1, 0), TIMBER);
  return part.finish(EDGING_HEIGHT);
}

/** The low timber edging that holds in the wood chips, in boards about two metres long that follow the ground. */
export function edgingBoards(outlines: readonly FlatPoints[], groundAt: (x: number, z: number) => number): THREE.Matrix4[] {
  const boards: THREE.Matrix4[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (const p of outlines) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = p[i], z0 = p[i + 1], dx = p[i + 2] - x0, dz = p[i + 3] - z0;
      const length = Math.hypot(dx, dz);
      const count = Math.max(1, Math.ceil(length / EDGING_PIECE));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count, x = x0 + dx * t, z = z0 + dz * t;
        // Each board a little longer than its share, so the corners close.
        boards.push(new THREE.Matrix4().compose(
          new THREE.Vector3(x, groundAt(x, z), z),
          new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-dz, dx)),
          new THREE.Vector3(length / count + EDGING_WIDTH, 1, 1),
        ));
      }
    }
  }
  return boards;
}

/** Every playground's equipment and edging, in one group. */
export function buildPlaygrounds(
  pieces: readonly PlayPiece[],
  outlines: readonly FlatPoints[],
  groundAt: (x: number, z: number) => number,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'playgrounds';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  const shapes: [string, THREE.BufferGeometry, PlayPiece[]][] = [
    ['play-towers', towerShape(), pieces.filter((p) => p.kind === 'tower')],
    ['swing-sets', swingsShape(), pieces.filter((p) => p.kind === 'swings')],
    ['climbing-frames', climberShape(), pieces.filter((p) => p.kind === 'climber')],
    ['see-saws', seesawShape(), pieces.filter((p) => p.kind === 'seesaw')],
    ...RIDER_COLOURS.map((c, k): [string, THREE.BufferGeometry, PlayPiece[]] => [`spring-riders-${k}`, riderShape(c), pieces.filter((p) => p.kind === 'rider' && p.colour === k)]),
  ];
  for (const [name, shape, placed] of shapes) {
    if (!placed.length) continue;
    const mesh = new THREE.InstancedMesh(shape, material, placed.length);
    placed.forEach(({ x, z, heading }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(
      new THREE.Vector3(x, groundAt(x, z), z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading),
      new THREE.Vector3(1, 1, 1),
    )));
    mesh.name = name;
    group.add(mesh);
  }
  const boards = edgingBoards(outlines, groundAt);
  const edging = new THREE.InstancedMesh(boardShape(), material, boards.length);
  boards.forEach((m, i) => edging.setMatrixAt(i, m));
  edging.name = 'playground-edging';
  group.add(edging);
  return group;
}
