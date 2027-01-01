import { CHARGE, DASH, type Foe, type Hero, JUMP, KITCHEN, POWER, ROLY, SOUP, SWINGS } from './fight';
import { LID } from './lid';

/**
 * Every move as poses at moments in time. A pose names a joint's turn in radians (x tips forward, y
 * twists, z leans sideways), its shift in metres (`hips.at`) or its size (`body.size`). Each move has
 * a wind-up, a snap and a settle.
 */
export type Three = [number, number, number];
export type Pose = Record<string, Three>;
type Ease = 'in' | 'out' | 'soft' | 'snap' | 'over' | 'line';
type Key = [time: number, pose: Pose, ease?: Ease];

const { sin, cos, PI, max, min, abs, exp } = Math;
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const EASE: Record<Ease, (t: number) => number> = {
  in: (t) => t * t * t, out: (t) => 1 - (1 - t) ** 3, soft: (t) => t * t * (3 - 2 * t), snap: (t) => 1 - (1 - t) ** 5,
  over: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, line: (t) => t,
};
const rest = (name: string): Three => (name.endsWith('.size') ? [1, 1, 1] : [0, 0, 0]);

/** Part way from one pose to another. */
export function blend(a: Pose, b: Pose, k: number): Pose {
  if (k >= 1) return b;
  const out: Pose = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const p = a[n] ?? rest(n), q = b[n] ?? rest(n); out[n] = [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)]; }
  return out;
}
/** The pose at `t` from key moments; each fills in from `base`. */
export function keys(t: number, base: Pose, list: Key[]): Pose {
  let i = 0;
  while (i < list.length - 1 && t >= list[i + 1][0]) i++;
  const a = { ...base, ...list[i][1] }, next = list[i + 1];
  if (!next || t <= list[i][0]) return a;
  return blend(a, { ...base, ...next[1] }, max(0, Math.min(1.2, EASE[next[2] ?? 'soft']((t - list[i][0]) / (next[0] - list[i][0])))));
}
/** Two poses at once: turns and shifts add up, sizes multiply. */
export function plus(a: Pose, b: Pose): Pose {
  const o: Pose = { ...a };
  for (const n in b) { const p = o[n] ?? rest(n), q = b[n]; o[n] = n.endsWith('.size') ? [p[0] * q[0], p[1] * q[1], p[2] * q[2]] : [p[0] + q[0], p[1] + q[1], p[2] + q[2]]; }
  return o;
}

/* the Cook */

const relaxed: Pose = { armL: [0.04, 0, -0.42], armR: [0.04, 0, 0.42], foreL: [-0.28, 0, 0], foreR: [-0.28, 0, 0] };
const guard: Pose = {
  hips: [0.06, -0.38, 0], spine: [0.14, 0.05, 0], chest: [0.1, 0.12, 0], neck: [-0.08, 0.1, 0], head: [-0.12, 0.14, 0],
  thighL: [-0.62, 0.32, 0.1], shinL: [0.72, 0, 0], footL: [-0.16, 0, 0], thighR: [0.34, -0.35, -0.12], shinR: [0.2, 0, 0], footR: [-0.42, 0, 0],
  armL: [-0.85, -0.25, -0.35], foreL: [-1.05, -0.35, 0], armR: [-0.3, 0.1, 0.24], foreR: [-1.35, 0.1, 0], handR: [0.15, 0, 0], 'brows.at': [0, -0.006, 0.002], 'eyes.size': [1, 0.9, 1],
};
const blink = (t: number): Pose => { const u = t % 3.7, v = (t + 1.1) % 6.1, b = max(1 - abs(u - 0.09) / 0.09, 1 - abs(v - 0.09) / 0.09, 0); return { 'eyes.size': [1, 1 - 0.93 * b, 1] }; };
const breathe = (t: number, k = 1): Pose => ({ spine: [0.02 * k * sin(t * 2.6), 0, 0], chest: [0.025 * k * sin(t * 2.6 - 0.5), 0, 0], armL: [0.03 * k * sin(t * 2.6), 0, 0], armR: [0.03 * k * sin(t * 2.6 + 0.3), 0, 0], head: [-0.03 * k * sin(t * 2.6 - 0.8), 0, 0] });
const ready = (t: number): Pose => plus(plus(guard, blink(t)), plus(breathe(t, 1.6), { hips: [0, 0.03 * sin(t * 2.6), 0] }));

