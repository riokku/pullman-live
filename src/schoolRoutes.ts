import type { MapRoad } from './data';
import { pointOn } from './drive/busRun';
import { wayThere } from './drive/errands';
import { giveWay, type TrafficCar } from './drive/traffic';
import { bells, BUS, schoolClock } from './schoolRun';
import { closest, type ShapeLine } from './transit/track';

/**
 * The school buses on their rounds: out collecting children before school, and taking them home after
 * (decision 0350). Only rules, no drawing (`schoolRoutesPicture.ts`). The routes are made up; the
 * streets, schools and bells are real.
 */

export type Round = 'collecting' | 'home';

/** How long they're out before they're due at school, and after they've left it (minutes). */
const OUT_FOR = 60;

/** Whether they're out: for an hour up to 25 minutes before the first bell, and for an hour from 20 after the last. */
export function roundsOn(date: Date): Round | null {
  const { open, monday, now } = schoolClock(date), { first, last } = bells(monday);
  if (!open) return null;
  if (now >= first - 25 - OUT_FOR && now < first - 25) return 'collecting';
  return now >= last + 20 && now < last + 20 + OUT_FOR ? 'home' : null;
}

/** The rounds asked for in the address, on any day: `?school=driving`, or none for any other `?school=`. Undefined leaves it to the date. */
export function roundsPreview(search: string): Round | null | undefined {
  const asked = new URLSearchParams(search).get('school');
  return asked === 'driving' ? 'home' : asked ? null : undefined;
}

/** Each school's round: places its bus passes through, in order and back to the first. It stops for children just before each one marked. */
interface Plan { school: string; through: readonly (readonly [x: number, z: number, stop?: 'stop'])[] }
export const PLANS: readonly Plan[] = [
  { school: 'Jefferson Elementary School', through: [[-330, -972], [-332, -846], [-101, -845, 'stop'], [15, -845], [6, -578, 'stop'], [-334, -610, 'stop'], [-448, -610], [-662, -611, 'stop'], [-660, -975, 'stop']] },
  { school: 'Kamiak Elementary School', through: [[-1312, -2046], [-1011, -2260, 'stop'], [-494, -2277, 'stop'], [-231, -1903, 'stop'], [-83, -1719], [-278, -1550, 'stop'], [-672, -1656], [-1097, -1570, 'stop'], [-1138, -1705], [-975, -1754], [-954, -1866, 'stop']] },
  { school: 'Sunnyside Elementary School', through: [[-831, 352], [-720, 302, 'stop'], [-636, 355], [-766, 635, 'stop'], [-672, 618], [-639, 843], [-718, 862, 'stop'], [-749, 735], [-900, 840, 'stop'], [-958, 868], [-996, 695, 'stop'], [-994, 425], [-970, 360]] },
];

export interface Route { school: string; line: ShapeLine; length: number; /** Where it stops: how far along the front of the bus is. */ stops: number[]; /** The fastest it may go at each metre (m/s). */ limit: Float32Array }

/** In town, and how gently it speeds up and slows down (m/s, m/s²). */
const TOWN = 9.5, PULL = 1.1, BRAKE = 1.5;
/** It stops this far short of a corner (m). */
const SHORT_OF = 24;
/** It keeps this far right of the street's middle, and rounds its corners off over this far each way (m). */
const RIGHT = 1.9, ROUNDING = 6;

/** The way round, by street: null if a place can't be reached. */
export function routeOf(plan: Plan, roads: readonly MapRoad[]): Route | null {
  const street: number[] = [], marks: (readonly [x: number, z: number])[] = [];
  for (let i = 0; i < plan.through.length; i++) {
    const [x, z] = plan.through[i], [nx, nz, stop] = plan.through[(i + 1) % plan.through.length];
    const leg = wayThere(roads, { from: { name: '', x, z }, to: { name: '', x: nx, z: nz } });
    if (!leg) return null;
    // (Without its two ends, which are the rounded places rather than the street's own corners.)
    for (let k = 1; k < leg.d.length - 1; k++) {
      const lx = leg.p[k * 2], lz = leg.p[k * 2 + 1];
      if (!street.length || Math.hypot(lx - street[street.length - 2], lz - street[street.length - 1]) > 0.05) street.push(lx, lz);
    }
    if (stop) marks.push([street[street.length - 2], street[street.length - 1]]);
  }
  const line = lane(street), length = line.d[line.d.length - 1];
  // Each corner's nearest point on the round, in order.
  let from = 0;
  const stops = marks.map(([x, z]) => {
    const near = closest(line, x, z, from, length)!;
    from = near.distance;
    return near.distance - SHORT_OF;
  });
  return { school: plan.school, line, length, stops, limit: limits(line, length) };
}

