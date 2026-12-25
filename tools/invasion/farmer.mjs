// The Farmer: broad, bearded and unhurried, with a hay bale on a pole for a hammer.
import { ball, blend, both, box, bump, clamp, cut, ell, folds, grow, hex, limb, mirror, mix, noise, plane, ring, shell, smooth, strand, su, turned } from '../people/clay.mjs';
import { cap, grip, hairPaint, heldTool, locks, overalls, person } from '../people/body.mjs';
import { eyes, grin } from './faces.mjs';
import { blades, pattern, share } from './light.mjs';
const { sin, cos, abs, hypot, atan2, PI, max, min } = Math;

/** A straw hat with a wavy brim, plaited in rings. */
const strawHat = (m) => {
  m.bone('hat', 'head', [0, 1.6, -0.012], [0, 1.7, -0.012]);
  const c = [0, 1.578, -0.012], f = (g) => turned(g, c, [-0.1, 0, 0.05]), straw = hex('#edc468'), dark = hex('#c08a3a');
  const brim = (x, y, z) => { const r = hypot(x, (z - c[2]) * 0.94), a = atan2(z, x), h = c[1] + 0.055 * smooth(0.2, 0.36, r) * (0.75 + 0.5 * cos(2 * a)) - 0.012; return max(abs(y - h) * 0.85 - 0.0095, r - 0.325 - 0.006 * sin(a * 11)); };
  const crown = su(0.03, both(0.03, ell([0, c[1] - 0.01, c[2]], [0.176, 0.185, 0.186]), plane([0, c[1] + 0.136, 0], [0, 1, 0])), ell([0, c[1] + 0.02, c[2]], [0.168, 0.05, 0.176]));
  const hollow = grow(crown, -0.014);
  m.part(f(cut(0.012, su(0.03, both(0.004, crown, plane([0, c[1] - 0.02, 0], [0, -1, 0])), brim), ell([0, c[1] + 0.138, c[2]], [0.1, 0.024, 0.05]), both(0.004, hollow, plane([0, c[1] + 0.03, 0], [0, 1, 0])))), { lo: [-0.37, 1.5, -0.38], hi: [0.37, 1.79, 0.36], h: 0.0085, keep: 0.6, paint: (x, y, z) => blend(straw, dark, 0.35 * noise(x * 16, y * 16, z * 16)), bones: ['hat'], gloss: 0.12, ao: 0.8 });
  const rings = [0.215, 0.24, 0.265, 0.29, 0.312];
  share(m, 900, { loose: true, cutFrom: 560, cut: pattern({ along: (x, y, z) => [hypot(x, (z - c[2]) * 0.94)], lines: [rings], tone: ([r], col) => { const k = rings.filter((l) => r > l).length; return k % 2 ? col.map((v, i) => v * [0.86, 0.8, 0.68][i]) : col; } }) });
  m.part(f(ring([0, c[1] + 0.028, c[2]], 0.178, 0.187, 0.009, 0.024)), { lo: [-0.22, 1.54, -0.23], hi: [0.22, 1.68, 0.22], h: 0.0066, keep: 0.6, paint: '#a02432', bones: ['hat'], gloss: 0.12 });
  share(m, 190, { loose: true });
  // (A few loose ends of straw stick out round the brim.)
  const ends = [0.4, 2.2, 3.6, 5.2].map((a, i) => { const at = (r, up) => [cos(a) * r, c[1] + 0.055 * (0.75 + 0.5 * cos(2 * a)) - 0.012 + up, sin(a) * r / 0.94 + c[2]]; return [[...at(0.3, 0), 0.007], [...at(0.345 + (i % 3) * 0.008, 0.012 - (i % 2) * 0.02)]]; });
  blades(m, { list: ends, sides: 2, bones: ['hat'], paint: () => straw });
};

