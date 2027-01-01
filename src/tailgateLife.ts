import type { ParkingSpace } from './parkedCars';

/**
 * What goes on at the tailgates on game day: who's there and what each is doing, how they hold
 * themselves as they do it, and where there's room for catch and cornhole. Only rules, no drawing
 * (that's in tailgatePicture.ts). Angles in radians, time in seconds, distances in metres.
 */
export type Doing = 'drink' | 'eat' | 'cook' | 'sit' | 'dance' | 'cheer' | 'toss' | 'toast' | 'high five' | 'selfie' | 'pose';
export type Kind = 'grill' | 'chairs' | 'party';
export type Held = 'cup' | 'hot dog' | 'spatula' | 'foam finger' | 'phone' | null;

/** Someone at a tailgate: where they are under or by the canopy (x to its left, z towards the front of the space) and which way they face there. */
export interface Tailgater { doing: Doing; x: number; z: number; face: number }

const ROUND_THE_TABLE: readonly Tailgater[] = [
  { doing: 'drink', x: -0.95, z: -0.05, face: 0.85 },
  { doing: 'eat', x: 0.95, z: 0.1, face: -1.05 },
  { doing: 'drink', x: 0.05, z: 1.5, face: Math.PI },
];
/** What each kind of tailgate adds, out at the end by the lane. */
const BY_THE_LANE: Record<Kind, readonly Tailgater[]> = {
  grill: [{ doing: 'cook', x: 0.35, z: -2.75, face: 0 }, { doing: 'cheer', x: -0.85, z: -1.9, face: 2.4 }],
  chairs: [{ doing: 'sit', x: -0.65, z: -1.85, face: Math.PI - 0.35 }, { doing: 'sit', x: 0.65, z: -1.85, face: Math.PI + 0.35 }],
  party: [{ doing: 'dance', x: -0.35, z: -2.3, face: 0.5 }, { doing: 'dance', x: 0.75, z: -2.15, face: -0.7 }, { doing: 'cheer', x: 0.2, z: -1.25, face: Math.PI }],
};
/** Where the grill, and the party's speaker, stand. */
export const GRILL = { x: 0.35, z: -2.1 }, SPEAKER = { x: -1.1, z: -1.4 };

export const KINDS: readonly Kind[] = ['grill', 'party', 'chairs'];

/** Who's at a tailgate: those by the lane, and two or three of those round the table. */
export function tailgaters(kind: Kind, random: () => number): Tailgater[] {
  const missing = random() < 0.6 ? -1 : Math.floor(random() * ROUND_THE_TABLE.length);
  return [...BY_THE_LANE[kind], ...ROUND_THE_TABLE.filter((_, i) => i !== missing)];
}

/** Friends facing each other stand this far apart: an arm's reach each. */
export const FACING = 0.98;
/** Two friends out by the lane. Those facing stand a little aside, so their right hands meet. */
const PAIRS: readonly (readonly [Tailgater, Tailgater])[] = [
  facing('toast'), facing('high five'),
  [{ doing: 'selfie', x: -0.23, z: -3.6, face: Math.PI }, { doing: 'pose', x: -0.68, z: -3.56, face: Math.PI + 0.2 }],
];
function facing(doing: Doing): [Tailgater, Tailgater] {
  return [{ doing, x: -FACING / 2, z: -3.87, face: Math.PI / 2 }, { doing, x: FACING / 2, z: -3.53, face: -Math.PI / 2 }];
}

/** The pair of friends at the `i`th tailgate, so that each kind of tailgate gets each kind of pair in turn. */
export function friends(i: number): readonly [Tailgater, Tailgater] { return PAIRS[(i + Math.floor(i / 3)) % PAIRS.length]; }

/** A cheer across the lots: one tailgate throws up its fists (GO!) and the next answers (COUGS!). This often, this many times, each taking this long. */
const CHANT_EVERY = 26, CHANTS = 5, CHANT_BEAT = 0.9;
/** How far up the fists are (0 to 1) at tailgates on this `side` (0 shouts first, 1 answers). */
export function chant(t: number, side: number): number {
  const beat = (t % CHANT_EVERY) / CHANT_BEAT;
  if (beat >= CHANTS * 2 || Math.floor(beat) % 2 !== side) return 0;
  return Math.sin((beat % 1) * Math.PI);
}

export function heldBy(doing: Doing): Held {
  return ({ drink: 'cup', sit: 'cup', eat: 'hot dog', cook: 'spatula', cheer: 'foam finger', dance: null, toss: null, toast: 'cup', 'high five': null, selfie: 'phone', pose: null } as const)[doing];
}

