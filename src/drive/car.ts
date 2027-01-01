import { TAXI, type Handling } from './cars';

/**
 * Arcade car handling for drive mode: no physics engine, just a few rules
 * tuned to feel fun. 1 unit = 1 m, time in seconds. How fast and nimble the
 * car is comes from the car you picked (see `cars.ts`).
 *
 * Heading 0 faces +z (the way the map's car models face); forward is
 * (sin heading, cos heading) on the ground.
 */

export interface CarState {
  x: number;
  z: number;
  heading: number;
  /** metres per second; negative when reversing */
  speed: number;
  /**
   * How far (radians) the car's nose is turned from the way it's actually
   * moving: 0 when it has grip, more while it slides in a drift.
   */
  drift?: number;
  /**
   * How far past its tyres' grip the steering asked it to turn (0 within it, towards 1 far past),
   * while it runs wide in a fast corner.
   */
  pushing?: number;
  /**
   * How fast the car is swinging round (radians per second, + to the right), for a car with weight
   * to get turning (see `steerLag`): it catches up with the steering rather than snapping to it.
   */
  yawRate?: number;
  /**
   * How fast a knock has set the car spinning (radians per second; + swings the nose to its
   * left, the way heading grows). The nose spins round while the car slides on the way it was
   * going, until the tyres grip and the spin fades (see `spinFromKnock`).
   */
  spin?: number;
}

export interface CarInput {
  /** 1 = accelerate, -1 = brake, then reverse once stopped, 0 = coast */
  pedal: number;
  /** -1 = left, 1 = right */
  steer: number;
  /** the handbrake: the back wheels lock and slide, so the car can whip round in a drift */
  handbrake?: boolean;
}

/** The taxi's top speed: about 55 mph on the road. */
export const TOP_SPEED = TAXI.handling.topSpeed;
/** Off the road (grass, car parks, through hedges) the taxi bogs down. */
export const OFF_ROAD_TOP_SPEED = TAXI.handling.offRoadTopSpeed;
export const REVERSE_TOP_SPEED = 7;
/** Gravity (m/s per second), to turn a car's grip in g into a sideways pull. */
const G = 9.81;
/**
 * How soon the steering softens as the car speeds up (m/s): at this speed, holding the wheel hard
 * over turns the car half as quickly as when crawling, so corners swing wider the faster you go.
 */
const STEER_SOFTENS = 12;
/** Running wide past its grip scrubs off speed: this share per second, when far past it. */
const PUSH_SCRUB = 0.5;
const ROLLING = 1.2;
/** With the handbrake on, the nose swings round this much faster... */
const DRIFT_TURN = 1.25;
/** ...the car slows like this (m/s per second) rather than braking hard... */
const HANDBRAKE_SLOWING = 2.5;
/** ...and the way it's moving only slowly follows the nose (per second). */
const DRIFT_FOLLOW = 1.1;
/** Once the handbrake is off, the tyres grip again and pull the car straight this quickly (per second). */
const REGRIP = 3.5;
/** The handbrake only drifts the car above this speed (m/s); slower, it's just a brake. */
export const DRIFT_SPEED = 4;
/** A drift is at most this sideways (radians: about 70°). */
const MOST_DRIFT = 1.2;
/** Sliding sideways scrubs off speed: this much per second at a full sideways slide. */
const SCRUB = 0.3;
/**
 * On a slippery road (grip below 1), part of each turn becomes a slide: the
 * car carries on the way it was going while the nose turns. It slides fully
 * this much at this speed (m/s) and above, less when slower, so parking isn't slippery.
 */
const SLIPS_FROM = 12;
/** A spin from a knock fades this fast (per second) on a dry road, slower on a slippery one... */
const SPIN_FADE = 2.4;
/** ...and stops once slower than this (radians per second). */
const SPIN_STOPS = 0.05;
/** Spinning scrubs off speed: this share per second at a fast spin (`FAST_SPIN` and up). */
const SPIN_SCRUB = 0.7;
const FAST_SPIN = 4;

/**
 * Moves the car on by `dt` seconds, driving like `handling`, on a road whose
 * tyres `grip` (1 dry, less on a slippery road: see `roadSurface.ts`).
 * Returns a new state; the old one is left alone.
 */
