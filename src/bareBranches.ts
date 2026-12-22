import * as THREE from 'three';
import { seededRandom } from './random';
import type { TreeShape } from './trees';
import { swayFrom } from './treeSway';

/**
 * Bare winter branches for the leafy trees (decision 0129), built in code: the trunk carries
 * on up into the crown, splits into a few limbs that rise and spread, and those fork into
 * smaller branches and, close to the camera, twigs. They stand in place of the leafy crown
 * from November to March, in the crown's own space (its middle at 0, the trunk's line at
 * x = z = 0), so each tree's crown placement fits them to its size.
 *
 * Far from the camera the branches are fewer and chunkier, and the leafy crown's outline
 * stays as a faint haze (marked with the `bareHaze` attribute; see `bareTrees.ts`), the
 * purple-grey mist bare woods make from a distance.
 */

/** The leafy kinds, and how each one's branches grow. */
export type LeafyKind = 'maple' | 'poplar' | 'cottonwood';

interface Habit {
  /** How far up the crown the trunk carries on before it gives out (share of the crown's height; see `bareTrunk`). */
  leader: number;
  /** How many limbs, and where along the trunk they start (shares of the crown's height). */
  limbs: number;
  limbFrom: number;
  limbTo: number;
  /** How high a limb's tip reaches, above where it starts (share of the crown's height)... */
  rise: [number, number];
  /** ...and how far out (share of the crown's reach). */
  reach: [number, number];
  /** Branches off each limb, and twigs off each branch (close up only). */
  branches: number;
  twigs: number;
}

const HABITS: Record<LeafyKind, Habit> = {
  // A rounded vase: a short trunk into five limbs climbing up and out.
  maple: { leader: 0.5, limbs: 6, limbFrom: 0.04, limbTo: 0.4, rise: [0.45, 0.62], reach: [0.62, 0.88], branches: 3, twigs: 2 },
  // A narrow column: the trunk runs nearly to the top, with short limbs hugging it all the way up.
  poplar: { leader: 0.94, limbs: 8, limbFrom: 0.04, limbTo: 0.74, rise: [0.16, 0.26], reach: [0.55, 0.85], branches: 1, twigs: 2 },
  // A big spreading crown: four heavy limbs low down, arching wide.
  cottonwood: { leader: 0.32, limbs: 5, limbFrom: 0.02, limbTo: 0.26, rise: [0.5, 0.7], reach: [0.7, 0.95], branches: 3, twigs: 2 },
};

/** How thick a limb is where it springs from the trunk, as a share of the trunk's width there (close up, far off). */
const LIMB_GIRTH = { near: 0.6, far: 0.75 };
/** A branch's thickness where it forks off, as a share of its limb's there; a twig's, of its branch's. */
const BRANCH_GIRTH = 0.55;
const TWIG_GIRTH = 0.8;

/**
 * The winter colours the seasons give the leafy crowns (`seasons.ts`): each tree gets one, so
 * neighbours differ a little. The branches' own colours are the trunk's bark divided by their
 * average, so a tree's branches come out the colour of its trunk.
 */
export const WINTER_TINTS = ['#7f716a', '#8a7a80', '#77695f', '#857873'];

/** Out at the twigs the bark goes paler and greyer, toward this, by these shares. */
const PALE_BARK = '#b9aca8';
const PALER = { branch: 0.25, twig: 0.5 };

/**
 * The bare branches standing in for a leafy kind's crown in winter, close up or far off: the
 * trunk carrying on up from the top of `plain` (the kind's plain trunk, with no limbs of its own)
 * into the crown, and the limbs springing from it, as one piece in one bark colour.
 *
 * Each part is marked with how far each corner sits out from the part's middle line
 * (`bareGirth`), so the crown's shader can size its thickness the way the trunk is sized
 * (`bareTrees.ts`). Crowns are stretched to each tree's measured spread while trunks keep to
 * its height: without that, a wide tree's limbs would come out fatter than its trunk.
 */