/** The line a bus keeps to, a point a metre: right of the street's middle, and swinging round the corners. `street` ends where it starts. */
function lane(street: readonly number[]): ShapeLine {
  let way: [number, number][] = [];
  for (let i = 0; i < street.length; i += 2) {
    const j = (i + 2) % street.length, dx = street[j] - street[i], dz = street[j + 1] - street[i + 1], parts = Math.round(Math.hypot(dx, dz));
    for (let k = 0; k < parts; k++) way.push([street[i] + (dx * k) / parts, street[i + 1] + (dz * k) / parts]);
  }
  const many = way.length, at = (i: number) => way[((i % many) + many) % many];
  // Averaging along it, twice, rounds the corners off.
  for (let pass = 0; pass < 2; pass++) {
    way = way.map((_, i) => {
      let x = 0, z = 0;
      for (let k = -ROUNDING; k <= ROUNDING; k++) { const q = at(i + k); x += q[0]; z += q[1]; }
      return [x / (2 * ROUNDING + 1), z / (2 * ROUNDING + 1)];
    });
  }
  const p: number[] = [], d: number[] = [];
  for (let i = 0; i <= many; i++) {
    const [x, z] = at(i), a = at(i - 1), b = at(i + 1), long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    p.push(x - ((b[1] - a[1]) / long) * RIGHT, z + ((b[0] - a[0]) / long) * RIGHT);
    d.push(i ? d[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]) : 0);
  }
  return { p, d };
}

/** How fast it may go at each metre: slower through a corner, and slowing down in time for it. */
function limits(line: ShapeLine, length: number): Float32Array {
  const many = Math.ceil(length), limit = new Float32Array(many), at = (m: number) => pointOn(line, ((m % length) + length) % length).heading;
  for (let m = 0; m < many; m++) {
    const turn = at(m + 3) - at(m - 9), sharp = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    limit[m] = sharp > 0.7 ? 3.6 : sharp > 0.25 ? 6 : TOWN;
  }
  for (let m = many * 2 - 2; m >= 0; m--) limit[m % many] = Math.min(limit[m % many], Math.sqrt(limit[(m + 1) % many] ** 2 + 2 * BRAKE));
  return limit;
}

/** How long it stands at a stop, and how long until its door's open (s). */
export const STANDS = 13, OPENS = 2.2;
/** Its amber lamps flash this far before a stop (m). */
const AMBER = 45;

export type Lamps = 'off' | 'amber' | 'red';

/** One bus going round. */
export class RoundBus {
  speed = 0;
  /** Seconds since it came to a stand at a stop, or null while it's driving. */
  standing: number | null = null;
  /** The stop it's at, or going to. */
  next = 0;

  /** `along` is how far round the front of the bus is (m). */
  constructor(readonly route: Route, public along: number) {
    const { stops } = route;
    this.next = Math.max(0, stops.findIndex((s) => s > along));
  }

  get toStop(): number {
    const { length, stops } = this.route;
    return (((stops[this.next] - this.along) % length) + length) % length;
  }

  get lamps(): Lamps { return this.standing !== null ? 'red' : this.toStop < AMBER ? 'amber' : 'off'; }

  /** `pace` is how much of its speed the road ahead allows: 0 to wait. Says when it has come to a stand at a stop (`stopped`), and when it leaves (`left`). */
  update(dt: number, pace: number): { kind: 'stopped' | 'left'; stop: number } | null {
    const { route } = this;
    if (this.standing !== null) {
      this.standing += dt;
      if (this.standing < STANDS) return null;
      const stop = this.next;
      this.standing = null;
      this.next = (this.next + 1) % route.stops.length;
      return { kind: 'left', stop };
    }
    const togo = this.toStop, limit = route.limit[Math.min(route.limit.length - 1, Math.floor(this.along))];
    const want = Math.min(limit, Math.sqrt(2 * BRAKE * 0.8 * togo) + 0.25) * pace;
    this.speed = want > this.speed ? Math.min(want, this.speed + PULL * dt) : Math.max(want, this.speed - 4.5 * dt);
    const step = this.speed * dt;
    if (togo < 0.4 || step >= togo) {
      this.along = route.stops[this.next];
      this.speed = this.standing = 0;
      return { kind: 'stopped', stop: this.next };
    }
    this.along = (this.along + step) % route.length;
    return null;
  }
}

/** From its front to each axle (m). */
const FRONT_AXLE = 1, BACK_AXLE = 7.9;

/** Where its middle is, and the way it faces, with its front `along` the way: both axles keep to the lane, so it swings round corners. */
export function poseOf(route: Route, along: number): TrafficCar {
  const on = (at: number) => pointOn(route.line, ((at % route.length) + route.length) % route.length);
  const front = on(along - FRONT_AXLE), back = on(along - BACK_AXLE), heading = Math.atan2(front.x - back.x, front.z - back.z);
  const toMiddle = BUS.long / 2 - FRONT_AXLE;
  return { x: front.x - Math.sin(heading) * toMiddle, z: front.z - Math.cos(heading) * toMiddle, heading };
}