/** Running, `p` radians through the stride: leaning in, the ladle carried low and back. */
function running(p: number): Pose {
  const L = sin(p), lift = (q: number) => max(0, cos(q)), hop = abs(sin(p));
  return {
    hips: [0.16, -0.16 * L, 0.06 * cos(p)], 'hips.at': [0, 0.05 * hop, 0], spine: [0.2, 0.1 * L, -0.05 * cos(p)], chest: [0.04, 0.22 * L, 0], head: [-0.24, -0.14 * L, 0.03 * cos(p)],
    thighL: [-0.95 * L - 0.14, 0.06, 0.02], thighR: [0.95 * L - 0.14, -0.06, -0.02], shinL: [1.55 * lift(p) + 0.14, 0, 0], shinR: [1.55 * lift(p + PI) + 0.14, 0, 0], footL: [-0.25 * L + 0.2 * max(0, -L), 0, 0], footR: [0.25 * L + 0.2 * max(0, L), 0, 0],
    armL: [0.75 * L - 0.25, 0, -0.34], foreL: [-1.25 - 0.3 * max(0, -L), -0.2, 0], armR: [0.35 - 0.3 * L, 0, 0.44], foreR: [-0.75, 0, 0], handR: [0.5, 0, 0], 'brows.at': [0, -0.004, 0],
  };
}

const cheer = (t: number): Pose => plus({ ...relaxed, hips: [-0.05, 0, 0], armR: [-2.75, 0, 0.3], foreR: [-0.3 - 0.2 * sin(t * 9), 0, 0], armL: [-0.5, 0, -0.2], foreL: [-1.9, -0.5, 0], head: [-0.16, 0.1, 0.06 * sin(t * 9)], 'brows.at': [0, 0.01, 0], thighL: [-0.08, 0.15, 0.06], shinL: [0.15, 0, 0], thighR: [0, -0.15, -0.06], shinR: [0.12, 0, 0], 'hips.at': [0, 0.09 * abs(sin(t * 6)), 0] }, breathe(t));

const lungeLegs: Pose = { thighL: [-0.95, 0.3, 0.1], shinL: [0.82, 0, 0], footL: [0.05, 0, 0], thighR: [0.5, -0.3, -0.12], shinR: [0.35, 0, 0], footR: [-0.3, 0, 0] };
/** Drawn back low on the right, and swept through to the left. */
const backRight: Pose = { ...lungeLegs, hips: [0.05, -0.75, 0], spine: [0.1, -0.35, 0], chest: [0.05, -0.6, 0.05], head: [-0.1, 1.15, 0], armR: [-0.75, -0.95, 0.1], foreR: [-1.0, 0, 0], handR: [0, 0, 0], armL: [-0.9, 0.2, -0.3], foreL: [-0.9, 0, 0] };
const throughLeft: Pose = { ...lungeLegs, hips: [0.12, 0.5, 0], spine: [0.22, 0.35, 0], chest: [0.12, 0.7, 0], head: [-0.16, -1.05, 0], armR: [-1.0, 0.95, 0.2], foreR: [-0.45, 0.4, 0], handR: [0.8, 0, 0], armL: [0.35, 0, -0.55], foreL: [-0.7, 0, 0], 'eyes.size': [1, 0.7, 1], 'jaw.size': [1.05, 1.25, 1] };
const throughRight: Pose = { ...lungeLegs, hips: [0.12, -0.6, 0], spine: [0.2, -0.35, 0], chest: [0.08, -0.6, 0], head: [-0.14, 1.05, 0], armR: [-1.05, -0.95, -0.1], foreR: [-0.3, 0, 0], handR: [0.8, 0, 0], armL: [-0.4, 0, -0.7], foreL: [-0.8, 0, 0], 'eyes.size': [1, 0.7, 1], 'jaw.size': [1.05, 1.25, 1] };
/** Spinning like a top: ladle and lid out at arm's length, low on both knees. */
const coiled: Pose = { hips: [0.15, -0.9, 0], 'hips.at': [0, -0.06, 0], spine: [0.25, -0.4, 0], chest: [0.1, -0.5, 0], head: [-0.2, 1.1, 0], thighL: [-0.9, 0.35, 0.15], shinL: [1.3, 0, 0], thighR: [-0.4, -0.35, -0.15], shinR: [1.2, 0, 0], footR: [-0.4, 0, 0], armR: [-0.5, -1.1, 0.2], foreR: [-0.9, 0, 0], armL: [-0.7, 0.4, 0.3], foreL: [-1.3, 0, 0], 'eyes.size': [1, 0.6, 1] };
const top: Pose = { hips: [0.04, 0, 0], 'hips.at': [0, 0.02, 0], spine: [0.08, 0.1, 0], chest: [0, 0.15, 0], head: [-0.05, 0.1, 0], thighL: [-0.45, 0.2, 0.28], shinL: [0.6, 0, 0], thighR: [0.25, -0.2, -0.35], shinR: [0.75, 0, 0], armR: [-1.0, 0.1, 1.15], foreR: [-0.1, 0, 0], handR: [0.75, 0, 0], armL: [-0.5, 0, -1.25], foreL: [-0.25, 0, 0], 'eyes.size': [1.1, 0.35, 1], 'jaw.size': [1.1, 1.6, 1], 'brows.at': [0, 0.008, 0] };

