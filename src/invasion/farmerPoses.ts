import { DASH, FARMER_SWINGS, type Hero, JUMP, POWER, RIPPLE, WHIRL } from './fight';
import { holding } from './hold';
import { blend, clamp, keys, mix, plus, type Pose, smooth, straining, swell } from './poses';

/**
 * The Farmer's moves, strong and heavy where the Cook is quick: a wind-up you can read, a blow with the
 * whole body behind it, and a slow settle. Poses are written as in `poses.ts`, and `hold.ts` puts both
 * hands on the hammer.
 */

export { FARMER_SWINGS };
/** The slam that ripples the road, and the whirlwind of hay: when each lands or lets go, and when it's over (seconds). */
export const FARMER_SPECIAL = RIPPLE;
export const FARMER_AREA = WHIRL;
/** How long the shoulder barge takes (seconds). */
export const FARMER_BARGE = DASH.time;
/** How long knees and hat take to settle after a landing (seconds). */
const LANDING = 0.32;

const { sin, cos, PI, max, abs, exp } = Math;

/* standing about */

const stance: Pose = {
  hips: [0.05, -0.32, 0], spine: [0.1, 0.05, 0], chest: [0.08, 0.1, 0], neck: [-0.05, 0.06, 0], head: [-0.1, 0.12, 0],
  thighL: [-0.5, 0.32, 0.17], shinL: [0.6, 0, 0], footL: [-0.14, 0, -0.1], thighR: [0.2, -0.38, -0.2], shinR: [0.28, 0, 0], footR: [-0.42, 0, 0.12],
  armL: [-0.75, -0.2, -0.3], foreL: [-1.25, -0.4, 0], 'hold.at': [-0.4, 0.84, 0.24], hold: [-1.2, -1.15, 0.5], 'brows.at': [0, -0.004, 0.002], 'eyes.size': [1, 0.94, 1],
};
const blink = (t: number): Pose => { const u = t % 4.3, w = (t + 1.7) % 7.1, b = max(1 - abs(u - 0.1) / 0.1, 1 - abs(w - 0.1) / 0.1, 0); return { 'eyes.size': [1, 1 - 0.93 * b, 1] }; };
/** Deep, slow breaths from a big chest, the bale nodding along. */
const breathe = (t: number): Pose => { const s = sin(t * 2), late = sin(t * 2 - 0.8); return { spine: [0.03 * s, 0, 0], chest: [-0.045 * s, 0.02 * late, 0], head: [0.03 * late, 0, 0], armL: [0.06 * late, 0, -0.03 * s], 'hold.at': [0, 0.022 * s, 0], hold: [0.05 * late, 0.03 * s, 0], beard: [0.05 * late, 0, 0.03 * sin(t * 1.3)], 'chest.size': [1 + 0.012 * s, 1, 1 + 0.02 * s] }; };
const ready = (t: number): Pose => plus(plus(stance, blink(t)), breathe(t));

/** Thundering along, `p` radians through the stride, with the bale over the right shoulder. */
function running(p: number): Pose {
  const L = sin(p), lift = (q: number) => max(0, cos(q)), stomp = abs(cos(p)), jolt = 0.03 * abs(sin(p - 0.5));
  return {
    hips: [0.2, -0.14 * L, 0.1 * cos(p)], 'hips.at': [0, 0.05 * abs(L), 0], spine: [0.16, 0.06 * L, -0.08 * cos(p)], chest: [0.06, 0.16 * L, -0.03 * cos(p)], neck: [-0.05, 0, 0], head: [-0.26, -0.1 * L, 0.04 * cos(p)],
    thighL: [-0.98 * L - 0.18, 0.12, 0.06], thighR: [0.98 * L - 0.18, -0.12, -0.06], shinL: [1.35 * lift(p) + 0.2, 0, 0], shinR: [1.35 * lift(p + PI) + 0.2, 0, 0], footL: [-0.25 * L + 0.2 * max(0, -L), 0, 0], footR: [0.25 * L + 0.2 * max(0, L), 0, 0],
    armL: [0.95 * L - 0.2, 0, -0.42], foreL: [-1.35 - 0.3 * max(0, -L), -0.25, 0], 'hold.at': [-0.33, 1.1 + jolt, 0.3], hold: [-2.62 + 0.07 * stomp, 0.22, 0.3], 'brows.at': [0, -0.004, 0],
    hat: [-0.1 - 0.06 * stomp, 0, 0.03 * cos(p)], 'hat.at': [0, 0.014 * abs(sin(p - 0.6)), 0], beard: [0.3 + 0.12 * cos(2 * p), 0, 0.1 * L], 'jaw.size': [1, 1.1, 1],
  };
}