export function stepCar(car: CarState, input: CarInput, dt: number, onRoad: boolean, handling: Handling = TAXI.handling, grip = 1): CarState {
  const TURN_RATE = handling.turnRate;
  // A slippery road: the brakes bite less and the wheels spin a little pulling away.
  const BRAKING = handling.braking * grip;
  const ACCELERATION = handling.acceleration * (0.55 + 0.45 * grip);
  const top = onRoad ? handling.topSpeed : handling.offRoadTopSpeed;
  let speed = car.speed;
  const pedal = clamp(input.pedal, -1, 1);
  const sliding = !!input.handbrake && speed > DRIFT_SPEED;
  if (sliding) {
    // Back wheels locked: no hard braking, just a steady slowing (the gas still helps a little).
    speed = Math.max(0, speed - HANDBRAKE_SLOWING * dt + Math.max(0, pedal) * ACCELERATION * 0.4 * dt);
  } else if (input.handbrake) {
    speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - BRAKING * dt);
  } else if (pedal > 0) {
    // Accelerating; if rolling backwards, the brakes come first.
    speed += (speed < 0 ? BRAKING : ACCELERATION * Math.max(0, 1 - speed / top)) * pedal * dt;
  } else if (pedal < 0) {
    if (speed > 0.3) speed = Math.max(0, speed + BRAKING * pedal * dt);
    else speed = Math.max(-REVERSE_TOP_SPEED, speed + ACCELERATION * 0.6 * pedal * dt);
  }
  // Rolling resistance and air drag, plus a hard pull back down when over the limit (e.g. driving off the road).
  const drag = ROLLING + 0.012 * speed * speed + (Math.abs(speed) > top ? 12 : 0);
  speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - drag * dt * (pedal === 0 || Math.abs(speed) > top ? 1 : 0.1));

  // Steering bites harder at low speed and gently at high speed, and does nothing standing still,
  // unless you're on the pedals (e.g. nosed into a wall): then the car can still turn itself away.
  let bite = Math.min(1, Math.abs(speed) / 5) / (1 + Math.abs(speed) / STEER_SOFTENS);
  if (pedal !== 0) bite = Math.max(bite, 0.3);
  if (sliding) bite = Math.max(bite, 0.75) * DRIFT_TURN;
  const direction = Math.abs(speed) > 0.5 ? Math.sign(speed) : Math.sign(pedal);
  let turn = clamp(input.steer, -1, 1) * TURN_RATE * bite * direction * dt;
  // The tyres only hold so much sideways pull: asked to turn harder at speed, the car runs wide
  // and scrubs off speed. A handbrake drift is already sliding, so it can swing the nose round.
  let pushing = 0;
  if (!sliding && Math.abs(speed) > 1) {
    const most = (handling.cornering * G * grip / Math.abs(speed)) * dt;
    if (Math.abs(turn) > most) {
      pushing = 1 - most / Math.abs(turn);
      turn = Math.sign(turn) * most;
      speed = Math.sign(speed) * Math.abs(speed) * (1 - PUSH_SCRUB * pushing * dt);
    }
  }
  // A heavy car takes a moment to swing into a turn and to settle out of it. A handbrake drift
  // flings the nose round regardless, so it's left alone (and the car carries on swinging after).
  let yawRate = 0;
  if (handling.steerLag > 0 && dt > 0) {
    const was = car.yawRate ?? 0;
    yawRate = sliding ? turn / dt : was + (turn / dt - was) * (1 - Math.exp(-dt / handling.steerLag));
    if (Math.abs(yawRate) < 1e-4) yawRate = 0;
    turn = yawRate * dt;
  }
  // A knock's spin swings the nose round while the car slides on the way it was going.
  const spin = fadeSpin(car.spin ?? 0, grip, dt);
  const heading = car.heading - turn + spin * dt;

  // Drifting: while sliding, the way the car moves lags behind its nose; once
  // the tyres grip again it pulls back in line.
  let drift = (car.drift ?? 0) + spin * dt;
  if (sliding) {
    drift = clamp((drift - turn) * Math.exp(-DRIFT_FOLLOW * grip * dt), -MOST_DRIFT, MOST_DRIFT);
  } else {
    // On a slippery road part of the turn becomes a slide, and the tyres take longer to pull it straight.
    const slip = (1 - grip) * Math.min(1, Math.abs(speed) / SLIPS_FROM);
    // While the car spins from a knock the tyres hardly hold, so it slides on the way it was going.
    drift = clamp((drift - turn * slip) * Math.exp(-REGRIP * grip * dt / (1 + Math.abs(spin))), -MOST_DRIFT, MOST_DRIFT);
    // A last sliver of slide snaps straight, unless you're steering into a slide right now.
    if ((Math.abs(drift) < 0.02 && turn * slip === 0) || Math.abs(speed) < 1) drift = 0;
  }
  if (drift !== 0) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) * (1 - SCRUB * Math.abs(Math.sin(drift)) * dt));
  if (spin !== 0) speed *= 1 - SPIN_SCRUB * Math.min(1, Math.abs(spin) / FAST_SPIN) * dt;
  const moving = heading - drift;

  const next: CarState = {
    x: car.x + Math.sin(moving) * speed * dt,
    z: car.z + Math.cos(moving) * speed * dt,
    heading,
    speed,
  };
  if (drift !== 0) next.drift = drift;
  if (pushing > 0) next.pushing = pushing;
  if (yawRate !== 0) next.yawRate = yawRate;
  if (spin !== 0) next.spin = spin;
  return next;
}