/** How far a powered swing has swollen what it's swung with, winding up and until it's over. */
export function swell(h: Hero, s: { until: number; next: number }, most: number): number {
  if (h.act === 'charge') return 1 + (most - 1) * (0.75 * smooth(0, CHARGE.full, h.t) + 0.25 * smooth(CHARGE.full, CHARGE.full + 0.09, h.t)) + (h.t > CHARGE.full ? 0.05 * sin((h.t - CHARGE.full) * 16) : 0);
  return h.act === 'swing' && h.swing === POWER ? mix(most, 1, smooth(s.until, s.next, h.t)) : 1;
}
/** Straining to hold it back: shaking harder the fuller it gets, and shuffling along if it's on the move. */
export const straining = (h: Hero, strides: number, speed: number): Pose => { const k = 0.35 + 0.65 * smooth(0.1, CHARGE.full, h.t), s = sin(h.t * 62) * k, step = 0.55 * sin(strides * 1.6) * smooth(0.03, 0.25, speed); return { hips: [0, 0, 0.018 * s], chest: [0, 0.03 * s, 0], head: [0.02 * s, 0.03 * s, 0], thighL: [-step, 0, 0], thighR: [step, 0, 0], shinL: [0.35 * max(0, step), 0, 0], shinR: [0.35 * max(0, -step), 0, 0] }; };

/** The lid drawn right back across the body, then flicked out flat. */
const lidBack: Pose = { ...lungeLegs, hips: [0.08, -0.6, 0], 'hips.at': [0, -0.04, 0], spine: [0.18, -0.35, 0], chest: [0.1, -0.7, 0], head: [-0.1, 1.45, 0], armL: [-1.25, -1.0, -0.05], foreL: [-1.5, -0.35, 0], armR: [0.45, 0, 0.75], foreR: [-0.7, 0, 0], 'eyes.size': [1, 0.7, 1], 'brows.at': [0, -0.006, 0.002] };
const lidOut: Pose = { ...lungeLegs, hips: [0.14, 0.45, 0], spine: [0.24, 0.3, 0], chest: [0.05, 0.6, 0], head: [-0.2, -1.1, 0], armL: [-1.45, 0.55, -0.75], foreL: [-0.08, 0, 0], handL: [0, 0, -0.3], armR: [0.6, 0, 0.95], foreR: [-0.4, 0, 0], 'eyes.size': [1.1, 1.1, 1], 'jaw.size': [1.05, 1.45, 1], 'brows.at': [0, 0.008, 0] };
/** A heaped ladleful brought up over the shoulder on tiptoe, then flung down the street. */
const scoop: Pose = { hips: [-0.16, -0.25, 0], 'hips.at': [0, 0.05, 0], spine: [-0.22, -0.1, 0], chest: [-0.2, -0.25, 0], head: [0.2, 0.3, 0], thighL: [-0.5, 0.2, 0.1], shinL: [0.55, 0, 0], thighR: [0.3, -0.25, -0.1], shinR: [0.35, 0, 0], footR: [0.5, 0, 0], armR: [-2.7, 0, 0.25], foreR: [-1.25, 0, 0], handR: [-0.3, 0, 0], armL: [-1.2, 0, -0.75], foreL: [-0.5, 0, 0], 'eyes.size': [1.12, 1.12, 1], 'jaw.size': [1, 1.3, 1], 'brows.at': [0, 0.01, 0] };
const slosh: Pose = { ...lungeLegs, hips: [0.3, 0.1, 0], spine: [0.38, 0.1, 0], chest: [0.2, 0.2, 0], head: [-0.6, -0.15, 0], armR: [-0.95, 0.1, 0.1], foreR: [-0.1, 0, 0], handR: [0.95, 0, 0], armL: [0.5, 0, -0.9], foreL: [-0.4, 0, 0], 'eyes.size': [1.1, 0.8, 1], 'jaw.size': [1.1, 1.6, 1] };

