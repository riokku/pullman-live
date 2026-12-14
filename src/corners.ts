/**
 * Rounding corners for the made-up traffic and the people out walking: rather than running
 * straight to a corner of the street and snapping round it, they follow a smooth curve from one
 * stretch onto the next, keeping to their side of the road. The traffic also slows down for a
 * sharp turn and picks up speed again after it, and blinks its turn signal at a junction.
 * Pure rules, so they can be tested; `ambient.ts` moves everyone by them. 1 unit = 1 m, time in seconds.
 */

/** A turn is spread over at most this far either side of the corner (metres)... */
export const CORNER_REACH = 7;
/** ...and taken at a speed that keeps the sideways pull under this (m/s per second)... */
const SIDEWAYS_PULL = 2.6;
/** ...braking gently for it, at this much (m/s per second)... */
const BRAKING = 2.2;
/** ...and pulling away after it at this much. */
const PULLING_AWAY = 1.6;
/** A turn this sharp or more (radians, about 25°) at a junction gets a turn signal... */
export const SIGNAL_TURN = 0.45;
/** ...from this far before the corner (metres)... */
export const SIGNAL_FROM = 30;
/** ...blinking this many times a second. */
const BLINKS_PER_SECOND = 1.5;

/** Where someone is on a turn, and which way they face (radians, 0 towards +z, like the cars). */
export interface OnTurn { x: number; z: number; heading: number }

/**
 * How far either side of corner n, on the way from a through n to b, the turn is spread (metres):
 * `CORNER_REACH`, or less on short stretches so the turns at each end of a stretch never overlap.
 */
export function turnReach(ax: number, az: number, nx: number, nz: number, bx: number, bz: number): number {
  return Math.min(CORNER_REACH, Math.hypot(nx - ax, nz - az) / 2, Math.hypot(bx - nx, bz - nz) / 2);
}

/**
 * The turn at corner n, from a stretch coming from a onto one going to b (positive turns right,
 * negative left, in radians; 0 straight on, ±π back the way it came). x is east, z is south, as on the map.
 */
export function turnAngle(ax: number, az: number, nx: number, nz: number, bx: number, bz: number): number {
  // (Headings grow turning left: facing south, +z, the right-hand side is west, -x.)
  return -angleBetween(Math.atan2(nx - ax, nz - az), Math.atan2(bx - nx, bz - nz));
}

/**
 * The spot `s` of the way (0 to 1) along the curve round corner n, from `turnReach` before it on
 * the stretch from a to `turnReach` after it on the stretch to b, keeping `right` metres to the
 * right of the line (like driving on the right). Halfway (s = 0.5) it's level with the corner.
 */
export function roundCorner(ax: number, az: number, nx: number, nz: number, bx: number, bz: number, right: number, s: number, out: OnTurn): OnTurn {
  const reach = turnReach(ax, az, nx, nz, bx, bz);
  const la = Math.hypot(nx - ax, nz - az) || 1, lb = Math.hypot(bx - nx, bz - nz) || 1;
  const ux = (nx - ax) / la, uz = (nz - az) / la, vx = (bx - nx) / lb, vz = (bz - nz) / lb;
  // The right-hand side of each stretch (x east, z south).
  const rax = -uz, raz = ux, rbx = -vz, rbz = vx;
  // Where the curve starts and ends: on each stretch's lane, `reach` from the corner.
  const p0x = nx - ux * reach + rax * right, p0z = nz - uz * reach + raz * right;
  const p2x = nx + vx * reach + rbx * right, p2z = nz + vz * reach + rbz * right;
  // It bends towards where the two lanes meet; turning right round (at a dead end), it swings out
  // past the corner and back; for a turn too short for its lanes to meet within it, it cuts across.
  const cos = ux * vx + uz * vz;
  const meet = Math.abs(right) * Math.sqrt(Math.max(0, 1 - cos) / Math.max(1e-6, 1 + cos));
  let p1x = (p0x + p2x) / 2, p1z = (p0z + p2z) / 2;
  if (cos <= -0.5) {
    p1x = nx + (ux - vx) * reach * 0.5;
    p1z = nz + (uz - vz) * reach * 0.5;
  } else if (meet < reach * 0.9) {
    p1x = nx + ((rax + rbx) / (1 + cos)) * right;
    p1z = nz + ((raz + rbz) / (1 + cos)) * right;
  }
  const t = Math.min(1, Math.max(0, s)), u = 1 - t;
  out.x = u * u * p0x + 2 * u * t * p1x + t * t * p2x;
  out.z = u * u * p0z + 2 * u * t * p1z + t * t * p2z;
  const dx = u * (p1x - p0x) + t * (p2x - p1x), dz = u * (p1z - p0z) + t * (p2z - p1z);
  out.heading = dx === 0 && dz === 0 ? Math.atan2(vx, vz) : Math.atan2(dx, dz);
  return out;
}

/** The speed to take a turn of `angle` radians spread over `reach` metres either side of the corner at (m/s). */
export function turnSpeed(angle: number, reach: number): number {
  const half = Math.min(Math.abs(angle), 3) / 2;
  if (half < 1e-3) return Infinity;
  // The curve is about as tight as a circle this big.
  const radius = Math.max(1, reach / Math.tan(half));
  return Math.sqrt(SIDEWAYS_PULL * radius);
}

/** How fast a car may go `before` metres short of a turn it can take at `speed` (m/s), braking gently for it. */
export function slowingFor(before: number, speed: number): number {
  return Math.sqrt(speed * speed + 2 * BRAKING * Math.max(0, before));
}

/** How fast a car may go `after` metres beyond a turn it took at `speed` (m/s), pulling away gently. */
export function pullingAway(after: number, speed: number): number {
  return Math.sqrt(speed * speed + 2 * PULLING_AWAY * Math.max(0, after));
}

/**
 * Which turn signal shows, `clock` seconds in: 1 the left, -1 the right, 0 neither, blinking on
 * and off, for a car turning by `angle` radians (positive right) at a junction.
 */
export function blinker(angle: number, clock: number): number {
  if (Math.abs(angle) < SIGNAL_TURN) return 0;
  const on = (clock * BLINKS_PER_SECOND) % 1 < 0.5;
  return on ? (angle > 0 ? -1 : 1) : 0;
}

/** The smallest turn (radians, -π to π) from angle `from` to angle `to`. */
function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
