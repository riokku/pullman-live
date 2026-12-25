import { DRIFT, SNAP } from './foes';
import { clamp, keys, mix, plus, type Pose, smooth, type Three } from './poses';

/**
 * How Snap and Drift move, written as in `poses.ts`: a wind-up you can read across the street, a snap,
 * and a wobble after it. `t` is how long they've been at it, `time` the fight's clock, and `id` which
 * one it is, so a crowd doesn't move in step.
 */
export type SnapAct = 'arrive' | 'walk' | 'windup' | 'spit' | 'dizzy' | 'skid' | 'tangled' | 'stagger' | 'flung';
export type DriftAct = 'arrive' | 'float' | 'windup' | 'dive' | 'stuck' | 'dizzy' | 'tangled' | 'stagger' | 'flung';
export interface Look { pose: Pose; quick: number; turn: number }

/** Snap's timings (seconds): the breath before it spits, and the kicks after. `peas` is when each leaves, from the start of `spit`. */
export const SNAP_POSES = { windup: SNAP.windup, spit: SNAP.spit, peas: Array.from({ length: SNAP.peas }, (_, i) => i * SNAP.apart), arrive: 0.7 } as const;
/** Drift's: the shiver before it dives, how long it takes to tip over, and how long it's stuck in the road. */
export const DRIFT_POSES = { windup: DRIFT.windup, tip: 0.14, stuck: DRIFT.stuck, arrive: 0.7 } as const;

/** How fast a Snap goes round on spilled soup (radians a second). */
const SKID_TURNS = 13;

const { sin, cos, PI, max, abs, exp } = Math;
const all = (n: number): Three => [n, n, n];
const blink = (t: number): Pose => { const u = t % 3.3, b = max(0, 1 - abs(u - 0.09) / 0.09); return { 'eyes.size': [1, 1 - 0.93 * b, 1] }; };
const startled: Pose = { 'eyes.size': [1.16, 1.22, 1], 'brows.at': [0, 0.05, 0] };
/** A knock's wobble: 1 at once, then back and forth to nothing. */
const wobble = (t: number, fast = 26, fade = 7) => exp(-t * fade) * cos(t * fast);

/* Snap */

/** How high its middle is. */
const MIDDLE = 0.75;