export function bareCrown(kind: LeafyKind, shape: TreeShape, detail: 'near' | 'far', plain: THREE.BufferGeometry = shape.trunk): THREE.BufferGeometry {
  const habit = HABITS[kind];
  const near = detail === 'near';
  const box = new THREE.Box3().setFromBufferAttribute(shape.crown.getAttribute('position') as THREE.BufferAttribute);
  const bottom = box.min.y, height = box.max.y - box.min.y;
  const reachX = (box.max.x - box.min.x) / 2, reachZ = (box.max.z - box.min.z) / 2;
  const rand = seededRandom(detail === 'near' ? 29 : 31);
  const parts = new Parts();
  const within = (p: THREE.Vector3) => inside(p, reachX, reachZ, bottom, height);
  const column = trunkTop(plain);
  const bark = barkColours(column.colour);
  const leader = trunkLeader(habit, column, shape.crownMiddle, bottom, height, near, parts, bark.limb);

  // Far off, just a few chunky limbs: there are tens of thousands of these.
  const limbs = near ? habit.limbs : 3;
  for (let i = 0; i < limbs; i++) {
    const along = habit.limbFrom + ((habit.limbTo - habit.limbFrom) * (i + rand() * 0.6)) / limbs;
    // Each limb springs from the trunk's middle line, so its foot is hidden inside the trunk.
    const start = leader.at(bottom + height * along);
    // Spread evenly round the trunk (the golden angle), with a little wobble.
    const around = i * 2.39996 + rand() * 0.5;
    const reach = lerp(habit.reach, rand());
    const tip = within(new THREE.Vector3(
      Math.cos(around) * reachX * reach,
      start.y + height * lerp(habit.rise, rand()),
      Math.sin(around) * reachZ * reach,
    ));
    const limbThick = leader.width(start.y) * LIMB_GIRTH[detail];
    const limbTip = limbThick * 0.4;
    // Round, even far off: the far shape still shows up close on slower devices and while the models load.
    const mid = parts.limb(start, tip, limbThick, limbTip, bark.limb, 5, near ? 0.12 : 0, rand);
    if (!near) continue;
    const forks = habit.branches;
    for (let b = 0; b < forks; b++) {
      // Forking off partway along the limb, out to one side and up.
      const share = 0.45 + 0.3 * ((b + rand() * 0.5) / forks);
      const from = new THREE.Vector3().lerpVectors(start, tip, share);
      if (b === 0) from.lerp(mid, 0.5);
      const side = (b % 2 ? 1 : -1) * (0.55 + rand() * 0.4);
      const out = new THREE.Vector3().subVectors(tip, start).normalize();
      out.applyAxisAngle(UP, side).setY(Math.abs(out.y) * 0.9 + 0.35).normalize();
      const length = start.distanceTo(tip) * (0.42 + rand() * 0.18);
      const end = within(from.clone().addScaledVector(out, length));
      const branchThick = (limbThick + (limbTip - limbThick) * share) * BRANCH_GIRTH;
      parts.limb(from, end, branchThick, branchThick * 0.45, bark.branch, 4, 0, rand);

      // Twigs are thin enough to be drawn as crossed flat slivers, which costs far less.
      for (let t = 0; t < habit.twigs; t++) {
        const twigFrom = new THREE.Vector3().lerpVectors(from, end, 0.6 + 0.35 * (t / habit.twigs));
        const twigOut = out.clone().applyAxisAngle(UP, (t % 2 ? 0.7 : -0.7) + (rand() - 0.5) * 0.4).setY(out.y + 0.4).normalize();
        const twigEnd = within(twigFrom.clone().addScaledVector(twigOut, length * (0.38 + rand() * 0.2)));
        parts.twig(twigFrom, twigEnd, branchThick * TWIG_GIRTH, bark.twig);
      }
    }
  }
  const branches = parts.finish(0);
  // Far off, the leafy crown's outline as a faint haze round the branches.
  return swayFrom(near ? branches : withHaze(branches, shape.crown), shape.crownMiddle);
}

/**
 * The trunk carried on up into the crown, in the crown's space: from a little inside the top of
 * the plain trunk's column, as wide as the column there and all round it, straight up to the
 * crown and then (close up) bowing a little as it climbs and tapers. Its corners are marked as
 * sitting out from the tree's own middle line, so the shader sizes it, and where it stands, just
 * as the trunk is sized and placed. Tells where its middle line is, and how wide it is, at a height.
 */
