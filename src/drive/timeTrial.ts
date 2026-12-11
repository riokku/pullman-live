import type { CarKind } from './cars';

/**
 * Timed runs (Chris's pick): one lap of a loop of real streets, through glowing gates in order,
 * against the clock. Each car keeps its own best time for each loop, and each gate shows how far
 * ahead or behind your best you are there. These are the rules; drive mode draws them.
 */

/** A point on a course's line (metres, map coordinates). */
export type Point = readonly [number, number];

/** A gate across the road: its middle, the way through it (a unit vector) and half its width. */
export interface Gate {
  x: number;
  z: number;
  dx: number;
  dz: number;
  half: number;
}

export interface Course {
  /** Its name, for the panel and where its best times are kept. */
  id: string;
  name: string;
  /** Where the car waits for the countdown, facing the way round (heading as the car uses it). */
  start: { x: number; z: number; heading: number };
  /** The gates in order; the last is the finish line. */
  gates: Gate[];
  /** Once round (metres). */
  length: number;
}

/** Gates are this wide (metres): the street and a little either side, so a wide line still counts. */
const GATE_WIDTH = 22;
/** The start line is this far along the loop (metres), and the car waits just past it. */
const START_AT = 20;
const WAIT_PAST = 3;

/** How far along a closed line each corner is (metres from its first point), and its whole length. */
function distances(path: readonly Point[]): { at: number[]; length: number } {
  const at = [0];
  for (let i = 1; i <= path.length; i++) {
    const [x0, z0] = path[i - 1], [x1, z1] = path[i % path.length];
    at.push(at[i - 1] + Math.hypot(x1 - x0, z1 - z0));
  }
  return { at, length: at[path.length] };
}

/** The point `d` metres along a closed line, and the way it runs there (a unit vector). */
export function along(path: readonly Point[], d: number): { x: number; z: number; dx: number; dz: number } {
  const { at, length } = distances(path);
  const t = ((d % length) + length) % length;
  let i = 0;
  while (at[i + 1] < t) i++;
  const [x0, z0] = path[i], [x1, z1] = path[(i + 1) % path.length];
  const span = at[i + 1] - at[i];
  const f = span > 0 ? (t - at[i]) / span : 0;
  return { x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, dx: (x1 - x0) / span, dz: (z1 - z0) / span };
}

/**
 * A gate `d` metres along the line, square to the way the street runs there (averaged over a few
 * metres either side, so a gate on a bend faces along the bend).
 */
function gateAt(path: readonly Point[], d: number): Gate {
  const here = along(path, d), back = along(path, d - 8), on = along(path, d + 8);
  const dx = on.x - back.x, dz = on.z - back.z, n = Math.hypot(dx, dz);
  return { x: here.x, z: here.z, dx: dx / n, dz: dz / n, half: GATE_WIDTH / 2 };
}

/**
 * A course round a closed line of streets: a start line a little way in, then `gates` gates
 * spread evenly round, the last back at the start line (the finish).
 */
export function courseFrom(id: string, name: string, path: readonly Point[], gates: number): Course {
  const { length } = distances(path);
  const list: Gate[] = [];
  for (let i = 1; i <= gates; i++) list.push(gateAt(path, START_AT + (length * i) / gates));
  const wait = along(path, START_AT + WAIT_PAST);
  const line = gateAt(path, START_AT);
  return {
    id, name, gates: list, length,
    start: { x: wait.x, z: wait.z, heading: Math.atan2(line.dx, line.dz) },
  };
}

/**
 * Did the car, moving from (x0, z0) to (x1, z1), go through `gate` the right way? Through its
 * line, within its width, going forwards: backing through, or round the end, doesn't count.
 */
export function crosses(gate: Gate, x0: number, z0: number, x1: number, z1: number): boolean {
  const before = (x0 - gate.x) * gate.dx + (z0 - gate.z) * gate.dz;
  const after = (x1 - gate.x) * gate.dx + (z1 - gate.z) * gate.dz;
  if (!(before < 0 && after >= 0)) return false;
  const f = before / (before - after);
  const x = x0 + (x1 - x0) * f - gate.x, z = z0 + (z1 - z0) * f - gate.z;
  // How far along the line (square to the way through) it crossed.
  return Math.abs(x * gate.dz - z * gate.dx) <= gate.half;
}

/**
 * The downtown loop (Chris's pick): east along Main Street from Grand Avenue, right down Pine
 * Street, right along McKenzie Street, right up High Street, left along Paradise Street, and
 * right up Grand Avenue back to Main. Six corners, flat, about 830 m: the streets' own lines
 * from OpenStreetMap, as the map draws them.
 */
export const DOWNTOWN_PATH: readonly Point[] = [
  [-370, 141], [-357, 142], [-306, 145], [-282, 146], [-229, 150], [-222, 152], [-214, 152], [-150, 157], [-143, 157],
  [-144, 165], [-147, 209], [-148, 227], [-149, 247], [-151, 280], [-154, 313], [-154, 318],
  [-162, 318], [-226, 314], [-240, 312], [-288, 304], [-309, 302], [-328, 303], [-361, 305],
  [-358, 248], [-357, 228], [-356, 222],
  [-364, 221], [-397, 220], [-409, 218], [-418, 211],
  [-399, 186], [-376, 150],
];

