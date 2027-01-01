/**
 * How the camera behind the car trails it: it swings round after the car rather than with it, so
 * in a turn you see the car's side for a moment. Angles in radians, distances in metres, time in
 * seconds. The sums give the same motion however many frames are drawn a second.
 */

/** Something trailing behind an angle that turns: how far behind it is, and the angle it last saw. */
export interface Trail {
  angle: number;
  /** how far the angle has got ahead of it (-π to π) */
  behind: number;
}

/** The camera swings round to be behind the car at least this quickly (share per second)... */
const SWING = 1.8;
/** ...and quicker the further round the side it has been left, so a tight turn never leaves it far behind. */
const SWING_MORE = 2.5;
/**
 * Where the camera looks catches up a little sooner than where it stands, so you see into the
 * corner; much sooner, and the car would slip off the side of a phone's narrow screen.
 */
const LOOK = 3;
/** Longer than this (seconds), a moment is worked out in pieces: the swing's own speed changes as it goes. */
const PIECE = 1 / 60;

/** Where a trail starts: right behind. */
export function settled(angle: number): Trail {
  return { angle, behind: 0 };
}

/** The angle the trail has got to. */
export function trailing(trail: Trail): number {
  return trail.angle - trail.behind;
}

/** The camera's place behind the car, `dt` seconds on, the car now facing `angle`. */
export function swingAfter(trail: Trail, angle: number, dt: number): Trail {
  return follow(trail, angle, dt, SWING, SWING_MORE);
}

/** Which way the camera looks, `dt` seconds on, the car now facing `angle`. */
export function lookAfter(trail: Trail, angle: number, dt: number): Trail {
  return follow(trail, angle, dt, LOOK, 0);
}

function follow(trail: Trail, angle: number, dt: number, rate: number, more: number): Trail {
  if (dt <= 0) return trail;
  const pieces = Math.ceil(dt / PIECE - 1e-6);
  const turned = wrap(angle - trail.angle) / pieces;
  let behind = trail.behind;
  for (let i = 0; i < pieces; i++) {
    behind = lagBehind(behind, turned, rate + more * Math.abs(behind), dt / pieces);
  }
  return { angle, behind: wrap(behind) };
}

/**
 * How far behind something is after `dt` seconds of closing the gap at `rate` (share per second),
 * while what it follows moves `moved` further on, steadily.
 */
export function lagBehind(behind: number, moved: number, rate: number, dt: number): number {
  if (dt <= 0) return behind;
  const steady = moved / dt / rate;
  return steady + (behind - steady) * Math.exp(-rate * dt);
}

/** The same angle, from -π to π. */
function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
