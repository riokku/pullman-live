/**
 * The people out walking and the car you drive (Chris's pick): someone who sees the car coming at
 * them jumps clear with a hop, stamps their feet at you and walks back to their path. Come at them
 * too fast to get out of the way and they get a big cartoon bump instead (Chris asked for it more
 * exaggerated): flung high and far, the faster you were going the further, turning a full backflip
 * in the air, they bounce as they land, lie there a moment, get up, stagger about dizzily, stamp at
 * you and walk on. Nobody is ever hurt. Pure rules, so
 * they can be tested; `ambient.ts` moves the people by them. 1 unit = 1 m, time in seconds.
 */

/** People watch for a car coming at them this far ahead of it (metres)... */
export const WATCH_AHEAD = 10;
/** ...in a strip this far either side of its middle (metres: half a car, half a person and a little room)... */
export const IN_THE_WAY = 1.7;
/** ...and jump clear if it will reach them in at least this long (seconds); any sooner, they don't make it. */
export const TIME_TO_JUMP = 0.55;
/** The car touches someone this far in front of its middle (metres)... */
const TOUCHES_AHEAD = 2.6;
/** ...and this far to either side. */
const TOUCHES_SIDE = 1.2;
/** A car slower than this (m/s) never knocks anyone over: they just step out of its way. */
export const GENTLE = 3;
/** Someone just bumped or jumping clear can't be bumped again for this long (seconds). */
const SETTLES = 1;

/** How a jump clear or a bump goes: when each part ends (seconds from the start). */
const LEAP = { hop: 0.45, stamp: 1.6, back: 2.8 };
const BUMP = { thrown: 0.95, bounce: 1.3, lying: 2.1, up: 2.7, dizzy: 3.5, stamp: 4.5, back: 6.0 };
/** How high a hop goes (metres). */
const HOP_HIGH = 0.45;
/** How high a bump throws someone (metres): this much, and this much more for every m/s of the car, up to the most. */
const THROWN_HIGH = 1.2;
const THROWN_HIGH_PER_SPEED = 0.18;
const THROWN_HIGHEST = 4.5;
/** How far a bump throws someone (metres): this much, and this much more for every m/s of the car, up to the most. */
const THROWN_FAR = 3;
const THROWN_FAR_PER_SPEED = 0.55;
const THROWN_FARTHEST = 14;
/** How high they bounce as they land (metres). */
const BOUNCE_HIGH = 0.35;
/** How far their middle is above their feet (metres): a flip turns them about it. */
const MIDDLE = 0.85;
/** How far they sway about, dizzy, once they're up (radians either way). */
const DIZZY_SWAY = 0.7;

/** The car you drive, as people see it. */
export interface Coming { x: number; z: number; heading: number; speed: number }

/** Someone getting out of the car's way, or bumped by it. */
export interface Dodge {
  kind: 'leap' | 'bump';
  /** seconds since it began */
  age: number;
  /** the way they're thrown or jump: a unit direction on the ground (x east, z south) */
  dx: number;
  dz: number;
  /** how far they end up from where they started (metres) */
  far: number;
  /** how far from their path they were when it began (metres, x and z: 0 unless they were already dodging) */
  bx: number;
  bz: number;
  /** the way they face to stamp at you (radians, 0 towards +z): towards where the car was */
  face: number;
  /** how high a bump throws them (metres); a jump clear doesn't use it */
  high?: number;
}

/** Someone out walking who jumped clear of the car you drive, or was bumped by it: which of them (their number in `peopleSpots`), and where. */
export interface Startle { who: number; kind: Dodge['kind']; x: number; y: number; z: number }

/** Where someone is and how they stand, partway through a dodge. */
export interface Pose {
  /** how far they are from their spot on the path (metres, x and z) */
  ox: number;
  oz: number;
  /** how high off the ground (metres) */
  up: number;
  /** how far they've tipped over backwards, away from the car (radians: π/2 is lying flat) */
  tip: number;
  /** a backflip on top of the tip, turning the same way (radians, 0 to 2π while they fly, else 0) */
  flip: number;
  /** which way they face (radians), or null to face along their path */
  face: number | null;
  /** how hard they're stamping their feet: 0 still, 1 stamping */
  stamp: number;
}

/**
 * Whether someone at (x, z) has to get out of the car's way: a new dodge (a jump clear, or a bump
 * if it's already on them), or null if it isn't coming at them. `luck` (0 to 1) picks which way to
 * jump when they're right in the middle of its path.
 */