/** Ginger hair, a big combed beard, a moustache and a merry mouth between them. */
const whiskers = (m, { head, face, o }) => {
  m.bone('beard', 'head', [0, 1.365, 0.04], [0, 1.24, 0.1]);
  const P = hairPaint(o), line = su(0.04, ell([0, 1.42, 0.15], [0.15, 0.175, 0.12]), ell([0, 1.24, 0], [0.26, 0.1, 0.26]));
  const combed = (x, y, z) => 0.004 * sin(atan2(x, -z) * 22 + 3 * noise(x * 12, y * 12, z * 12)) * smooth(-0.04, 0.02, line(x, y, z));
  const nape = locks([-0.11, -0.055, 0, 0.055, 0.11].map((x) => [[x, 1.36, -0.15 + abs(x) * 0.5, 0.034], [x * 1.08, 1.315, -0.158 + abs(x) * 0.55, 0.026], [x * 1.12, 1.278, -0.168 + abs(x) * 0.55, 0.008]]), 0.01);
  m.part(su(0.015, bump(cap(head, line, 0.016), combed), nape), { lo: [-0.21, 1.25, -0.23], hi: [0.21, 1.66, 0.19], h: 0.0075, keep: 0.5, paint: P, bones: ['head'], gloss: 0.3 });
  share(m, 640);
  const lock = (i, by, long, thick) => { const a = i * by, x = sin(a), z = cos(a), drop = 1 - (i / 4.7) ** 2, w = 0.006 * sin(i * 2.3); return [[x * 0.13, 1.38 - drop * 0.014 + abs(i) * 0.008, z * 0.118 + 0.018, thick * 0.92], [x * 0.122, 1.318 - drop * 0.02, z * 0.12 + 0.033, thick * 1.08], [x * 0.09 + w, 1.262 - drop * 0.04 * long, z * 0.108 + 0.05, thick * 0.72], [x * 0.068 + w * 2.4, 1.236 - drop * 0.066 * long, z * 0.09 + 0.066, 0.006]]; };
  const beard = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => lock(i, 0.29, 1, 0.034));
  const under = [-1.5, -0.5, 0.5, 1.5].map((i) => lock(i, 0.29, 1.25, 0.03).map(([x, y, z, r]) => [x, y - 0.012, z - 0.018, r]));
  const mouth = ell([0, 1.357, 0.17], [0.037, 0.018, 0.05]), whole = cut(0.01, su(0.012, locks([...beard, ...under], 0.006), ell([0, 1.33, 0.06], [0.107, 0.052, 0.088])), mouth);
  m.part(whole, { lo: [-0.19, 1.13, -0.03], hi: [0.19, 1.46, 0.23], h: 0.0062, keep: 0.6, paint: P, bones: ['head', 'beard'], crisp: 2, gloss: 0.25 });
  share(m, 1150);
  m.part(mirror(strand([[0.004, 1.39, 0.174, 0.0165], [0.035, 1.384, 0.173, 0.0195], [0.07, 1.373, 0.15, 0.014], [0.094, 1.383, 0.13, 0.0085], [0.103, 1.398, 0.118, 0.003]])), { lo: [-0.13, 1.34, 0.08], hi: [0.13, 1.44, 0.215], h: 0.005, keep: 0.6, paint: P, bones: ['head'], gloss: 0.25, ao: 0.6 });
  share(m, 300);
  m.decals = [];
  grin(m, su(0.004, whole, face), { y: 1.358, w: 0.036, h: 0.02, curl: 0.3, teeth: 0, sides: 18, inside: '#5b1a20', lip: '#8a3a1c' });
  m.decal(su(0.004, whole, face), { at: [0, 1.36], sides: 14, rings: 1, lift: 0.0034, gloss: 0.6, bones: ['jaw'], edge: (a) => [cos(a) * 0.029, sin(a) * 0.0048 + 0.006 * cos(a) ** 2], paint: () => '#fff6ea' });
  eyes(m, face, { x: 0.0615, y: 1.437, w: 0.0318, h: 0.0385, iris: o.eyes, under: '#a45f48', fine: 1.15, pupil: [0.5, 0.5] });
  strawHat(m);
};

