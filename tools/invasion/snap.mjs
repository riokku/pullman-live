// Snap: a cross little pea in a pod, with lips made for spitting.
import { ball, blend, bump, cut, ell, hex, limb, mirror, Model, noise, plane, ring, smooth, strand, su, turned } from '../people/clay.mjs';
import { eyes } from './faces.mjs';
import { leaves, pattern, share } from './light.mjs';
const { sin, cos, abs, hypot, atan2, PI, max } = Math;

const POD = hex('#4f9f2c'), RIB = hex('#a4d84c'), DEEP = hex('#2c6f28'), PEA = hex('#93d236'), SHINE = hex('#d3f06a'), INSIDE = hex('#d3ea86'), LEAF = hex('#5bb032');
/** The pea with the face, and the two it sits on. */
const HEAD = [0, 0.945, 0.075], BELLY = [0, 0.635, 0.05], TOE = [0, 0.385, 0.045];

/** How wide the pod gapes at a height. */
const gape = (y) => 0.178 * max(0, 1 - ((y - 0.71) / 0.5) ** 2) ** 0.8;
const outside = su(0.09, ell([0, 0.66, -0.01], [0.252, 0.6, 0.222]), limb([0, 1.2, -0.01], [0, 1.33, -0.012], 0.088, 0.07));
const wide = (x, z) => atan2(x, z + 0.01);

function bones(m) {
  m.bone('root', null, [0, 0, 0]).bone('body', 'root', [0, 0.16, 0], [0, 0.5, 0]).bone('top', 'body', [0, 0.66, 0], [0, 1.25, 0]).bone('toe', 'body', TOE).bone('belly', 'body', BELLY)
    .bone('head', 'top', [0, 0.86, 0.05]).bone('eyes', 'head', [0, 1.0, 0.24]).bone('brows', 'head', [0, 1.075, 0.23]).bone('mouth', 'head', [0, 0.868, 0.262])
    .bone('leaves', 'top', [0, 1.27, -0.01]).bone('curl', 'top', [0, 1.36, -0.012], [0, 1.5, -0.012]);
  for (const [n, s] of [['L', 1], ['R', -1]]) m.bone('cheek' + n, 'head', [s * 0.105, 0.868, 0.18]).bone('arm' + n, 'body', [s * 0.225, 0.66, 0.02], [s * 0.335, 0.5, 0.06]).bone('hand' + n, 'arm' + n, [s * 0.335, 0.5, 0.06], [s * 0.4, 0.5, 0.08]).bone('leg' + n, 'root', [s * 0.09, 0.19, 0], [s * 0.1, 0.05, 0.04]);
}

/** The pod's lining pushed a little further in, so with few triangles it never shows through the outside. */
const sunk = (s) => {
  for (let v = 0; v < s.p.length; v += 3) if (outside(s.p[v], s.p[v + 1], s.p[v + 2]) < -0.017 && s.p[v + 2] < 0.05) for (let k = 0; k < 3; k++) s.p[v + k] += s.n[v + k] * 0.014;
  return s;
};