export const DOWNTOWN = courseFrom('downtown', 'Downtown loop', DOWNTOWN_PATH, 8);

/** Seconds of 3-2-1 before the off. */
export const COUNTDOWN = 3;

export type TrialEvent =
  | { kind: 'count'; left: number }
  | { kind: 'go' }
  | { kind: 'gate'; index: number; time: number }
  | { kind: 'finish'; time: number };

/** One timed run: the countdown, then the clock running from gate to gate, then the finish. */
export class TimeTrial {
  /** Seconds left of the countdown (0 once you're off). */
  countdown = COUNTDOWN;
  /** Seconds since the off. */
  time = 0;
  /** The gate to drive through next (the finish is the last). */
  next = 0;
  /** The time at each gate passed so far. */
  readonly splits: number[] = [];
  finished = false;

  constructor(readonly course: Course) {}

  get running(): boolean {
    return this.countdown === 0 && !this.finished;
  }

  /** The gate to head for, or none once finished. */
  get target(): Gate | null {
    return this.finished ? null : this.course.gates[this.next];
  }

  /** Moves the clock on `dt` seconds, with the car having moved from (x0, z0) to (x1, z1). */
  update(dt: number, x0: number, z0: number, x1: number, z1: number): TrialEvent | null {
    if (this.finished) return null;
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown);
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown === 0) return { kind: 'go' };
      const left = Math.ceil(this.countdown);
      return left < before ? { kind: 'count', left } : null;
    }
    this.time += dt;
    const gate = this.course.gates[this.next];
    if (!crosses(gate, x0, z0, x1, z1)) return null;
    // The moment it crossed, within this frame, rather than the end of the frame.
    const before = (x0 - gate.x) * gate.dx + (z0 - gate.z) * gate.dz;
    const after = (x1 - gate.x) * gate.dx + (z1 - gate.z) * gate.dz;
    const time = this.time - dt * (after / (after - before || 1));
    this.splits.push(time);
    const index = this.next++;
    if (this.next < this.course.gates.length) return { kind: 'gate', index, time };
    this.finished = true;
    this.time = time;
    return { kind: 'finish', time };
  }
}

/** A run's time at each gate, the last being the finish. */
export interface Lap {
  splits: number[];
}

/** Reads a saved best lap, ignoring anything that doesn't look like one for a course of `gates` gates. */
export function readLap(text: string | null, gates: number): Lap | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null) return null;
    const { splits } = value as Record<string, unknown>;
    if (!Array.isArray(splits) || splits.length !== gates) return null;
    if (!splits.every((s, i) => typeof s === 'number' && s > 0 && (i === 0 || s > (splits[i - 1] as number)))) return null;
    return { splits: splits as number[] };
  } catch {
    return null;
  }
}

/** Where a car's best lap of a course is kept (in this browser only, never sent anywhere). */
export function lapKeyFor(course: Course, kind: CarKind): string {
  return `pullman-live:drive-trial:${course.id}:${kind}`;
}

/** Each car's best lap of a course, kept in this browser. */
export class BestLap {
  private saved: Lap | null;
  private readonly key: string;

  constructor(
    private readonly course: Course,
    kind: CarKind,
    private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage(),
  ) {
    this.key = lapKeyFor(course, kind);
    this.saved = readLap(this.read(), course.gates.length);
  }

  get best(): Lap | null {
    return this.saved;
  }

  /** The best lap's time (seconds), if there is one. */
  get time(): number | null {
    return this.saved ? this.saved.splits[this.saved.splits.length - 1] : null;
  }

  /** How far ahead (-) or behind (+) the best lap you are at gate `index`, at `time`; none without a best. */
  gap(index: number, time: number): number | null {
    return this.saved ? time - this.saved.splits[index] : null;
  }

  /** Keeps a finished lap if it's the quickest yet; says whether it was. */
  record(splits: readonly number[]): boolean {
    if (splits.length !== this.course.gates.length) return false;
    const time = splits[splits.length - 1];
    if (this.time !== null && time >= this.time) return false;
    this.saved = { splits: [...splits] };
    try {
      this.storage?.setItem(this.key, JSON.stringify(this.saved));
    } catch {
      // Private browsing or full storage: the best lasts until the page closes.
    }
    return true;
  }

  private read(): string | null {
    try {
      return this.storage?.getItem(this.key) ?? null;
    } catch {
      return null;
    }
  }
}

function browserStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** A lap time as minutes, seconds and tenths: 0:52.3. */
export function lapWords(seconds: number): string {
  const tenths = Math.floor(seconds * 10);
  const m = Math.floor(tenths / 600), s = Math.floor((tenths % 600) / 10), t = tenths % 10;
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

/** How far ahead or behind your best: −1.2 s (ahead, green) or +0.8 s (behind). */
export function gapWords(gap: number): string {
  const tenths = Math.round(Math.abs(gap) * 10) / 10;
  return `${gap < 0 ? '−' : '+'}${tenths.toFixed(1)} s`;
}