/** Red plaid, cut into the shirt with clean lines: round the body, and round and along each sleeve. */
const SQUARE = 0.1;
const plaid = (J) => {
  const [a, b] = [J.shoulder, J.elbow], d = b.map((v, i) => v - a[i]), l = hypot(...d), u = d.map((v) => v / l), armhole = J.shoulder[0] + 0.012;
  const along = (x, y, z, sleeve) => {
    if (!sleeve) return [atan2(abs(x), z) * 0.185 + 0.02, y + 0.02 * abs(x)];
    const p = [abs(x) - a[0], y - a[1], z - a[2]], t = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], out = p[0] * u[1] - p[1] * u[0];
    return [atan2(abs(p[2]), -out) * 0.082 + 0.02, t + 0.012];
  };
  const runs = Array.from({ length: 24 }, (_, i) => i - 2).flatMap((i) => [i * SQUARE, (i + 0.46) * SQUARE, (i + 0.69) * SQUARE, (i + 0.77) * SQUARE]);
  const band = (v) => { const q = (((v / SQUARE) % 1) + 1) % 1; return q < 0.46 ? 1 : q > 0.69 && q < 0.77 ? 2 : 0; };
  const red = hex('#c93a2a'), wine = hex('#7a1f26'), cream = hex('#ffdf9f');
  return pattern({
    along, lines: [runs, runs.map((v) => v + SQUARE * 0.2)], sides: (x) => (abs(x) > armhole ? 1 : 0),
    tone: ([s, t], c) => { const p = band(s), q = band(t - SQUARE * 0.2), n = (p === 1) + (q === 1), base = blend(red, wine, [0, 0.42, 0.95][n]), col = p === 2 || q === 2 ? blend(base, cream, 0.78) : base; return c.map((v, i) => v * col[i]); },
  });
};

/** Thick work gloves, over the hands and flared at the cuff. */
const gloves = (m, { J, tilt }) => {
  const d = J.wrist.map((v, i) => v - J.elbow[i]), l = hypot(...d), at = (t) => J.elbow.map((v, i) => v + d[i] * t), hide = hex('#dda24e'), worn = hex('#a86c2c');
  const skins = m.parts.filter((p) => p.bones.includes('handL') || p.bones.includes('handR'));
  for (const p of skins) {
    const s = p.bones.includes('handL') ? 1 : -1, side = (v) => [v[0] * s, v[1], v[2]], hand = p.f, from = side(at(0.52)), way = side(d.map((v) => v / l));
    const wrist = limb(side(at(0.5)), side(at(1.02)), 0.057, 0.047), cuff = turned(ring(from, 0.052, 0.052, 0.0115, 0.013), from, [0, 0, s * tilt]);
    m.part(su(0.008, cut(0.006, su(0.03, grow(hand, 0.0085), wrist), plane(from, way)), cuff), { ...p, lo: p.lo.map((v) => v - 0.03), hi: p.hi.map((v) => v + 0.03), h: 0.0062, keep: 0.6, gloss: 0.12, paint: (x, y, z) => blend(hide, worn, 0.55 * smooth(0.45, 0.9, noise(x * 26, y * 26, z * 26))) });
    share(m, 520);
    // (Inside the glove there's no hand.)
    p.f = cut(0.006, p.f, plane(side(at(0.8)), way.map((v) => -v)));
    share({ parts: [p] }, 90);
  }
};