/** How someone holds themselves: each arm up from the shoulder, each elbow's bend, how far they've sat, lean back, turn and hop, and what's in their hand tipped. */
export interface Bearing { left: number; right: number; leftElbow: number; rightElbow: number; sit: number; lean: number; turn: number; up: number; tip: number }

/** One sip or bite in every spell this long. */
const SIP_EVERY = 6.5, SIP_FOR = 1.9;

/** How far a drink (or a bite) is up to their mouth, 0 to 1. `who` sets each person's own time. */
export function sipping(t: number, who: number): number {
  const every = SIP_EVERY + (who % 5) * 0.8, into = (t + who * 2.7) % every;
  if (into > SIP_FOR) return 0;
  return ease(Math.min(1, into / 0.55)) * ease(Math.min(1, (SIP_FOR - into) / 0.55));
}

/** How someone doing this holds themselves at time `t`. */
/** (Two friends doing something together share one `who`, so they keep time.) */
export function bearing(doing: Doing, t: number, who: number): Bearing {
  const sway = Math.sin(t * 0.8 + who * 1.9);
  const b: Bearing = { left: 0.1 + 0.05 * sway, right: 0.15, leftElbow: 0.25, rightElbow: 1.3, sit: 0, lean: 0, turn: 0.1 * sway, up: 0, tip: 0 };
  if (doing === 'drink' || doing === 'eat' || doing === 'sit') {
    const sip = sipping(t, who);
    b.right += 0.75 * sip;
    b.rightElbow += 0.8 * sip;
    if (doing === 'eat') { b.left = 0.35; b.leftElbow = 1.1; } else { b.tip = 0.9 * sip; b.lean = -0.1 * sip; }
    // The other hand joins in the talk.
    if (doing === 'drink') { const talk = (1 - sip) * Math.max(0, Math.sin(t * 0.5 + who * 2.1)); b.left += talk * (0.5 + 0.2 * Math.sin(t * 5)); b.leftElbow += talk * 0.8; }
    if (doing === 'sit') { b.sit = 1; b.left = 0.5; b.leftElbow = 0.7; b.turn *= 0.4; }
  } else if (doing === 'cook') {
    // Mostly watching the grill, and a quick flip every few seconds.
    const into = (t + who) % 3.4, flip = into < 0.7 ? Math.sin((into / 0.7) * Math.PI) : 0;
    Object.assign(b, { right: 0.75 + 0.35 * flip, rightElbow: 0.75 + 0.5 * flip, tip: -0.8 * flip, left: 0.3, leftElbow: 1.2, turn: 0 });
  } else if (doing === 'dance') {
    const beat = t * 6.2 + who;
    Object.assign(b, { left: 1.7 + 0.7 * Math.sin(beat), right: 1.7 - 0.7 * Math.sin(beat), leftElbow: 0.9, rightElbow: 0.9, up: 0.09 * Math.abs(Math.sin(beat)), turn: 0.45 * Math.sin(beat / 2) });
  } else if (doing === 'toast') {
    // Cups together, then both drink to it.
    const into = (t + who * 1.7) % 8, up = rise(into, 0, 1.5), sip = rise(into, 1.7, 3.5);
    b.right += 0.95 * up + 0.75 * sip; b.rightElbow += 0.8 * sip - 0.25 * up;
    b.tip = 0.9 * sip; b.lean = -0.1 * sip; b.turn *= 1 - Math.max(up, sip);
    const talk = into > 3.8 ? Math.max(0, Math.sin(((into - 3.8) / 4.2) * Math.PI)) : 0;
    b.left += talk * (0.6 + 0.2 * Math.sin(t * 5)); b.leftElbow += talk * 0.8;
  } else if (doing === 'high five') {
    // Back a little, up and together, and a happy hop after.
    const into = (t + who * 1.3) % 6, up = rise(into, 0.2, 1.2), after = rise(into, 1.2, 2.6);
    Object.assign(b, { right: 0.15 + 1.85 * up + 2.3 * after, rightElbow: 0.6 * (1 - Math.max(up, after)), left: 0.1 + 2.3 * after, leftElbow: 0.3, up: 0.1 * after * Math.abs(Math.sin(into * 6)) });
    b.turn *= 1 - up;
  } else if (doing === 'selfie') {
    Object.assign(b, { right: 1.75 + 0.06 * Math.sin(t * 1.3), rightElbow: 0.1, left: 0.15, leftElbow: 0.4, turn: -0.12, lean: -0.05 });
  } else if (doing === 'pose') {
    // A new pose for each picture: waving both arms, or one fist up.
    const both = Math.floor((t + who) / 3.5) % 2, k = ease(Math.min(1, ((t + who) % 3.5) / 0.5));
    const left = both ? k : 1 - k;
    Object.assign(b, { right: 0.2, rightElbow: 0.3, left: 0.3 + 2.3 * left, leftElbow: 0.4, lean: -0.06, up: 0.05 * left * Math.abs(Math.sin(t * 6)) });
  } else if (doing === 'cheer') {
    const loud = 0.5 + 0.5 * Math.sin(t * 0.45 + who);
    Object.assign(b, { right: 2.75 + 0.25 * Math.sin(t * 7 + who) * loud, rightElbow: 0.15, left: 2.4 * ease(loud), leftElbow: 0.6, up: 0.12 * loud * Math.abs(Math.sin(t * 7 + who)), lean: -0.05 });
  }
  return b;
}