/** A belly laugh, pumping the bale at the sky. */
const cheer = (t: number): Pose => { const s = sin(t * 9), pump = abs(sin(t * 6)); return {
  hips: [-0.1, 0, 0.03 * s], spine: [-0.1, 0, 0], chest: [-0.12 + 0.04 * s, 0.05, 0], head: [-0.2 + 0.05 * s, 0.08, 0.05 * s], thighL: [-0.1, 0.25, 0.16], shinL: [0.22, 0, 0], thighR: [0, -0.25, -0.16], shinR: [0.18, 0, 0],
  armL: [-0.35, 0.35, -0.75], foreL: [-1.75, 0, 0], 'hold.at': [-0.52, 1.3 + 0.1 * pump, 0.14], hold: [-1.4 + 0.12 * s, -1.4, 0.4], 'eyes.size': [1.05, 0.4, 1], 'brows.at': [0, 0.012, 0], 'jaw.size': [1.25, 2 + 0.3 * s, 1], 'beard.at': [0, -0.014, 0], beard: [-0.12 + 0.12 * s, 0, 0], hat: [-0.1, 0, 0.08 * s], 'hat.at': [0, 0.03 * pump, 0],
}; };

/* the two sweeps */

const lungeLeft: Pose = { thighL: [-0.95, 0.4, 0.2], shinL: [0.95, 0, 0], footL: [0, 0, -0.1], thighR: [0.42, -0.45, -0.28], shinR: [0.42, 0, 0], footR: [-0.4, 0, 0.15] };
const lungeRight: Pose = { thighL: [0.42, 0.45, 0.28], shinL: [0.42, 0, 0], footL: [-0.4, 0, -0.15], thighR: [-0.95, -0.4, -0.2], shinR: [0.95, 0, 0], footR: [0, 0, 0.1] };
const effort: Pose = { 'eyes.size': [1.03, 0.6, 1], 'brows.at': [0, -0.012, 0.002], 'jaw.size': [1.15, 1.7, 1], 'beard.at': [0, -0.01, 0] };
/** Both hands on, wound right round, weight on the back foot. */
const backRight: Pose = { ...lungeRight, hips: [0.02, -0.55, -0.05], spine: [0.05, -0.35, 0], chest: [0, -0.5, -0.06], head: [-0.05, 1.15, 0.05], 'hold.at': [-0.38, 0.95, -0.12], hold: [-0.12, -2.35, PI / 2], grab: [1, 0, 0], beard: [0, 0, -0.15], 'brows.at': [0, -0.012, 0] };
const acrossFromRight: Pose = { ...lungeLeft, ...effort, hips: [0.12, 0.05, 0.1], spine: [0.12, 0.05, 0.05], chest: [0.08, 0.1, 0.05], head: [-0.2, -0.1, -0.05], 'hold.at': [-0.13, 0.84, 0.42], hold: [0.06, 0, PI / 2], grab: [1, 0, 0], beard: [0, 0, -0.5], hat: [0, -0.1, 0.1], 'bale.size': [0.92, 1.1, 0.96] };
const throughLeft: Pose = { ...lungeLeft, ...effort, hips: [0.1, 0.55, -0.04], spine: [0.1, 0.35, 0], chest: [0.05, 0.5, -0.05], head: [-0.12, -1.05, 0], 'hold.at': [0.3, 0.93, 0.2], hold: [-0.1, 2.05, PI / 2], grab: [1, 0, 0], beard: [0, 0, 0.35], hat: [0.05, 0.12, -0.12], 'bale.size': [1, 1.08, 1] };
/** The weight of it carries on round a little, then drags to a stop. */
const carriedLeft: Pose = { ...throughLeft, hips: [0.06, 0.62, -0.08], chest: [0, 0.62, -0.08], head: [-0.05, -1.1, 0.05], 'hold.at': [0.28, 0.98, 0.1], hold: [-0.22, 2.4, PI / 2], beard: [0, 0, -0.1], hat: [0, 0, 0], 'eyes.size': [1, 0.85, 1], 'jaw.size': [1, 1.1, 1] };
const acrossFromLeft: Pose = { ...lungeRight, ...effort, hips: [0.12, -0.05, -0.1], spine: [0.12, -0.05, -0.05], chest: [0.08, -0.1, -0.05], head: [-0.2, 0.1, 0.05], 'hold.at': [0.02, 0.84, 0.42], hold: [0.06, 0, PI / 2], grab: [1, 0, 0], beard: [0, 0, 0.5], hat: [0, 0.1, -0.1], 'bale.size': [0.92, 1.1, 0.96] };
const throughRight: Pose = { ...lungeRight, ...effort, hips: [0.1, -0.55, 0.04], spine: [0.1, -0.35, 0], chest: [0.05, -0.5, 0.05], head: [-0.12, 1.05, 0], 'hold.at': [-0.36, 0.93, 0.08], hold: [-0.1, -2.05, PI / 2], grab: [1, 0, 0], beard: [0, 0, -0.35], hat: [0.05, -0.12, 0.12], 'bale.size': [1, 1.08, 1] };
const carriedRight: Pose = { ...throughRight, hips: [0.06, -0.62, 0.08], chest: [0, -0.62, 0.08], head: [-0.05, 1.1, -0.05], 'hold.at': [-0.3, 0.96, 0.06], hold: [-0.22, -2.4, PI / 2], beard: [0, 0, 0.1], hat: [0, 0, 0], 'eyes.size': [1, 0.85, 1], 'jaw.size': [1, 1.1, 1] };

