// Drift: a thistle head that floats on its leaves, then dives. All spikes, and very pleased about it.
import { ball, blend, ell, hex, mirror, Model, noise, smooth, strand, su } from '../people/clay.mjs';
import { eyes, front, grin } from './faces.mjs';
import { blades, leaves, share } from './light.mjs';
const { sin, cos, hypot, PI, sqrt } = Math;

const GREEN = hex('#5aa246'), DARK = hex('#275f33'), PALE = hex('#a9cf68'), THORN = hex('#ffe08a'), PLUM = hex('#7d1f96'), PINK = hex('#d94fc4'), TIP = hex('#ffc4ee');
const C = [0, 0.62, 0], R = [0.285, 0.272, 0.265];

function bones(m) {
  m.bone('root', null, [0, 0, 0]).bone('body', 'root', C, [0, 0.8, 0]).bone('eyes', 'body', [0, 0.675, 0.25]).bone('brows', 'body', [0, 0.775, 0.25]).bone('jaw', 'body', [0, 0.525, 0.24]).bone('nose', 'body', [0, 0.6, 0.262], [0, 0.6, 0.34]).bone('flower', 'body', [0, 0.85, 0], [0, 1.2, 0]).bone('tail', 'body', [0, 0.36, 0], [0, 0.12, 0]);
  for (const [n, s] of [['L', 1], ['R', -1]]) m.bone('wing' + n, 'body', [s * 0.25, 0.71, -0.03], [s * 0.42, 0.8, -0.05]).bone('tip' + n, 'wing' + n, [s * 0.47, 0.81, -0.055], [s * 0.7, 0.86, -0.08]).bone('leg' + n, 'body', [s * 0.075, 0.39, 0.02], [s * 0.15, 0.2, 0.05]);
}

/** Fat round scales in rows, all but the smooth face in front. */
const SCALES = [[-0.72, 7, 0.4], [-0.32, 11, 0], [0.1, 11, 0.5], [0.52, 10, 0]].flatMap(([y, n, off]) => Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * 2 * PI, r = sqrt(1 - y * y); return [sin(a) * r, y, cos(a) * r]; })).filter(([x, y, z]) => hypot(x / 0.86, (y + 0.02) / 0.78) > 1 || z < 0);
const on = (d, out) => d.map((v, k) => C[k] + v * R[k] * out);

function body(m) {
  const face = su(0.05, ell(C, R), ell([0, 0.6, 0.06], [0.235, 0.215, 0.215])), scales = SCALES.map((d) => ball(on(d, 0.93), 0.076));
  const collar = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 2 * PI; return ball([sin(a) * 0.155, 0.85, cos(a) * 0.15], 0.05); });
  const near = su(0.014, ...scales, ...collar), whole = su(0.016, face, near);
  m.part(whole, { lo: [-0.38, 0.28, -0.37], hi: [0.38, 0.93, 0.35], h: 0.013, keep: 0.8, gloss: 0.3, bones: ['body'], paint: (x, y, z, n) => {
    const scaly = smooth(0.02, -0.01, near(x, y, z)), c = blend(blend(GREEN, PALE, 0.4 * smooth(0.2, 1, n[1]) + 0.2 * smooth(0.1, 0.25, z) * (1 - scaly)), DARK, 0.55 * smooth(0.55, 0.35, y));
    return blend(c, DARK, 0.75 * smooth(0.012, -0.02, whole(x + n[0] * 0.03, y + n[1] * 0.03, z + n[2] * 0.03) - 0.02) * scaly);
  } });
  share(m, 1150);
  blades(m, { list: SCALES.filter(([, y]) => y > -0.6).map((d) => { const up = [d[0], d[1] + 0.35, d[2]]; return [[...on(d, 1.15), 0.017], on(d, 1.17).map((v, k) => v + up[k] * 0.062)]; }), bones: ['body'], gloss: 0.4, paint: (t) => blend(PALE, THORN, 0.4 + 0.6 * t) });
  return face;
}

function expression(m, face) {
  eyes(m, face, { x: 0.094, y: 0.678, w: 0.079, h: 0.09, iris: '#f0b51e', shade: '#c9a184', pupil: [0.34, 0.62], fine: 0.9 });
  grin(m, face, { y: 0.522, w: 0.142, h: 0.078, curl: 0.62, teeth: 6, sides: 20, tongue: '#d8433f', tooth: '#fff0c4', long: 0.72 });
  const n = front(face, 0, 0.6);
  m.part(su(0.02, strand([[0, 0.606, n - 0.02, 0.03], [0, 0.598, n + 0.02, 0.024], [0, 0.61, n + 0.062, 0.006]], 0.01)), { lo: [-0.05, 0.55, n - 0.05], hi: [0.05, 0.66, n + 0.08], h: 0.007, keep: 0.8, gloss: 0.5, bones: ['nose'], ao: 0.2, paint: (x, y, z) => blend(PALE, THORN, smooth(n, n + 0.05, z)) }); share(m, 60);
  m.part(mirror(strand([[0.02, 0.735, 0.278, 0.018], [0.1, 0.795, 0.268, 0.027], [0.205, 0.852, 0.19, 0.012]], 0.012)), { lo: [-0.23, 0.7, 0.14], hi: [0.23, 0.89, 0.32], h: 0.0085, keep: 0.7, gloss: 0.3, bones: ['brows'], ao: 0, paint: '#1b4a2a' }); share(m, 110);
}