/** Everything called up out of the street with both arms, then sent off by ladle, one way and the other, like an orchestra. */
const lift: Pose = { hips: [-0.08, 0, 0], 'hips.at': [0, 0.03, 0], spine: [-0.1, 0, 0], chest: [-0.1, 0, 0], head: [-0.15, 0, 0], thighL: [-0.12, 0.2, 0.1], shinL: [0.2, 0, 0], thighR: [0, -0.2, -0.1], shinR: [0.15, 0, 0], armR: [-2.6, 0, 0.45], foreR: [-0.25, 0, 0], armL: [-1.7, 0, -1.0], foreL: [-0.4, 0, 0], 'eyes.size': [1.15, 1.15, 1], 'jaw.size': [1.1, 1.5, 1], 'brows.at': [0, 0.012, 0] };
const conduct = (k: number): Pose => ({ ...lift, hips: [0.12, 0.3 * k, 0], spine: [0.15, 0.2 * k, 0], chest: [0.05, 0.35 * k, 0], head: [-0.2, -0.5 * k, 0], thighL: [-0.8, 0.3, 0.1], shinL: [0.7, 0, 0], thighR: [0.4, -0.3, -0.12], shinR: [0.3, 0, 0], armR: [-1.5, 0.5 * k, 0.15], foreR: [-0.2, 0, 0], handR: [0.8, 0, 0], armL: [0.4, 0, -0.9] });
const orchestra = (t: number, home: Pose): Pose => { const { leaves: at, end } = KITCHEN; return keys(t, home, [[0, {}], [0.22, lift, 'out'], [at - 0.12, plus(lift, { armR: [0, 0, 0.12 * sin(t * 9)] })], [at, conduct(1), 'snap'], [at + 0.2, conduct(-1)], [at + 0.4, conduct(1)], [at + 0.6, conduct(-1)], [end - 0.1, conduct(0.6)], [end + 0.12, {}]]); };

