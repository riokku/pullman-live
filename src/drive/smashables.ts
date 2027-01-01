import type { MapRoad } from '../data';
import { hashString, seededRandom } from '../random';
import type { TreeSpot } from '../trees';
import { TAXI, type Strength } from './cars';
import { pushOutOfCircle, type Push } from './obstacles';

/**
 * Things by the road the car can knock over: small trees, fences and street things.
 * Big trees are solid: most cars bump off them (and they sway), but the tractor flattens them too.
 * This file holds the rules; `scenery.ts` draws things falling over.
 */
export interface Smashable {
  x: number;
  z: number;
  /** how far from its middle the car touches it (metres) */
  r: number;
  /** the slowest speed (m/s) that knocks it over, for the taxi (other cars scale it: see `Strength`) */
  breakAt: number;
  /** a big tree: only a car strong enough for big trees knocks it over */
  big?: true;
  /** the share of the car's speed it keeps after knocking it over */
  keep: number;
  /** false once knocked over, until it's put back */
  standing: boolean;
}

/** Small trees go over at about 11 mph or more; slower than that, you just bump them. */
export const TREE_BREAK_SPEED = 5;
/** Knocking a small tree over takes some speed off. */
export const TREE_KEEP = 0.72;
/** Fences go over whenever you push into them; they barely slow you down. */
export const FENCE_BREAK_SPEED = 0.5;
export const FENCE_KEEP = 0.92;
/** Only a car strong enough for big trees (the tractor) can knock one over, and it takes this much speed... */
const BIG_TREE_BREAK_SPEED = 20;
/** ...and slows it down a lot. */
const BIG_TREE_KEEP = 0.4;
/** How close (metres) the car's body gets to a trunk's middle before it touches. */
const TRUNK_RADIUS = 0.5;
/** Broadleaf trees shorter than this (metres) are small enough to knock over... */
const SMALL_BROADLEAF = 10.5;
/** ...and so are conifers shorter than this. */
const SMALL_CONIFER = 13;

/** Whether a tree is small enough to knock over with the car. */
export function canKnockOver(tree: Pick<TreeSpot, 'height' | 'conifer'>): boolean {
  return tree.height < (tree.conifer ? SMALL_CONIFER : SMALL_BROADLEAF);
}

/** A tree as something to drive into. */
export function treeSmashable(tree: TreeSpot): Smashable {
  return {
    x: tree.x, z: tree.z, r: TRUNK_RADIUS,
    breakAt: canKnockOver(tree) ? TREE_BREAK_SPEED : BIG_TREE_BREAK_SPEED,
    keep: canKnockOver(tree) ? TREE_KEEP : BIG_TREE_KEEP, standing: true,
    ...(canKnockOver(tree) ? {} : { big: true }),
  };
}

/**
 * What happens when a round part of the car (a circle at cx, cz) meets a
 * thing: nothing (not touching, or already knocked over), it gets knocked
 * over (fast enough), or the car bumps off it (too slow, or it's too big).
 */
export function meet(cx: number, cz: number, radius: number, speed: number, thing: Smashable, strength: Strength = TAXI.strength): 'smash' | Push | null {
  if (!thing.standing) return null;
  const push = pushOutOfCircle(cx, cz, radius, thing);
  if (!push) return null;
  if (thing.big && !strength.bigTrees) return push;
  return Math.abs(speed) >= thing.breakAt * strength.breakAt ? 'smash' : push;
}

/** How much speed a car of `strength` keeps after knocking `thing` over (a fraction). */
export function keptAfter(thing: Pick<Smashable, 'keep'>, strength: Strength = TAXI.strength): number {
  return Math.max(0, 1 - (1 - thing.keep) * strength.slowing);
}

const CELL = 16;

/** Smashable things filed by grid square, so the car only checks the ones near it. */
export class SmashGrid<T extends Smashable> {
  private readonly grid = new Map<string, T[]>();

  add(thing: T): void {
    const key = `${Math.floor(thing.x / CELL)},${Math.floor(thing.z / CELL)}`;
    const list = this.grid.get(key);
    if (list) list.push(thing);
    else this.grid.set(key, [thing]);
  }

  /** Everything filed within a grid square of (x, z): at least everything within 16 m. */
  *near(x: number, z: number): Iterable<T> {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cz - 1; j <= cz + 1; j++) yield* this.grid.get(`${i},${j}`) ?? [];
    }
  }
}