/** A spin fades as the tyres grip (slower on a slippery road), and stops once it's slow. */
function fadeSpin(spin: number, grip: number, dt: number): number {
  if (spin === 0) return 0;
  const faded = spin * Math.exp(-SPIN_FADE * (0.4 + 0.6 * grip) * dt);
  return Math.abs(faded) < SPIN_STOPS ? 0 : faded;
}

/** A knock spins the car this fast (radians per second) for every m/s of speed it costs, per metre off its middle, fully sideways... */
const SPIN_PER_KNOCK = 0.42;
/** ...when it costs at least this much speed (m/s): softer knocks don't spin it... */
const SPINS_FROM = 2.5;
/** ...and at most this fast. */
export const MOST_SPIN = 6;

/**
 * How fast a knock sets the car spinning (radians per second; + swings its nose to its left).
 * The knock pushes along (nx, nz), costs the car `impact` m/s, and lands `along` metres in front
 * of the car's middle (behind, if negative). A knock straight on the nose or tail doesn't spin it;
 * one that catches a corner at an angle does, more the further it is from the middle.
 */
export function spinFromKnock(heading: number, nx: number, nz: number, impact: number, along: number): number {
  if (Math.abs(impact) < SPINS_FROM) return 0;
  // How much of the push is sideways, towards the car's left (+) or right (-).
  const sideways = nx * Math.cos(heading) - nz * Math.sin(heading);
  return clamp(SPIN_PER_KNOCK * Math.abs(impact) * along * sideways, -MOST_SPIN, MOST_SPIN);
}

/**
 * The car moving at (vx, vz) on the map after being shoved, facing the way it was: it slides
 * the way it was pushed, as in a drift, rather than going straight on where its nose points.
 */
export function slideAt(car: CarState, vx: number, vz: number): CarState {
  const fast = Math.hypot(vx, vz);
  const next: CarState = { x: car.x, z: car.z, heading: car.heading, speed: car.speed };
  if (car.spin) next.spin = car.spin;
  if (car.yawRate) next.yawRate = car.yawRate;
  if (fast < 0.5) { next.speed = 0; return next; }
  const going = Math.atan2(vx, vz);
  // Rolling backwards counts as reversing, sliding the other way from the tail.
  const backwards = Math.abs(angleBetween(car.heading, going)) > Math.PI / 2;
  next.speed = backwards ? -fast : fast;
  const drift = clamp(angleBetween(backwards ? going + Math.PI : going, car.heading), -MOST_DRIFT, MOST_DRIFT);
  if (Math.abs(drift) > 0.01) next.drift = drift;
  return next;
}

/** Running wide only shows (front tyre marks, smoke, extra lean) from this far past the grip... */
const SCRUB_FROM = 0.15;
/** ...fully from this far. */
const SCRUB_FULL = 0.5;

/**
 * How hard the front tyres are scrubbing as the car runs wide past its grip: 0 within it or
 * barely past, up to 1 well past it. Drives the front tyre marks, smoke and extra body lean.
 */
export function scrubbing(car: CarState): number {
  const pushing = car.pushing ?? 0;
  if (pushing < SCRUB_FROM || Math.abs(car.speed) < DRIFT_SPEED) return 0;
  return Math.min(1, (pushing - SCRUB_FROM) / (SCRUB_FULL - SCRUB_FROM));
}

