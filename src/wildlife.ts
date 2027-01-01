import type { MapData } from './data';
import { hashString, seededRandom } from './random';
import type { Season } from './seasons';
import { WATER_SHARE } from './waterSurface';
import type { WildGround } from './wildGround';

/**
 * The town's wild neighbours (decision 0323): mallards on the river and the ponds, and white-tailed
 * deer on the open slopes, which bound away from your car. Where they live and what they do; the
 * picture of them is in `wildlifePicture.ts`.
 */

/** A spot of water with ducks: its middle, which way it runs, and how far they paddle along it and across it (m). */
export interface DuckWater { x: number; z: number; dx: number; dz: number; along: number; across: number; ducks: number; pond: boolean }

/** Rivers at least this wide have ducks (m), about this often along them. Ponds need this much room (m²). */
const RIVER = 6, EVERY = 150, POND = 220;
/** They keep this far from streets, where a bridge or a culvert may be (m). */
const OFF_ROADS = 14;

type Roads = MapData['roads'];

/** Whether a street or path passes within `reach` metres. */
function roadNear(roads: Roads, x: number, z: number, reach: number): boolean {
  return roads.some(({ p }) => {
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < reach * reach) return true;
    }
    return false;
  });
}

export function duckWaters({ waterways, areas, roads }: Pick<MapData, 'waterways' | 'areas' | 'roads'>, inTown: (x: number, z: number) => boolean): DuckWater[] {
  const waters: DuckWater[] = [], rand = seededRandom(hashString('ducks'));
  for (const { p, w, d } of waterways) {
    if (d || w < RIVER) continue;
    let due = EVERY * 0.4;
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], long = Math.hypot(dx, dz);
      due -= long;
      // (A stretch long enough to paddle along without rounding a bend.)
      if (due > 0 || long < 7) continue;
      const x = (p[i] + p[i - 2]) / 2, z = (p[i + 1] + p[i - 1]) / 2;
      if (!inTown(x, z) || roadNear(roads, x, z, OFF_ROADS)) continue;
      due = EVERY * (0.7 + 0.6 * rand());
      waters.push({ x, z, dx: dx / long, dz: dz / long, along: Math.min(9, long / 2 - 1), across: Math.max(0.3, (w * WATER_SHARE) / 2 - 1), ducks: 2 + Math.floor(rand() * 3), pond: false });
    }
  }
  for (const { k, p } of areas) {
    if (k !== 'water') continue;
    let area = 0, x = 0, z = 0;
    for (let i = 2; i < p.length; i += 2) { const cross = p[i - 2] * p[i + 1] - p[i] * p[i - 1]; area += cross / 2; x += (p[i - 2] + p[i]) * cross; z += (p[i - 1] + p[i + 1]) * cross; }
    if (Math.abs(area) < POND) continue;
    x /= 6 * area; z /= 6 * area;
    // How much room there is round the middle.
    let room = Infinity;
    for (let i = 2; i < p.length; i += 2) room = Math.min(room, Math.hypot(p[i] - x, p[i + 1] - z), Math.hypot((p[i] + p[i - 2]) / 2 - x, (p[i + 1] + p[i - 1]) / 2 - z));
    if (room < 5 || !inTown(x, z) || !insideRing(p, x, z)) continue;
    const r = Math.min(9, room * 0.55);
    waters.push({ x, z, dx: 1, dz: 0, along: r, across: r, ducks: 3 + Math.floor(rand() * 4), pond: true });
  }
  // (A close bunch of ponds is the sewage works' tanks.)
  return waters.filter((w) => !w.pond || waters.filter((o) => o.pond && Math.hypot(o.x - w.x, o.z - w.z) < 140).length < 4);
}

function insideRing(ring: readonly number[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    if (ring[i + 1] > z !== ring[j + 1] > z && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) odd = !odd;
  }
  return odd;
}

/** Where duck number `n` on a water is, `t` seconds in, and which way it's heading: round a lazy loop, each on its own. */
export function duckAt(water: DuckWater, n: number, t: number): { x: number; z: number; heading: number } {
  const pace = 0.45 / water.along, turn = t * pace * (1 + 0.13 * n) + n * 2.1;
  const u = Math.sin(turn) * water.along * (1 - 0.09 * n), v = Math.sin(turn * 2 + n) * water.across * 0.85;
  const du = Math.cos(turn) * water.along, dv = Math.cos(turn * 2 + n) * 2 * water.across * 0.85;
  return {
    x: water.x + water.dx * u - water.dz * v, z: water.z + water.dz * u + water.dx * v,
    heading: Math.atan2(water.dx * du - water.dz * dv, water.dz * du + water.dx * dv),
  };
}

/** How many ducklings follow the hen: only in spring, on about half the waters. */
export function ducklings(season: Season, water: number): number { return season === 'spring' && water % 2 === 0 ? 4 + (water % 3) : 0; }

/** A small herd of deer and the slope it grazes. */
export interface Herd { x: number; z: number; deer: number; /** Only out when this much of the herds are (0 to 1). */ rank: number }

/** Herds keep this far apart (m), and graze where a street passes within this range (m), so they can be seen from it. */
const APART = 300, SEEN = { least: 28, most: 120 };
/** They only settle where they could run off this far in most directions (m). */
const BOLT = 70;