function pod(m) {
  const ribbed = bump(outside, (x, y, z) => 0.0085 * cos(wide(x, z) * 14) * smooth(1.36, 1.2, y) * smooth(0.06, 0.2, y));
  const mouth = (x, y, z) => max(abs(x) - gape(y), -z) * 0.75, hollow = ell([0, 0.66, -0.01], [0.226, 0.57, 0.196]);
  m.part(cut(0.008, cut(0.012, ribbed, hollow), mouth), { lo: [-0.29, 0.04, -0.27], hi: [0.29, 1.43, 0.25], h: 0.0125, keep: 0.8, gloss: 0.3, bones: ['body', 'top'], crisp: 2.5, ao: 0.8,
    paint: (x, y, z) => (hollow(x, y, z) < 0.008 ? blend(INSIDE, POD, 0.35 * smooth(0.0, -0.18, z)) : blend(blend(POD, RIB, 0.25 * noise(x * 9, y * 5, z * 9)), DEEP, 0.55 * smooth(0.42, 0.1, y))) });
  // Pale stripes along the ribs, each cut clean.
  const lines = Array.from({ length: 7 }, (_, i) => [((2 * i + 1.55) * PI) / 14, ((2 * i + 2.45) * PI) / 14]).flat();
  const striped = pattern({ along: (x, y, z) => [abs(wide(x, z)), outside(x, y, z), x], lines: [lines, [], [0]], tone: ([a, d], c) => (d < -0.014 || lines.filter((l) => a > l).length % 2 === 0 ? c : blend(c, RIB, 0.6)) });
  share(m, 1040, { cutFrom: 540, cut: (s) => striped(sunk(s)) });
  // A soft rolled edge round the opening.
  const edge = Array.from({ length: 13 }, (_, i) => { const y = 0.225 + (i / 12) * 0.97, x = gape(y) + 0.004; let z = 0.4; for (let k = 0; k < 60; k++) z -= outside(x, y, z) * 0.8; return [x, y, z - 0.008, 0.0165 - 0.004 * abs(i / 6 - 1)]; });
  m.part(mirror(strand(edge, 0.02)), { lo: [-0.22, 0.18, -0.02], hi: [0.22, 1.24, 0.27], h: 0.0085, keep: 0.6, gloss: 0.35, bones: ['body', 'top'], crisp: 2.5, ao: 0.4, paint: blendHex(RIB, POD, 0.15) });
  share(m, 300);
}
const blendHex = (a, b, t) => () => blend(a, b, t);

function peas(m) {
  const pea = (c, r) => (x, y, z, n) => blend(blend(PEA, SHINE, 0.6 * smooth(0.1, 0.95, n[1]) + 0.12 * noise(x * 14, y * 14, z * 14)), LEAF, 0.6 * smooth(c[1] - r * 0.3, c[1] - r, y));
  m.part(ball(BELLY, 0.152), { lo: [-0.17, 0.46, -0.12], hi: [0.17, 0.81, 0.23], h: 0.014, keep: 0.8, gloss: 0.7, bones: ['belly'], paint: pea(BELLY, 0.152) }); share(m, 150);
  m.part(ball(TOE, 0.118), { lo: [-0.13, 0.25, -0.1], hi: [0.13, 0.52, 0.19], h: 0.012, keep: 0.8, gloss: 0.7, bones: ['toe'], paint: pea(TOE, 0.118) }); share(m, 100);
  const head = su(0.03, ell(HEAD, [0.192, 0.182, 0.185]), ell([0, 0.875, 0.2], [0.07, 0.055, 0.055]));
  m.part(head, { lo: [-0.21, 0.74, -0.13], hi: [0.21, 1.15, 0.3], h: 0.0125, keep: 0.8, gloss: 0.6, bones: ['head'], ao: 0.5, paint: pea(HEAD, 0.19) }); share(m, 330);
  // Cheeks: only a blush until they're blown up.
  m.part(mirror(ell([0.105, 0.868, 0.176], [0.056, 0.05, 0.053])), { lo: [-0.19, 0.79, 0.1], hi: [0.19, 0.95, 0.26], h: 0.0095, keep: 0.8, gloss: 0.5, bones: ['cheekL', 'cheekR'], ao: 0.2, paint: (x, y, z) => blend(hex('#f58a8c'), hex('#ffc0a8'), smooth(0.07, 0.01, hypot(abs(x) - 0.12, y - 0.9, z - 0.23))) }); share(m, 130);
  eyes(m, head, { x: 0.079, y: 1.0, w: 0.064, h: 0.074, iris: '#d23f7c', shade: '#cfa9a0', pupil: [0.36, 0.6], fine: 0.85 });
  const lips = turned(ring([0, 0.868, 0.262], 0.042, 0.04, 0.025), [0, 0.868, 0.262], [PI / 2 + 0.05, 0, 0]);
  m.part(lips, { lo: [-0.08, 0.79, 0.22], hi: [0.08, 0.95, 0.31], h: 0.0076, keep: 0.7, gloss: 0.85, bones: ['mouth'], ao: 0.2, paint: (x, y, z, n) => blend(hex('#ef6f92'), hex('#b83560'), smooth(0.4, -0.7, n[1]) * 0.6) }); share(m, 170);
  m.decal((x, y, z) => z - 0.26, { at: [0, 0.868], sides: 12, rings: 1, bones: ['mouth'], gloss: 0.1, edge: () => 0.036, paint: (r) => (r > 0.5 ? '#5a1428' : '#240812') });
  m.part(mirror(strand([[0.022, 1.05, 0.262, 0.016], [0.085, 1.088, 0.252, 0.023], [0.165, 1.128, 0.18, 0.012]], 0.012)), { lo: [-0.19, 1.02, 0.14], hi: [0.19, 1.15, 0.29], h: 0.0075, keep: 0.7, gloss: 0.3, bones: ['brows'], ao: 0, paint: '#256028' }); share(m, 110);
}