function trunkLeader(habit: Habit, column: ReturnType<typeof trunkTop>, crownMiddle: number, bottom: number, height: number, near: boolean, parts: Parts, colour: THREE.Color) {
  // The trunk's space is the crown's, lifted by the crown's middle (both are placed from the tree's foot).
  const across = 2 * column.radius * 1.04;
  const from = new THREE.Vector3(column.x, column.y - crownMiddle - 1, column.z);
  const top = new THREE.Vector3(0, Math.max(bottom + height * habit.leader, from.y + 1.5), 0);
  const foot = new THREE.Vector3(0, Math.min(Math.max(bottom, from.y + 1), top.y - 0.5), 0);
  const waist = across * (1 - 0.55 * ((foot.y - from.y) / (top.y - from.y)));
  const tip = across * 0.3;
  const rand = seededRandom(near ? 41 : 43);
  const sides = 6;
  const bowed = parts.limb(foot, top, waist, tip, colour, sides, near ? 0.04 : 0, rand, true);
  parts.limb(from, foot, across, waist, colour, sides, 0, rand, true);
  return {
    /** The middle of the trunk at height `y`. */
    at(y: number): THREE.Vector3 {
      if (y <= foot.y) return new THREE.Vector3().lerpVectors(from, foot, THREE.MathUtils.clamp((y - from.y) / (foot.y - from.y), 0, 1));
      if (y <= bowed.y) return new THREE.Vector3().lerpVectors(foot, bowed, (y - foot.y) / (bowed.y - foot.y));
      return new THREE.Vector3().lerpVectors(bowed, top, THREE.MathUtils.clamp((y - bowed.y) / (top.y - bowed.y), 0, 1));
    },
    /** How wide the trunk is at height `y`. */
    width(y: number): number {
      if (y <= foot.y) return across;
      return waist + (tip - waist) * THREE.MathUtils.clamp((y - foot.y) / (top.y - foot.y), 0, 1);
    },
  };
}

/** The bark colours for a tree whose trunk is `trunk`: divided by the winter tints, which multiply them back. */
function barkColours(trunk: string): { limb: THREE.Color; branch: THREE.Color; twig: THREE.Color } {
  const tint = new THREE.Color(0, 0, 0);
  for (const t of WINTER_TINTS) tint.add(new THREE.Color(t).multiplyScalar(1 / WINTER_TINTS.length));
  const own = (paler: number) => {
    const c = new THREE.Color(trunk).lerp(new THREE.Color(PALE_BARK), paler);
    return new THREE.Color(c.r / tint.r, c.g / tint.g, c.b / tint.b);
  };
  return { limb: own(0), branch: own(PALER.branch), twig: own(PALER.twig) };
}

/**
 * A leafy tree's trunk in winter: its plain trunk (no limbs: `shape` should be the simple far
 * shape), which `bareCrown`'s branches carry on up from. A copy, as each swap frees its own.
 */
export function bareTrunk(shape: TreeShape): THREE.BufferGeometry {
  return shape.trunk.clone();
}

/**
 * Where a plain trunk's column ends: its top, the middle of its top end (trunks lean a
 * little), how far its corners reach out from that middle, and its bark colour there.
 */
function trunkTop(trunk: THREE.BufferGeometry): { x: number; y: number; z: number; radius: number; colour: string } {
  const p = trunk.getAttribute('position');
  const c = trunk.getAttribute('color');
  let y = -Infinity;
  for (let i = 0; i < p.count; i++) y = Math.max(y, p.getY(i));
  const top: number[] = [];
  for (let i = 0; i < p.count; i++) if (p.getY(i) > y - 0.5) top.push(i);
  let x = 0, z = 0;
  for (const i of top) {
    x += p.getX(i) / top.length;
    z += p.getZ(i) / top.length;
  }
  let radius = 0.05;
  const colour = new THREE.Color(0, 0, 0);
  for (const i of top) {
    radius = Math.max(radius, Math.hypot(p.getX(i) - x, p.getZ(i) - z));
    if (c) colour.add(new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).multiplyScalar(1 / top.length));
  }
  return { x, y, z, radius, colour: c ? '#' + colour.getHexString() : '#7a5a43' };
}

/**
 * A leafy bush's bare winter stems (decision 0130), in the bush's own space: standing on y = 0,
 * a unit tall and a unit out from its middle, as `shrubShape` is (each bush is sized from it).
 * A fountain of thin stems springs up and out from the ground like a spirea's or a forsythia's,
 * with twiggy side shoots along them, together filling out the bush's dome. `hull`, the leafy bush's outline, stays as a
 * faint haze for bushes seen from afar. `stems` is how many there are, and `thin` how thick against a yard bush's.
 */