/* the slam */

/** Up on his toes, bent back like a bow, the bale far behind his head. */
const reared: Pose = { hips: [-0.22, -0.1, 0], spine: [-0.22, -0.05, 0], chest: [-0.2, -0.05, 0], head: [0.12, 0.15, 0], thighL: [-0.35, 0.25, 0.12], shinL: [0.5, 0, 0], footL: [0.4, 0, 0], thighR: [0.35, -0.3, -0.16], shinR: [0.35, 0, 0], footR: [0.35, 0, 0], 'hold.at': [-0.1, 1.55, 0.02], hold: [-2.45, 0, 0], grab: [1, 0, 0], 'eyes.size': [1.12, 1.15, 1], 'brows.at': [0, 0.014, 0], 'jaw.size': [0.9, 1.6, 1], beard: [-0.25, 0, 0], hat: [-0.22, 0, 0], 'hat.at': [0, 0.01, 0] };
const hangs: Pose = { ...reared, hips: [-0.26, -0.1, 0], spine: [-0.25, -0.05, 0], 'hold.at': [-0.1, 1.56, -0.02], hold: [-2.65, 0, 0], 'bale.size': [1.05, 1.05, 0.95] };
const falling: Pose = { ...reared, hips: [0.15, 0, 0], spine: [0.1, 0, 0], chest: [0.1, 0, 0], head: [-0.25, 0, 0], thighL: [-0.9, 0.3, 0.12], shinL: [0.9, 0, 0], footL: [0, 0, 0], thighR: [0.1, -0.3, -0.15], shinR: [0.9, 0, 0], footR: [0.2, 0, 0], 'hold.at': [-0.1, 1.4, 0.36], hold: [-1.0, 0, 0], ...effort, 'bale.size': [0.92, 0.95, 1.15], hat: [0.1, 0, 0], 'hat.at': [0, 0.06, 0], beard: [-0.6, 0, 0] };
/** Down on one knee, driven into the road. */
const slammed: Pose = { hips: [0.5, 0, 0], spine: [0.3, 0, 0], chest: [0.2, 0, 0], neck: [-0.2, 0, 0], head: [-0.5, 0, 0], thighL: [-1.75, 0.3, 0.15], shinL: [1.5, 0, 0], footL: [-0.25, 0, 0], thighR: [-0.45, -0.3, -0.15], shinR: [1.75, 0, 0], footR: [0.5, 0, 0], 'hold.at': [-0.08, 0.56, 0.62], hold: [0.38, 0, 0], grab: [1, 0, 0], ...effort, 'eyes.size': [1.05, 0.25, 1], hat: [0.3, 0, 0], beard: [0.45, 0, 0], 'bale.size': [1.35, 0.66, 1.2] };
const rung: Pose = { ...slammed, 'hold.at': [-0.08, 0.6, 0.6], hold: [0.33, 0, 0], 'bale.size': [0.94, 1.1, 0.97], hat: [-0.12, 0, 0], 'hat.at': [0, 0.07, 0], beard: [-0.2, 0, 0], 'eyes.size': [1.05, 0.7, 1], 'jaw.size': [1, 1.3, 1] };
const leansOn: Pose = { ...slammed, hips: [0.42, 0, 0], 'hold.at': [-0.08, 0.57, 0.58], hold: [0.37, 0, 0], 'bale.size': [1.03, 0.97, 1.02], hat: [0.05, 0, 0], beard: [0.1, 0, 0], 'eyes.size': [1, 0.9, 1], 'brows.at': [0, 0, 0], 'jaw.size': [1, 1.2, 1] };
/** Heaving it back up, legs first. */
const heaves: Pose = { hips: [0.35, -0.15, 0], spine: [0.15, 0, 0], chest: [0, 0, 0], head: [-0.3, 0.1, 0], thighL: [-1.0, 0.32, 0.16], shinL: [1.0, 0, 0], thighR: [-0.05, -0.35, -0.2], shinR: [0.75, 0, 0], footR: [-0.1, 0, 0], 'hold.at': [-0.25, 0.75, 0.42], hold: [-0.45, -0.15, 0.25], grab: [0.6, 0, 0], 'eyes.size': [1, 0.75, 1], 'jaw.size': [1, 1.25, 1] };