/** Surfing sideways on a tea towel, delighted. */
const surf: Pose = { hips: [0.05, 1.05, 0.1], 'hips.at': [0, -0.05, 0], spine: [0.15, -0.2, -0.12], chest: [0.05, -0.25, -0.1], head: [-0.1, -0.7, 0.05], thighL: [-1.05, 0.2, 0.3], shinL: [1.5, 0, 0], footL: [-0.4, 0, 0], thighR: [-0.75, -0.2, -0.45], shinR: [1.35, 0, 0], footR: [-0.5, 0, 0], armL: [-0.5, 0, -1.2], foreL: [-0.4, 0, 0], armR: [0.35, 0, 1.15], foreR: [-0.35, 0, 0], handR: [0.4, 0, 0], 'eyes.size': [1.12, 1.12, 1], 'jaw.size': [1.1, 1.5, 1], 'brows.at': [0, 0.01, 0] };
/** Up off one foot with a knee and the free hand high, tucked at the top, then legs reaching for the street. */
const leap: Pose = { hips: [0.08, -0.15, 0], spine: [-0.06, 0, 0], chest: [-0.08, 0.1, 0], head: [-0.22, 0.05, 0], thighL: [-1.35, 0.1, 0.08], shinL: [1.35, 0, 0], footL: [0.3, 0, 0], thighR: [0.4, -0.1, -0.08], shinR: [0.3, 0, 0], footR: [0.7, 0, 0], armL: [-2.3, 0, -0.45], foreL: [-0.4, 0, 0], armR: [0.5, 0, 0.7], foreR: [-0.7, 0, 0], handR: [0.4, 0, 0], 'eyes.size': [1.1, 1.12, 1], 'jaw.size': [1.05, 1.4, 1], 'brows.at': [0, 0.01, 0] };
const tuck: Pose = { hips: [0.2, 0, 0], spine: [0.2, 0, 0], chest: [0.08, 0, 0], head: [-0.25, 0, 0], thighL: [-1.45, 0.2, 0.12], shinL: [1.75, 0, 0], footL: [0.35, 0, 0], thighR: [-0.95, -0.2, -0.12], shinR: [1.7, 0, 0], footR: [0.4, 0, 0], armL: [-0.7, 0, -1.25], foreL: [-0.5, 0, 0], armR: [-0.4, 0, 1.2], foreR: [-0.5, 0, 0], handR: [0.4, 0, 0], 'eyes.size': [1.1, 1.12, 1], 'jaw.size': [1.1, 1.5, 1], 'brows.at': [0, 0.01, 0] };
const reach: Pose = { hips: [0.04, 0, 0], spine: [0.1, 0, 0], head: [0.05, 0, 0], thighL: [-0.55, 0.1, 0.12], shinL: [0.45, 0, 0], thighR: [-0.1, -0.1, -0.12], shinR: [0.4, 0, 0], footR: [0.25, 0, 0], armL: [-1.2, 0, -1.35], foreL: [-0.3, 0, 0], armR: [-1.0, 0, 1.35], foreR: [-0.3, 0, 0], handR: [0.5, 0, 0], 'jaw.size': [1.05, 1.25, 1], 'brows.at': [0, 0.012, 0] };
/** Knees bent to take the landing. */
const crouch: Pose = { hips: [0.3, 0, 0], spine: [0.25, 0, 0], head: [-0.35, 0, 0], thighL: [-1.25, 0.25, 0.1], shinL: [1.6, 0, 0], footL: [-0.35, 0, 0], thighR: [-0.85, -0.25, -0.1], shinR: [1.5, 0, 0], footR: [-0.55, 0, 0], armL: [0.3, 0, -0.9], foreL: [-0.5, 0, 0], armR: [0.35, 0, 0.9], foreR: [-0.6, 0, 0] };
const flinch: Pose = { hips: [-0.3, 0.2, 0], spine: [-0.3, 0, 0.1], chest: [-0.2, 0, 0], head: [0.35, -0.2, 0.15], armL: [-1.3, 0, -0.9], armR: [-1.2, 0, 0.9], foreL: [-0.4, 0, 0], foreR: [-0.5, 0, 0], thighL: [-0.9, 0.1, 0.1], shinL: [0.8, 0, 0], thighR: [-0.2, 0, -0.1], shinR: [0.6, 0, 0], 'eyes.size': [1.15, 0.25, 1], 'jaw.size': [0.8, 1.7, 1], 'brows.at': [0, 0.012, 0] };
/** Sat down in the road with legs out, seeing stars. */
const sat = (t: number): Pose => ({ hips: [-0.12, 0, 0.05 * sin(t * 3)], spine: [0.12, 0, 0.1 * sin(t * 3)], chest: [0.08, 0, 0.06 * sin(t * 3 - 0.5)], head: [0.08, 0.25 * sin(t * 3), 0.2 * sin(t * 3 - 1)], thighL: [-1.42, 0.35, 0.05], thighR: [-1.42, -0.35, -0.05], shinL: [0.12, 0, 0], shinR: [0.12, 0, 0], armL: [0.3, 0, -0.35], armR: [0.3, 0, 0.35], foreL: [-0.15, 0, 0], foreR: [-0.15, 0, 0], 'eyes.size': [1.1, 0.45 + 0.1 * sin(t * 5), 1], 'jaw.size': [0.8, 1.2, 1], 'brows.at': [0, 0.012, 0] });

