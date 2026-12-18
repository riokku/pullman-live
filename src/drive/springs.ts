/**
 * The car body's springs in drive mode, for a bouncy storybook feel: the
 * body bobs up and down on its wheels, rocks forward and back and side to
 * side, and squashes like a cartoon on a hard crash or a big landing, then
 * wobbles back into shape. Only the picture moves: none of this changes how
 * the car drives, bumps into things or scores. 1 unit = 1 m, time in seconds.
 *
 * Each spring is a weight on a spring with a little friction (a damped
 * spring). With less friction than it takes to stop dead, it swings past where
 * it's settling and back a few times before it comes to rest: the wobble.
 */

/** One spring: where it is now and how fast it's moving. */
export interface Spring {
  pos: number;
  vel: number;
}

/** How a spring swings: how many times a second it would bounce, and how quickly the bouncing dies away (0 never, 1 not at all). */
export interface Swing {
  /** bounces a second, without friction */
  rate: number;
  /** 0 bounces for ever, 1 settles without a single swing past */
  damping: number;
}

/** The body bobbing up and down on its springs: about two bounces a second, dying away over a second or so. */
export const BOB: Swing = { rate: 2.2, damping: 0.32 };
/** Leaning in a turn and dipping under the brakes: a little quicker, so the car rocks back past level once when you stop. */
export const ROCK: Swing = { rate: 2.6, damping: 0.38 };
/** The cartoon squash: quick and wobbly, like jelly. */
export const JELLY: Swing = { rate: 4.5, damping: 0.22 };

/** The body bobs at most this far (metres) above or below where it sits. */
export const MOST_BOB = 0.22;
/** A squash flattens the body by at most this share of its size along one direction. */
export const MOST_SQUASH = 0.35;

/** A spring at rest. */
export const AT_REST: Spring = { pos: 0, vel: 0 };

/** Springs never step further than this (seconds) at once, so a slow frame can't make them fly apart. */
const LONGEST_STEP = 1 / 120;

/**
 * Moves a spring on by `dt` seconds as it swings towards `target`, in small
 * steps so it stays steady however slow the frame. Returns a new spring.
 */
export function stepSpring(spring: Spring, target: number, swing: Swing, dt: number): Spring {
  if (!(dt > 0)) return spring;
  const omega = 2 * Math.PI * swing.rate;
  const stiffness = omega * omega;
  const friction = 2 * swing.damping * omega;
  let { pos, vel } = spring;
  const steps = Math.ceil(dt / LONGEST_STEP);
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    vel += (-(pos - target) * stiffness - vel * friction) * h;
    pos += vel * h;
  }
  return { pos, vel };
}

/** Gives a spring a push: `speed` added to how fast it's moving (as a bump or landing does). */
export function kick(spring: Spring, speed: number): Spring {
  return { pos: spring.pos, vel: spring.vel + speed };
}

/** Keeps a spring within `most` either side of rest, stopping it if it hits the end. */
export function limit(spring: Spring, most: number): Spring {
  if (Math.abs(spring.pos) <= most) return spring;
  return { pos: Math.sign(spring.pos) * most, vel: 0 };
}

/** How squashed the body is along each of its own directions (0 none, up to `MOST_SQUASH`): side to side, up and down, nose to tail. */
export interface Squash {
  side: number;
  tall: number;
  long: number;
}

/**
 * How much to stretch the body along each direction (1 = as built) for a
 * squash: flattened one way, it bulges out the other two ways by half as much,
 * like a squeezed ball, so it seems to keep its size.
 */
export function squashScale(squash: Squash): { x: number; y: number; z: number } {
  const clampSquash = (v: number) => Math.max(-MOST_SQUASH, Math.min(MOST_SQUASH, v));
  const side = clampSquash(squash.side), tall = clampSquash(squash.tall), long = clampSquash(squash.long);
  return {
    x: 1 - side + 0.5 * (tall + long),
    y: 1 - tall + 0.5 * (side + long),
    z: 1 - long + 0.5 * (side + tall),
  };
}

/**
 * Which way a knock squashes the body: a hit on the nose or tail squashes it
 * nose to tail, a hit on a side squashes it side to side, in the share the hit
 * comes from each way. `nx`, `nz` is the way the knock pushes the car (on the
 * map), `heading` the way the car faces; `strength` 0 to 1.
 */
export function squashFromKnock(nx: number, nz: number, heading: number, strength: number): { side: number; long: number } {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const along = Math.abs(nx * fx + nz * fz);
  const across = Math.abs(nx * fz - nz * fx);
  const total = along + across || 1;
  return { side: (strength * across) / total, long: (strength * along) / total };
}

/**
 * Where the car's front and back wheels cross a road's edge (on or off the
 * street, over the curb or the edge of the tarmac) between two frames: each
 * crossing gives the body a little hop at that end. Returns which ends crossed.
 */
export function curbCrossings(
  wasOnRoad: { front: boolean; back: boolean },
  nowOnRoad: { front: boolean; back: boolean },
): { front: boolean; back: boolean } {
  return { front: wasOnRoad.front !== nowOnRoad.front, back: wasOnRoad.back !== nowOnRoad.back };
}
