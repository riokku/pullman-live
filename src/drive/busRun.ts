import type { TransitData } from '../data';
import { closest, type ShapeLine } from '../transit/track';

/**
 * Driving a bus: one trip of a real Pullman Transit route, stop by stop, in the timetable's order.
 * Pull up at each stop and wait while people get on and off. Each stop pays up to ten points: five
 * for being on time and five for a smooth ride there. These are the rules; drive mode draws them.
 * The streets, stops and timetable are real; the passengers are made up.
 */

/** The route you drive (Chris's pick was to start with one): the shortest whole loop in town. */
export const BUS_ROUTE = 'Campus Route';
/** The timetable's clock runs this many times faster than real time, so a 17-minute trip takes about 8½. */
export const CLOCK_SPEED = 2;
/** The feed's stops are at the kerb. The middle of the bus pulls up this far out from there (metres), and people wait this far back. */
const OUT_FROM_KERB = 1.6;
const BACK_FROM_KERB = 1.1;
/** The bus faces the way the route has run for this far before the stop (metres): right at the stop, the line jogs out to the kerb. */
const APPROACH = 20;
/** This close to the route's line (metres) counts as road for the bus, pull-ins and all. */
const OWN_ROAD = 6;
/** Keep this close to the line (metres) and no pole or sign is in the way: the feed's line runs right past a few. */
export const CLEAR_WAY = 1.5;
/** You're at the stop within this far of where the bus pulls up (metres)... */
export const STOP_REACH = 10;
/** ...once slower than this (m/s)... */
const PULLED_UP = 0.6;
/** ...and facing along the route, give or take this much (radians). */
const FACING = 1;
/** Drive this far past a stop (metres) without pulling up and you've missed it. */
export const MISSED_AFTER = 35;
/** The bus is on its route within this far of the line (metres). */
const ON_ROUTE = 25;
/** The arrow points this far ahead along the route (metres), so it leads you round the corners. */
const LEADS_BY = 45;
/** The doors stay open this long (seconds), plus this much for each person on or off. */
const DOORS = 1.5;
const DOORS_EACH = 0.4;
/** Points for a stop: on time, and a smooth ride there. */
export const ON_TIME_POINTS = 5;
export const SMOOTH_POINTS = 5;
/** Up to this late (seconds on the timetable's clock) is on time; up to this late still pays a little. */
const ON_TIME = 60;
const A_BIT_LATE = 180;
/** Slowing harder than this (m/s per second), cornering harder than this, or a knock this hard (0 to 1) jolts the passengers... */
const HARD_BRAKING = 5.5;
const HARD_CORNER = 4.2;
const HARD_KNOCK = 0.1;
/** ...if a corner leans them for this long (seconds: a quick nudge of the wheel is fine)... */
const LEANS_FOR = 0.25;
/** ...at most once in this long (seconds), so one bad corner is one jolt. */
const JOLT_EVERY = 1.5;

export interface RunStop {
  name: string;
  /** Where the bus pulls up. */
  x: number;
  z: number;
  /** The middle of the people waiting: behind the stop's sign, on the bus's door side. */
  waitX: number;
  waitZ: number;
  /** The way the route runs here (heading, as the car uses it). */
  heading: number;
  /** Metres along the route. */
  at: number;
  /** When the bus is due (seconds after midnight). */
  due: number;
}

export interface BusRoute {
  id: string;
  name: string;
  colour: string;
  line: ShapeLine;
  /** The first is where you set off; the last is the end of the trip. */
  stops: RunStop[];
}

/** The point `d` metres along a line, and the heading of the line there. */
export function pointOn({ p, d }: ShapeLine, distance: number): { x: number; z: number; heading: number } {
  const t = Math.min(d[d.length - 1], Math.max(0, distance));
  let i = 0;
  while (i < d.length - 2 && (d[i + 1] < t || d[i + 1] === d[i])) i++;
  const span = d[i + 1] - d[i];
  const f = span > 0 ? (t - d[i]) / span : 0;
  const x0 = p[i * 2], z0 = p[i * 2 + 1], dx = p[i * 2 + 2] - x0, dz = p[i * 2 + 3] - z0;
  return { x: x0 + dx * f, z: z0 + dz * f, heading: Math.atan2(dx, dz) };
}

/**
 * The first trip of the day on the route called `name`, or null if the timetable hasn't got it.
 * The timetable gives whole minutes, too coarse for stops a few hundred metres apart, so the time
 * between the trip's real start and end is shared out by distance.
 */