/** The purple tuft: a fat bud with petals like quills, the outer ones flopping over. */
function flower(m) {
  m.part(ell([0, 0.89, 0], [0.15, 0.13, 0.145]), { lo: [-0.17, 0.74, -0.17], hi: [0.17, 1.04, 0.17], h: 0.016, keep: 0.8, gloss: 0.1, bones: ['flower'], paint: (x, y) => blend(PLUM, PINK, 0.5 * smooth(0.9, 1.02, y)) }); share(m, 110);
  const quills = Array.from({ length: 84 }, (_, i) => {
    const t = (i + 0.5) / 84, a = i * 2.39996, lean = 0.12 + 1.02 * t ** 0.75, long = (0.33 + 0.07 * noise(i * 1.7, 3, 1)) * (1 - 0.1 * t), r = 0.13 * sqrt(t), way = (l, k) => [sin(a) * sin(l) * k, cos(l) * k, cos(a) * sin(l) * k];
    const p = [sin(a) * r, 0.9 + 0.05 * (1 - t), cos(a) * r], q = way(lean * 0.8, long * 0.5).map((v, k) => v + p[k]), e = way(lean * 1.12, long * 0.55).map((v, k) => v + q[k]);
    return [[...p, 0.015], [...q, 0.0175], e];
  });
  blades(m, { list: quills, bones: ['flower'], gloss: 0.2, paint: (t, i) => blend(blend(PLUM, PINK, t < 0.4 ? 0.12 : 0.72 + 0.28 * noise(i * 2.3, 1, 1)), TIP, t > 0.9 ? 0.85 : 0) });
}

/** Two big jagged leaves to fly on, two more tucked under them, and three rooty legs. */
function limbs(m) {
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', rib = [[0.22, 0.7, -0.02], [0.32, 0.755, -0.035], [0.4, 0.79, -0.045], [0.47, 0.812, -0.055], [0.54, 0.83, -0.065], [0.61, 0.842, -0.075], [0.68, 0.85, -0.085], [0.78, 0.862, -0.1]].map(([x, y, z]) => [x * s, y, z]);
    const vein = (t, e, i, w) => (e ? blend(blend(GREEN, DARK, 0.25), THORN, w > 0.08 ? 0.35 : 0) : PALE);
    leaves(m, { list: [{ rib, wide: [0.03, 0.13, 0.07, 0.14, 0.062, 0.105, 0.04, 0.002], side: [0, -0.8 * s, s], fold: 0.3 }], bones: ['wing' + n, 'tip' + n], gloss: 0.3, crisp: 3, paint: vein });
    leaves(m, { list: [{ rib: [[0.22, 0.56, -0.06], [0.3, 0.55, -0.075], [0.36, 0.53, -0.085], [0.42, 0.5, -0.095], [0.5, 0.45, -0.11]].map(([x, y, z]) => [x * s, y, z]), wide: [0.025, 0.075, 0.035, 0.06, 0.002], side: [0, -0.8 * s, s], fold: 0.3 }], bones: ['wing' + n], gloss: 0.3, paint: vein });
  }
  const root = (x, y, z) => blend(GREEN, DARK, 0.25 + 0.5 * smooth(0.25, 0.4, y) - 0.2 * noise(x * 30, y * 30, z * 30));
  m.part(mirror(su(0.025, strand([[0.06, 0.41, 0.01, 0.04], [0.1, 0.3, 0.03, 0.03], [0.155, 0.215, 0.045, 0.027], [0.165, 0.15, 0.06, 0.022]], 0.02), ell([0.17, 0.125, 0.085], [0.036, 0.026, 0.055]), strand([[0.155, 0.215, 0.045, 0.02], [0.215, 0.185, 0.035, 0.013], [0.25, 0.195, 0.03, 0.005]], 0.01))), { lo: [-0.28, 0.08, -0.05], hi: [0.28, 0.47, 0.17], h: 0.0095, keep: 0.7, gloss: 0.25, bones: ['legL', 'legR'], ao: 0.5, paint: root }); share(m, 330);
  m.part(strand([[0, 0.4, -0.02, 0.045], [0.012, 0.28, -0.045, 0.032], [-0.014, 0.17, -0.06, 0.02], [0.012, 0.07, -0.05, 0.006]], 0.02), { lo: [-0.07, 0.04, -0.12], hi: [0.07, 0.46, 0.04], h: 0.0095, keep: 0.7, gloss: 0.25, bones: ['tail'], ao: 0.5, paint: root }); share(m, 120);
}

export const drift = () => { const m = new Model(); bones(m); const face = body(m); expression(m, face); flower(m); limbs(m); return m; };
