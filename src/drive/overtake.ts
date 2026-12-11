/**
 * Hurried drivers: some traffic drives quicker than the rest, and on a clear straight it pulls out
 * round a slower car (or you) into the other side of the road, passes and pulls back in. Pure
 * rules, so they can be tested; `ambient.ts` moves the cars by them.
 */

/** This share of the traffic is in a hurry... */
export const HURRIED_SHARE = 0.15;
/** ...driving at this speed (m/s: 30 to 37 mph) where the rest drive at 16 to 29 mph. */
export const HURRIED_SPEED: [number, number] = [13.5, 16.5];

/** A hurried car passes a car only if it's at least this much faster (m/s), and that car is moving at least this fast, not queueing... */
const FASTER_BY = 2;
export const STILL_MOVING = 4;
/** ...while within this far behind it (metres, middle to middle)... */
const PASS_FROM: [number, number] = [5, 22];
/** ...taking this long to move across to the other side of the road and back (seconds)... */
export const LANE_CHANGE = 1.6;
/** ...and pulling back in only once this far ahead of it (metres, middle to middle). */
export const BACK_IN_AHEAD = 9;
/** It can't see how fast oncoming traffic is coming, so it allows for this speed (m/s). */
const ONCOMING_SPEED = 13;
/** A car in the lane closer than this front to back (metres) is alongside: it doesn't pull back in on top of it. */
export const ALONGSIDE = 5.5;
/** Pulling back in, it wants its lane clear this far ahead too (metres, middle to middle). */
export const ROOM_AHEAD = 7;
/** An oncoming car this close (metres) once it has pulled out: it gives up and pulls back in. */
export const GIVE_UP_WITHIN = 70;
/** Giving up but with a car alongside, it brakes to drop back behind it, this much slower than it (m/s). */
const DROP_BACK = 4;

/** How long passing a car takes, out and back included (seconds), and the road it covers doing it (metres). */
export function passTakes(mine: number, theirs: number, gap: number): { seconds: number; road: number } {
  const gain = Math.max(0.5, mine - theirs);
  // From `gap` behind to `BACK_IN_AHEAD` ahead, gaining on it the whole time, then back in.
  const seconds = (gap + BACK_IN_AHEAD) / gain + LANE_CHANGE;
  return { seconds, road: mine * seconds };
}

/**
 * Whether a car at `mine` m/s, `gap` metres behind a car at `theirs` m/s in its lane, pulls out to
 * pass it: only if it's much faster, with `straight` metres of road ahead before a corner or bend
 * and the other side of the road clear for `clear` metres (allowing for oncoming traffic coming).
 */
export function wantsToPass(mine: number, theirs: number, gap: number, straight: number, clear: number): boolean {
  if (mine - theirs < FASTER_BY || theirs < STILL_MOVING || gap < PASS_FROM[0] || gap > PASS_FROM[1]) return false;
  const { seconds, road } = passTakes(mine, theirs, gap);
  return straight >= road && clear >= road + ONCOMING_SPEED * seconds;
}

/** A car passing another: which (-1 for you), how far through, and since when (seconds in this part). */
export interface Pass {
  /** the car it's passing (its number), or -1 for the car you drive */
  other: number;
  /** pulling out, going by, or pulling back in */
  phase: 'out' | 'by' | 'in';
  t: number;
  /** seconds it has sat stuck out there, unable to pull back in */
  stuck: number;
}

/** Stuck out there this long (seconds, sitting still with something coming), it squeezes back in anyway, so traffic never jams for good. */
export const SQUEEZE_AFTER = 4;

/** A pass begun on car `other`. */
export function startPass(other: number): Pass {
  return { other, phase: 'out', t: 0, stuck: 0 };
}

/** How a pass is going, this frame. */
export interface PassingNow {
  /** how far in front the car being passed is (metres; negative once behind) */
  ahead: number;
  /** an oncoming car too close, the straight running out, or the car being passed slowing to a crawl: it gives up */
  blocked: boolean;
  /** no car in its lane alongside or just ahead, so it can pull back in */
  laneFree: boolean;
  /** sitting still (m/s under 0.5) */
  still: boolean;
}

/**
 * The pass `dt` seconds on (see `PassingNow`). Blocked, it gives up and pulls back in. It pulls
 * back in only where its lane is free, waiting out there till it is (unless stuck there too long).
 * Back in its lane, the pass is over (null).
 */
export function stepPass(pass: Pass, now: PassingNow, dt: number): Pass | null {
  const { ahead, blocked } = now;
  const t = pass.t + dt;
  if (pass.phase === 'out') {
    // Giving up while pulling out: back in from as far out as it got.
    if (blocked) return { ...pass, phase: 'in', t: Math.max(0, LANE_CHANGE - pass.t) };
    return t >= LANE_CHANGE ? { ...pass, phase: 'by', t: 0 } : { ...pass, t };
  }
  if (pass.phase === 'by') {
    if ((ahead < -BACK_IN_AHEAD && now.laneFree) || blocked) return { ...pass, phase: 'in', t: 0 };
    return { ...pass, t };
  }
  // Pulling back in: not on top of a car in its lane, unless stuck out there.
  const stuck = now.still && blocked && !now.laneFree ? pass.stuck + dt : 0;
  if (!now.laneFree && stuck < SQUEEZE_AFTER) return { ...pass, stuck };
  return t >= LANE_CHANGE ? null : { ...pass, t, stuck };
}

/**
 * How fast a passing car may go (m/s, at most `mine`): waiting to pull back in with something coming
 * (`blocked`), it brakes to drop back behind the car alongside in its lane (going at `alongside`).
 */
export function passSpeed(pass: Pass, blocked: boolean, laneFree: boolean, alongside: number, mine: number): number {
  if (pass.phase !== 'in' || laneFree || !blocked) return mine;
  return Math.max(0, Math.min(mine, alongside - DROP_BACK));
}

/** A car coming straight at another in its path (passing, or being met by one passing) is seen this far off (metres)... */
const MEET_WITHIN = 60;
/** ...and both brake to stop this far apart (middle to middle). */
const MEET_STOP = 9;

/**
 * How much of its usual speed a car drives at for `other` coming straight at it in its path (a car
 * out passing, or one met while passing): it brakes to stop short. 1 when nothing's coming.
 */
export function meetHeadOn(car: { x: number; z: number; heading: number }, other: { x: number; z: number; heading: number }): number {
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
  const dx = other.x - car.x, dz = other.z - car.z;
  const ahead = dx * fx + dz * fz, side = -dx * fz + dz * fx;
  if (Math.cos(other.heading - car.heading) > -0.7 || ahead <= 0 || ahead > MEET_WITHIN || Math.abs(side) > 2.2) return 1;
  return Math.min(1, Math.max(0, (ahead - MEET_STOP) / (MEET_WITHIN - MEET_STOP)));
}

const ease = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** How far across the road the pass has taken it (metres, negative: towards the middle and beyond), with lanes `across` apart. */
export function passOffset(pass: Pass, across: number): number {
  if (pass.phase === 'by') return -across;
  const out = ease(pass.t / LANE_CHANGE);
  return -across * (pass.phase === 'out' ? out : 1 - out);
}

/**
 * How much a car turns off its lane's line (radians, positive to the left, like heading),
 * moving sideways at `sideways` m/s (positive towards the kerb, its right) while going along at `speed`.
 */
export function sidewaysTurn(sideways: number, speed: number): number {
  return -Math.atan2(sideways, Math.max(1, Math.abs(speed)));
}