/** One panel of garden fence: its middle on the ground and which way it runs (0 = along +z). */
export interface FenceSpot { x: number; z: number; heading: number }

/** A fence panel is this long (metres). */
export const PANEL_LENGTH = 2.4;
/** Fences stand this far out from the edge of the road (a pavement's width). */
const FENCE_SETBACK = 2.4;
/** ...or this much further back, where there's a sidewalk or a parking strip in the way. */
const STEPS_BACK = [0, 0.7, 1.4, 2.1];
/** Streets are split into stretches about a garden long... */
const STRETCH = 26;
/** ...this share of which have a fence... */
const FENCED_SHARE = 0.4;
/** ...at least this many panels long... */
const SHORTEST_RUN = 3;
/** ...with a gap this long at each end, for driveways and paths. */
const GAP = 3;

/**
 * OpenStreetMap doesn't list Pullman's garden fences, so we put
 * picket fences along some house fronts on residential streets: in front of
 * a house, off the road and out of buildings, with gaps for driveways.
 * The same seed gives the same fences on every visit. The map shows them too (`frontYards.ts`).
 *
 * @param fits whether a fence can stand at a spot (not on a road or in a building)
 * @param homeBehind whether there's a house a little way back from a spot, in direction (nx, nz)
 */
export function placeFences(
  roads: readonly MapRoad[],
  fits: (x: number, z: number) => boolean,
  homeBehind: (x: number, z: number, nx: number, nz: number) => boolean,
  seed = 77,
): FenceSpot[] {
  const fences: FenceSpot[] = [];
  roads.forEach((road, r) => {
    if (road.k !== 'minor') return;
    const p = road.p;
    const offset = road.w / 2 + FENCE_SETBACK;
    const lines = new Map<string, number>();
    for (const side of [-1, 1]) {
      let travelled = 0;
      for (let i = 2; i < p.length; i += 2) {
        const ax = p[i - 2], az = p[i - 1];
        const dx = p[i] - ax, dz = p[i + 1] - az;
        const length = Math.hypot(dx, dz);
        if (length < PANEL_LENGTH) { travelled += length; continue; }
        const fx = dx / length, fz = dz / length;
        // Out to this side of the street.
        const nx = fz * side, nz = -fx * side;
        for (let t = PANEL_LENGTH / 2; t + PANEL_LENGTH / 2 <= length; t += PANEL_LENGTH) {
          const along = travelled + t;
          const into = along % STRETCH;
          if (into < GAP || into > STRETCH - GAP) continue;
          const stretch = Math.floor(along / STRETCH);
          if (seededRandom(hashString(`${seed}:${r}:${side}:${stretch}`))() > FENCED_SHARE) continue;
          const half = PANEL_LENGTH / 2;
          const panelFits = (back: number) => {
            const x = ax + fx * t + nx * (offset + back), z = az + fz * t + nz * (offset + back);
            return fits(x, z) && fits(x - fx * half, z - fz * half) && fits(x + fx * half, z + fz * half);
          };
          // One garden's fence stands in one line: as far back as its first panel with room has to.
          const garden = `${side}:${stretch}:${i}`;
          const back = lines.get(garden) ?? STEPS_BACK.find((b) => panelFits(b));
          if (back === undefined) continue;
          lines.set(garden, back);
          if (!panelFits(back)) continue;
          const x = ax + fx * t + nx * (offset + back), z = az + fz * t + nz * (offset + back);
          if (!homeBehind(x, z, nx, nz)) continue;
          fences.push({ x, z, heading: Math.atan2(fx, fz) });
        }
        travelled += length;
      }
    }
  });
  return longRuns(fences);
}

/** Only the fences at least `SHORTEST_RUN` panels long: one or two on their own look left behind. */
function longRuns(fences: readonly FenceSpot[]): FenceSpot[] {
  const kept: FenceSpot[] = [];
  let run: FenceSpot[] = [];
  const finish = () => { if (run.length >= SHORTEST_RUN) kept.push(...run); run = []; };
  for (const f of fences) {
    const last = run[run.length - 1];
    if (last && Math.hypot(f.x - last.x, f.z - last.z) > PANEL_LENGTH * 1.3) finish();
    run.push(f);
  }
  finish();
  return kept;
}

