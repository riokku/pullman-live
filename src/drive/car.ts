/**
 * Arcade car handling for drive mode: no physics engine, just a few rules
 * tuned to feel fun. 1 unit = 1 m, time in seconds.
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
}

export interface CarInput {
  /** 1 = accelerate, -1 = brake, then reverse once stopped, 0 = coast */
  pedal: number;
  /** -1 = left, 1 = right */
  steer: number;
}

/** About 55 mph on the road. */
export const TOP_SPEED = 24.5;
/** Off the road (grass, car parks, through hedges) the car bogs down. */
export const OFF_ROAD_TOP_SPEED = 9;
export const REVERSE_TOP_SPEED = 7;
const ACCELERATION = 9;
const BRAKING = 18;
const ROLLING = 1.2;
/** Full lock turn rate in radians per second, reached at low speed. */
const TURN_RATE = 2.1;

/** Moves the car on by `dt` seconds. Returns a new state; the old one is left alone. */
export function stepCar(car: CarState, input: CarInput, dt: number, onRoad: boolean): CarState {
  const top = onRoad ? TOP_SPEED : OFF_ROAD_TOP_SPEED;
  let speed = car.speed;
  const pedal = clamp(input.pedal, -1, 1);
  if (pedal > 0) {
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
  let grip = Math.min(1, Math.abs(speed) / 5) / (1 + Math.abs(speed) / 20);
  if (pedal !== 0) grip = Math.max(grip, 0.3);
  const direction = Math.abs(speed) > 0.5 ? Math.sign(speed) : Math.sign(pedal);
  const heading = car.heading - clamp(input.steer, -1, 1) * TURN_RATE * grip * direction * dt;

  return {
    x: car.x + Math.sin(heading) * speed * dt,
    z: car.z + Math.cos(heading) * speed * dt,
    heading,
    speed,
  };
}

/**
 * After hitting something whose face points along (nx, nz): a glancing blow
 * keeps most of the speed and slides along, a head-on hit bounces the car
 * back a little. The car is never left stuck: it can always drive away.
 */
export function bump(car: CarState, nx: number, nz: number): CarState {
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
  // How square-on the hit is, 0 (scraping along) to 1 (straight into it).
  const into = -(fx * nx + fz * nz) * Math.sign(car.speed);
  if (into <= 0) return car; // moving away already
  const speed = into > 0.75 ? -car.speed * 0.25 : car.speed * (1 - 0.85 * into);
  return { ...car, speed };
}

/** Miles per hour, for the speedometer. */
export function mph(speed: number): number {
  return Math.round(Math.abs(speed) * 2.237);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