export function busRouteFrom(transit: Pick<TransitData, 'routes' | 'shapes' | 'stops' | 'trips'>, name = BUS_ROUTE): BusRoute | null {
  const route = transit.routes.find((r) => r.name === name);
  if (!route) return null;
  const usable = transit.trips.filter((t) => t.route === route.id && t.times.length > 1 && transit.shapes[t.shape]
    && t.times.every(([, , at], i) => at >= 0 && (i === 0 || at > t.times[i - 1][2])));
  if (usable.length === 0) return null;
  const { times, shape } = usable.reduce((a, b) => (b.times[0][1] < a.times[0][1] ? b : a));
  const line = transit.shapes[shape];
  const [, start, from] = times[0], [, end, to] = times[times.length - 1];
  return {
    id: route.id, name: route.name, colour: route.color, line,
    stops: times.map(([stop, , at]) => {
      const { name: called, x, z } = transit.stops[stop];
      // The first stop has no approach: it faces the way it sets off.
      const a = pointOn(line, at > APPROACH ? at - APPROACH : at), b = pointOn(line, at > APPROACH ? at : at + APPROACH);
      const heading = Math.atan2(b.x - a.x, b.z - a.z);
      // To the right of the way it's heading.
      const rx = -Math.cos(heading), rz = Math.sin(heading);
      return {
        name: called, x: x - rx * OUT_FROM_KERB, z: z - rz * OUT_FROM_KERB,
        waitX: x + rx * BACK_FROM_KERB, waitZ: z + rz * BACK_FROM_KERB,
        heading, at, due: start + ((end - start) * (at - from)) / (to - from),
      };
    }),
  };
}

/** Whether (x, z) is on the route's own way (`within` metres of its line): some of its pull-ins and campus lanes aren't mapped as streets. */
export function onBusRoute(route: BusRoute, x: number, z: number, within = OWN_ROAD): boolean {
  return (closest(route.line, x, z, -Infinity, Infinity)?.offset ?? Infinity) < within;
}

/** What the bus is doing this frame. */
export interface BusMoves {
  x: number;
  z: number;
  heading: number;
  speed: number;
  /** Slowing (m/s per second), and the pull of the corner it's in (m/s²). */
  slowing: number;
  cornering: number;
  /** The hardest knock this frame (0 to 1). */
  knock: number;
}

export type RunEvent =
  | { kind: 'jolt'; why: 'braking' | 'corner' | 'knock' }
  | { kind: 'arrived'; stop: RunStop; on: number; off: number; late: number; points: number }
  | { kind: 'missed'; stop: RunStop }
  | { kind: 'doors-closed' }
  | { kind: 'finished'; stop: RunStop; late: number; points: number; score: number };

/** Points for reaching a stop `late` seconds after it was due (less than 0: early). */
export function timePoints(late: number): number {
  return late <= ON_TIME ? ON_TIME_POINTS : late <= A_BIT_LATE ? 3 : 1;
}

/** One trip at the wheel, from waiting at the first stop to the last. */
export class BusRun {
  /** The bus waits at the first stop, and the clock with it, until you pull away. */
  started = false;
  finished = false;
  /** The timetable's clock (seconds after midnight). */
  clock: number;
  /** The stop you're driving to. */
  next = 1;
  /** Seconds until the doors close (0 while driving). */
  doors = 0;
  aboard: number;
  /** How many wait at each stop. */
  readonly waiting: number[];
  score = 0;
  /** Jolts since the last stop. */
  jolts = 0;
  /** How far along the route the bus is (metres). */
  progress: number;
  private joltAfter = 0;
  /** How long the bus has been cornering hard (seconds). */
  private leaning = 0;
  private time = 0;

  constructor(readonly route: BusRoute, private readonly random: () => number) {
    this.clock = route.stops[0].due;
    this.progress = route.stops[0].at;
    this.waiting = route.stops.map((_, i) => (i === route.stops.length - 1 ? 0 : 1 + Math.floor(random() * 4)));
    this.aboard = this.waiting[0];
  }

  /** The most points there are to win. */
  get most(): number {
    return (this.route.stops.length - 1) * (ON_TIME_POINTS + SMOOTH_POINTS);
  }

  /** The stop to pull up at next, or none once the trip's over. */
  get target(): RunStop | null {
    return this.finished ? null : this.route.stops[this.next];
  }

  /** Metres along the route to the next stop. */
  get toGo(): number {
    return this.target ? Math.max(0, this.target.at - this.progress) : 0;
  }

  /** The bus can't move while its doors are open. */
  get held(): boolean {
    return this.doors > 0;
  }