/** A prim little march, swaying like a pod on a vine. */
const march = (t: number): Pose => {
  const p = t * 9, L = sin(p), C = cos(p);
  return plus({
    body: [0.05, 0.1 * L, 0.1 * C], 'body.at': [0, 0.035 * abs(L), 0], top: [0.03 + 0.05 * sin(2 * p), 0.06 * L, 0.1 * sin(p + 0.7)], legL: [-0.7 * L, 0, 0], legR: [0.7 * L, 0, 0], 'legL.at': [0, 0.05 * max(0, C), 0], 'legR.at': [0, 0.05 * max(0, -C), 0],
    armL: [0.55 * L, 0, 0.25], armR: [-0.55 * L, 0, -0.25], handL: [0, 0, 0.3 * C], handR: [0, 0, 0.3 * C], curl: [0.2 * sin(2 * p - 1), 0, 0.35 * sin(p - 0.6)], 'leaves.size': [1, 1 + 0.12 * sin(2 * p), 1], 'belly.at': [0.008 * L, 0.012 * abs(C), 0], 'toe.at': [-0.006 * L, 0.01 * abs(L), 0], 'mouth.size': [1 + 0.06 * sin(2 * p), 1 + 0.06 * sin(2 * p), 1],
  }, blink(t));
};
/** Head right back, cheeks like balloons, everything in the pod pushed up behind them. */
const full = (t: number): Pose => ({
  body: [-0.16, 0, 0.018 * sin(t * 70)], top: [-0.28, 0, 0.02 * cos(t * 63)], head: [0.12, 0, 0], 'head.size': all(1.16), 'head.at': [0, 0.02, 0.03], 'cheekL.size': all(2.05), 'cheekR.size': all(2.05), 'cheekL.at': [0.045, -0.008, -0.01], 'cheekR.at': [-0.045, -0.008, -0.01],
  'mouth.size': [0.62, 0.62, 1.1], 'eyes.size': [1.02, 0.62, 1], 'brows.at': [0, -0.014, 0.01], 'belly.size': all(1.14), 'belly.at': [0, 0.05, 0.02], 'toe.size': all(0.86), 'toe.at': [0, 0.05, 0], armL: [0.5, 0, 0.55], armR: [0.5, 0, -0.55], handL: [0, 0, 0.7], handR: [0, 0, -0.7], legL: [-0.12, 0, 0.12], legR: [-0.12, 0, -0.12], curl: [-0.4, 0, 0.12 * sin(t * 70)], leaves: [0, 0, 0], 'leaves.size': [1.15, 0.7, 1.15], 'body.size': [1.05, 0.98, 1.05],
});
/** A gulp: each pea bulges in turn from the bottom up, then the cheeks go. */
const gulp = (t: number): Pose => keys(t / SNAP_POSES.windup, {}, [
  [0, {}],
  [0.16, { body: [0.12, 0, 0], top: [0.16, 0, 0], 'body.size': [1.06, 0.9, 1.06], 'toe.size': all(1.3), 'toe.at': [0, 0.01, 0.03], 'mouth.size': [1.35, 1.35, 1], ...startled, armL: [-0.4, 0, 0.2], armR: [-0.4, 0, -0.2] }, 'out'],
  [0.34, { body: [-0.02, 0, 0], top: [-0.05, 0, 0], 'body.size': [0.97, 1.05, 0.97], 'toe.size': all(0.9), 'toe.at': [0, 0.03, 0], 'belly.size': all(1.26), 'belly.at': [0, 0.01, 0.04], 'mouth.size': [1.1, 1.1, 1], 'cheekL.size': all(1.2), 'cheekR.size': all(1.2), ...startled, armL: [0, 0, 0.5], armR: [0, 0, -0.5] }],
  [0.56, full(t), 'over'],
  [0.92, plus(full(t), { top: [-0.08, 0, 0], 'cheekL.size': all(1.1), 'cheekR.size': all(1.1), 'head.size': all(1.03) })],
  // Just before: a dip back, the smallest breath of warning.
  [1, plus(full(t), { body: [-0.1, 0, 0], top: [-0.14, 0, 0], 'cheekL.size': all(1.12), 'cheekR.size': all(1.12) }), 'in'],
]);
const spat: Pose = { body: [0.2, 0, 0], top: [0.42, 0, 0], head: [-0.25, 0, 0], 'head.at': [0, -0.01, 0.05], 'head.size': [0.94, 0.94, 1.08], 'cheekL.size': all(0.55), 'cheekR.size': all(0.55), 'mouth.size': [1.5, 1.5, 1.9], 'mouth.at': [0, 0, 0.012], 'eyes.size': [1, 0.14, 1], 'brows.at': [0, -0.03, 0.01], armL: [1.1, 0, 0.6], armR: [1.1, 0, -0.6], curl: [0.9, 0, 0], 'leaves.size': [0.85, 1.35, 0.85], legL: [0.12, 0, 0.1], legR: [0.12, 0, -0.1], 'belly.size': all(0.88), 'toe.size': all(0.92) };
const kicked: Pose = { body: [-0.34, 0, 0], 'body.at': [0, 0.03, -0.05], top: [-0.3, 0, 0], head: [0.2, 0, 0], 'mouth.size': [1.2, 1.2, 1.2], ...startled, armL: [-1.0, 0, 0.8], armR: [-1.0, 0, -0.8], legL: [-0.5, 0, 0.1], legR: [0.15, 0, -0.1], curl: [-0.8, 0, 0], 'cheekL.size': all(0.8), 'cheekR.size': all(0.8) };