/** A school bus, as the rest of the traffic sees it. */
export interface SeenBus extends TrafficCar { speed: number; /** Its red lamps are flashing: everyone stops. */ red: boolean }

/** Cars coming the other way stop this far short of the front of a bus with its red lamps on, and start slowing this far off (m). */
const STOP_BEFORE = 9, SEES = 38;

/** How much of its speed a car drives at because of a school bus: it stays behind it, lets it go at crossings, and stops both ways for its red lamps. */
export function forSchoolBus(car: TrafficCar, bus: SeenBus): number {
  const fx = Math.sin(bus.heading), fz = Math.cos(bus.heading);
  let pace = 1;
  for (const along of [-3.6, 0, 3.6]) pace = Math.min(pace, giveWay(car, { x: bus.x + fx * along, z: bus.z + fz * along, heading: bus.heading, stopped: bus.speed < 1 }));
  if (!bus.red) return pace;
  const cx = Math.sin(car.heading), cz = Math.cos(car.heading), dx = bus.x - car.x, dz = bus.z - car.z;
  const side = Math.abs(-dx * cz + dz * cx), short = dx * cx + dz * cz - BUS.long / 2;
  // (A car already beside it carries on past.)
  if (side > 7 || short < 2 || short > SEES) return pace;
  return Math.min(pace, Math.max(0, (short - STOP_BEFORE) / (SEES - STOP_BEFORE)));
}

/** How much of its speed the bus drives at because of a car, yours included: it only waits for what's in front of it. */
export function busWaitsFor(bus: TrafficCar, other: TrafficCar & { speed: number }): number {
  const nose = BUS.long / 2 - 2.2;
  const front = { x: bus.x + Math.sin(bus.heading) * nose, z: bus.z + Math.cos(bus.heading) * nose, heading: bus.heading };
  const dx = other.x - front.x, dz = other.z - front.z, side = Math.abs(-dx * Math.cos(bus.heading) + dz * Math.sin(bus.heading));
  return side > 2.3 ? 1 : giveWay(front, { ...other, stopped: Math.abs(other.speed) < 1 }, true);
}

/** What a driver near a bus with its red lamps on is told: off for driving past it, thanked for waiting. */
export function manners(car: TrafficCar & { speed: number }, bus: SeenBus): 'passed' | 'waited' | null {
  if (!bus.red) return null;
  const dx = car.x - bus.x, dz = car.z - bus.z, s = Math.sin(bus.heading), c = Math.cos(bus.heading);
  const along = Math.abs(dx * s + dz * c), side = Math.abs(-dx * c + dz * s);
  if (side > 8) return null;
  if (along < BUS.long / 2 + 1 && Math.abs(car.speed) > 3) return 'passed';
  return along > BUS.long / 2 + 1 && along < 32 && Math.abs(car.speed) < 0.6 ? 'waited' : null;
}

/** Where the children stand at a stop: on the curb by the door of a bus that's there. `back` is how many metres further back. */
export function byTheDoor(route: Route, stop: number, back: number, out: number): { x: number; z: number; heading: number } {
  const bus = poseOf(route, route.stops[stop]), s = Math.sin(bus.heading), c = Math.cos(bus.heading), along = 3.05 - back, right = BUS.wide / 2 + out;
  return { x: bus.x + s * along - c * right, z: bus.z + c * along + s * right, heading: bus.heading };
}

/** A bus's riders at a stop, and how long each takes to follow the one before (s). */
export const RIDERS = 3;
const EACH = 1.8;

export interface Standing { /** How far back from the door, and out from the bus's side (m). */ back: number; out: number; /** Walking to the door (1), or from it (-1). */ walking: -1 | 0 | 1; /** Whether they're out on the sidewalk rather than on the bus. */ seen: boolean }

/** Where child `k` is. `time` is how long the bus has stood at their stop: below 0 before it comes, Infinity once it has gone. */
export function riderAt(round: Round, k: number, time: number): Standing {
  const back = 1.1 + k * 0.75, out = round === 'home' ? 2.5 : 1.6, far = Math.hypot(back, out - 0.25), gone = Math.min(1, Math.max(0, (time - OPENS - k * EACH) / far));
  // (At a metre a second, from where they wait to the door, or the other way round.)
  const toDoor = round === 'collecting' ? gone : 1 - gone;
  return { back: back * (1 - toDoor), out: out + (0.25 - out) * toDoor, walking: gone > 0 && gone < 1 ? (round === 'collecting' ? 1 : -1) : 0, seen: round === 'collecting' ? gone < 1 : gone > 0 };
}