/* the home run */

/** Wound up on the back foot like a batter, the bale swelling behind his shoulder. */
const batter: Pose = { ...backRight, hips: [-0.04, -0.75, -0.06], spine: [0, -0.4, 0], chest: [-0.05, -0.55, -0.08], head: [-0.02, 1.45, 0.06], thighL: [-0.75, 0.5, 0.2], shinL: [1.0, 0, 0], 'hold.at': [-0.4, 1.12, -0.14], hold: [-0.75, -2.35, PI / 2], 'eyes.size': [1.05, 0.55, 1], 'jaw.size': [1.1, 0.8, 1], hat: [0.08, 0, 0] };
const swollen = (pose: Pose, k: number): Pose => plus(pose, { 'bale.size': [k, k, k] });
const BIGGEST = 1.55;
function windingUp(h: Hero, time: number, strides: number, speed: number): Pose {
  return swollen(plus(plus({ ...ready(time), ...batter }, straining(h, strides, speed)), breathe(time)), swell(h, FARMER_SWINGS[POWER], BIGGEST));
}
/** One great sweep, then hand to hat to watch them go. */
function homeRun(h: Hero, time: number): Pose {
  const s = FARMER_SWINGS[POWER], hits = s.lands - 0.012;
  const watches: Pose = { ...carriedLeft, hips: [-0.08, 0.35, -0.04], spine: [-0.1, 0.1, 0], head: [-0.3, -0.45, 0], 'eyes.size': [1.12, 1.12, 1], 'brows.at': [0, 0.013, 0], 'jaw.size': [1.2, 1.7, 1], hat: [-0.22, 0, 0], 'hat.at': [0, 0.03, 0] };
  return swollen(keys(h.t, ready(time), [[0, batter], [s.lands * 0.25, batter], [hits, acrossFromRight, 'in'], [s.until, throughLeft, 'line'], [s.until + 0.12, carriedLeft, 'out'], [s.next - 0.08, watches], [s.next, watches], [s.end + 0.1, {}]]), swell(h, s, BIGGEST));
}

function swinging(h: Hero, time: number): Pose {
  const s = FARMER_SWINGS[h.swing] ?? FARMER_SWINGS[0], home = ready(time), last = s.end + 0.1, hits = s.lands - 0.012;
  if (h.swing === POWER) return homeRun(h, time);
  if (h.swing === 0) return keys(h.t, home, [[0, backRight], [s.lands * 0.4, backRight], [hits, acrossFromRight, 'in'], [s.until, throughLeft, 'line'], [s.next, carriedLeft, 'out'], [last, {}]]);
  if (h.swing === 1) return keys(h.t, home, [[0, carriedLeft], [s.lands * 0.4, carriedLeft], [hits, acrossFromLeft, 'in'], [s.until, throughRight, 'line'], [s.next, carriedRight, 'out'], [last, {}]]);
  const up = s.lands * 0.42;
  return keys(h.t, home, [[0, carriedRight], [up, reared, 'out'], [s.lands * 0.72, hangs], [s.lands * 0.86, falling, 'in'], [hits, slammed, 'line'], [s.lands + 0.09, rung, 'out'], [s.lands + 0.2, leansOn], [s.next, heaves], [last, {}]]);
}

