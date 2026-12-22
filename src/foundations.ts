import type { Painter, Point, RGB, V3 } from './houseKit';
import { seededRandom } from './random';

/**
 * The masonry bases the storybook houses and apartment buildings stand on (decision 0197).
 *
 * On Pullman's hills a base can show a storey or more on its downhill side, so it's drawn to be
 * looked at: warm fieldstone, painted block or brick, with a pale coping along the top, a damp
 * foot and a few climbing plants. The pattern is worked out by the graphics card, like the roof
 * tiles, and fades out where a pixel covers more than its detail. Where a base stands tall enough
 * it gets small windows, and sometimes a back door: a daylight basement.
 *
 * The shader needs to know where on the base each point is. Each corner carries, in `paintedUv`,
 * how far below the top it is and how far above the ground (metres); how far along the wall comes
 * from its place and the way it faces.
 */

/** How a corner on a base is marked in the `painted` attribute: clear of the shared sheet's tiles, one number for each kind. */
export const FOUNDATION_MARK = 100;
const KINDS = ['stone', 'block', 'brick'] as const;
export type FoundationKind = (typeof KINDS)[number];

/** The pale coping along the top is this tall, or less on a low base (metres). */
const COPING = 0.34;
/** Where the ground strays this far from a straight line along a wall, the base is split so its foot follows it (metres). */
const BEND = 0.4;
/** Ground is looked up this far out from the wall (metres). */
const OUTSIDE = 0.3;

/** How many houses, and apartment buildings, with a base tall enough have a daylight basement... */
const BASEMENTS = { house: 0.65, apartments: 0.85 } as const;
/** ...how many of its places for a window have one, and how many of those are lit after dark. */
const WINDOW_SHARE = 0.65;
const LIT_SHARE = 0.4;
/** How many of those basements have a back door, where the ground allows one. */
const DOOR_SHARE = 0.5;
/** A base shows at least this much where it has a window (metres). */
export const BASEMENT_FROM = 2.2;
/** A basement window's head is this far below the floor above, and its sill at least this far above the ground (metres). */
const HEAD = 0.56;
const SILL = 0.9;
/** One basement floor below another (metres). */
const BASEMENT_STOREY = 2.8;
const DOOR = { width: 0.96, height: 2 } as const;
/** The ground may rise or fall this much across a basement door (metres). */
const DOOR_LEVEL = 0.3;

const srgb = (hex: string): RGB => [1, 3, 5].map((i) => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}) as RGB;
const STONES = ['#cbb793', '#c0a784', '#bbac96', '#cfbc9a', '#b5a58e'].map(srgb);
const BRICKS = ['#ab6e57', '#a26551', '#b88468', '#a0715e'].map(srgb);
/** Painted block is the wall's own colour, greyed towards this. */
const BLOCK_PAINT = srgb('#cbbda3');

export interface FoundationFinish { mark: number; colour: RGB }

/** What a house's base is built of, to suit walls painted `wall`. */
export function foundationFinish(wall: RGB, seed: number): FoundationFinish {
  const random = seededRandom(seed ^ 0xf0075);
  const roll = random(), pick = random();
  // Brick would clash under a pink or red wall.
  const red = wall[0] > wall[1] * 1.45;
  const kind: FoundationKind = roll < 0.5 ? 'stone' : roll < 0.75 || red ? 'block' : 'brick';
  const from = (list: RGB[]) => list[Math.floor(pick * list.length)];
  const colour = kind === 'stone' ? from(STONES) : kind === 'brick' ? from(BRICKS)
    : BLOCK_PAINT.map((v, k) => (v * 0.6 + wall[k] * 0.4) * (0.78 + pick * 0.14)) as RGB;
  return { mark: FOUNDATION_MARK + KINDS.indexOf(kind), colour };
}

export type GroundAt = (x: number, z: number) => number;

/** One wall of a base: where it starts, the way it runs and faces, and its top. */
export interface FootWall { start: Point; dir: Point; outward: Point; length: number; floor: number; groundAt: GroundAt }

const groundBy = ({ start, dir, outward, groundAt }: FootWall, u: number, out = OUTSIDE) =>
  groundAt(start[0] + dir[0] * u + outward[0] * out, start[1] + dir[1] * u + outward[1] * out);