/** What the Cook looks like now, and how quickly to ease into it (higher is quicker). `strides` is how far through a stride, in radians, and `speed` from 0 to 1. */
export function cookPose(h: Hero, time: number, strides: number, speed: number): { pose: Pose; quick: number; spin: number } {
  switch (h.act) {
    case 'charge': return { pose: plus(plus({ ...ready(time), ...coiled, 'brows.at': [0, -0.012, 0.002], 'jaw.size': [1.1, 0.7, 1], 'tool.size': Array(3).fill(swell(h, SWINGS[POWER], 1.7)) as Three }, straining(h, strides, speed)), breathe(time)), quick: 26, spin: 0 };
    case 'swing': {
      const s = SWINGS[h.swing];
      // Four times round with a giant ladle, then a wobble.
      if (h.swing === POWER) {
        const big = swell(h, s, 1.7), u = clamp((h.t - 0.03) / (s.until + 0.07)), wobble = 0.14 * sin((h.t - s.until) * 22) * smooth(s.until, s.until + 0.1, h.t);
        return { pose: { ...keys(h.t, ready(time), [[0, coiled], [s.lands, top, 'snap'], [s.until, top], [s.until + 0.13, plus(throughLeft, { hips: [0, 0, wobble], head: [0, 0, wobble] }), 'over'], [s.next, plus(throughLeft, { hips: [0, 0, wobble], head: [0, 0, wobble] })], [s.end + 0.12, {}]]), 'tool.size': [big, big, big] }, quick: 60, spin: 8 * PI * (1 - (1 - u) ** 1.5) };
      }
      if (h.swing === 0) return { pose: keys(h.t, ready(time), [[0, backRight], [s.lands * 0.6, backRight], [s.until, throughLeft, 'out'], [s.next, throughLeft], [s.end + 0.1, {}]]), quick: 60, spin: 0 };
      if (h.swing === 1) return { pose: keys(h.t, ready(time), [[0, throughLeft], [s.lands * 0.6, throughLeft], [s.until, throughRight, 'out'], [s.next, throughRight], [s.end + 0.1, {}]]), quick: 60, spin: 0 };
      // Twice round, fast at first, landing on the front foot.
      const u = clamp((h.t - s.lands * 0.55) / (s.until - s.lands * 0.55 + 0.1));
      return { pose: keys(h.t, ready(time), [[0, throughRight], [s.lands * 0.8, coiled, 'out'], [s.lands * 1.25, top, 'snap'], [s.until, top], [s.until + 0.12, throughLeft, 'over'], [s.end + 0.12, {}]]), quick: 60, spin: 4 * PI * (1 - (1 - u) ** 1.8) };
    }
    case 'special': return { pose: keys(h.t, ready(time), [[0, {}], [LID.releases * 0.65, lidBack, 'out'], [LID.releases * 0.8, lidBack], [LID.releases + 0.05, lidOut, 'snap'], [LID.end - 0.08, lidOut], [LID.end + 0.1, {}]]), quick: 60, spin: 0 };
    case 'area': return { pose: keys(h.t, ready(time), [[0, {}], [SOUP.releases * 0.7, scoop, 'out'], [SOUP.releases * 0.85, scoop], [SOUP.releases + 0.09, slosh, 'snap'], [SOUP.end - 0.14, slosh], [SOUP.end + 0.1, {}]]), quick: 55, spin: 0 };
    case 'magic': return { pose: orchestra(h.t, ready(time)), quick: 45, spin: 0 };
    case 'dash': return { pose: plus(surf, { armL: [0, 0, 0.12 * sin(time * 40)], armR: [0, 0, 0.12 * cos(time * 40)] }), quick: 55, spin: 0 };
    case 'hurt': return { pose: flinch, quick: 45, spin: 0 };
    case 'down': return { pose: h.t < 0.25 ? flinch : sat(h.t), quick: 14, spin: 0 };
    case 'cheer': return { pose: cheer(time), quick: 9, spin: 0 };
    default: {
      if (h.y > h.floor || h.vy > 0) { const v = h.vy / JUMP.speed; return { pose: v > 0 ? blend(tuck, leap, smooth(0.15, 0.75, v)) : blend(tuck, reach, smooth(0.1, 0.7, -v)), quick: 30, spin: 0 }; }
      const pose = speed < 0.06 ? ready(time) : blend(ready(time), running(strides), smooth(0, 0.45, speed));
      // A landing gives at the knees: deep on the spot, only a dip on the run.
      const give = (1 - smooth(0.04, 0.2, h.landed)) * mix(0.8, 0.3, clamp(speed));
      return { pose: give > 0 ? blend(pose, crouch, give) : pose, quick: give > 0 ? 45 : 22, spin: 0 };
    }
  }
}
/** How much of the tea towel shows: out for the dash, whisked away after. */
export const towelShown = (h: Hero) => (h.act === 'dash' ? smooth(0, 0.03, h.t) : 0) * (1 - smooth(DASH.time, DASH.time + 0.06, h.t));

/* Roly */