export function bareShrub(hull: THREE.BufferGeometry, stems = SHRUB_STEMS, thin = 1): THREE.BufferGeometry {
  const rand = seededRandom(37);
  const parts = new Parts();
  for (let i = 0; i < stems; i++) {
    const around = i * 2.39996 + rand() * 0.6;
    // A fountain of thin stems from a clump at the middle, out to the bush's rounded outline:
    // some nearly upright, the outer ones leaning far out, so together they fill a dome.
    const tilt = 0.15 + 1.15 * ((i + rand()) / stems);
    const foot = new THREE.Vector3(Math.cos(around) * 0.08, 0, Math.sin(around) * 0.08);
    const tip = shrubDome(new THREE.Vector3(Math.cos(around) * Math.sin(tilt), Math.cos(tilt), Math.sin(around) * Math.sin(tilt)).multiplyScalar(0.92 + rand() * 0.08));
    parts.limb(foot, tip, 0.05 * thin, 0.016 * thin, SHRUB_BARK.stem, 3, 0, rand);
    // Side shoots all along the upper stem, angling out and up, each with a twig of its own.
    // They are thin enough to be drawn as flat slivers, which costs far less.
    const along = new THREE.Vector3().subVectors(tip, foot).normalize();
    for (let f = 0; f < SHRUB_FORKS; f++) {
      const from = new THREE.Vector3().lerpVectors(foot, tip, 0.35 + 0.45 * ((f + rand() * 0.6) / SHRUB_FORKS));
      const out = along.clone().applyAxisAngle(UP, (f % 2 ? 1 : -1) * (0.5 + rand() * 0.5));
      out.setY(out.y + 0.35).normalize();
      const end = shrubDome(from.clone().addScaledVector(out, 0.28 + rand() * 0.16));
      parts.sliver(from, end, 0.035 * thin, SHRUB_BARK.twig);
      const twigFrom = new THREE.Vector3().lerpVectors(from, end, 0.5 + rand() * 0.3);
      const twigOut = out.clone().applyAxisAngle(UP, (f % 2 ? -1 : 1) * (0.5 + rand() * 0.4)).setY(out.y + 0.3).normalize();
      parts.sliver(twigFrom, shrubDome(twigFrom.clone().addScaledVector(twigOut, 0.14 + rand() * 0.1)), 0.025 * thin, SHRUB_BARK.twig);
    }
  }
  // A bush keeps the thickness it's built with: only trees' crowns and trunks are sized apart.
  const clump = parts.finish(0);
  clump.deleteAttribute('bareGirth');
  return withHaze(clump, hull);
}

/** Bush bark, multiplied by each bush's winter colour: greyer than a tree's, paler at the twigs. */
const SHRUB_BARK = { stem: '#c9bdb6', twig: '#e6dedb' };

/** How many stems a bare bush has. There are tens of thousands of bushes, so they stay few. */
const SHRUB_STEMS = 9;
/** How many side shoots each stem has. */
const SHRUB_FORKS = 2;

/** Brings a point inside a bush's rounded outline: a dome a unit tall and a unit out. */
function shrubDome(p: THREE.Vector3): THREE.Vector3 {
  const d = Math.hypot(p.x, p.y, p.z);
  if (d > 0.97) p.multiplyScalar(0.97 / d);
  p.y = Math.max(p.y, 0.05);
  return p;
}

const UP = new THREE.Vector3(0, 1, 0);

function lerp([a, b]: [number, number], t: number): number {
  return a + (b - a) * t;
}

/** Brings a tip inside the crown's outline (an upright egg), so no branch pokes out of the tree's size. */
function inside(p: THREE.Vector3, reachX: number, reachZ: number, bottom: number, height: number): THREE.Vector3 {
  const middle = bottom + height / 2;
  const d = Math.hypot(p.x / reachX, (p.y - middle) / (height / 2), p.z / reachZ);
  const most = 0.96;
  if (d > most) {
    const k = most / d;
    p.set(p.x * k, middle + (p.y - middle) * k, p.z * k);
  }
  return p;
}

/** The branch parts gathered into one geometry, each a tapered, slightly bent stick. */
class Parts {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  /** How far each corner sits out from its part's middle line (see `bareCrown`). */
  private readonly girths: number[] = [];

