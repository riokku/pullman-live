/**
 * People out together: little circles of friends standing and chatting on the
 * lawns, and pairs throwing a frisbee. Pure rules (where they gather, who's
 * talking, when they laugh, where the frisbee is), so they can be tested;
 * `groupLife.ts` draws them. 1 unit = 1 m, time in seconds, headings in
 * radians with 0 facing +z (south).
 */

import type { MapArea, MapBuilding, MapRoad } from './data';

/** A spot on the ground (x east, z south). */
export interface Spot { x: number; z: number }

/** Somewhere people gather: a circle chatting, or two throwing a frisbee. */
export interface Gathering {
  kind: 'chat' | 'frisbee';
  /** the middle of the circle, or halfway between the frisbee throwers */
  x: number;
  z: number;
  /** how many are in it */
  count: number;
  /** which way the frisbee throwers face each other (radians), unused for a circle */
  across: number;
  /** how busy the spot is (0 to 1): a busier spot's group is out more of the day */
  busy: number;
}

/** Circles of 2 to 4... */
export const CHAT_MIN = 2;
export const CHAT_MAX = 4;
/** ...standing this far from the middle (metres), a little further for a bigger circle. */
const RING_RADIUS = 0.7;
const RING_GROWS = 0.1;
/** Frisbee throwers stand this far apart (metres). */
export const THROW_APART = [7, 10] as const;
/** Gatherings keep this far from roads (metres from the middle line)... */
const ROAD_CLEARANCE = 4;
/** ...this far from paths, so people walking by don't walk through them... */
const PATH_CLEARANCE = 1.8;
/** ...and the frisbee needs this much clear grass around it (metres, either side of the line between the throwers). */
const FIELD_CLEARANCE = 3;
/** A circle stands within this far of a path or road (metres): on the grass beside it, where people stop to chat. */
const NEAR_A_WAY = 12;
/** Two gatherings keep at least this far apart (metres). */
const APART = 14;
/** This many good spots are looked for, for each gathering wanted, and the busiest kept. */
const CANDIDATES = 8;

/** Grid squares for finding nearby roads and buildings quickly (metres). */
const CELL = 32;

/** A quick lookup of what's near a spot: road and path lines, and building outlines. */
export class Neighbours {
  private readonly ways = new Map<string, { ax: number; az: number; bx: number; bz: number; clear: number; path: boolean }[]>();
  private readonly blocks = new Map<string, number[][]>();

  constructor(roads: readonly MapRoad[], buildings: readonly MapBuilding[]) {
    for (const r of roads) {
      const path = r.k === 'path';
      const clear = path ? PATH_CLEARANCE : r.w / 2 + ROAD_CLEARANCE;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const seg = { ax: r.p[i], az: r.p[i + 1], bx: r.p[i + 2], bz: r.p[i + 3], clear, path };
        for (const key of cellsAlong(seg.ax, seg.az, seg.bx, seg.bz, clear + NEAR_A_WAY)) push(this.ways, key, seg);
      }
    }
    for (const b of buildings) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < b.p.length; i += 2) {
        x0 = Math.min(x0, b.p[i]); x1 = Math.max(x1, b.p[i]);
        z0 = Math.min(z0, b.p[i + 1]); z1 = Math.max(z1, b.p[i + 1]);
      }
      for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
        for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) push(this.blocks, `${cx},${cz}`, b.p);
      }
    }
  }

  /** Whether (x, z) is clear of buildings (by `room` metres) and of roads and paths. */
  clear(x: number, z: number, room = 1.5): boolean {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    for (const seg of this.ways.get(key) ?? []) if (toSegment(x, z, seg) < seg.clear) return false;
    for (const outline of this.blocks.get(key) ?? []) {
      if (inside(x, z, outline) || toOutline(x, z, outline) < room) return false;
    }
    return true;
  }

  /** How far (x, z) is from the nearest road or path line (metres), up to `NEAR_A_WAY` beyond its clearance. */
  nearestWay(x: number, z: number): number {
    let best = Infinity;
    for (const seg of this.ways.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) best = Math.min(best, toSegment(x, z, seg) - seg.clear);
    return best;
  }
}