  /** Where the arrow points: a little way ahead along the route, or the stop once it's close. */
  get lead(): { x: number; z: number } | null {
    const stop = this.target;
    if (!stop) return null;
    return this.toGo <= LEADS_BY ? stop : pointOn(this.route.line, this.progress + LEADS_BY);
  }

  /** You've pulled away from the first stop: the clock starts. */
  start(): void {
    this.started = true;
  }

  update(dt: number, bus: BusMoves): RunEvent | null {
    if (!this.started || this.finished) return null;
    this.time += dt;
    this.clock += dt * CLOCK_SPEED;
    if (this.doors > 0) {
      this.doors = Math.max(0, this.doors - dt);
      return this.doors === 0 ? { kind: 'doors-closed' } : null;
    }
    this.follow(bus);
    const stop = this.route.stops[this.next];
    if (this.atStop(stop, bus)) return this.arrive(stop);
    if (this.progress > stop.at + MISSED_AFTER && this.next < this.route.stops.length - 1) {
      this.next++;
      this.jolts = 0;
      return { kind: 'missed', stop };
    }
    this.leaning = bus.cornering > HARD_CORNER ? this.leaning + dt : 0;
    return this.jolted(bus);
  }

  /**
   * Finds the bus along its line. The route passes some streets twice, so it looks near where the
   * bus was, then (if it left the route and came back) on as far as just past the next stop.
   */
  private follow(bus: BusMoves): void {
    const past = this.route.stops[this.next].at + MISSED_AFTER + 10;
    const near = closest(this.route.line, bus.x, bus.z, this.progress - 60, Math.min(past, this.progress + 60));
    const found = near && near.offset < ON_ROUTE ? near : closest(this.route.line, bus.x, bus.z, this.progress - 60, past);
    if (found && found.offset < ON_ROUTE) this.progress = Math.min(found.distance, past);
  }

  private atStop(stop: RunStop, bus: BusMoves): boolean {
    if (Math.abs(bus.speed) > PULLED_UP || Math.hypot(stop.x - bus.x, stop.z - bus.z) > STOP_REACH) return false;
    return Math.cos(bus.heading - stop.heading) > Math.cos(FACING);
  }

  private arrive(stop: RunStop): RunEvent {
    const late = this.clock - stop.due;
    const points = timePoints(late) + Math.max(0, SMOOTH_POINTS - this.jolts);
    this.score += points;
    this.jolts = 0;
    this.progress = stop.at;
    if (this.next === this.route.stops.length - 1) {
      this.finished = true;
      this.aboard = 0;
      return { kind: 'finished', stop, late, points, score: this.score };
    }
    const on = this.waiting[this.next];
    const off = Math.floor(this.random() * (this.aboard + 1));
    this.aboard += on - off;
    this.doors = DOORS + DOORS_EACH * (on + off);
    this.next++;
    return { kind: 'arrived', stop, on, off, late, points };
  }

  private jolted(bus: BusMoves): RunEvent | null {
    const why = bus.knock >= HARD_KNOCK ? 'knock' : bus.slowing > HARD_BRAKING ? 'braking' : this.leaning >= LEANS_FOR ? 'corner' : null;
    if (!why || this.time < this.joltAfter) return null;
    this.joltAfter = this.time + JOLT_EVERY;
    this.jolts++;
    return { kind: 'jolt', why };
  }
}

/** "7:12 am", for the timetable's clock. */
export function timeOfDay(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const h = Math.floor(minutes / 60) % 24;
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** "on time" or "3 min late". */
export function lateWords(late: number): string {
  return late <= ON_TIME ? 'on time' : `${Math.round(late / 60)} min late`;
}

/** The best score on a route, kept in this browser only (never sent anywhere). */
export class BestRun {
  best: number | null = null;
  private readonly key: string;

  constructor(route: BusRoute, private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = browserStorage()) {
    this.key = `pullman-live:drive-bus:${route.id}`;
    try {
      const saved = Number(storage?.getItem(this.key) ?? NaN);
      if (Number.isInteger(saved) && saved > 0) this.best = saved;
    } catch {
      // Storage blocked: start without a best.
    }
  }

  /** Keeps `score` if it's the best yet; says whether it was. */
  record(score: number): boolean {
    if (score <= (this.best ?? 0)) return false;
    this.best = score;
    try {
      this.storage?.setItem(this.key, String(score));
    } catch {
      // Private browsing or full storage: the best lasts until the page closes.
    }
    return true;
  }
}

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
