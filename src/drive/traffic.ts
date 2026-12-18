/**
 * How the made-up traffic reacts to the car you drive: it stops for you when
 * you're in its lane ahead, pulls over to the kerb when you come at it fast
 * on a line that would hit it (not when you pass in your own lane),
 * honks when you block it or scrape past, and gets shoved and spun when you
 * hit it, then sits a moment, honks and drives on. Just for fun: it doesn't
 * change your score. The real buses never get shoved, but they do honk.
 * The cars also give way to each other: they queue behind a slower car and
 * take turns where streets cross, except now and then when a driver isn't
 * looking and bumps into another car.
 * The rules live here; `ambient.ts` moves the cars. 1 unit = 1 m, time in seconds.
 */

import type { Startle } from './dodge';
import type { Overheard } from '../groupLife';
import type { Circle } from './obstacles';

/** Part of a traffic car or bus to bump into, and which vehicle it belongs to. */
export interface VehicleCircle extends Circle {
  /** the vehicle's middle */
  mx: number;
  mz: number;
  /** which made-up traffic car it is (it can be shoved); absent for a bus */
  car?: number;
}

/** The car you're driving, as the traffic sees it. */
export interface PlayerCar {
  x: number;
  z: number;
  heading: number;
  /** m/s, negative when reversing */
  speed: number;
}

/** A traffic car: where it is and which way it faces. */
export interface TrafficCar {
  x: number;
  z: number;
  heading: number;
}

/** What a traffic car does about you this frame. */
export interface Reaction {
  /** how much of its usual speed to drive at: 0 stopped, 1 as usual */
  pace: number;
  /** how far over towards the kerb to pull (metres) */
  aside: number;
  /** a reason to honk, if any */
  honk: 'blocked' | 'close' | null;
}

/** Stops for you when you're in its lane this far ahead (metres)... */
const LOOK_AHEAD = 18;
/** ...within this far either side of its middle... */
const LANE_HALF = 2.6;
/** ...and stops this far short of you. */
const STOP_SHORT = 6;
/** Pulls over this far when you come at it fast. */
const PULL_OVER = 1.8;
/** "Fast" is closing in quicker than this (m/s)... */
const FAST_CLOSING = 6;
/** ...within this distance... */
const PULL_OVER_WITHIN = 28;
/**
 * ...on a line that would pass closer than this to its middle (metres). Two cars keeping right
 * pass about 4.4 m apart, so oncoming traffic in your own lane is left alone.
 */
const MEETING_GAP = 3.2;
/** Scraping past closer than this (metres between middles), at speed, earns a honk. */
const CLOSE_SHAVE = 3.2;
const CLOSE_SHAVE_SPEED = 11;

/** How a traffic car reacts to you this frame. */
export function reactTo(car: TrafficCar, player: PlayerCar): Reaction {
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
  const dx = player.x - car.x, dz = player.z - car.z;
  const ahead = dx * fx + dz * fz;
  // To its right is (-fz, fx).
  const side = -dx * fz + dz * fx;
  const away = Math.hypot(dx, dz);
  let pace = 1;
  let honk: Reaction['honk'] = null;
  if (ahead > 0 && ahead < LOOK_AHEAD && Math.abs(side) < LANE_HALF) {
    pace = Math.min(1, Math.max(0, (ahead - STOP_SHORT) / (LOOK_AHEAD - STOP_SHORT)));
    // Stuck behind you while you sit there, or you're coming straight at it.
    const pfx = Math.sin(player.heading), pfz = Math.cos(player.heading);
    const headOn = (pfx * fx + pfz * fz) * Math.sign(player.speed) < -0.5 && Math.abs(player.speed) > 3;
    if (pace === 0 && (Math.abs(player.speed) < 1 || headOn)) honk = 'blocked';
  }
  // How fast you're closing in on it (m/s): your velocity towards it.
  const pfx = Math.sin(player.heading) * player.speed, pfz = Math.cos(player.heading) * player.speed;
  const closing = away > 0.1 ? -(pfx * dx + pfz * dz) / away : 0;
  const aside = away < PULL_OVER_WITHIN && closing > FAST_CLOSING && onCollisionLine(side, -pfx * fz + pfz * fx, away / closing) ? PULL_OVER : 0;
  if (!honk && away < CLOSE_SHAVE && Math.abs(player.speed) > CLOSE_SHAVE_SPEED) honk = 'close';
  return { pace, aside, honk };
}

/**
 * Whether you're on a line to hit it: `side` is how far to its right you are now (metres),
 * `drift` how fast you're moving to its right (m/s), `meetIn` how soon you'd reach it (seconds).
 * Where you'll be beside it when you meet is what counts, so swerving into its lane does too.
 */