  /**
   * A tapered stick from `a` to `b`, `sides`-sided, bent a little at its middle by `bend`
   * (a share of its length). Returns where its middle ended up, for forking from. `trunk`
   * marks it as part of the trunk, sized and placed about the tree's middle line.
   */
  limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, colour: string | THREE.Color, sides: number, bend: number, rand: () => number, trunk = false): THREE.Vector3 {
    const mid = new THREE.Vector3().lerpVectors(a, b, 0.5);
    if (bend > 0) {
      const length = a.distanceTo(b);
      // Bowed outward and up, the way limbs arch.
      const out = new THREE.Vector3(mid.x, 0, mid.z);
      if (out.lengthSq() > 1e-6) out.normalize();
      mid.addScaledVector(out, length * bend * (0.5 + rand() * 0.5)).y += length * bend * 0.5;
      const rm = (ra + rb) / 2;
      this.stick(a, mid, ra, rm, colour, sides, trunk);
      this.stick(mid, b, rm, rb, colour, sides, trunk);
    } else {
      this.stick(a, b, ra, rb, colour, sides, trunk);
    }
    return mid;
  }

  private stick(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, colour: string | THREE.Color, sides: number, trunk: boolean): void {
    const axis = new THREE.Vector3().subVectors(b, a).normalize();
    const side = Math.abs(axis.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(axis, side).normalize();
    const v = new THREE.Vector3().crossVectors(axis, u);
    const c = new THREE.Color(colour);
    const ring = (at: THREE.Vector3, r: number, k: number) =>
      at.clone().addScaledVector(u, Math.cos((k / sides) * Math.PI * 2) * r / 2).addScaledVector(v, Math.sin((k / sides) * Math.PI * 2) * r / 2);
    for (let k = 0; k < sides; k++) {
      const a0 = ring(a, ra, k), a1 = ring(a, ra, k + 1), b0 = ring(b, rb, k), b1 = ring(b, rb, k + 1);
      const corners: [THREE.Vector3, THREE.Vector3][] = [[a0, a], [b0, b], [a1, a], [a1, a], [b0, b], [b1, b]];
      for (const [p, middle] of corners) this.add(p, c, trunk ? ZERO : middle);
    }
  }

  /**
   * A twig too thin to need a round stick: one flat, pointed sliver from `a` to `b`, `width`
   * across at its foot, facing out from the plant's middle and drawn from both sides.
   */
  sliver(a: THREE.Vector3, b: THREE.Vector3, width: number, colour: string | THREE.Color, turned = false): void {
    const axis = new THREE.Vector3().subVectors(b, a).normalize();
    const outward = new THREE.Vector3(a.x + b.x, 0, a.z + b.z);
    if (outward.lengthSq() < 1e-6) outward.set(1, 0, 0);
    let across = new THREE.Vector3().crossVectors(axis, outward.normalize());
    if (across.lengthSq() < 1e-6) across = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(1, 0, 0));
    if (turned) across.crossVectors(axis, across);
    across.normalize().multiplyScalar(width / 2);
    const left = a.clone().sub(across), right = a.clone().add(across);
    const c = new THREE.Color(colour);
    for (const p of [left, right, b, right, left, b]) this.add(p, c, p === b ? b : a);
  }

  /** A twig seen from any side: two slivers crossed along it. */
  twig(a: THREE.Vector3, b: THREE.Vector3, width: number, colour: string | THREE.Color): void {
    this.sliver(a, b, width, colour);
    this.sliver(a, b, width, colour, true);
  }

  private add(p: THREE.Vector3, c: THREE.Color, middle: THREE.Vector3): void {
    this.positions.push(p.x, p.y, p.z);
    this.colours.push(c.r, c.g, c.b);
    this.girths.push(p.x - middle.x, 0, p.z - middle.z);
  }

  /** The parts as one geometry, every vertex marked `haze` (0: drawn solid). */
  finish(haze: number): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute('bareHaze', new THREE.Float32BufferAttribute(new Float32Array(this.positions.length / 3).fill(haze), 1));
    geometry.setAttribute('bareGirth', new THREE.Float32BufferAttribute(this.girths, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

const ZERO = new THREE.Vector3();

/** Branches with the leafy crown's outline added, marked to be drawn as haze. */
function withHaze(branches: THREE.BufferGeometry, crown: THREE.BufferGeometry): THREE.BufferGeometry {
  const hull = crown.index ? crown.toNonIndexed() : crown;
  const count = hull.getAttribute('position').count;
  const geometry = new THREE.BufferGeometry();
  const join = (name: string, size: number, fill?: number) => {
    if (!branches.getAttribute(name)) return;
    const a = branches.getAttribute(name).array as Float32Array;
    const own = hull.getAttribute(name);
    const b = fill !== undefined || !own ? new Float32Array(count * size).fill(fill ?? 1) : Float32Array.from(own.array);
    const out = new Float32Array(a.length + b.length);
    out.set(a);
    out.set(b, a.length);
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(out, size));
  };
  join('position', 3);
  join('color', 3);
  join('bareHaze', 1, 1);
  join('bareGirth', 3, 0);
  geometry.computeVertexNormals();
  return geometry;
}
