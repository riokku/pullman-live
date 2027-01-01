/**
 * Jumps for drive mode: over a hill crest, or off the end of a slope, a fast
 * car leaves the ground, flies, and lands with a thump. No physics engine:
 * while on the ground the car sits on it; it takes off when the ground falls
 * away more sharply than its tyres can follow, then falls under gravity
 * until it meets the ground again. 1 unit = 1 m, time in seconds.
 */

/** Gravity while flying (m/s per second): a bit stronger than real, so jumps feel snappy, not floaty. */
export const AIR_GRAVITY = 13;
/** The car leaves the ground when following it would need more than this downward pull (m/s per second). */
const STICK = 9;
/** Take-offs get a little extra lift, for more air. */
const KICK = 1.35;
/** Never thrown upwards faster than this (m/s), even off a steep bank. */
const MOST_LIFT = 7;
/** Too slow for jumps below this speed (m/s, about 18 mph). */
const JUMP_SPEED = 8;
/** The car looks this far ahead and behind for the shape of the ground: the distance covered in this many seconds... */
const LOOK_TIME = 0.15;
/** ...but at least this many metres. */
const LOOK_MIN = 2;
/** Still rising within this many seconds of take-off, touching the ground isn't a landing. */
const CLEARING = 0.1;

/** The car's height above the map, and whether it's flying. */
export interface Air {
  /** height of the car's base (metres) */
  y: number;
  /** upward speed while flying (m/s) */
  vy: number;
  flying: boolean;
  /** seconds in the air so far */
  airtime: number;
}

export interface AirStep {
  air: Air;
  /** true on the frame the car leaves the ground */
  launched: boolean;
  /** on the frame it lands: how fast it came down (m/s) and how long it flew (s) */
  landed: { impact: number; airtime: number } | null;
}

/** On the ground at height y. */
export function grounded(y: number): Air {
  return { y, vy: 0, flying: false, airtime: 0 };
}

/**
 * Moves the car's height on by `dt` seconds, at (x, z), heading along
 * (fx, fz) at `speed` m/s (negative when reversing). `groundAt` gives the
 * ground's height anywhere.
 */
export function stepAir(
  air: Air, x: number, z: number, fx: number, fz: number, speed: number, dt: number,
  groundAt: (x: number, z: number) => number,
): AirStep {
  const ground = groundAt(x, z);
  if (!air.flying) {
    const fast = Math.abs(speed);
    if (fast >= JUMP_SPEED) {
      // Which way it's actually going (backwards when reversing), and how sharply the ground bends there.
      const ux = fx * Math.sign(speed), uz = fz * Math.sign(speed);
      const look = Math.max(LOOK_MIN, fast * LOOK_TIME);
      const slopeBehind = (ground - groundAt(x - ux * look, z - uz * look)) / look;
      const slopeAhead = (groundAt(x + ux * look, z + uz * look) - ground) / look;
      const pull = (fast * fast * (slopeAhead - slopeBehind)) / look;
      // ...but only once the ground just in front drops below the line the car is on, so it doesn't hop before an edge.
      const step = Math.max(0.3, fast * dt * 1.5);
      const fallingAway = groundAt(x + ux * step, z + uz * step) < ground + slopeBehind * step - 0.01;
      if (pull < -STICK && fallingAway) {
        const vy = Math.min(MOST_LIFT, fast * slopeBehind * KICK);
        return { air: { y: ground, vy, flying: true, airtime: 0 }, launched: true, landed: null };
      }
    }
    return { air: grounded(ground), launched: false, landed: null };
  }
  const vy = air.vy - AIR_GRAVITY * dt;
  const y = air.y + vy * dt;
  const airtime = air.airtime + dt;
  // Leaving just before an edge, a fast car may still brush the last of the slope: that's no landing.
  if (y <= ground && vy > 0 && airtime < CLEARING) return { air: { y: ground, vy, flying: true, airtime }, launched: false, landed: null };
  if (y <= ground) return { air: grounded(ground), launched: false, landed: { impact: Math.max(0, -vy), airtime } };
  return { air: { y, vy, flying: true, airtime }, launched: false, landed: null };
}