/** In the air the wheels can't steer the car, but you can still twist it a little for style. */
const AIR_TURN = 0.8;

/**
 * Moves a flying car on: it keeps its speed and the way it's going (the
 * pedals do nothing). Steering twists the nose, so it lands a little
 * sideways, sliding, as in a drift.
 */
export function glide(car: CarState, steer: number, dt: number): CarState {
  const turn = clamp(steer, -1, 1) * AIR_TURN * Math.sign(car.speed || 1) * dt;
  // A spin carries on through the air: no tyres touch the ground to stop it.
  const spin = car.spin ?? 0;
  const heading = car.heading - turn + spin * dt;
  const drift = clamp((car.drift ?? 0) - turn + spin * dt, -MOST_DRIFT, MOST_DRIFT);
  const moving = heading - drift;
  const next: CarState = {
    x: car.x + Math.sin(moving) * car.speed * dt,
    z: car.z + Math.cos(moving) * car.speed * dt,
    heading,
    speed: car.speed,
  };
  if (drift !== 0) next.drift = drift;
  if (spin !== 0) next.spin = spin;
  return next;
}

/** The wheel goes over at half its usual speed (see `steerSpeed`) by this fast (m/s), so a tap at speed is a small correction... */
const STEER_CALMS = 25;
/** ...comes back to the middle this many times quicker, however fast the car's going, so letting go stops the turn... */
const STEER_BACK = 1.6;
/** ...and is flung over this fast (full locks per second) in a handbrake drift, whatever the car. */
const DRIFT_STEER = 7;

/**
 * Eases the steering from `now` towards the keys or stick held (`wanted`, -1 to 1) over `dt`
 * seconds, so it turns in smoothly rather than snapping to full lock: more gently the faster the
 * car is going (`speed`, m/s), and as quick as ever in a handbrake drift (`sliding`).
 */
export function easeSteer(now: number, wanted: number, dt: number, speed: number, handling: Handling, sliding = false): number {
  const turningIn = wanted !== 0 && Math.sign(wanted) === Math.sign(now || wanted) && Math.abs(wanted) > Math.abs(now);
  const quick = sliding ? DRIFT_STEER : handling.steerSpeed;
  const calm = sliding ? 1 : 1 + Math.abs(speed) / STEER_CALMS;
  const step = (turningIn ? quick / calm : quick * STEER_BACK) * dt;
  return Math.abs(wanted - now) <= step ? wanted : now + Math.sign(wanted - now) * step;
}

/** A glancing knock loses this share of the speed for every bit of "into" (0 scraping along to 1 straight in). */
const SCRAPE_LOSS = 0.45;
/** ...and turns the car this share of the way to running along the wall, so the next frames hardly lose any more. */
const TURN_ALONG = 0.6;
/** Hits squarer than this (0 to 1) bounce the car back. */
const HEAD_ON = 0.75;

/**
 * After hitting something whose face points along (nx, nz): a head-on hit
 * bounces the car back a little; a glancing blow loses a little speed and
 * turns the car along the wall, so it slides along rather than grinding to
 * a stop. The car is never left stuck: it can always drive away.
 */
export function bump(car: CarState, nx: number, nz: number): CarState {
  const way = Math.sign(car.speed) || 1;
  // The way the car is going (backwards when reversing).
  const mx = Math.sin(car.heading) * way, mz = Math.cos(car.heading) * way;
  // How square-on the hit is, 0 (scraping along) to 1 (straight into it).
  const into = -(mx * nx + mz * nz);
  if (into <= 0) return car; // moving away already
  // A knock straightens out any drift.
  if (into > HEAD_ON) return { x: car.x, z: car.z, heading: car.heading, speed: -car.speed * 0.25 };
  // Along the wall, the same way the car was going.
  const ax = mx + nx * into, az = mz + nz * into;
  const along = Math.atan2(ax * way, az * way);
  const heading = car.heading + angleBetween(car.heading, along) * TURN_ALONG;
  return { x: car.x, z: car.z, heading, speed: car.speed * (1 - SCRAPE_LOSS * into) };
}

/** The smallest turn (radians, -π to π) from angle `from` to angle `to`. */
function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** Miles per hour, for the speedometer. */
export function mph(speed: number): number {
  return Math.round(Math.abs(speed) * 2.237);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