/** The small things along streets that go flying when hit: `litterBin` is one of downtown's tall black litter bins. */
export type PropKind = 'fence' | 'mailbox' | 'bin' | 'sign' | 'cone' | 'litterBin';

/** How each kind of street thing behaves when hit (sizes as drawn: see `scenery.ts`). */
export interface PropRules {
  /** how far from its middle the car touches it (metres) */
  r: number;
  /** the share of the car's speed it keeps after hitting it */
  keep: number;
  /** how much the camera shakes (0 to 1) */
  shake: number;
  /** how far it flies, compared with a fence panel */
  fling: number;
  /** how high its middle sits when lying on its side (metres) */
  lift: number;
  /** the slowest speed (m/s, for the taxi) that knocks it over, if it takes more than a fence's push */
  breakAt?: number;
}

/**
 * Downtown's litter bins are heavy: they tip over only when hit at about 7 mph or more.
 * Slower than that, the car bumps off them, as it does off the lamp posts.
 */
export const LITTER_BIN_BREAK_SPEED = 3;

export const PROPS: Record<PropKind, PropRules> = {
  fence: { r: 1, keep: FENCE_KEEP, shake: 0.18, fling: 1, lift: 0.04 },
  mailbox: { r: 0.45, keep: 0.94, shake: 0.22, fling: 0.9, lift: 0.16 },
  bin: { r: 0.6, keep: 0.93, shake: 0.2, fling: 1, lift: 0.42 },
  sign: { r: 0.3, keep: 0.88, shake: 0.3, fling: 0.7, lift: 0.05 },
  cone: { r: 0.35, keep: 0.98, shake: 0.06, fling: 1.3, lift: 0.2 },
  // A litter bin is 0.28 m round (see `litterBins.ts`) and lies on its side on its round body.
  litterBin: { r: 0.3, keep: 0.9, shake: 0.26, fling: 0.8, lift: 0.3, breakAt: LITTER_BIN_BREAK_SPEED },
};

/** A street thing: what it is, where it stands, which way it faces (0 = +z) and a 0–1 pick for its colour. */
export interface PropSpot extends FenceSpot { kind: PropKind; shade: number }

/** Mailboxes and wheelie bins stand this far out from the edge of the road (just off the road's verge). */
const KERB_SETBACK = 1.9;
/** This share of house fronts have a mailbox by the driveway... */
const MAILBOX_SHARE = 0.5;
/** ...and this share have their bins out. */
const BINS_SHARE = 0.3;
/** Street signs stand this far back from a junction, and this far off the road's edge. */
const SIGN_BACK = 6;
const SIGN_SETBACK = 2.2;
/** No two street signs closer than this (metres). */
const SIGN_SPACING = 14;
/** Service lanes and car parks are split into stretches this long; this share get a row of cones. */
const CONE_STRETCH = 40;
const CONES_SHARE = 0.12;

/**
 * Everything we put along the streets, which drive mode can knock over: garden fences
 * (see `placeFences`), a mailbox by some driveways and bins out on collection
 * day in front of homes on residential streets, a street sign near each
 * junction of named streets, and a few rows of traffic cones along service
 * lanes and car parks. None of these are in OpenStreetMap, so they're made
 * up, from a fixed seed: the same things in the same places on every visit.
 */