/* the ripple and the whirlwind */

/** Sat right down on his heels, the bale dragged behind him. */
const gathered: Pose = { hips: [0.35, -0.3, 0], spine: [0.25, -0.15, 0], chest: [0.1, -0.2, 0], head: [-0.4, 0.55, 0], thighL: [-1.5, 0.4, 0.2], shinL: [1.7, 0, 0], footL: [-0.2, 0, 0], thighR: [-1.1, -0.4, -0.2], shinR: [1.7, 0, 0], footR: [-0.4, 0, 0], 'hold.at': [-0.36, 0.72, 0.02], hold: [-0.2, -2.6, 0.4], grab: [1, 0, 0], 'eyes.size': [1, 0.55, 1], 'brows.at': [0, -0.014, 0], hat: [0.1, 0, 0], beard: [0.3, 0, 0], 'chest.size': [1.04, 0.96, 1.05] };
/** Off the ground, bent back like a bow with his heels tucked up. */
const soars: Pose = { ...reared, hips: [-0.3, 0, 0], spine: [-0.28, 0, 0], chest: [-0.24, 0, 0], head: [0.1, 0, 0], thighL: [-0.5, 0.35, 0.18], shinL: [1.5, 0, 0], footL: [0.6, 0, 0], thighR: [-0.1, -0.35, -0.18], shinR: [1.6, 0, 0], footR: [0.6, 0, 0], 'hold.at': [-0.1, 1.56, -0.04], hold: [-2.75, 0, 0], 'hat.at': [0, 0.05, 0], 'jaw.size': [1.15, 2, 1], 'beard.at': [0, -0.012, 0] };
const crashes: Pose = { ...falling, hips: [0.4, 0, 0], spine: [0.3, 0, 0], chest: [0.2, 0, 0], thighL: [-1.1, 0.4, 0.2], shinL: [0.9, 0, 0], thighR: [-0.8, -0.4, -0.2], shinR: [0.9, 0, 0], footR: [0, 0, 0], 'hold.at': [-0.1, 1.3, 0.45], hold: [-0.8, 0, 0], 'hat.at': [0, 0.14, 0] };
/** Both boots and the bale at once, everything squashed. */
const quaked: Pose = { ...slammed, hips: [0.55, 0, 0], spine: [0.35, 0, 0], chest: [0.25, 0, 0], head: [-0.6, 0, 0], thighL: [-1.85, 0.5, 0.3], shinL: [1.75, 0, 0], footL: [-0.45, 0, 0], thighR: [-1.75, -0.5, -0.3], shinR: [1.85, 0, 0], footR: [-0.65, 0, 0], 'hold.at': [-0.08, 0.67, 0.62], 'bale.size': [1.5, 0.55, 1.3], 'chest.size': [1.08, 0.9, 1.1], hat: [0.35, 0, 0], 'hat.at': [0, -0.01, 0] };
const shudders = (t: number): Pose => { const k = exp(-t * 7), s = sin(t * 70) * k; return { hips: [0, 0, 0.05 * s], head: [0.05 * s, 0, 0.08 * s], hat: [0, 0, 0.16 * s], beard: [0.2 * s, 0, 0.1 * s], 'hold.at': [0, 0.02 * abs(s), 0] }; };
function rippling(h: Hero, time: number): Pose {
  const s = FARMER_SPECIAL, settled = { ...quaked, 'bale.size': [1.02, 0.98, 1.02], 'chest.size': [1, 1, 1], 'eyes.size': [1.05, 0.8, 1], 'hold.at': [-0.08, 0.61, 0.6], hold: [0.37, 0, 0] } satisfies Pose;
  const pose = keys(h.t, ready(time), [[0, gathered], [s.lands * 0.24, gathered], [s.lands * 0.6, soars, 'out'], [s.lands * 0.78, soars], [s.lands * 0.9, crashes, 'in'], [s.lands - 0.012, quaked, 'line'], [s.lands + 0.09, { ...settled, 'bale.size': [0.92, 1.14, 0.95], 'chest.size': [0.98, 1.05, 0.98], 'hat.at': [0, 0.11, 0], hat: [-0.1, 0, 0] }, 'out'], [s.lands + 0.24, settled], [s.end - 0.18, heaves], [s.end + 0.1, {}]]);
  return h.t > s.lands ? plus(pose, shudders(h.t - s.lands)) : pose;
}
/** How high the ripple's hop is, at `t` (metres). */
const hopping = (t: number) => { const from = FARMER_SPECIAL.lands * 0.26, u = clamp((t - from) / (FARMER_SPECIAL.lands - 0.012 - from)); return 2.4 * u * (1 - u); };