/** Three quick spits, the cheeks going down each time, and a bigger kick from the last. */
function spitting(t: number, c: number): Pose {
  const last = SNAP_POSES.peas.length - 1, end = SNAP_POSES.peas[last];
  if (t >= end) return keys(t - end, march(c), [[0, spat], [0.03, spat], [0.09, kicked, 'out'], [0.24, {}]]);
  const shot = max(0, SNAP_POSES.peas.findIndex((at) => t < at) - 1), from = SNAP_POSES.peas[shot], left = 1.75 - 0.4 * shot, puffed: Pose = { 'cheekL.size': all(left), 'cheekR.size': all(left), 'cheekL.at': [0.025, 0, 0], 'cheekR.at': [-0.025, 0, 0] };
  return keys((t - from) / (SNAP_POSES.peas[shot + 1] - from), {}, [[0, { ...spat, ...puffed }], [0.25, { ...spat, ...puffed }], [0.75, { ...full(c), ...puffed, body: [-0.12, 0, 0], top: [-0.18, 0, 0] }, 'out'], [1, { ...spat, ...puffed, body: [0.1, 0, 0], top: [0.2, 0, 0] }, 'in']]);
}
/** On its back on something slippery, going round and round, feet running on nothing. */
const skidding = (t: number, c: number): Pose => { const p = c * 24; return { ...startled, root: [-PI / 2, 0, 0], 'root.at': [0, 0.23 + 0.02 * abs(sin(c * 17)), MIDDLE * smooth(0, 0.12, t)], top: [0.25 + 0.08 * sin(c * 17), 0, 0.12 * sin(c * 12)], legL: [-0.9 + 0.9 * sin(p), 0, 0.15], legR: [-0.9 - 0.9 * sin(p), 0, -0.15], 'legL.at': [0, 0.04 * cos(p), 0], 'legR.at': [0, -0.04 * cos(p), 0], armL: [-0.3, 0, 1.3 + 0.4 * sin(c * 19)], armR: [-0.3, 0, -1.3 - 0.4 * sin(c * 19 + 1)], head: [0.15, 0, 0.12 * sin(c * 12)], 'mouth.size': [1.4, 1.4, 1], curl: [0.4, 0, 0.5 * sin(c * 12 - 1)] }; };
/** Arms pinned to its sides, hopping mad. */
const boundSnap = (c: number): Pose => { const w = sin(c * 13), hop = abs(sin(c * 8)); return { body: [0.05 * sin(c * 9), 0.22 * w, 0.1 * sin(c * 13 + 0.6)], 'body.at': [0, 0.05 * hop, 0], 'body.size': [0.9 + 0.03 * w, 1.05, 0.92], top: [0.08 * sin(c * 11), -0.35 * w, 0.16 * w], head: [0, 0.25 * sin(c * 13 - 0.7), 0], 'head.size': all(1.06), 'cheekL.size': all(1.35 + 0.15 * w), 'cheekR.size': all(1.35 - 0.15 * w), 'eyes.size': [1, 0.62, 1], 'brows.at': [0, -0.018, 0.008], 'mouth.size': [0.8 + 0.15 * w, 0.75, 1], armL: [0.1, 0, -0.62], armR: [0.1, 0, 0.62], 'handL.size': all(0.8), 'handR.size': all(0.8), legL: [0, 0, -0.1], legR: [0, 0, 0.1], 'legL.at': [0, 0.05 * hop, 0], 'legR.at': [0, 0.05 * hop, 0], curl: [0, 0, 0.6 * sin(c * 13 - 1.2)], 'leaves.size': [0.9, 1.3, 0.9] }; };