function onCollisionLine(side: number, drift: number, meetIn: number): boolean {
  return Math.abs(side) < MEETING_GAP || Math.abs(side + drift * meetIn) < MEETING_GAP;
}

/** Another traffic car, as one giving way sees it. */
export interface OtherCar extends TrafficCar {
  /** sitting still (stopped for something, or shaken after a knock), whichever way it faces */
  stopped: boolean;
  /** knocked by a crash, so maybe crooked or out of its lane */
  knocked?: boolean;
}

/** A traffic car watches this far ahead for other traffic (metres)... */
const WATCH_AHEAD = 14;
/** ...in its own path, this far either side of its middle (wider for a knocked car, which may sit crooked)... */
const PATH_HALF = 1.6;
const KNOCKED_HALF = 2.6;
/** ...and keeps this far behind the middle of the car in front (one car length and a gap). */
const FOLLOW_GAP = 6;
/** Where streets cross, it waits this far short of the other car's path. */
const WAIT_SHORT = 4;

/**
 * How much of its usual speed a traffic car drives at because of `other`: 1 if
 * the other is no bother, down to 0 to wait. It follows a car ahead going its
 * way (or one sitting still in its path), keeping a gap. Where their paths cross,
 * whichever is nearer the crossing goes first, so two cars never both wait for
 * each other. Cars coming the other way, on their own side, are no bother.
 * When two cars would still wait for each other (nose to nose on a bend, or
 * meeting side on), only one waits: the car with `rightOfWay` over the other goes.
 */
export function giveWay(car: TrafficCar, other: OtherCar, rightOfWay = false): number {
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
  const dx = other.x - car.x, dz = other.z - car.z;
  const ahead = dx * fx + dz * fz;
  if (ahead <= 0 || ahead > WATCH_AHEAD + FOLLOW_GAP) return 1;
  // To its right is (-fz, fx).
  const side = -dx * fz + dz * fx;
  const ofx = Math.sin(other.heading), ofz = Math.cos(other.heading);
  const sameWay = fx * ofx + fz * ofz;
  const slowTo = (gap: number, short: number) => Math.min(1, Math.max(0, (gap - short) / (WATCH_AHEAD - short)));
  const inPath = Math.abs(side) < (other.knocked ? KNOCKED_HALF : PATH_HALF);
  // Does the other car have this one ahead of it too? Then they'd wait for each other.
  const facesMe = dx * ofx + dz * ofz < 0;
  if (inPath && sameWay <= 0.3 && !other.knocked && facesMe && rightOfWay) return 1;
  if (inPath && (other.stopped || other.knocked || sameWay > 0.3)) return slowTo(ahead, FOLLOW_GAP);
  if (Math.abs(sameWay) > 0.7) return 1;
  // Crossing paths: how far each is from where its path meets the other's.
  // (The cross product of the two directions is never zero here, as they aren't parallel.)
  const cross = fx * ofz - fz * ofx;
  const mine = (dx * ofz - dz * ofx) / cross;
  const theirs = (dx * fz - dz * fx) / cross;
  if (mine <= 0 || mine > WATCH_AHEAD) return 1;
  // They're nearer the crossing (or still on it): wait for them.
  return theirs > -WAIT_SHORT && theirs < mine ? slowTo(mine, WAIT_SHORT) : 1;
}

/** A shove from a crash: the traffic car slides and spins, then settles. */
export interface Shove {
  /** how far it has been knocked from its lane (metres) */
  ox: number;
  oz: number;
  /** how fast it's sliding (m/s) */
  vx: number;
  vz: number;
  /** how far it has been spun round (radians), and how fast it's spinning */
  turn: number;
  spin: number;
  /** seconds since the crash */
  age: number;
}

/** A knocked car slides to a stop this quickly (per second)... */
const SLIDE_FRICTION = 2.2;
/** ...sits for this long (seconds)... */
export const SHAKEN_FOR = 2.5;
/** ...then eases back into its lane over about this long. */
const BACK_INTO_LANE = 1.5;
/** Never spun faster than this (radians per second). */
const MOST_SPIN = 4;

export function freshShove(): Shove {
  return { ox: 0, oz: 0, vx: 0, vz: 0, turn: 0, spin: 0, age: 0 };
}