const gone: Three = [0.01, 0.01, 0.01];
const balled: Pose = { 'legL.size': gone, 'legR.size': gone, 'body.at': [0, -0.13, 0], 'armL.size': [0.3, 0.3, 0.3], 'armR.size': [0.3, 0.3, 0.3] };
const rolyIdle = (t: number): Pose => plus({ body: [0, 0, 0.05 * sin(t * 3.2)], 'body.size': [1 + 0.03 * sin(t * 6.4), 1 - 0.035 * sin(t * 6.4), 1 + 0.03 * sin(t * 6.4)], armL: [0, 0, 0.35 + 0.2 * sin(t * 3.2)], armR: [0, 0, -0.35 + 0.2 * sin(t * 3.2)], sprout: [0.12 * sin(t * 6.4 - 1), 0, 0.16 * sin(t * 3.2 - 1)], 'jaw.size': [1, 1 + 0.08 * sin(t * 6.4), 1] }, blink(t));
/** A cross little waddle. */
const waddle = (t: number): Pose => { const p = t * 11, L = sin(p); return { body: [0.06, 0.16 * L, 0.16 * cos(p)], 'body.at': [0, 0.05 * abs(L), 0], legL: [-0.75 * L, 0, 0], legR: [0.75 * L, 0, 0], 'legL.at': [0, 0.05 * max(0, cos(p)), 0], 'legR.at': [0, 0.05 * max(0, -cos(p)), 0], armL: [-0.5 + 0.4 * L, 0, 0.7], armR: [-0.5 - 0.4 * L, 0, -0.7], sprout: [-0.2, 0, 0.25 * sin(p - 0.8)] }; };
const alarmed: Pose = { 'eyes.size': [1.2, 1.25, 1], 'brows.at': [0, 0.06, 0], 'jaw.size': [0.6, 1.6, 1] };