/** Leaning back against the bale as it flies round, arms and beard at full stretch. */
const whirling = (t: number): Pose => { const p = t * 34, L = sin(p); return { hips: [-0.2, 0.1, 0.05 * L], spine: [-0.12, 0, 0], chest: [-0.05, 0.05, 0], head: [0.1, 0.1, 0.05 * L], thighL: [-0.75 - 0.2 * L, 0.35, 0.22], shinL: [0.85 + 0.3 * L, 0, 0], thighR: [-0.5 + 0.2 * L, -0.35, -0.22], shinR: [0.85 - 0.3 * L, 0, 0], footL: [0.1, 0, 0], footR: [-0.15, 0, 0], 'hold.at': [-0.1, 0.95 + 0.04 * L, 0.42], hold: [-0.12 + 0.06 * L, 0, PI / 2], grab: [1, 0, 0], 'eyes.size': [1.12, 0.4, 1], 'brows.at': [0, 0.006, 0], 'jaw.size': [1.2, 1.9, 1], 'beard.at': [0, -0.012, 0], beard: [-0.3, 0, -0.6], hat: [-0.12, 0, 0.12 * L], 'hat.at': [0, 0.025, 0], 'bale.size': [0.94, 0.94, 1.12] }; };
/** And off it goes: flung out ahead, bale high, up on the front foot. */
const letsGo: Pose = { ...lungeLeft, ...effort, hips: [0.3, 0.3, 0], spine: [0.15, 0.15, 0], chest: [0.05, 0.15, 0], head: [-0.4, -0.5, 0], 'hold.at': [-0.02, 1.1, 0.5], hold: [-0.6, 0.45, PI / 2], grab: [1, 0, 0], beard: [-0.5, 0, 0.3], hat: [0.15, 0, 0], 'bale.size': [0.95, 0.95, 1.12] };
/** Watching it go, a bit giddy. */
const giddy: Pose = { hips: [0.02, 0.1, -0.06], spine: [0, 0, 0.06], head: [-0.15, -0.1, 0.14], thighL: [-0.4, 0.35, 0.22], shinL: [0.5, 0, 0], thighR: [0, -0.4, -0.25], shinR: [0.35, 0, 0], armL: [-0.4, 0, -0.9], foreL: [-0.6, 0, 0], 'hold.at': [-0.38, 0.86, 0.3], hold: [-0.9, -0.5, 0.8], 'eyes.size': [1.12, 1.1, 1], 'brows.at': [0, 0.012, 0], 'jaw.size': [1.1, 1.5, 1], hat: [0, 0, -0.12] };
function whirlwind(h: Hero, time: number): Pose {
  const s = FARMER_AREA;
  return keys(h.t, ready(time), [[0, backRight], [s.releases * 0.15, backRight], [s.releases * 0.4, whirling(h.t), 'out'], [s.releases * 0.92, whirling(h.t)], [s.releases + 0.05, letsGo, 'out'], [s.releases + 0.16, letsGo], [s.end - 0.12, giddy], [s.end + 0.1, {}]]);
}
/** Twice round, gathering speed, and facing front again as he lets go. */
const whirled = (t: number) => 4 * PI * clamp((t - FARMER_AREA.releases * 0.12) / (FARMER_AREA.releases * 0.88)) ** 1.5;

/* dash, jump, knocks */