/** What a Snap looks like now. The mouth is the `mouth` joint. */
export function snapPose(act: SnapAct, t: number, time: number, id: number): Look {
  const c = time + id * 1.37, as = (pose: Pose, quick: number): Look => ({ pose, quick, turn: 0 });
  switch (act) {
    case 'arrive': { const u = clamp(t / SNAP_POSES.arrive), s = sin(u * PI); return as({ ...startled, body: [-0.25 * s, 0, 0.1 * sin(c * 20)], top: [-0.15 * s, 0, 0.16 * sin(c * 20 - 0.8)], 'body.size': [1 - 0.1 * s, 1 + 0.12 * s, 1 - 0.1 * s], armL: [0, 0, 1.6 + 0.4 * sin(c * 26)], armR: [0, 0, -1.6 - 0.4 * sin(c * 26)], legL: [0.8 * sin(c * 22), 0, 0], legR: [-0.8 * sin(c * 22), 0, 0], 'mouth.size': [1.3, 1.3, 1], curl: [0.5, 0, 0.4 * sin(c * 20 - 1.4)], 'leaves.size': [1, 0.5, 1] }, 30); }
    case 'windup': return as(gulp(t), 60);
    case 'spit': return as(spitting(t, c), 200);
    case 'skid': return { pose: skidding(t, c), quick: 40, turn: t * SKID_TURNS };
    case 'tangled': return as(boundSnap(c), 30);
    case 'dizzy': return as({ body: [0.08 * sin(c * 6), 0, 0.14 * sin(c * 5)], top: [0.12 * cos(c * 5), 0, 0.24 * sin(c * 5 - 0.6)], head: [0, 0, 0.2 * sin(c * 5 - 1.2)], 'eyes.size': [1.05, 0.42 + 0.12 * sin(c * 9), 1], 'brows.at': [0, 0.035, 0], 'mouth.size': [0.85, 1.3, 1], 'mouth.at': [0.012 * sin(c * 5), -0.006, 0], armL: [0.1, 0, -0.15 + 0.1 * sin(c * 5)], armR: [0.1, 0, 0.15 + 0.1 * sin(c * 5)], curl: [0.3 * cos(c * 5), 0, 0.6 * sin(c * 5 - 1.6)], legL: [0, 0, 0.14], legR: [0, 0, -0.14], 'belly.at': [0.02 * sin(c * 5 - 0.8), 0, 0], 'toe.at': [0.014 * sin(c * 5 - 0.4), 0, 0] }, 14);
    case 'stagger': { const k = wobble(t), back = exp(-t * 4), s = id % 2 ? 1 : -1; return as({ body: [-0.4 * back, 0.35 * s * back, 0.2 * k * s], top: [-0.5 * k, 0, 0.35 * k * s], 'body.size': [1 + 0.26 * k, 1 - 0.3 * k, 1 + 0.26 * k], head: [0.3 * k, 0, 0], 'head.at': [0, 0, 0.05 * k], 'belly.at': [0, 0.03 * k, 0.05 * k], 'toe.at': [0, -0.02 * k, 0.04 * k], armL: [-1.3 * back, 0, 0.9 * back], armR: [-1.3 * back, 0, -0.9 * back], legL: [-0.4 * back, 0, 0], 'eyes.size': [1.12, 0.22 + 0.78 * smooth(0.1, 0.4, t), 1], 'brows.at': [0, 0.04 * back, 0], 'mouth.size': [1 + 0.5 * back, 1 + 0.5 * back, 1], curl: [0.9 * k, 0, 0.7 * k], 'leaves.size': [1, 1 + 0.6 * k, 1] }, 200); }
    case 'flung': { const long = exp(-t * 6); return as({ ...startled, ...tumbling(-t * 14), top: [-0.35, 0, 0.2 * sin(c * 24)], 'body.size': [1 - 0.12 * long, 1 + 0.22 * long, 1], armL: [-0.4, 0, 1.4 + 0.5 * sin(c * 30)], armR: [-0.4, 0, -1.4 - 0.5 * sin(c * 30 + 1)], legL: [0.6 * sin(c * 28), 0, 0], legR: [-0.6 * sin(c * 28), 0, 0], 'mouth.size': [1.45, 1.45, 1], 'head.at': [0, 0, 0.04], curl: [0.8, 0, 0], 'leaves.size': [1, 0.4, 1] }, 200); }
    default: return as(march(c), 14);
  }
}
/** Head over heels about its middle, feet and all. */
const tumbling = (a: number): Pose => ({ root: [a, 0, 0], 'root.at': [0, MIDDLE * (1 - cos(a)), -MIDDLE * sin(a)] });