/** What a Roly looks like now. `turn` is added to the way it faces: it rolls along like a wheel, edge on. */
export function rolyPose(f: Foe, time: number): { pose: Pose; quick: number; turn: number } {
  const t = time + f.id * 1.37;
  switch (f.act) {
    case 'arrive': { const u = f.t / f.lasts; return { pose: { ...alarmed, armL: [0, 0, 1.8 + 0.5 * sin(t * 26)], armR: [0, 0, -1.8 - 0.5 * sin(t * 26)], legL: [0.7 * sin(t * 22), 0, 0], legR: [-0.7 * sin(t * 22), 0, 0], 'body.size': [1 - 0.12 * sin(u * PI), 1 + 0.16 * sin(u * PI), 1] }, quick: 30, turn: 0 }; }
    case 'windup': {
      // Rears up with a huge breath, squashes down cross, then spins its wheels on the spot.
      const u = f.t / ROLY.windup, revs = smooth(0.52, 0.62, u);
      const grow = keys(u, {}, [[0, {}], [0.28, { body: [-0.42, 0, 0], 'body.size': [1.18, 1.26, 1.15], 'body.at': [0, 0.08, 0], armL: [-0.6, 0, 1.6], armR: [-0.6, 0, -1.6], 'eyes.size': [1.25, 1.3, 1], 'brows.at': [0, 0.05, 0], 'jaw.size': [1.1, 1.7, 1], sprout: [-0.5, 0, 0] }, 'over'], [0.5, { body: [0.28, 0, 0], 'body.size': [1.22, 0.68, 1.15], 'body.at': [0, -0.06, 0], 'eyes.size': [1, 0.5, 1], 'brows.at': [0, -0.03, 0], armL: [0.6, 0, 0.5], armR: [0.6, 0, -0.5] }, 'in']]);
      if (u < 0.52) return { pose: grow, quick: 40, turn: 0 };
      const spun = (f.t - 0.52 * ROLY.windup) ** 2 * 130;
      return { pose: { ...balled, body: [0, 0, -spun], 'body.size': [1 + 0.1 * sin(t * 50), 0.95 - 0.08 * sin(t * 50), 1], 'body.at': [0.03 * sin(t * 70), -0.13, 0], 'eyes.size': [1, 0.6, 1] }, quick: 200, turn: -PI / 2 * revs };
    }
    case 'roll': return { pose: { ...balled, body: [0, 0, -f.rolled / 0.5], 'body.at': [0, -0.13 + 0.05 * abs(sin(f.rolled * 2)), 0], 'eyes.size': [1, 0.7, 1] }, quick: 200, turn: -PI / 2 };
    case 'dizzy': return { pose: { body: [0.1 * sin(t * 6), 0, 0.24 * sin(t * 5)], 'body.at': [0, -0.12 * smooth(0, 0.15, f.t) * (1 - smooth(f.lasts - 0.2, f.lasts, f.t)), 0], 'eyes.size': [1.05, 0.45 + 0.12 * sin(t * 9), 1], 'brows.at': [0, 0.04, 0], legL: [-0.9, 0, 0.3], legR: [-0.9, 0, -0.3], armL: [0, 0, 0.1], armR: [0, 0, -0.1], 'jaw.size': [0.7, 1.4, 1], sprout: [0.3 * sin(t * 5 - 1), 0, 0.4 * sin(t * 5 - 1)] }, quick: 14, turn: 0 };
    case 'stagger': if (f.tangled && f.t > 0.3) return { pose: { body: [0.1 * sin(t * 15), 0.12 * sin(t * 19), 0.14 * sin(t * 23)], 'body.size': [1 + 0.05 * sin(t * 30), 1 - 0.05 * sin(t * 30), 1], armL: [0, 0, -0.5], armR: [0, 0, 0.5], legL: [0.5 * sin(t * 26), 0, 0], legR: [-0.5 * sin(t * 26), 0, 0], 'eyes.size': [1.1, 0.75, 1], 'brows.at': [0, -0.02, 0], 'jaw.size': [1.1, 1.5, 1], sprout: [0.2 * sin(t * 20), 0, 0.2 * sin(t * 17)] }, quick: 30, turn: 0 }; { const k = exp(-f.t * 7) * cos(f.t * 26), back = exp(-f.t * 4); return { pose: { body: [-0.55 * back, 0.4 * f.side * back, 0.25 * k * f.side], 'body.size': [1 + 0.38 * k, 1 - 0.42 * k, 1 + 0.22 * k], armL: [-1.4 * back, 0, 0.9], armR: [-1.4 * back, 0, -0.9], 'eyes.size': [1.15, 0.3 + 0.7 * smooth(0.1, 0.4, f.t), 1], sprout: [0.7 * k, 0, 0.5 * k], 'jaw.size': [0.8, 1.6, 1], 'brows.at': [0, 0.04 * back, 0] }, quick: 200, turn: 0 }; }
    // Flat on its back, feet pedalling, round and round.
    case 'skid': return { pose: { ...alarmed, body: [-1.25 * smooth(0, 0.12, f.t), 0, 0.12 * sin(t * 9)], 'body.at': [0, -0.1, 0], legL: [0.8 * sin(t * 24), 0, 0.3], legR: [-0.8 * sin(t * 24), 0, -0.3], armL: [0, 0, 1.7 + 0.5 * sin(t * 21)], armR: [0, 0, -1.7 - 0.5 * sin(t * 21 + 1)], sprout: [0.4, 0, 0.5 * sin(t * 12)] }, quick: 35, turn: f.t * 13 * f.side };
    case 'whirled': case 'flung': return { pose: { ...alarmed, body: [-f.t * 15, 0, 0], 'body.size': [1 - 0.15 * exp(-f.t * 6), 1 + 0.25 * exp(-f.t * 6), 1], armL: [-0.5, 0, 1.5 + 0.5 * sin(t * 30)], armR: [-0.5, 0, -1.5 - 0.5 * sin(t * 30 + 1)], legL: [0.6 * sin(t * 28), 0, 0], legR: [-0.6 * sin(t * 28), 0, 0], sprout: [0.5, 0, 0] }, quick: 200, turn: 0 };
    default: return { pose: Math.hypot(f.vx, f.vz) > 0.5 ? waddle(t) : rolyIdle(t), quick: 14, turn: 0 };
  }
}
/** Dancing on the spot while the Cook's sat down. */
export const gloat = (t: number): Pose => plus(rolyIdle(t), { 'body.at': [0, 0.16 * abs(sin(t * 7)), 0], body: [0, 0, 0.25 * sin(t * 7)], armL: [0, 0, 1.3], armR: [0, 0, -1.3], legL: [0.4 * sin(t * 7), 0, 0], legR: [-0.4 * sin(t * 7), 0, 0], 'jaw.size': [1.15, 1.5, 1] });
