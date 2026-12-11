/**
 * Traffic drivers who wander in their lane: now and then one near the car you drive drifts towards
 * the middle of the road, or towards the kerb, holds there a moment, then notices and steers back,
 * overshooting a little before settling. Pure rules, so they can be tested; `ambient.ts` moves the
 * cars by them.
 */

/** One drift out of the lane and back: how far, which way and how long each part takes. */
export interface Drift {
  /** metres at its widest: positive towards the kerb (the car's right), negative towards the middle of the road */
  size: number;
  /** seconds drifting out */
  out: number;
  /** seconds held out there, not noticing */
  hold: number;
  /** seconds steering back, a little past the lane's middle */
  back: number;
  /** seconds since it began */
  age: number;
}

/** On average, a car near you starts a drift once every this many seconds (with about a dozen cars near you, one every 15 s or so). */
export const DRIFT_EVERY = 180;
/** Only cars this close to the car you drive wander (metres). */
export const DRIFT_NEAR = 80;
/** Drifts towards the middle of the road are this share of them; the rest go towards the kerb. */
const TOWARDS_MIDDLE = 0.65;
/** Towards the middle, a car drifts this far (metres; its side reaches the centre line at about 1.3)... */
const MIDDLE_DRIFT: [number, number] = [0.8, 1.6];
/** ...and towards the kerb, less, as the lane has less room that side. */
const KERB_DRIFT: [number, number] = [0.4, 0.8];
/** Steering back, it goes this share of the drift past the lane's middle... */
const OVERSHOOT = 0.18;
/** ...and settles back over this many seconds. */
const SETTLE = 1.2;

/** Whether a car near you starts a drift this frame, `r` a random number from 0 to 1. */
export function startsDrift(dt: number, r: number): boolean {
  return r < dt / DRIFT_EVERY;
}

/** A drift from three random numbers (0 to 1): which way and how far, how slowly it drifts out, and how long it holds. */
export function newDrift(way: number, size: number, slow: number): Drift {
  const middle = way < TOWARDS_MIDDLE;
  const [least, most] = middle ? MIDDLE_DRIFT : KERB_DRIFT;
  return {
    size: (middle ? -1 : 1) * (least + (most - least) * size),
    out: 1.4 + 1.6 * slow,
    hold: 0.3 + 0.9 * slow,
    back: 0.9 + 0.4 * slow,
    age: 0,
  };
}

/** How long a drift lasts, out, held, back and settled (seconds). */
export function driftLasts(d: Drift): number {
  return d.out + d.hold + d.back + SETTLE;
}

const ease = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** How far the drift has taken the car from its lane's middle, at its age (metres, positive towards the kerb). */
export function driftOffset(d: Drift): number {
  let t = d.age;
  if (t <= 0) return 0;
  if (t < d.out) return d.size * ease(t / d.out);
  t -= d.out;
  if (t < d.hold) return d.size;
  t -= d.hold;
  const past = -OVERSHOOT * d.size;
  if (t < d.back) return d.size + (past - d.size) * ease(t / d.back);
  t -= d.back;
  return t < SETTLE ? past * (1 - ease(t / SETTLE)) : 0;
}

/**
 * How much a drifting car turns off its lane's line (radians, positive to the left, like heading),
 * moving sideways at `sideways` m/s (positive towards the kerb, its right) while going along at `speed`.
 */
export function driftTurn(sideways: number, speed: number): number {
  return -Math.atan2(sideways, Math.max(1, Math.abs(speed)));
}