export function herds(map: Pick<MapData, 'roads'>, wild: WildGround, most: number, clear: (x: number, z: number) => boolean = () => true): Herd[] {
  const rand = seededRandom(hashString('deer')), found: Herd[] = [];
  const streets = map.roads.filter((r) => r.k !== 'path');
  for (let tries = 0; tries < 3000 && found.length < most; tries++) {
    const x = wild.minX + rand() * wild.cols * 6, z = wild.minZ + rand() * wild.rows * 6;
    if (wild.at(x, z) < 0.95 || !clear(x, z) || found.some((h) => Math.hypot(h.x - x, h.z - z) < APART)) continue;
    if (refuges(wild, x, z).length < 5 || roadNear(streets, x, z, SEEN.least) || !roadNear(streets, x, z, SEEN.most)) continue;
    found.push({ x, z, deer: 2 + Math.floor(rand() * 3), rank: 0 });
  }
  found.forEach((h, i) => { h.rank = (i + 0.5) / found.length; });
  return found;
}

/** The ways (headings, of twelve) deer at (x, z) could bolt and stay on open ground. */
function refuges(wild: WildGround, x: number, z: number): number[] {
  return Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).filter((h) => {
    for (let d = 10; d <= BOLT; d += 10) if (wild.at(x + Math.sin(h) * d, z + Math.cos(h) * d) < 0.5) return false;
    return true;
  });
}

/** The best way to run from something at (fromX, fromZ), or null if there's nowhere to go. */
export function boltFrom(wild: WildGround, x: number, z: number, fromX: number, fromZ: number): number | null {
  const away = Math.atan2(x - fromX, z - fromZ), off = (h: number) => Math.abs(Math.atan2(Math.sin(h - away), Math.cos(h - away)));
  const best = refuges(wild, x, z).sort((a, b) => off(a) - off(b))[0];
  return best !== undefined && off(best) < 1.9 ? best : null;
}

/** How many of the herds are out at an hour of the day: deer feed at dawn and dusk, and lie up through the day. */
export function herdsOut(hour: number): number {
  if ((hour >= 5 && hour < 9) || (hour >= 17 && hour < 22)) return 1;
  return hour >= 9 && hour < 17 ? 0.4 : 0.6;
}

/** Each deer in a herd: a buck (with antlers in summer and fall), a doe, or a fawn in summer. */
export type Deer = 'doe' | 'buck' | 'fawn';
export function deerIn(herd: number, n: number, season: Season): Deer {
  if (season === 'summer' && n === 1) return 'fawn';
  return n === 0 && herd % 3 === 0 && (season === 'summer' || season === 'fall') ? 'buck' : 'doe';
}

/** They start up when a moving car is this near (m), or someone on foot; run this fast (m/s); and stay away this long (s). */
const STARTLED = { car: 48, foot: 16 };
export const BOUND = 11;
const AWAY = 45, STROLL = 1.1;

/** Something that might frighten a herd. */
export interface Threat { x: number; z: number; speed: number; onFoot: boolean }

/** What a herd's up to: grazing, bounding off to (toX, toZ), standing watching from there, or strolling home. */
export class HerdLife {
  state: 'grazing' | 'bolting' | 'watching' | 'returning' = 'grazing';
  x: number;
  z: number;
  heading: number;
  /** How far it's come this bolt or stroll (m), for its legs. */
  gone = 0;
  private toX = 0;
  private toZ = 0;
  private waited = 0;

  constructor(readonly herd: Herd, private readonly wild: WildGround, turn: number) { this.x = herd.x; this.z = herd.z; this.heading = turn; }

  update(dt: number, threat: Threat | null): void {
    const near = threat && Math.hypot(threat.x - this.x, threat.z - this.z);
    const scared = threat && near !== null && (threat.onFoot ? near < STARTLED.foot : near < STARTLED.car && Math.abs(threat.speed) > 2);
    if (scared && this.state !== 'bolting') {
      const way = boltFrom(this.wild, this.x, this.z, threat.x, threat.z);
      if (way !== null) this.set('bolting', this.x + Math.sin(way) * BOLT, this.z + Math.cos(way) * BOLT);
    }
    this.waited += dt;
    if (this.state === 'watching' && this.waited > AWAY && (near === null || near > 110)) this.set('returning', this.herd.x, this.herd.z);
    if (this.state !== 'bolting' && this.state !== 'returning') return;
    const left = Math.hypot(this.toX - this.x, this.toZ - this.z), step = Math.min(left, dt * (this.state === 'bolting' ? BOUND : STROLL));
    if (left > 0.01) { this.x += ((this.toX - this.x) / left) * step; this.z += ((this.toZ - this.z) / left) * step; }
    this.gone += step;
    if (left - step < 0.05) { this.state = this.state === 'bolting' ? 'watching' : 'grazing'; this.waited = 0; }
  }

  private set(state: 'bolting' | 'returning', x: number, z: number): void {
    this.state = state;
    this.toX = x; this.toZ = z;
    this.heading = Math.atan2(x - this.x, z - this.z);
    this.gone = 0;
  }
}