/** Where along a wall its base is split so that the ground is nearly straight between: from 0 to its length. */
export function groundBends(wall: FootWall): number[] {
  const { length } = wall, steps = Math.max(1, Math.ceil(length / 2));
  const ground = Array.from({ length: steps + 1 }, (_, k) => groundBy(wall, (k * length) / steps));
  const bends = (a: number, b: number): number[] => {
    let worst = -1, most = BEND;
    for (let k = a + 1; k < b; k++) {
      const off = Math.abs(ground[k] - (ground[a] + ((ground[b] - ground[a]) * (k - a)) / (b - a)));
      if (off > most) { most = off; worst = k; }
    }
    return worst < 0 ? [] : [...bends(a, worst), worst, ...bends(worst, b)];
  };
  return [0, ...bends(0, steps), steps].map((k) => (k * length) / steps);
}

/** Draws one wall's base, from `base` (below the ground) up to the floor. */
export function drawFoundation(mesh: Painter, wall: FootWall, base: number, { mark, colour }: FoundationFinish): void {
  const { start, dir, outward, length, floor } = wall;
  const facing: V3 = [outward[0], 0, outward[1]], colours = [colour, colour, colour];
  const stops = groundBends(wall).map((u) => {
    const ground = groundBy(wall, u);
    // Between its ends the top tucks up behind the siding, so no speck of sky shows along the seam.
    const top = u > 0 && u < length ? floor + 0.01 : floor;
    const at = (y: number): { p: V3; uv: Point } => ({ p: [start[0] + dir[0] * u, y, start[1] + dir[1] * u], uv: [floor - y, y - ground] });
    return { low: at(base), high: at(top) };
  });
  for (let k = 0; k + 1 < stops.length; k++) {
    const a = stops[k].low, b = stops[k + 1].low, c = stops[k + 1].high, d = stops[k].high;
    mesh.marked(a.p, b.p, c.p, colours, mark, facing, [a.uv, b.uv, c.uv]);
    mesh.marked(a.p, c.p, d.p, colours, mark, facing, [a.uv, c.uv, d.uv]);
  }
}

/** A basement window or door: its middle along the wall, its width, its foot and its height. */
export interface BasementOpening { at: number; width: number; bottom: number; height: number; lit: boolean }

/** Hands out one building's basement windows and its back door, a wall at a time; the same on every visit. */
export class Basement {
  private readonly random: () => number;
  private readonly lived: boolean;
  private doorToCome: boolean;

  constructor(seed: number, apartments: boolean) {
    this.random = seededRandom(seed ^ 0xba5e);
    this.lived = this.random() < BASEMENTS[apartments ? 'apartments' : 'house'];
    this.doorToCome = this.random() < DOOR_SHARE;
  }

  /**
   * The openings in one wall's base, below its `slots` evenly spaced places for windows. On the front (`frontDoors`
   * says where its doors are, in metres along) there's no back door, and nothing behind a front step.
   */
  openings(wall: FootWall, slots: number, frontDoors: readonly number[] | null): { windows: BasementOpening[]; door: BasementOpening | null } {
    const windows: BasementOpening[] = [];
    let door: BasementOpening | null = null;
    if (!this.lived) return { windows, door };
    const { length, floor } = wall;
    for (let k = 0; k < slots; k++) {
      const at = ((k + 0.5) * length) / slots, roll = this.random(), lit = this.random() < LIT_SHARE;
      if (at < 0.9 || length - at < 0.9 || frontDoors?.some((d) => Math.abs(d - at) < 1.6)) continue;
      const beside = [-0.6, 0, 0.6].map((u) => groundBy(wall, at + u));
      const ground = Math.max(...beside), showing = floor - ground;
      if (showing < BASEMENT_FROM) continue;
      if (!frontDoors && this.doorToCome && this.doorFits(wall, at, beside)) {
        this.doorToCome = false;
        door = { at, width: DOOR.width, bottom: ground + 0.03, height: DOOR.height, lit: false };
        continue;
      }
      if (roll > WINDOW_SHARE) continue;
      const height = Math.min(1.15, showing - HEAD - SILL);
      // On the tallest bases, a row for each floor down.
      for (let head = floor - HEAD; head - height - SILL >= ground - 1e-6; head -= BASEMENT_STOREY) {
        windows.push({ at, width: length / slots < 2 ? 0.75 : 0.95, bottom: head - height, height, lit });
      }
    }
    return { windows, door };
  }