export function sizeUp(x: number, z: number, car: Coming, luck: number): Dodge | null {
  const way = Math.sign(car.speed) || 1;
  const fx = Math.sin(car.heading) * way, fz = Math.cos(car.heading) * way;
  const rx = x - car.x, rz = z - car.z;
  const ahead = rx * fx + rz * fz;
  // Positive to the left of the way the car is going (x east, z south: left of south is east).
  const side = rx * fz - rz * fx;
  const speed = Math.abs(car.speed);
  const touching = ahead > -TOUCHES_AHEAD && ahead < TOUCHES_AHEAD && Math.abs(side) < TOUCHES_SIDE;
  if (touching && speed >= GENTLE && (ahead - 1) / speed < TIME_TO_JUMP) {
    // Too late to jump: bumped back along the way the car's going, and a little out to the side.
    const out = (side === 0 ? (luck < 0.5 ? 1 : -1) : Math.sign(side)) * 0.5;
    const len = Math.hypot(1, out);
    const dx = (fx + out * fz) / len, dz = (fz - out * fx) / len;
    return {
      kind: 'bump', age: 0, dx, dz, bx: 0, bz: 0, face: Math.atan2(-dx, -dz),
      far: Math.min(THROWN_FARTHEST, THROWN_FAR + speed * THROWN_FAR_PER_SPEED),
      high: Math.min(THROWN_HIGHEST, THROWN_HIGH + speed * THROWN_HIGH_PER_SPEED),
    };
  }
  const coming = ahead > 0 && ahead < WATCH_AHEAD && Math.abs(side) < IN_THE_WAY;
  const nudging = touching && speed < GENTLE && speed > 0.2;
  if (!coming && !nudging) return null;
  const time = (ahead - 2) / Math.max(speed, 0.1);
  if (!nudging && (speed < GENTLE || time < TIME_TO_JUMP)) return null;
  // Jumping clear: straight out to the side they're already on.
  const left = side === 0 ? luck < 0.5 : side > 0;
  const dx = left ? fz : -fz, dz = left ? -fx : fx;
  return { kind: 'leap', age: 0, dx, dz, far: IN_THE_WAY + 0.6 - Math.abs(side), bx: 0, bz: 0, face: Math.atan2(-fx, -fz) };
}

/** Whether someone who's dodging can be knocked again (they can, once they've had a moment to land). */
export function canBeBumped(d: Dodge): boolean {
  return d.kind === 'leap' ? d.age > LEAP.hop : d.age > SETTLES + BUMP.thrown;
}

/** Whether a dodge is over: they're back on their path, walking on. */
export function dodged(d: Dodge): boolean {
  return d.age >= (d.kind === 'leap' ? LEAP.back : BUMP.back);
}

/** Where someone is and how they stand, partway through dodge `d`. */
export function dodgePose(d: Dodge, out: Pose): Pose {
  const t = d.age;
  out.up = 0;
  out.tip = 0;
  out.flip = 0;
  out.stamp = 0;
  out.face = d.face;
  // How far out from where they began (0 to 1), and how far back home to their path (1 still out, 0 home).
  let away = 1, home = 1, spinX = 0, spinZ = 0;
  if (d.kind === 'leap') {
    if (t < LEAP.hop) {
      // A hop out to the side, facing the way they jump.
      const k = t / LEAP.hop;
      away = easeOut(k);
      out.up = HOP_HIGH * Math.sin(Math.PI * k);
      out.face = Math.atan2(d.dx, d.dz);
    } else if (t < LEAP.stamp) {
      out.stamp = 1;
    } else {
      home = 1 - easeInOut((t - LEAP.stamp) / (LEAP.back - LEAP.stamp));
      out.face = null;
    }
  } else if (t < BUMP.thrown) {
    // Flung high and far, turning a backflip and tipping over to land flat on their back.
    const k = t / BUMP.thrown;
    away = easeOut(k);
    out.up = (d.high ?? THROWN_HIGH) * Math.sin(Math.PI * k);
    out.tip = (Math.PI / 2) * easeOut(k);
    out.flip = 2 * Math.PI * easeInOut(k);
    // Turn about their middle rather than their feet while they're up in the air.
    const turn = out.tip + out.flip, air = Math.sin(Math.PI * k);
    out.up += air * MIDDLE * (1 - Math.cos(turn));
    spinX = -d.dx * air * MIDDLE * Math.sin(turn);
    spinZ = -d.dz * air * MIDDLE * Math.sin(turn);
  } else if (t < BUMP.bounce) {
    // A bounce as they land.
    out.tip = Math.PI / 2;
    out.up = BOUNCE_HIGH * Math.sin(Math.PI * (t - BUMP.thrown) / (BUMP.bounce - BUMP.thrown));
  } else if (t < BUMP.lying) {
    out.tip = Math.PI / 2;
  } else if (t < BUMP.up) {
    out.tip = (Math.PI / 2) * (1 - easeInOut((t - BUMP.lying) / (BUMP.up - BUMP.lying)));
  } else if (t < BUMP.dizzy) {
    // Up, but seeing stars: swaying this way and that.
    const k = (t - BUMP.up) / (BUMP.dizzy - BUMP.up);
    out.face = d.face + DIZZY_SWAY * Math.sin(k * Math.PI * 4) * (1 - k);
  } else if (t < BUMP.stamp) {
    out.stamp = 1;
  } else {
    home = 1 - easeInOut((t - BUMP.stamp) / (BUMP.back - BUMP.stamp));
    out.face = null;
  }
  out.ox = (d.bx + d.dx * d.far * away) * home + spinX;
  out.oz = (d.bz + d.dz * d.far * away) * home + spinZ;
  return out;
}

function easeOut(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  return 1 - (1 - c) * (1 - c);
}

function easeInOut(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
}