/* Drift */

/** Wings beating, `up` from -1 to 1, the tips a little late. */
const wings = (up: number, late = up, back = 0): Pose => ({ wingL: [0, back, 0.55 * up], wingR: [0, -back, -0.55 * up], tipL: [0, 0, 0.5 * late], tipR: [0, 0, -0.5 * late] });
/** Bobbing on the breeze, legs trailing. */
const drifting = (t: number): Pose => {
  const beat = t * 7.5, sway = t * 1.9;
  return plus(plus({
    'body.at': [0.05 * sin(sway), 0.07 * sin(beat - 1.2) + 0.03 * sin(sway * 1.4), 0], body: [0.1 + 0.05 * sin(sway * 1.3), 0.12 * sin(sway * 0.7), 0.13 * sin(sway + 0.6)], flower: [-0.05 * sin(beat - 1.8), 0, -0.16 * sin(sway - 0.2)], 'flower.size': [1 + 0.05 * sin(beat - 2), 1 - 0.05 * sin(beat - 2), 1 + 0.05 * sin(beat - 2)],
    legL: [0.35 + 0.22 * sin(beat * 0.5), 0, 0.12], legR: [0.35 - 0.22 * sin(beat * 0.5), 0, -0.12], tail: [0.4 + 0.2 * sin(beat * 0.5 - 1), 0, 0.2 * sin(sway - 1)], 'jaw.size': [1, 1 + 0.07 * sin(t * 3), 1],
  }, wings(sin(beat), sin(beat - 0.9))), blink(t));
};
/** Reared up tall with leaves high, quivering, eyes fixed on you. */
const reared = (t: number, k: number): Pose => ({
  ...wings(1.5 + 0.12 * sin(t * 60), 1.2 + 0.3 * sin(t * 60 - 1), 0.25), 'body.at': [0.014 * k * sin(t * 75), 0.22, -0.12], body: [-0.5, 0, 0.05 * k * sin(t * 68)], 'body.size': [0.95, 1.08, 0.95], flower: [-0.25, 0, 0.08 * k * sin(t * 68 - 1)], 'flower.size': [1.25, 0.9, 1.25], legL: [-0.7, 0, 0.25], legR: [-0.7, 0, -0.25], tail: [-0.5, 0, 0], 'eyes.size': [1.14, 1.16, 1], 'brows.at': [0, 0.03, 0], 'jaw.size': [1.1, 1.4, 1],
});
const aims = (t: number): Pose => ({ ...reared(t, 1), 'body.at': [0.016 * sin(t * 80), 0.3, -0.2], body: [-0.2, 0, 0.06 * sin(t * 74)], 'eyes.size': [1.04, 0.5, 1], 'brows.at': [0, -0.03, 0.006], 'jaw.size': [1.12, 0.75, 1], 'flower.size': [0.85, 1.15, 0.85] });
/** Folded up like a dart, face first, leaves and tuft streaming behind. */
const dart = (t: number): Pose => ({ ...wings(0.5 + 0.1 * sin(t * 70), 0.2, 1.05), body: [0.85, 0, 0], 'body.size': [0.86, 0.9, 1.26], flower: [-1.0, 0, 0.05 * sin(t * 60)], 'flower.size': [0.7, 1.2, 0.7], legL: [1.1, 0, -0.05], legR: [1.1, 0, 0.05], tail: [1.1, 0, 0.1 * sin(t * 50)], 'eyes.size': [1.05, 0.62, 1], 'brows.at': [0, -0.026, 0.006], 'jaw.size': [1.15, 1.5, 1], 'nose.size': [1, 1, 1.25] });
/** How far the middle of the body is off the ground when its nose is in the road. */
const PLANTED: Three = [0, -0.33, 0];
/** Nose in the road, tuft splayed on the tarmac, legs kicking at the sky. */
const planted = (t: number, c: number): Pose => {
  const k = wobble(t, 34, 7), kick = smooth(0.12, 0.3, t), heave = max(0, sin((t - 0.35) * 8.4)) ** 2 * kick;
  return {
    ...wings(0.15 + 0.7 * kick * sin(c * 19), 0.6 * sin(c * 19 - 1), 0.35), 'body.at': [PLANTED[0], PLANTED[1] + 0.05 * heave, PLANTED[2]], body: [2.3 + 0.22 * k - 0.1 * heave, 0, 0.1 * kick * sin(c * 11)], 'body.size': [1 + 0.26 * k - 0.06 * heave, 1 + 0.08 * heave, 1 - 0.34 * k + 0.12 * heave],
    flower: [-0.95 + 0.3 * k, 0, 0.12 * sin(c * 11)], 'flower.size': [1.25 + 0.3 * k, 0.8 - 0.2 * k, 1.1], legL: [0.65 + 0.85 * kick * sin(c * 21), 0, 0.25], legR: [0.65 - 0.85 * kick * sin(c * 21), 0, -0.25], tail: [0.6 + 0.5 * kick * sin(c * 21 + 1), 0, 0.3 * sin(c * 13)], 'eyes.size': [1.1, 0.35, 1], 'brows.at': [0, 0.03, 0], 'jaw.size': [0.7, 1.3, 1],
  };
};
/** Pops out backwards with a shake of the head. */
const popped: Pose = { ...wings(1.4), 'body.at': [0, 0.2, -0.1], body: [-0.35, 0, 0], 'body.size': [0.9, 1.16, 0.9], 'flower.size': [1.2, 0.9, 1.2], ...startled, legL: [0.6, 0, 0.3], legR: [0.6, 0, -0.3], tail: [0.6, 0, 0], 'jaw.size': [0.75, 1.5, 1] };

