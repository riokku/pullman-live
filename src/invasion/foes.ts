import { PALOUSE } from './boss';

/** Who comes over the bales in the waves, and Old Palouse, the boss, who comes last (see docs/combat-plan.md). */
export type CrowdKind = 'roly' | 'snap' | 'drift';
export type FoeKind = CrowdKind | 'palouse';
export const CROWD: readonly CrowdKind[] = ['roly', 'snap', 'drift'];

/** Roly, a runaway lentil. `windup` is the warning before it rolls at you: it stops following you at `locks`. */
export const ROLY = { hearts: 3, r: 0.55, walk: 2.5, windup: 0.85, locks: 0.55, from: 0, near: 6.5, roll: 11.5, rollFor: 0.85, dizzy: 0.95, bonked: 1.7 } as const;
/** How far a roll goes: as long as its mark on the street. */
export const ROLL_LENGTH = ROLY.roll * ROLY.rollFor;
/** Snap, a pea pod. It keeps its distance and spits `peas` at you, `apart` seconds between them, each a little to one side of the last. */
export const SNAP = { hearts: 2, r: 0.5, walk: 2.3, windup: 0.9, locks: 0.62, from: 3.2, near: 11.5, peas: 3, apart: 0.15, fan: 0.13, spit: 0.45 } as const;
/** A Snap climbs up on something within `within` metres to spit from there, `every` seconds apart at least, `hop` seconds going up, and never `close` to you. It tumbles down `dizzy` for a while if that goes from under it. */
export const CLIMB = { within: 6, every: 4, hop: 0.5, close: 3.5, far: 11, dizzy: 1.8 } as const;
/** On ground at least this steep (metres down for each along) Rolys go round uphill of you before they charge: within `behind` of straight up from you (radians), or once they've tried for `patience` seconds. */
export const UPHILL = { steep: 0.09, behind: 0.8, patience: 3.5, hurry: 1.35 } as const;
/** A pea in the air: `home` is how fast it goes once you've batted it back. */
export const PEA = { speed: 10, home: 19, reach: 13, r: 0.24, damage: 2 } as const;
/** Drift, a thistle. It hangs `floats` metres up, out of the ladle's reach, then dives where you stood at `locks`, lands with a bump `bump` metres wide, and is stuck by the nose. */
export const DRIFT = { hearts: 2, r: 0.5, walk: 2.6, windup: 0.7, locks: 0.45, from: 0, near: 6, floats: 2.2, dive: 0.36, bump: 1.2, stuck: 1.4 } as const;
export const FOES = { roly: ROLY, snap: SNAP, drift: DRIFT, palouse: PALOUSE } as const;
/** How much further out than a Roly's its edge is (metres). */
export const stout = (kind: FoeKind) => Math.max(0, FOES[kind].r - ROLY.r);

export type FoeAct = 'arrive' | 'walk' | 'climb' | 'windup' | 'roll' | 'spit' | 'dive' | 'stuck' | 'dizzy' | 'stagger' | 'skid' | 'whirled' | 'flung'
  // Only Old Palouse's (see boss.ts).
  | 'roar' | 'stomp' | 'flop' | 'sneeze' | 'beaten';
export interface Foe {
  id: number; kind: FoeKind; x: number; z: number; y: number; vx: number; vz: number; vy: number;
  heading: number; hearts: number; act: FoeAct; t: number;
  /** How long this act lasts, where it isn't always the same. */
  lasts: number;
  /** Which way it circles you, and how far off it likes to keep. */
  side: number; keeps: number;
  /** How far it has rolled, for turning it, or how many peas it has spat. */
  rolled: number;
  /** Tied up in sweet peas, while it staggers. */
  tangled: boolean;
  /** Which swing hit it last, so each hits once. */
  hitBy: number;
  /** Where it's jumping or diving from and to. */
  from: { x: number; z: number }; to: { x: number; z: number };
  /** How fast it's about to roll, for the slope it's on: 1 on the flat, more downhill. */
  pace?: number;
  /** How high up it's diving to, for someone standing on something, or climbing to (metres). */
  onto?: number;
  /** Which pile it's up on, or climbing. */
  perch?: number;
  /** How long before it may climb again (seconds). */
  rests?: number;
}
/** A pea on its way: `back` once you've batted it. */
export interface Pea { x: number; z: number; vx: number; vz: number; gone: number; back: boolean; /** How high it is (metres; `PEA_HIGH` unless it says), and how much it climbs for each metre it goes. */ y?: number; climb?: number }
/** How high a pea leaves the mouth (metres). */
export const PEA_HIGH = 0.85;

/** How many of each come in a wave, how many are out at once, and how many may be about to attack together. The first of a new kind comes first, to be met. */
export interface Wave { roly: number; snap: number; drift: number; most: number; attackers: number }
/** Main Street's. The last is everyone at once. */
export const WAVES: readonly Wave[] = [
  { roly: 6, snap: 0, drift: 0, most: 5, attackers: 2 },
  { roly: 8, snap: 5, drift: 0, most: 8, attackers: 3 },
  { roly: 10, snap: 5, drift: 6, most: 12, attackers: 4 },
  { roly: 13, snap: 7, drift: 8, most: 14, attackers: 5 },
];
/** The pause between one starting to attack and the next, as a share of the first wave's: they press harder as it goes on. */
export const PRESSING = [1, 0.85, 0.7, 0.55] as const;
/** On phones, no more than this many out at once. */
export const MOST_ON_PHONES = 9;
export const inWave = (w: Wave) => w.roly + w.snap + w.drift;

/** The order a wave comes in: new faces first, then all mixed up. */
export function lineUp(wave: number, random: () => number, waves: readonly Wave[] = WAVES): CrowdKind[] {
  const w = waves[wave], before = waves.slice(0, wave), line: CrowdKind[] = [], first: CrowdKind[] = [];
  for (const kind of CROWD) for (let i = 0; i < w[kind]; i++) (i === 0 && kind !== 'roly' && !before.some((b) => b[kind]) ? first : line).push(kind);
  for (let i = line.length - 1; i > 0; i--) { const k = Math.floor(random() * (i + 1)); [line[i], line[k]] = [line[k], line[i]]; }
  return [...first, ...line];
}