export function placeStreetProps(
  roads: readonly MapRoad[],
  fits: (x: number, z: number) => boolean,
  homeBehind: (x: number, z: number, nx: number, nz: number) => boolean,
  seed = 77,
): PropSpot[] {
  const props: PropSpot[] = placeFences(roads, fits, homeBehind, seed).map((f) => ({ ...f, kind: 'fence', shade: 0 }));
  const chance = (...parts: (string | number)[]) => seededRandom(hashString(`${seed}:${parts.join(':')}`))();
  const put = (kind: PropKind, road: MapRoad, along: number, side: number, out: number, shade: number, facingRoad: boolean): boolean => {
    const at = pointAlong(road.p, along);
    if (!at) return false;
    const nx = at.fz * side, nz = -at.fx * side;
    const back = STEPS_BACK.find((b) => fits(at.x + nx * (road.w / 2 + out + b), at.z + nz * (road.w / 2 + out + b)));
    if (back === undefined) return false;
    const x = at.x + nx * (road.w / 2 + out + back), z = at.z + nz * (road.w / 2 + out + back);
    props.push({ kind, x, z, heading: facingRoad ? Math.atan2(-nx, -nz) : Math.atan2(at.fx, at.fz), shade });
    return true;
  };

  roads.forEach((road, r) => {
    const length = lengthOf(road.p);
    if (road.k === 'minor') {
      for (const side of [-1, 1]) {
        for (let s = 0; (s + 1) * STRETCH <= length; s++) {
          const start = s * STRETCH;
          const front = pointAlong(road.p, start + STRETCH / 2);
          if (!front || !homeBehind(front.x + front.fz * side * (road.w / 2 + FENCE_SETBACK), front.z - front.fx * side * (road.w / 2 + FENCE_SETBACK), front.fz * side, -front.fx * side)) continue;
          if (chance(r, side, s, 'mailbox') < MAILBOX_SHARE) put('mailbox', road, start + 1.8, side, KERB_SETBACK, 0, true);
          if (chance(r, side, s, 'bins') < BINS_SHARE) {
            // A rubbish bin and a recycling bin, side by side by the far driveway.
            put('bin', road, start + STRETCH - 2.4, side, KERB_SETBACK, 0, true);
            put('bin', road, start + STRETCH - 1.6, side, KERB_SETBACK, chance(r, side, s, 'colour') < 0.5 ? 0.5 : 0.9, true);
          }
        }
      }
    } else if (road.k === 'service') {
      for (let s = 0; (s + 1) * CONE_STRETCH <= length; s++) {
        if (chance(r, s, 'cones') >= CONES_SHARE) continue;
        const side = chance(r, s, 'side') < 0.5 ? -1 : 1;
        for (let i = 0; i < 4; i++) put('cone', road, s * CONE_STRETCH + 10 + i * 2.5, side, 1.8, 0, false);
      }
    }
  });

  // Street signs where named streets meet another street.
  const junctions = junctionFinder(roads);
  const signs: PropSpot[] = [];
  for (const road of roads) {
    if (!road.n || (road.k !== 'minor' && road.k !== 'major')) continue;
    const length = lengthOf(road.p);
    if (length < SIGN_BACK * 2) continue;
    const p = road.p;
    const ends = [[p[0], p[1], SIGN_BACK], [p[p.length - 2], p[p.length - 1], length - SIGN_BACK]];
    for (const [ex, ez, along] of ends) {
      if (!junctions(ex, ez)) continue;
      const at = pointAlong(p, along)!;
      // On the right-hand side heading into the junction.
      const towards = along < length / 2 ? -1 : 1;
      const nx = -at.fz * towards, nz = at.fx * towards;
      const x = at.x + nx * (road.w / 2 + SIGN_SETBACK), z = at.z + nz * (road.w / 2 + SIGN_SETBACK);
      if (!fits(x, z) || signs.some((o) => Math.hypot(o.x - x, o.z - z) < SIGN_SPACING)) continue;
      signs.push({ kind: 'sign', x, z, heading: Math.atan2(at.fx, at.fz), shade: 0 });
    }
  }
  return props.concat(signs);
}

/** A polyline's length (metres). */
function lengthOf(p: readonly number[]): number {
  let total = 0;
  for (let i = 2; i < p.length; i += 2) total += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return total;
}

/** The point `along` metres down a polyline, and the line's direction there; null past either end. */
export function pointAlong(p: readonly number[], along: number): { x: number; z: number; fx: number; fz: number } | null {
  if (along < 0) return null;
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1];
    const length = Math.hypot(dx, dz);
    if (along <= length && length > 0) {
      return { x: p[i - 2] + (dx * along) / length, z: p[i - 1] + (dz * along) / length, fx: dx / length, fz: dz / length };
    }
    along -= length;
  }
  return null;
}

/** Whether a street end at (x, z) meets another drivable street (they share a point there). */
function junctionFinder(roads: readonly MapRoad[]): (x: number, z: number) => boolean {
  const key = (x: number, z: number) => `${Math.round(x)},${Math.round(z)}`;
  const streets = new Map<string, number>();
  for (const road of roads) {
    if (road.k === 'path') continue;
    const seen = new Set<string>();
    for (let i = 0; i < road.p.length; i += 2) seen.add(key(road.p[i], road.p[i + 1]));
    for (const k of seen) streets.set(k, (streets.get(k) ?? 0) + 1);
  }
  return (x, z) => (streets.get(key(x, z)) ?? 0) >= 2;
}