/** Sat down on its roots, leaves limp, tuft flopping round. */
const woozy = (c: number): Pose => { const s = sin(c * 5), late = sin(c * 5 - 0.9); return { ...wings(-0.95 + 0.1 * late, -0.8), body: [0.08 * cos(c * 5), 0, 0.2 * s], 'body.at': [0, -0.27, 0], 'body.size': [1.05, 0.94, 1.05], flower: [0.45 * cos(c * 5 - 0.9), 0, 0.5 * late], 'flower.size': [1.1, 0.88, 1.1], legL: [-1.15, 0.35, 0.3], legR: [-1.15, -0.35, -0.3], tail: [0.9, 0, 0], 'eyes.size': [1.05, 0.42 + 0.12 * sin(c * 9), 1], 'brows.at': [0, 0.035, 0], 'jaw.size': [0.75, 1.3, 1] }; };
/** Leaves strapped down, straining this way and that. */
const boundDrift = (c: number): Pose => { const w = sin(c * 13), tug = abs(sin(c * 7)); return { ...wings(-1.35 + 0.12 * w, -0.9), body: [0.12 * sin(c * 9), 0.3 * w, 0.18 * sin(c * 13 + 0.6)], 'body.at': [0.02 * w, 0.05 * tug, 0], 'body.size': [0.92, 1.06 + 0.04 * w, 0.92], flower: [0, 0, 0.35 * sin(c * 13 - 0.9)], 'flower.size': [0.72, 1.12, 0.72], legL: [0.5 * w, 0, -0.15], legR: [-0.5 * w, 0, 0.15], tail: [0, 0, 0.4 * w], 'eyes.size': [1, 0.6, 1], 'brows.at': [0, -0.022, 0.006], 'jaw.size': [1.08, 0.7 + 0.25 * tug, 1] }; };