  /** Whether the ground is level enough for a door, across it and just outside, with room above for the coping. */
  private doorFits(wall: FootWall, at: number, beside: readonly number[]): boolean {
    const foot = Math.max(...beside), outside = groundBy(wall, at, 1.6);
    return foot - Math.min(...beside) <= DOOR_LEVEL && outside - foot < 0.2 && foot - outside < 0.7
      && wall.floor - foot >= DOOR.height + COPING + 0.25;
  }
}

/** The base's shader: goes after ROOF_TILE_PARS, whose hash and noise it uses. */
export const FOUNDATION_PARS = `
// How much of a pixel px wide, centred on at, lies between from and to: lines thin out far off instead of shimmering.
float footCover(float from, float to, float at, float px) {
  return clamp((min(to, at + 0.5 * px) - max(from, at - 0.5 * px)) / px, 0.0, 1.0);
}
// A base of stone (kind 0), painted block (1) or brick (2), in metres: along the wall, below the top, above the ground.
vec3 foundationWall(float kind, float along, float down, float up, float house, vec3 tint) {
  vec2 px = max(fwidth(vec2(along, down)), vec2(1e-4));
  float size = max(px.x, px.y);
  float showing = max(down + up, 0.05);
  float stone = 1.0 - step(0.5, kind), brick = step(1.5, kind);
  vec2 course = stone > 0.5 ? vec2(1.05, 0.5) : brick > 0.5 ? vec2(0.52, 0.2) : vec2(0.9, 0.42);
  float near = 1.0 - smoothstep(0.35, 1.0, max(px.x / course.x, px.y / course.y));
  float broad = 1.0 - smoothstep(1.2, 3.5, size);
  vec3 c = tint;

  // Broad lighter, darker, warmer and cooler patches, to see from across the valley.
  float patches = roofNoise(vec2(along * 0.27 + house, down * 0.5 + 3.0));
  c *= 1.0 + (patches - 0.5) * 0.34 * broad;
  c *= mix(vec3(1.0), mix(vec3(0.95, 1.0, 1.06), vec3(1.05, 1.0, 0.93), roofNoise(vec2(along * 0.19 - house, down * 0.4 + 17.0))), broad);

  if (near > 0.0) {
    // The courses: stones of uneven lengths, or blocks and bricks half over each other.
    float y = (down - ${COPING}) / course.y;
    float row = floor(y), high = fract(y);
    float x = along / course.x + mix(0.5 * mod(row, 2.0), roofHash(vec2(row, 5.0)), stone);
    float cell = floor(x), uneven = 0.45 * stone;
    float left = cell + uneven * roofHash(vec2(cell, row + 40.0)), right = cell + 1.0 + uneven * roofHash(vec2(cell + 1.0, row + 40.0));
    float piece = cell - (x < left ? 1.0 : 0.0);
    float own = roofHash(vec2(piece, row + 11.0));
    c *= 1.0 + (own - 0.5) * (stone > 0.5 ? 0.36 : brick > 0.5 ? 0.34 : 0.12) * near;
    c *= mix(vec3(1.0), mix(vec3(0.96, 1.0, 1.05), vec3(1.05, 1.0, 0.94), roofHash(vec2(piece, row + 90.0))), near * (1.0 - 0.6 * (1.0 - stone) * (1.0 - brick)));
    // Each catches the light along its top.
    c *= 1.0 + (0.5 - high) * 0.16 * near;
    float wide = stone > 0.5 ? 0.028 : 0.015;
    float toSide = min(abs(x - left), abs(x - right)) * course.x, toRow = (0.5 - abs(high - 0.5)) * course.y;
    float joint = max(footCover(-wide, wide, toSide, px.x), footCover(-wide, wide, toRow, px.y));
    vec3 mortar = brick > 0.5 ? mix(c, vec3(0.6, 0.5, 0.38), 0.55) : c * 0.6;
    c = mix(c, mortar, joint * near);
  }

  // The shadow under the coping, and the damp foot, uneven along it.
  float cap = min(${COPING}, showing * 0.4);
  c *= 1.0 - 0.38 * (1.0 - smoothstep(cap, cap + 0.24, down)) * (1.0 - smoothstep(0.12, 0.5, px.y));
  float reach = min(showing * 0.4, 0.8) * (0.55 + 0.9 * roofNoise(vec2(along * 0.6, house + 9.0)));
  float damp = 1.0 - smoothstep(0.0, max(reach, 0.05), up);
  c *= mix(vec3(1.0), vec3(0.56, 0.6, 0.58), damp * (1.0 - smoothstep(0.4, 1.6, size)));

  // Moss at the foot, and here and there a climbing plant up a tall base.
  float leaf = roofNoise(vec2(along, up) * 3.1) * 0.6 + roofNoise(vec2(along, up) * 8.7 + 5.0) * 0.4;
  float fine = 1.0 - smoothstep(0.08, 0.3, size);
  leaf = mix(0.5, leaf, fine);
  float moss = smoothstep(0.55, 0.75, roofNoise(vec2(along * 0.4, house + 30.0))) * (1.0 - smoothstep(0.0, max(reach * 0.9, 0.05), up)) * smoothstep(0.35, 0.6, leaf);
  c = mix(c, vec3(0.13, 0.19, 0.06), moss * 0.6 * broad);
  float climber = smoothstep(0.74, 0.92, roofNoise(vec2(along * 0.15 + 3.1, house + 60.0))) * smoothstep(1.0, 1.8, showing);
  if (climber > 0.0) {
    float edge = climber * (showing - 0.45) - up + (leaf - 0.5) * 1.8 + (roofNoise(vec2(along * 2.2, house + 80.0)) - 0.5) * 1.3;
    // Single leaves: rounded cells, each with its own tone and a lit top, thinning out to bare wall at the edges.
    vec2 grid = vec2(along * 5.5 + 0.5 * mod(floor(up * 6.5), 2.0), up * 6.5);
    vec2 spot = fract(grid) - 0.5 - (vec2(roofHash(floor(grid)), roofHash(floor(grid) + 31.0)) - 0.5) * 0.35;
    float own = roofHash(floor(grid) + 57.0), leaves = 1.0 - smoothstep(0.42, 0.58, length(spot * vec2(1.0, 0.85)));
    float soft = 0.05 + 0.5 * size;
    float thick = smoothstep(-soft, soft, edge - 0.9 * own * fine) * smoothstep(0.0, 0.2, climber);
    // Between the leaves of the thick middle it's dark; near the edges the wall shows through.
    float ivy = thick * mix(1.0, max(leaves, smoothstep(0.5, 1.3, edge)), fine);
    float masses = roofNoise(vec2(along, up) * 1.5 + 20.0);
    float light = mix(0.5, own * 0.6 + clamp(spot.y + 0.3, 0.0, 0.6), fine) * 0.6 + mix(0.5, masses, broad) * 0.4;
    light *= mix(1.0, 0.35 + 0.65 * leaves, fine);
    c = mix(c, mix(vec3(0.04, 0.11, 0.03), vec3(0.27, 0.42, 0.11), light + 0.15 * clamp(up / showing, 0.0, 1.0)), ivy * 0.95);
  }

  // The pale coping, in lengths.
  float length_ = 1.4, joints = footCover(-0.012, 0.012, (0.5 - abs(fract(along / length_) - 0.5)) * length_, px.x) * (1.0 - smoothstep(0.2, 0.6, px.x));
  vec3 pale = mix(tint, vec3(0.76, 0.68, 0.54), 0.7);
  pale *= 1.0 + (roofHash(vec2(floor(along / length_), 71.0)) - 0.5) * 0.14 * (1.0 - smoothstep(0.3, 1.0, px.x));
  pale *= 1.0 - 0.4 * joints;
  return mix(c, pale, footCover(-9.0, cap, down, px.y));
}`;