/** Left shoulder first, chin down behind it, the bale dragged along behind. */
function barge(t: number): Pose {
  const p = 0.6 + (t / FARMER_BARGE) * 1.35 * PI, L = sin(p), lift = (q: number) => max(0, cos(q)), k = smooth(0, 0.05, t);
  return {
    hips: [0.42, -0.45, 0.12], 'hips.at': [0, -0.02, 0], spine: [0.22, -0.4, 0.1], chest: [0.12, -0.45, 0.12], neck: [0, 0.3, 0], head: [-0.42, 0.85, 0.12],
    thighL: [-1.0 * L - 0.3, 0.35, 0.05], thighR: [1.0 * L - 0.3, 0.3, -0.05], shinL: [1.3 * lift(p) + 0.35, 0, 0], shinR: [1.3 * lift(p + PI) + 0.35, 0, 0],
    armL: [-0.35, 0.3, -0.25], foreL: [-2.0, -0.5, 0], 'hold.at': [-0.2, 0.8, -0.5], hold: [mix(-0.5, 0.04, k), -2.8, 0.9], 'eyes.size': [1.05, 0.55, 1], 'brows.at': [0, -0.014, 0.002], 'jaw.size': [1.15, 1.6, 1], hat: [-0.35 * k, 0, 0], beard: [0.55 * k, 0, 0.05 * sin(t * 60)], 'chest.size': [1.04, 1, 1.05],
  };
}
/** Off the ground with a great heave, knees up, then legs braced for the street. */
const leap: Pose = { hips: [0.05, -0.1, 0], spine: [-0.1, 0, 0], chest: [-0.1, 0, 0], head: [-0.15, 0.05, 0], thighL: [-1.2, 0.25, 0.15], shinL: [1.3, 0, 0], footL: [0.3, 0, 0], thighR: [0.45, -0.2, -0.12], shinR: [0.35, 0, 0], footR: [0.7, 0, 0], armL: [-2.2, 0, -0.5], foreL: [-0.45, 0, 0], 'hold.at': [-0.36, 1.1, 0.2], hold: [-1.3, -0.4, 0.5], 'eyes.size': [1.08, 1.1, 1], 'brows.at': [0, 0.01, 0], 'jaw.size': [1.1, 1.7, 1], hat: [0.1, 0, 0], beard: [0.3, 0, 0] };
const tuck: Pose = { hips: [0.15, 0, 0], spine: [0.18, 0, 0], chest: [0.05, 0, 0], head: [-0.22, 0, 0], thighL: [-1.4, 0.4, 0.2], shinL: [1.6, 0, 0], footL: [0.3, 0, 0], thighR: [-1.2, -0.4, -0.2], shinR: [1.6, 0, 0], footR: [0.3, 0, 0], armL: [-0.8, 0, -1.2], foreL: [-0.6, 0, 0], 'hold.at': [-0.42, 1.1, 0.12], hold: [-1.55, -0.5, 0.5], 'eyes.size': [1.12, 1.15, 1], 'brows.at': [0, 0.014, 0], 'jaw.size': [0.95, 1.6, 1], hat: [0, 0, 0], 'hat.at': [0, 0.05, 0], beard: [-0.1, 0, 0] };
const braced: Pose = { hips: [0.02, 0, 0], spine: [0.08, 0, 0], head: [0.05, 0, 0], thighL: [-0.5, 0.2, 0.2], shinL: [0.4, 0, 0], thighR: [-0.2, -0.2, -0.2], shinR: [0.4, 0, 0], footR: [0.15, 0, 0], armL: [-1.0, 0, -1.35], foreL: [-0.4, 0, 0], 'hold.at': [-0.42, 1.12, 0.1], hold: [-1.9, -0.5, 0.5], 'eyes.size': [1.12, 1.12, 1], 'brows.at': [0, 0.014, 0], 'jaw.size': [0.9, 1.4, 1], hat: [-0.05, 0, 0], 'hat.at': [0, 0.13, 0], beard: [-0.8, 0, 0] };
/** A landing you'd feel through your boots. */
const thud: Pose = { hips: [0.4, 0, 0], spine: [0.28, 0, 0], chest: [0.1, 0, 0], head: [-0.4, 0, 0], thighL: [-1.45, 0.45, 0.25], shinL: [1.75, 0, 0], footL: [-0.3, 0, 0], thighR: [-1.15, -0.45, -0.25], shinR: [1.75, 0, 0], footR: [-0.45, 0, 0], armL: [0.2, 0, -0.95], foreL: [-0.6, 0, 0], 'hold.at': [-0.44, 0.62, 0.22], hold: [-0.75, -0.6, 0.5], 'eyes.size': [1.05, 0.35, 1], 'jaw.size': [1.1, 1.3, 1], hat: [0.2, 0, 0], 'hat.at': [0, -0.012, 0], beard: [0.5, 0, 0], 'chest.size': [1.05, 0.95, 1.06], 'bale.size': [1.08, 0.9, 1.05] };
/** The hat goes up before he goes back. */
const flinch = (t: number): Pose => { const k = smooth(0, 0.12, t) * (1 - smooth(0.2, 0.34, t)); return { hips: [-0.28, 0.2, 0], spine: [-0.28, 0, 0.1], chest: [-0.2, 0.1, 0], head: [0.3, -0.2, 0.18], thighL: [-0.85, 0.2, 0.15], shinL: [0.8, 0, 0], thighR: [-0.15, -0.1, -0.15], shinR: [0.6, 0, 0], armL: [-1.2, 0, -1.0], foreL: [-0.4, 0, 0], 'hold.at': [-0.5, 0.85, 0.15], hold: [-1.0, -1.1, 0.5], 'eyes.size': [1.15, 0.25, 1], 'brows.at': [0, 0.014, 0], 'jaw.size': [0.85, 1.8, 1], 'beard.at': [0, -0.012, 0], beard: [-0.7, 0, 0.2], 'hat.at': [0, 0.05 + 0.13 * k, -0.02], hat: [-0.45 * k, 0, 0.35 * k] }; };
/** Sat in the road, hat over his eyes, still holding on. */
const sat = (t: number): Pose => { const s = sin(t * 2.7), late = sin(t * 2.7 - 0.9); return { hips: [-0.16, 0, 0.05 * s], spine: [0.14, 0, 0.09 * s], chest: [0.1, 0, 0.06 * late], head: [0.12, 0.2 * s, 0.18 * late], thighL: [-1.4, 0.42, 0.1], thighR: [-1.4, -0.42, -0.1], shinL: [0.14, 0, 0], shinR: [0.14, 0, 0], armL: [0.32, 0, -0.42], foreL: [-0.2, 0, 0], 'hold.at': [-0.5, 0.24, 0.2], hold: [0.08, -0.75, PI / 2], 'eyes.size': [1.05, 0.5, 1], 'brows.at': [0, 0.012, 0], 'jaw.size': [0.8, 1.3, 1], 'hat.at': [0, -0.035, 0.05], hat: [0.27, 0, 0.12 * late], beard: [0.1, 0, 0.12 * late] }; };