/** What a Drift looks like now. It poses about the middle of its body, 0.62 m above where it's put; its nose is the `nose` joint. */
export function driftPose(act: DriftAct, t: number, time: number, id: number): Look {
  const c = time + id * 1.37, as = (pose: Pose, quick: number): Look => ({ pose, quick, turn: 0 });
  switch (act) {
    case 'arrive': { const u = clamp(t / DRIFT_POSES.arrive); return { pose: { ...drifting(c), ...startled, ...wings(sin(c * 34), sin(c * 34 - 1)), body: [0.2, 0, 0.25 * sin(u * 9)], 'flower.size': [mix(0.5, 1, u), mix(1.3, 1, u), mix(0.5, 1, u)] }, quick: 30, turn: 2 * PI * (1 - u) ** 2 }; }
    case 'windup': { const u = t / DRIFT_POSES.windup; return as(keys(u, {}, [[0, drifting(c)], [0.12, { ...wings(-0.9), 'body.at': [0, -0.1, 0.04], body: [0.25, 0, 0], 'body.size': [1.1, 0.88, 1.1], 'eyes.size': [1, 0.7, 1] }, 'out'], [0.38, reared(c, u), 'over'], [0.7, reared(c, 1)], [1, aims(c)]]), 60); }
    case 'dive': return as(keys(t, dart(c), [[0, aims(c)], [DRIFT_POSES.tip * 0.4, { ...dart(c), body: [0.3, 0, 0] }, 'in'], [DRIFT_POSES.tip, {}, 'out']]), 60);
    case 'dizzy': return as(woozy(c), 14);
    case 'tangled': return as(boundDrift(c), 30);
    case 'stuck': { const out = DRIFT_POSES.stuck - 0.2; return as(t < out ? planted(t, c) : keys(t, popped, [[out, planted(t, c)], [DRIFT_POSES.stuck, {}, 'over']]), t < 0.05 ? 200 : 70); }
    case 'stagger': { const k = wobble(t), back = exp(-t * 4), s = id % 2 ? 1 : -1; return as({ ...wings(0.9 * back + 0.3 * sin(c * 30), sin(c * 30 - 1), -0.2), 'body.at': [0, 0.04 * k, 0], body: [-0.6 * back, 0.5 * s * back, 0.35 * k * s], 'body.size': [1 + 0.32 * k, 1 - 0.36 * k, 1 + 0.2 * k], flower: [0.7 * k, 0, 0.5 * k * s], 'flower.size': [1 + 0.3 * k, 1 - 0.3 * k, 1 + 0.3 * k], legL: [-0.9 * back, 0, 0.4 * back], legR: [-0.9 * back, 0, -0.4 * back], tail: [-0.8 * back, 0, 0], 'eyes.size': [1.12, 0.25 + 0.75 * smooth(0.1, 0.4, t), 1], 'brows.at': [0, 0.04 * back, 0], 'jaw.size': [0.75, 1 + 0.6 * back, 1] }, 200); }
    case 'flung': { const long = exp(-t * 6); return as({ ...startled, ...wings(0.8 * sin(c * 32), sin(c * 32 - 1), 0.4), body: [-t * 15, 0, 0.3 * sin(t * 9)], 'body.size': [1 - 0.15 * long, 1 + 0.25 * long, 1], flower: [0.5, 0, 0.3 * sin(c * 20)], 'flower.size': [0.8, 1.15, 0.8], legL: [0.7 * sin(c * 28), 0, 0.4], legR: [-0.7 * sin(c * 28), 0, -0.4], tail: [0.6 * sin(c * 24), 0, 0], 'jaw.size': [0.7, 1.7, 1] }, 200); }
    default: return as(drifting(c), 14);
  }
}