/** Cornhole: the boards this far either side of the middle, one toss each in turn. */
export const BOARDS_APART = 4;
const TOSS_EVERY = 3.6, SWING = 0.8, BAG_FLIES = 0.95;

/** The game of cornhole at time `t`: whose toss it is (0 or 1), their arm, and how far the bag is along its way (null when it isn't in the air). */
export function cornhole(t: number): { from: 0 | 1; arm: number; flight: number | null } {
  const from = (Math.floor(t / TOSS_EVERY) % 2) as 0 | 1, into = t % TOSS_EVERY;
  // Back, then forward and up as it leaves.
  const arm = into < SWING * 0.6 ? -0.8 * ease(into / (SWING * 0.6)) : into < SWING ? -0.8 + 2.3 * ease((into - SWING * 0.6) / (SWING * 0.4)) : Math.max(0, 1.5 - (into - SWING) * 1.4);
  const flight = into >= SWING && into < SWING + BAG_FLIES ? (into - SWING) / BAG_FLIES : null;
  return { from, arm, flight };
}

/** A stretch of open ground for a game: its middle, and which way it runs. */
export interface Stretch { x: number; z: number; across: number }

/** Games need this much open ground either way along, and keep this far from each other. */
export const ROOM = 6.5, GAMES_APART = 17;

/** Where there's room for games: along the lane behind a tailgate, or on what's in front of it, wherever `open` says the ground is clear. */
export function gameStretches(tailgates: readonly ParkingSpace[], open: (x: number, z: number) => boolean, most: number): Stretch[] {
  const found: Stretch[] = [];
  for (const s of tailgates) {
    if (found.length >= most) break;
    for (const out of [-(s.length / 2 + 3.4), s.length / 2 + 3.4]) {
      const x = s.x + s.inX * out, z = s.z + s.inZ * out;
      if (found.some((f) => Math.hypot(f.x - x, f.z - z) < GAMES_APART)) continue;
      let clear = true;
      for (let d = -ROOM; clear && d <= ROOM; d += 1) clear = open(x + s.inZ * d, z - s.inX * d);
      if (clear) { found.push({ x, z, across: Math.atan2(s.inZ, -s.inX) }); break; }
    }
  }
  return found;
}

/** A hand's place on someone (metres from their feet) with that arm up and elbow bent: `rest` is where it hangs, `shoulder` its shoulder. */
export function handAt(rest: readonly [number, number, number], shoulder: readonly [number, number, number], arm: number, elbow: number): [number, number, number] {
  const [y1, z1] = turned(rest[1], rest[2], shoulder[1] * (1 - ELBOW), shoulder[2], -elbow);
  const [y2, z2] = turned(y1, z1, shoulder[1], shoulder[2], -arm);
  return [rest[0], y2, z2];
}
/** The elbow is this far below the shoulder, as a share of the shoulder's height. */
export const ELBOW = 0.24;

function turned(y: number, z: number, py: number, pz: number, a: number): [number, number] {
  const c = Math.cos(a), s = Math.sin(a);
  return [py + (y - py) * c - (z - pz) * s, pz + (y - py) * s + (z - pz) * c];
}

/** Up from 0 to 1 and back between two times, with a hold between. */
function rise(t: number, from: number, to: number): number {
  return t <= from || t >= to ? 0 : ease(Math.min(1, (t - from) / 0.4, (to - t) / 0.4));
}

function ease(k: number): number { return k * k * (3 - 2 * k); }