/** The hay bale, tied with red twine and stuck on a pole. */
const baleHammer = (m, { H, tilt }) => {
  const at = grip(H, tilt), { local, lo, hi } = heldTool(m, at, 0.85), LEAN = PI / 2 - 0.3;
  const c = [at[0], at[1] + 0.82, at[2]], place = ([x, y, z]) => { const v = y - at[1], w = z - at[2]; return [x, at[1] + v * cos(LEAN) - w * sin(LEAN), at[2] + v * sin(LEAN) + w * cos(LEAN)]; };
  m.bone('bale', 'tool', place(c), place([c[0], c[1] + 0.1, c[2]]));
  const straw = hex('#ecbe50'), dark = hex('#b07a28'), pole = (y) => 0.003 * sin(y * 31);
  m.part(local(su(0.01, bump(limb([at[0], at[1] - 0.24, at[2]], [at[0], at[1] + 1.05, at[2]], 0.023, 0.026), (x, y) => pole(y)), ball([at[0], at[1] - 0.24, at[2]], 0.034), ball([at[0], at[1] + 1.05, at[2]], 0.03))), { lo, hi, h: 0.0082, keep: 0.5, bones: ['tool'], gloss: 0.35, paint: (x, y, z) => blend(hex('#9a5d2c'), hex('#5f3518'), smooth(0.3, 0.8, noise(x * 60, y * 9, z * 9))) });
  share(m, 230, { loose: true });
  const half = [0.158, 0.15, 0.262], ties = [-0.115, 0.115];
  const nip = (z) => 0.024 * smooth(0.05, 0, min(...ties.map((t) => abs(z - c[2] - t))));
  // Plump between the ties, and shaggy.
  const bale = bump(box(c, half, 0.062), (x, y, z) => nip(z) - 0.012 * smooth(0.12, 0, abs(z - c[2])) + (noise(x * 60, y * 60, z * 16) - 0.5) * 0.03);
  m.part(local(bale), { lo, hi, h: 0.0105, keep: 0.7, bones: ['bale'], gloss: 0.08, ao: 0.7, paint: (x, y, z) => blend(blend(straw, dark, 0.8 * smooth(0.4, 0.85, noise(x * 46, y * 46, z * 46))), hex('#fff0a8'), 0.5 * smooth(0.55, 0.9, noise(x * 22 + 9, y * 40, z * 40))) });
  share(m, 1250, { loose: true });
  for (const t of ties) { m.part(local(both(0.004, shell(box([c[0], c[1], c[2] + t], [half[0] - 0.013, half[1] - 0.013, 0.4], 0.055), 0.011), (x, y, z) => abs(z - c[2] - t) - 0.012)), { lo, hi, h: 0.0076, keep: 0.6, bones: ['bale'], gloss: 0.12, paint: '#c02733' }); share(m, 170, { loose: true }); }
  blades(m, { list: wisps(c, half).map((s) => s.map((p) => [...place(p), p[3]])), sides: 2, bones: ['bale'], loose: true, gloss: 0.08, paint: (t, i) => blend(blend(dark, straw, 0.4 + 0.6 * t), hex('#fff2b4'), (i % 4 === 0 ? 0.7 : 0.15) * t) });
};
/** Loose stalks lying along the bale and springing out of it, more of them at its ends. */
const wisps = (c, half) => Array.from({ length: 170 }, (_, i) => {
  const r = (k) => clamp((noise(i * 7.13 + k * 3.7, k * 11.3 + 0.5, i * 0.37) - 0.5) * 1.5 + 0.5), k = (n) => r(n) * 2 - 1, side = i % 5 < 3 ? 2 : i % 2, s = r(1) > 0.5 ? 1 : -1;
  const from = half.map((h, j) => c[j] + h * (j === side ? 0.93 * s : 0.8 * k(j + 2)));
  const way = [0, 1, 2].map((j) => (j === side ? 0 : k(j + 6))), l = hypot(...way) || 1, long = 0.05 + 0.045 * r(9), step = (t, up) => from.map((v, j) => v + (way[j] / l) * long * t + (j === side ? s * long * up : 0));
  return [[...from, 0.0052], [...step(0.6, 0.22), 0.0042], step(1.15, 0.62)];
});

export const farmer = () => {
  const o = {
    wide: 1.34, belly: 0.052, legs: 1.17, skin: '#eab08a', eyes: '#3f8598', hair: '#d8742f', shine: '#ffc27a', browThick: 0.0135, arch: 0.006, beard: true, rosy: true, top: '#ffffff', trim: '#a8322a', sleeve: 1.18, tucked: true,
    bottom: '#3f659c', boots: '#6b4022', sole: '#3a2a22', laces: '#e9c987', style: whiskers,
    extra: (m, c) => { Object.assign(m.parts.find((p) => p.f === c.top), { share: 2700, keep: 0.6, cutFrom: 800, cut: plaid(c.J) }); overalls(m, c); gloves(m, c); baleHammer(m, c); },
  };
  const m = person(o);
  for (const p of m.parts) if (p.bones[0] === 'brows') p.share = 90;
  // The seat of his trousers comes out from under the overalls when he crouches.
  m.parts.find((p) => p.bones.includes('hips') && p.bones.includes('shinL')).entire = true;
  // The hat's shade stays off his face.
  Object.assign(m.parts[0], { share: 900, ao: 0.35 });
  for (const d of m.decals) if (d.rings > 4) Object.assign(d, { rings: 2, sides: 14 });
  return m;
};