/** Moves a shove on by `dt` seconds: sliding and spinning to a stop, then back into the lane. */
export function settle(s: Shove, dt: number): Shove {
  const slowing = Math.exp(-SLIDE_FRICTION * dt);
  const age = s.age + dt;
  let { ox, oz, turn } = s;
  ox += s.vx * dt; oz += s.vz * dt; turn += s.spin * dt;
  if (age > SHAKEN_FOR) {
    // Shaken off: steer back into the lane, straightening up.
    const back = Math.exp(-dt * (3 / BACK_INTO_LANE));
    ox *= back; oz *= back; turn *= back;
  }
  return { ox, oz, vx: s.vx * slowing, vz: s.vz * slowing, turn, spin: s.spin * slowing, age };
}

/** Whether a shove has settled back into the lane, so the car can forget it. */
export function settled(s: Shove): boolean {
  return s.age > SHAKEN_FOR && Math.hypot(s.ox, s.oz) < 0.05 && Math.abs(s.turn) < 0.02;
}

/** Whether a shoved car is still sitting there, shaken, rather than driving. */
export function shaken(s: Shove): boolean {
  return s.age <= SHAKEN_FOR;
}

/** What a crash into a traffic car does to each. */
export interface Crash {
  /** your speed afterwards (m/s), the way your car faces */
  speed: number;
  /** how you're moving afterwards on the map (m/s): shoved aside as well as slowed, unless you missed it */
  you?: { vx: number; vz: number; lost: number };
  /** the traffic car's slide (m/s) and spin (radians per second) */
  vx: number;
  vz: number;
  spin: number;
}

/** How bouncy crashes are: 0 sticks together, 1 bounces fully apart. */
const BOUNCE = 0.3;
/** Traffic cars weigh the same as the taxi. */
const TRAFFIC_WEIGHT = 1;

/**
 * You hit a traffic car whose middle is at (tx, tz), touching it where the
 * push out of it points along (nx, nz), away from it and towards you. The
 * heavier your car (`weight`, the taxi is 1), the harder it shoves and the
 * less speed you lose. A hit off its middle spins it.
 */
export function crashInto(player: PlayerCar, weight: number, nx: number, nz: number, tx: number, tz: number): Crash {
  const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
  const vx = fx * player.speed, vz = fz * player.speed;
  // How fast you're going into it (along the push, reversed).
  const into = -(vx * nx + vz * nz);
  if (into <= 0) return { speed: player.speed, vx: 0, vz: 0, spin: 0 };
  const total = weight + TRAFFIC_WEIGHT;
  const theirs = (into * (1 + BOUNCE) * weight) / total;
  const yours = (into * (weight - BOUNCE * TRAFFIC_WEIGHT)) / total;
  // Your velocity loses what went into the crash, along the push.
  const lost = into - yours;
  const after = (vx + nx * lost) * fx + (vz + nz * lost) * fz;
  const you = { vx: vx + nx * lost, vz: vz + nz * lost, lost };
  // It's shoved away from you; hit off-centre, it spins (positive spin turns its heading up).
  const jx = -nx * theirs, jz = -nz * theirs;
  const px = player.x - nx * 0.5 - tx, pz = player.z - nz * 0.5 - tz;
  const spin = Math.max(-MOST_SPIN, Math.min(MOST_SPIN, (pz * jx - px * jz) * 0.35));
  return { speed: after, vx: jx, vz: jz, spin, you };
}

/** A traffic car's two ends, as circles this big (radius, metres)... */
const END_RADIUS = 0.9;
/** ...this far in front of and behind its middle. */
const END_OFFSET = 1.3;

/** Slides of two traffic cars (m/s), and the spin given to the one knocked. */
export interface KnockOn {
  slider: { vx: number; vz: number };
  knocked: { vx: number; vz: number; spin: number };
}

/**
 * A knocked car sliding into another traffic car: the other gets shoved along
 * too, and the slider slows. Null when they aren't touching, or are already
 * moving apart. Both weigh the same.
 */
export function knockOn(slider: TrafficCar, vx: number, vz: number, other: TrafficCar): KnockOn | null {
  let best = Infinity, ax = 0, az = 0, bx = 0, bz = 0;
  for (const a of [-END_OFFSET, END_OFFSET]) {
    const sx = slider.x + Math.sin(slider.heading) * a, sz = slider.z + Math.cos(slider.heading) * a;
    for (const b of [-END_OFFSET, END_OFFSET]) {
      const ox = other.x + Math.sin(other.heading) * b, oz = other.z + Math.cos(other.heading) * b;
      const d = Math.hypot(ox - sx, oz - sz);
      if (d < best) { best = d; ax = sx; az = sz; bx = ox; bz = oz; }
    }
  }
  if (best >= END_RADIUS * 2 || best < 1e-6) return null;
  const nx = (bx - ax) / best, nz = (bz - az) / best;
  const into = vx * nx + vz * nz;
  if (into <= 0) return null;
  const given = (into * (1 + BOUNCE)) / 2;
  const jx = nx * given, jz = nz * given;
  // Hit off its middle, it turns.
  const px = (ax + bx) / 2 - other.x, pz = (az + bz) / 2 - other.z;
  const spin = Math.max(-MOST_SPIN, Math.min(MOST_SPIN, (pz * jx - px * jz) * 0.35));
  return { slider: { vx: vx - jx, vz: vz - jz }, knocked: { vx: jx, vz: jz, spin } };
}