/** Vines for arms, each ending in a curl, and stubby feet. */
function limbs(m) {
  const vine = (x, y, z) => blend(LEAF, RIB, 0.45 * smooth(0.5, 0.95, noise(x * 18, y * 18, z * 18)) + 0.2), curl = (c, r, from, turns, thick, n = 9) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = from + turns * 2 * PI * t, q = r * (1 - 0.62 * t); return [c[0] + cos(a) * q, c[1] + sin(a) * q, c[2], thick * (1 - 0.35 * t)]; });
  m.part(mirror(strand([[0.215, 0.67, 0.02, 0.03], [0.285, 0.57, 0.045, 0.024], [0.335, 0.5, 0.06, 0.022], ...curl([0.41, 0.515, 0.075], 0.07, -2.6, 0.95, 0.021)], 0.012)), { lo: [-0.52, 0.41, -0.03], hi: [0.52, 0.72, 0.12], h: 0.0085, keep: 0.7, gloss: 0.3, bones: ['armL', 'armR', 'handL', 'handR'], ao: 0.4, paint: vine }); share(m, 400);
  m.part(strand([[0, 1.32, -0.012, 0.04], [0.004, 1.39, -0.012, 0.03], ...curl([0.085, 1.48, -0.012], 0.085, PI + 0.7, -1.05, 0.026, 11)], 0.015), { lo: [-0.05, 1.27, -0.07], hi: [0.2, 1.6, 0.05], h: 0.0085, keep: 0.7, gloss: 0.3, bones: ['curl'], ao: 0.4, paint: vine }); share(m, 200);
  const foot = su(0.03, limb([0.09, 0.2, 0], [0.1, 0.07, 0.005], 0.05, 0.045), ell([0.108, 0.045, 0.05], [0.066, 0.045, 0.1]), ball([0.07, 0.034, 0.135], 0.031), ball([0.112, 0.034, 0.15], 0.032), ball([0.153, 0.034, 0.13], 0.029));
  m.part(mirror(cut(0.006, foot, plane([0, 0.002, 0], [0, 1, 0]))), { lo: [-0.2, -0.01, -0.08], hi: [0.2, 0.26, 0.2], h: 0.0095, keep: 0.7, gloss: 0.3, bones: ['legL', 'legR'], paint: (x, y) => blend(LEAF, DEEP, 0.5 * smooth(0.1, 0.2, y)) }); share(m, 270);
  // A ruff of leaves round the stalk.
  const ruff = [0.5, 1.75, 3.0, 4.3, 5.5].map((a, i) => { const d = [sin(a), cos(a)], at = (r, y) => [d[0] * r, y, d[1] * r - 0.012], l = 1 + 0.18 * (i % 2); return { rib: [at(0.05, 1.3), at(0.115 * l, 1.315), at(0.185 * l, 1.275), at(0.24 * l, 1.19)], wide: [0.035, 0.062, 0.045, 0.002], side: [-d[1], 0, d[0]], fold: -0.35 }; });
  leaves(m, { list: ruff, bones: ['leaves'], gloss: 0.3, paint: (t, e) => blend(e ? LEAF : RIB, SHINE, 0.25 * t) });
}

export const snap = () => { const m = new Model(); bones(m); pod(m); peas(m); limbs(m); return m; };