/**
 * Picks where people gather: circles chatting on the lawns and in the parks beside the paths, and
 * frisbee pairs out on the open grass and sports fields, more of them where the town is busy.
 * `busyAt` says how busy a spot is (0 to 1); `random` is seeded, so they're in the same places on
 * every visit.
 */
export function findGatherings(
  areas: readonly MapArea[],
  near: Neighbours,
  busyAt: (x: number, z: number) => number,
  chats: number,
  frisbees: number,
  random: () => number,
): Gathering[] {
  const lawns = areas.filter((a) => a.k === 'grass' || a.k === 'park');
  const fields = areas.filter((a) => a.k === 'grass' || a.k === 'park' || a.k === 'pitch');
  const found: Gathering[] = [];
  const roomFor = (x: number, z: number) => found.every((g) => Math.hypot(g.x - x, g.z - z) >= APART);
  // Plenty of good spots of each kind are found, then the busiest kept (a little at random), each apart from the rest.
  const keep = (spots: Gathering[], count: number) => {
    const scored = spots.map((g) => ({ g, score: g.busy * (0.6 + 0.4 * random()) })).sort((a, b) => b.score - a.score);
    let kept = 0;
    for (const { g } of scored) {
      if (kept >= count) break;
      if (roomFor(g.x, g.z)) { found.push(g); kept++; }
    }
  };
  const chatSpots: Gathering[] = [];
  for (let t = 0; t < chats * 600 && chatSpots.length < chats * CANDIDATES; t++) {
    const spot = somewhereIn(lawns, random);
    if (!spot || !near.clear(spot.x, spot.z, 2.5) || near.nearestWay(spot.x, spot.z) > NEAR_A_WAY) continue;
    const count = CHAT_MIN + Math.floor(random() * (CHAT_MAX - CHAT_MIN + 1));
    chatSpots.push({ kind: 'chat', x: spot.x, z: spot.z, count, across: 0, busy: busyAt(spot.x, spot.z) });
  }
  keep(chatSpots, chats);
  const fieldSpots: Gathering[] = [];
  for (let t = 0; t < frisbees * 600 && fieldSpots.length < frisbees * CANDIDATES; t++) {
    const spot = somewhereIn(fields, random);
    if (!spot) continue;
    const across = random() * Math.PI * 2;
    const half = (THROW_APART[1] / 2) + 1;
    const ux = Math.sin(across), uz = Math.cos(across);
    // The whole throw stays on open grass: both ends, the middle, and either side of it.
    const checks: Spot[] = [-1, -0.5, 0, 0.5, 1].flatMap((k) => [-1, 0, 1].map((s) => ({
      x: spot.x + ux * half * k + uz * FIELD_CLEARANCE * s,
      z: spot.z + uz * half * k - ux * FIELD_CLEARANCE * s,
    })));
    if (!checks.every((c) => near.clear(c.x, c.z, 3) && fields.some((a) => inside(c.x, c.z, a.p)))) continue;
    fieldSpots.push({ kind: 'frisbee', x: spot.x, z: spot.z, count: 2, across, busy: busyAt(spot.x, spot.z) });
  }
  keep(fieldSpots, frisbees);
  return found;
}

/** A random spot inside one of these areas, picked by size; null if there are none. */
function somewhereIn(areas: readonly MapArea[], random: () => number): Spot | null {
  if (!areas.length) return null;
  const sizes = areas.map((a) => Math.abs(area(a.p)));
  const total = sizes.reduce((s, v) => s + v, 0);
  let roll = random() * total, k = 0;
  while (k < areas.length - 1 && roll > sizes[k]) roll -= sizes[k++];
  const p = areas[k].p;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
    z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]);
  }
  for (let t = 0; t < 20; t++) {
    const x = x0 + random() * (x1 - x0), z = z0 + random() * (z1 - z0);
    if (inside(x, z, p)) return { x, z };
  }
  return null;
}

/** Where someone in a circle stands (metres from its middle) and which way they face: towards the middle. */
export interface Place { ox: number; oz: number; face: number }