/** A honk to play: where it came from, and a little higher or lower for each car. */
export interface Honk {
  x: number;
  z: number;
  /** 1 for an ordinary car; lower for a bus */
  pitch: number;
  /** a long, cross honk after a crash rather than a short toot */
  long: boolean;
}

/** How loud a honk sounds from `distance` metres away: full up close, gone by 70 m. */
export function honkLoudness(distance: number): number {
  return Math.max(0, Math.min(1, 1 - (distance - 10) / 60));
}

/** Something the drive mode can shove and hear: the made-up traffic. */
export interface ReactiveTraffic {
  /** Where your car is this frame (null once you stop driving), so the traffic can react. */
  watch(player: PlayerCar | null): void;
  /** Knocks traffic car number `car` (from `trafficCircles`) with a crash. */
  shove(car: number, crash: Crash): void;
  /** Honks since last asked. */
  takeHonks(): Honk[];
  /** Where the people out walking are: x, y, z, heading and size (0 when hidden), five numbers each, so they can call out to you. */
  readonly peopleSpots?: Float32Array;
  /** People who jumped clear of your car, or were bumped by it, since last asked (see `dodge.ts`). */
  takeStartles?(): Startle[];
  /** What you'd overhear from your car at (x, z): a line said in a group of friends nearby (see `groupLife.ts`), or null. */
  overheard?(x: number, z: number): Overheard | null;
}

/**
 * How a traffic driver handles the pedals: how long they take to notice they must slow for you,
 * how firmly they brake, and how briskly they pull away. Drivers who notice late brake firmer,
 * so their brake lights come on a beat later and the car dips harder.
 */
export interface Driver {
  /** seconds before slowing for you */
  reaction: number;
  /** m/s per second when braking steadily */
  braking: number;
  /** m/s per second when pulling away */
  pullAway: number;
}

/** A driver from `r` (0 to 1, drawn at random once per car): 0 quick to notice and gentle, 1 slow to notice and firm. */
export function driverFrom(r: number): Driver {
  return { reaction: 0.1 + 0.4 * r, braking: 4 + 3 * r, pullAway: 3.2 - 1.2 * r };
}

/** A driver well short of the speed they want brakes harder still: this much per second per m/s too fast. */
const CATCH_UP = 4;
/** Braking harder than this (m/s per second), or sitting still waiting, lights the brake lights... */
const BRAKE_LIGHTS_FROM = 1;
/** ...which stay on until it's braking less than this, so they don't flicker as it eases off. */
const BRAKE_LIGHTS_UNTIL = 0.3;

/** A traffic car's speed, how long you've been in its way, and whether its brake lights are on. */
export interface Pedals {
  /** m/s */
  speed: number;
  /** seconds you've been in its way (it slows for you once this passes its driver's reaction) */
  noticing: number;
  braking: boolean;
}

/**
 * Moves a traffic car's speed over `dt` seconds towards the speed it wants: `forTraffic` for other
 * traffic and corners, which it has been watching all along, and `forYou` for the car you drive
 * (`null` while you're not in its way), which it slows for only once it notices you. It brakes at its
 * driver's steady rate, harder when well short, and pulls away gently. The brake lights come on
 * while it brakes, and while it sits still waiting to go.
 */
export function press(was: Pedals, forTraffic: number, forYou: number | null, driver: Driver, dt: number): Pedals {
  const noticing = forYou === null ? 0 : was.noticing + dt;
  const wanted = forYou !== null && noticing >= driver.reaction ? Math.min(forTraffic, forYou) : forTraffic;
  let speed = was.speed;
  if (wanted < speed) speed = Math.max(wanted, speed - Math.max(driver.braking, CATCH_UP * (speed - wanted)) * dt);
  else speed = Math.min(wanted, speed + driver.pullAway * dt);
  const slowing = dt > 0 ? (was.speed - speed) / dt : 0;
  const braking = slowing > (was.braking ? BRAKE_LIGHTS_UNTIL : BRAKE_LIGHTS_FROM) || (speed < 0.3 && wanted < 0.3);
  return { speed, noticing, braking };
}