/**
 * What the Farmer looks like now, and how quickly to ease into it: the same as `cookPose`, for the Farmer. `hop` is how far
 * off the ground the move itself takes him (metres), on top of any jump.
 */
export function farmerPose(h: Hero, time: number, strides: number, speed: number): { pose: Pose; quick: number; spin: number; hop: number } {
  const as = (pose: Pose, quick: number) => ({ pose: holding(pose), quick, spin: 0, hop: 0 });
  switch (h.act) {
    // (The wheat comes up from under the same great blow.)
    case 'magic': case 'special': return { ...as(rippling(h, time), h.t < 0.05 ? 70 : 400), hop: hopping(h.t) };
    case 'area': return { ...as(whirlwind(h, time), h.t < 0.05 ? 70 : 400), spin: whirled(h.t) };
    case 'charge': return as(windingUp(h, time, strides, speed), 24);
    case 'swing': return as(swinging(h, time), h.t < 0.05 ? 70 : 400);
    case 'dash': return as(barge(h.t), 55);
    case 'hurt': return as(flinch(h.t), 45);
    case 'down': return as(h.t < 0.25 ? flinch(h.t) : sat(h.t), 13);
    case 'cheer': return as(cheer(time), 9);
    default: {
      if (h.y > h.floor || h.vy > 0) { const v = h.vy / JUMP.speed; return as(v > 0 ? blend(tuck, leap, smooth(0.15, 0.75, v)) : blend(tuck, braced, smooth(0.1, 0.7, -v)), 28); }
      const pose = speed < 0.06 ? ready(time) : blend(ready(time), running(strides), smooth(0, 0.45, speed));
      // He lands deep, and his hat comes down after him.
      const give = (1 - smooth(0.06, LANDING, h.landed)) * mix(1, 0.4, clamp(speed)), late = exp(-h.landed * 9) * cos(h.landed * 24);
      return as(give > 0 ? plus(blend(pose, thud, give), { hat: [0.12 * late, 0, 0], beard: [0.25 * late, 0, 0] }) : pose, give > 0 ? 45 : 18);
    }
  }
}