/** Where each of `count` friends stands in a circle: spread round evenly, each a little off, facing in. */
export function circleOf(count: number, random: () => number): Place[] {
  const radius = RING_RADIUS + RING_GROWS * (count - 2);
  const start = random() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    const a = start + (i / count) * Math.PI * 2 + (random() - 0.5) * 0.5;
    const r = radius * (0.9 + random() * 0.25);
    const ox = Math.sin(a) * r, oz = Math.cos(a) * r;
    return { ox, oz, face: Math.atan2(-ox, -oz) };
  });
}

/** One friend talks for this long (seconds), give or take... */
const TALK_FOR = [2.6, 4.4] as const;
/** ...and the circle laughs together every so often (seconds between), for this long. */
const LAUGH_EVERY = [7, 16] as const;
export const LAUGH_FOR = 1.1;

/** Who's talking in a circle, which conversation they're on, and when they'll next laugh. */
export interface Talk {
  /** which of the circle is talking */
  speaker: number;
  /** which conversation (see `GROUP_TALK` in `drive/chatter.ts`) and which line of it */
  script: number;
  line: number;
  /** when the next line starts, and when the circle next laughs (seconds, on the circle's own clock) */
  next: number;
  laughAt: number;
  /** goes up by one with each new line, so a listener can tell it's a new one */
  said: number;
}

/** A circle's conversation to begin with: one of `scripts` conversations, `lines[k]` lines long. */
export function startTalk(count: number, lines: readonly number[], random: () => number, now: number): Talk {
  return {
    speaker: Math.floor(random() * count),
    script: Math.floor(random() * lines.length),
    line: 0,
    next: now + between(TALK_FOR, random) * random(),
    laughAt: now + between(LAUGH_EVERY, random),
    said: 0,
  };
}

/**
 * Moves the conversation on to `now`: when a friend's turn is up, someone else picks it up with
 * the next line (a new conversation when one runs out). A laugh at the end of a conversation, more
 * often than not. Returns whether a new line began.
 */
export function stepTalk(talk: Talk, count: number, lines: readonly number[], random: () => number, now: number): boolean {
  if (now >= talk.laughAt + LAUGH_FOR && talk.laughAt <= talk.next) talk.laughAt = now + between(LAUGH_EVERY, random);
  if (now < talk.next) return false;
  talk.line++;
  if (talk.line >= lines[talk.script]) {
    talk.script = (talk.script + 1 + Math.floor(random() * (lines.length - 1))) % lines.length;
    talk.line = 0;
    if (random() < 0.6) talk.laughAt = now;
  }
  // Someone else answers.
  if (count > 1) talk.speaker = (talk.speaker + 1 + Math.floor(random() * (count - 1))) % count;
  talk.next = now + between(TALK_FOR, random);
  talk.said++;
  return true;
}

/** Whether the circle is laughing at `now`, and how hard (0 to 1: up quickly, then dying away). */
export function laughing(talk: Talk, now: number): number {
  const t = now - talk.laughAt;
  if (t < 0 || t > LAUGH_FOR) return 0;
  return Math.min(1, t / 0.12) * (1 - t / LAUGH_FOR);
}

/**
 * How high a talker raises their hands as they talk (radians forward from hanging down): the right
 * hand moving about, the left now and then. `t` is the circle's clock, `who` which of them.
 */
export function talkingHands(t: number, who: number): { left: number; right: number } {
  const right = 0.75 + 0.35 * Math.sin(t * 4.6 + who) + 0.15 * Math.sin(t * 7.3);
  const left = Math.max(0, 0.5 * Math.sin(t * 1.3 + who * 2)) * (0.7 + 0.3 * Math.sin(t * 5.1));
  return { left, right };
}

/** A listener turns this share of the way from the middle of the circle towards whoever's talking. */
export const LISTEN_TURN = 0.55;

/** The way someone at (x, z) faces to listen: part way from `face` (towards the middle) towards the talker at (sx, sz). */
export function listenFace(x: number, z: number, face: number, sx: number, sz: number): number {
  const toTalker = Math.atan2(sx - x, sz - z);
  return face + angleTo(face, toTalker) * LISTEN_TURN;
}

/** The turn from heading `a` to heading `b`, the short way round (radians, -π to π). */
export function angleTo(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

/** A frisbee throw takes this long to fly (seconds), a little longer for a longer throw... */
export const FLIGHT = 1.15;
const FLIGHT_PER_METRE = 0.03;
/** ...the catcher holds it this long before throwing it back, the last part of that winding up. */
export const HOLD = 0.9;
export const WIND_UP = 0.35;
/** It leaves and arrives at about hand height (metres), and rises this high over the middle. */
const HAND_HIGH = 1.1;
const ARC_HIGH = 1.1;
/** Now and then (this share) a throw goes wide: it lands on the grass past the catcher, who walks over and picks it up. */
export const WIDE_SHARE = 0.18;
/** How far past the catcher a wide one lands (metres), and how fast they walk to it (m/s). */
const WIDE_PAST = 2.4;
export const FETCH_SPEED = 1.3;
/** Bending to pick it up takes this long (seconds). */
export const PICK_UP = 0.6;

/** One frisbee throw: who threw it, how long ago, and where it's going (metres off to the catcher's side). */
export interface Throw {
  /** which of the two threw it (0 or 1) */
  from: 0 | 1;
  /** seconds since it left their hand */
  age: number;
  /** how far to the catcher's side it comes (metres, + to their left): they step across to meet it */
  wide: number;
  /** whether it goes past them onto the grass */
  missed: boolean;
}

/** A new throw from `from`, with its curve picked by `random`. */
export function newThrow(from: 0 | 1, random: () => number): Throw {
  const missed = random() < WIDE_SHARE;
  return { from, age: 0, wide: (random() - 0.5) * (missed ? 3 : 1.6), missed };
}

/** How long a throw `apart` metres long flies (seconds). */
export function flightTime(apart: number): number {
  return FLIGHT + FLIGHT_PER_METRE * apart;
}

/** How long a wide throw's fetch takes (seconds): walking to where it landed, picking it up and walking back. */
export function fetchTime(thr: Throw): number {
  return (2 * Math.hypot(WIDE_PAST, thr.wide)) / FETCH_SPEED + PICK_UP;
}

/** How long the whole throw lasts before the next one leaves (seconds). */
export function throwTime(thr: Throw, apart: number): number {
  return flightTime(apart) + (thr.missed ? fetchTime(thr) : 0) + HOLD;
}

/**
 * Where the frisbee is partway through throw `thr`, between thrower `a` and catcher `b` (the
 * thrower is `a` whichever of the two threw it). Out: x, y (metres above the ground), z; and
 * whether it's in the air (false once it's caught, landed or picked up).
 */
export function discAt(thr: Throw, a: Spot, b: Spot, out: { x: number; y: number; z: number; flying: boolean }): typeof out {
  const dx = b.x - a.x, dz = b.z - a.z, apart = Math.hypot(dx, dz) || 1;
  const ux = dx / apart, uz = dz / apart;
  // The catcher's left, as they face the thrower.
  const lx = uz, lz = -ux;
  const fly = flightTime(apart);
  const k = Math.min(1, thr.age / fly);
  const reach = thr.missed ? apart + WIDE_PAST : apart;
  // It curves out to the side and back in, ending up `wide` off the line.
  const side = thr.wide * k + Math.sin(Math.PI * k) * 0.6 * Math.sign(thr.wide || 1);
  out.x = a.x + ux * reach * k + lx * side;
  out.z = a.z + uz * reach * k + lz * side;
  const land = thr.missed ? 0.03 : HAND_HIGH + 0.2;
  out.y = HAND_HIGH + (land - HAND_HIGH) * k + ARC_HIGH * Math.sin(Math.PI * k);
  out.flying = k < 1;
  return out;
}

/**
 * Where the catcher stands, partway through throw `thr` (metres off their own spot), whether
 * they're walking (0 to 1, for their legs) and how far they bend over (radians). They step across
 * to meet the throw; for a wide one, they walk over to where it landed, pick it up and walk back.
 */
export function catcherAt(thr: Throw, a: Spot, b: Spot): { ox: number; oz: number; walking: number; bend: number; heading: number | null } {
  const dx = b.x - a.x, dz = b.z - a.z, apart = Math.hypot(dx, dz) || 1;
  const ux = dx / apart, uz = dz / apart, lx = uz, lz = -ux;
  const fly = flightTime(apart);
  if (!thr.missed) {
    // A quick sidestep over the flight, held while they catch, then back.
    const k = Math.min(1, thr.age / fly);
    const back = Math.max(0, Math.min(1, (thr.age - fly) / HOLD));
    const step = smooth(Math.min(1, k * 1.6)) * (1 - smooth(back));
    const moving = (k < 0.62 || (back > 0 && back < 1)) ? Math.min(1, Math.abs(thr.wide) / 0.4) : 0;
    return { ox: lx * thr.wide * step, oz: lz * thr.wide * step, walking: moving * 0.6, bend: 0, heading: null };
  }
  // Watching it land, then off to fetch it.
  const t = thr.age - fly;
  const tx = ux * WIDE_PAST + lx * thr.wide, tz = uz * WIDE_PAST + lz * thr.wide;
  const walk = Math.hypot(tx, tz) / FETCH_SPEED;
  if (t < 0) return { ox: 0, oz: 0, walking: 0, bend: 0, heading: null };
  if (t < walk) { const k = t / walk; return { ox: tx * k, oz: tz * k, walking: 1, bend: 0, heading: Math.atan2(tx, tz) }; }
  if (t < walk + PICK_UP) return { ox: tx, oz: tz, walking: 0, bend: 0.9 * Math.sin(Math.PI * (t - walk) / PICK_UP), heading: Math.atan2(tx, tz) };
  const k = Math.min(1, (t - walk - PICK_UP) / walk);
  return { ox: tx * (1 - k), oz: tz * (1 - k), walking: k < 1 ? 1 : 0, bend: 0, heading: k < 1 ? Math.atan2(-tx, -tz) : null };
}

/**
 * How the throwers' arms go (radians forward from hanging down, for the throwing arm): winding
 * back before the throw, flinging forward through it, and the catcher reaching up as it arrives.
 */
export function throwingArm(thr: Throw, apart: number, thrower: boolean): number {
  const fly = flightTime(apart);
  if (thrower) {
    // The follow-through, dropping back down.
    if (thr.age < 0.4) return 1.5 * (1 - thr.age / 0.4);
    return 0;
  }
  // Reaching up to catch it, then winding up to throw it back.
  if (!thr.missed && thr.age > fly - 0.4 && thr.age < fly + 0.25) return 2.2;
  const left = throwTime(thr, apart) - thr.age;
  if (left < WIND_UP) return -0.9 * Math.sin((Math.PI / 2) * (1 - left / WIND_UP));
  return 0;
}

function between(range: readonly [number, number], random: () => number): number {
  return range[0] + random() * (range[1] - range[0]);
}

function smooth(k: number): number {
  return k * k * (3 - 2 * k);
}

function push<T>(map: Map<string, T[]>, key: string, value: T): void {
  const list = map.get(key);
  if (list) list.push(value); else map.set(key, [value]);
}

function cellsAlong(ax: number, az: number, bx: number, bz: number, pad: number): string[] {
  const keys: string[] = [];
  for (let cx = Math.floor((Math.min(ax, bx) - pad) / CELL); cx <= Math.floor((Math.max(ax, bx) + pad) / CELL); cx++) {
    for (let cz = Math.floor((Math.min(az, bz) - pad) / CELL); cz <= Math.floor((Math.max(az, bz) + pad) / CELL); cz++) keys.push(`${cx},${cz}`);
  }
  return keys;
}

function toSegment(x: number, z: number, s: { ax: number; az: number; bx: number; bz: number }): number {
  const dx = s.bx - s.ax, dz = s.bz - s.az, len = dx * dx + dz * dz;
  const t = len ? Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / len)) : 0;
  return Math.hypot(x - s.ax - dx * t, z - s.az - dz * t);
}

function toOutline(x: number, z: number, p: readonly number[]): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) best = Math.min(best, toSegment(x, z, { ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3] }));
  return best;
}

/** Whether (x, z) is inside the outline `p` (x, z pairs). */
export function inside(x: number, z: number, p: readonly number[]): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const zi = p[i + 1], zj = p[j + 1];
    if ((zi > z) !== (zj > z) && x < ((p[j] - p[i]) * (z - zi)) / (zj - zi) + p[i]) hit = !hit;
  }
  return hit;
}

function area(p: readonly number[]): number {
  let s = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1];
  return s / 2;
}
