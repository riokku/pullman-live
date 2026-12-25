// The invaders: crops and country that got up and walked. Nothing human, nothing that bleeds.
import { ball, blend, bump, clamp, cut, ell, hex, limb, mirror, Model, noise, smooth, strand, su } from '../people/clay.mjs';
const { sin, cos, abs, hypot, PI, max, min, sqrt } = Math;

/** Big glossy cartoon eyes, laid on `f`, glaring under a slanted lid. */
function eyes(m, f, { x, y, r, tall = 1.15, iris, from = 0, bone = 'eyes', white = '#fff6de', glow = 0 }) {
  for (const s of [-1, 1]) {
    const at = [s * x, y], ir = hex(iris), k = r / 0.031;
    m.decal(f, { at, sides: 48, rings: 3, lift: 0.0015 * k, gloss: 0.05, bones: [bone], edge: (a) => [cos(a) * r * 1.13, sin(a) * r * tall * 1.12], paint: () => '#24140f' });
    m.decal(f, { at, sides: 56, rings: 24, lift: 0.004 * k, bulge: r * 0.42, gloss: 0.94, bones: [bone], edge: (a) => [cos(a) * r, sin(a) * r * tall], paint: (q, a, px, py) => {
      const dx = (px - at[0] + s * r * 0.24) / r, dy = (py - at[1] + r * 0.05) / r, d = hypot(dx, dy);
      let c = blend(hex(white), hex('#b98f6a'), 0.75 * smooth(0.25, 1.1, (py - at[1]) / r));
      c = blend(c, blend(blend(ir, [0, 0, 0], 0.45), blend(ir, [1, 1, 0.75], 0.45), smooth(0.35, -0.55, dy)), smooth(0.7, 0.62, d));
      c = blend(c, hex('#140a08'), smooth(0.36, 0.3, hypot(dx * 1.5, dy * 0.8)));
      return blend(c, [1, 1, 1], max(smooth(0.2, 0.14, hypot(dx - 0.26, dy - 0.34)), 0.7 * smooth(0.12, 0.08, hypot(dx + 0.28, dy + 0.34))));
    } });
  }
}
/** A wide wicked grin with uneven pegs for teeth. */
function grin(m, f, { y, w, h, teeth, bone = 'jaw', x = 0, tooth = '#f6e7b8', inside = '#4a1420' }) {
  const top = (u) => y + 0.55 * h * u * u + h * 0.18, low = (u) => y - h * sqrt(max(0, 1 - u * u)) + 0.55 * h * u * u;
  m.decal(f, { at: [x, y], sides: 120, rings: 34, lift: w * 0.012, gloss: 0.3, bones: [bone], edge: (a) => { const u = cos(a); return [u * w, (sin(a) > 0 ? top(u) : low(u)) - y]; },
    paint: (q, a, px, py) => { const u = clamp((px - x) / w, -1, 1), n = teeth, i = Math.floor(((u + 1) / 2) * n), t = ((u + 1) / 2) * n - i, long = h * (0.42 + 0.34 * noise(i * 3.7, 2.2, 1)) * (1 - 0.5 * u * u);
      if (q > 0.955) return hex('#2b0f12'); if (py > top(u) - long * (1 - (2 * t - 1) ** 4) && t > 0.07 && t < 0.93) return blend(hex(tooth), hex('#c79a55'), 0.5 * smooth(top(u) - long * 0.4, top(u), py));
      return blend(hex(inside), hex('#d3574f'), smooth(0.42, 0.12, hypot((px - x) / w, (py - (y - h * 0.95)) / h))); } });
}
const leaf = (base, dir, len, wide, curl = 0.2, thick = 0.016) => {
  // A soft pointed leaf along `dir`, widest a third of the way, drooping by `curl`, with a raised rib.
  const l = hypot(...dir), d = dir.map((v) => v / l), sl = hypot(d[0], d[2]) || 1, s = [d[2] / sl, 0, -d[0] / sl], n = [d[1] * s[2], d[2] * s[0] - d[0] * s[2], -d[1] * s[0]];
  const up = n[1] < 0 ? -1 : 1;
  return (x, y, z) => { const p = [x - base[0], y - base[1], z - base[2]], a = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], t = clamp(a / len), u = p[0] * s[0] + p[2] * s[2], v = up * (p[0] * n[0] + p[1] * n[1] + p[2] * n[2]) + curl * t * t * len - abs(u) * 0.25;
    const w = wide * (0.22 + 0.78 * sin(PI * t ** 0.7)) * smooth(1.04, 0.75, t) + 0.006, th = thick * (0.55 + 0.45 * (1 - t)) * (1 - 0.35 * min(1, abs(u) / w));
    return hypot(max(abs(u) - w, 0), max(abs(v) - th, 0), max(0, a - len, -a)) + min(0, max(abs(u) - w, abs(v) - th)) - 0.003; };
};

/** Roly: a runaway lentil the size of a tractor tyre. */
export const roly = () => {
  const m = new Model(), Y = 0.62;
  m.bone('root', null, [0, 0, 0]).bone('body', 'root', [0, Y, 0]).bone('eyes', 'body', [0, 0.7, 0.2]).bone('brows', 'body', [0, 0.82, 0.22]).bone('jaw', 'body', [0, 0.47, 0.2]).bone('sprout', 'body', [0, 1.06, 0], [0, 1.35, 0]);
  for (const [n, s] of [['L', 1], ['R', -1]]) m.bone('arm' + n, 'body', [s * 0.42, 0.55, 0], [s * 0.6, 0.38, 0.05]).bone('hand' + n, 'arm' + n, [s * 0.6, 0.38, 0.05], [s * 0.68, 0.28, 0.08]).bone('leg' + n, 'root', [s * 0.17, 0.27, 0], [s * 0.18, 0.05, 0.05]);
  const A = hex('#a3a044'), B = hex('#5b5a22'), C = hex('#d8a044');
  const disc = su(0.06, ell([0, Y, 0], [0.475, 0.475, 0.19]), ring3([0, Y, 0], 0.45, 0.036));
  const skin = bump(disc, (x, y, z) => (noise(x * 7, y * 7, z * 9) - 0.5) * 0.028 + 0.004 * smooth(0.012, 0, abs(z)) * -1);
  const body = cut(0.03, skin, mirror(ell([0.155, 0.69, 0.235], [0.115, 0.12, 0.05])));
  m.part(body, { lo: [-0.56, 0.08, -0.32], hi: [0.56, 1.16, 0.32], h: 0.0125, keep: 0.5, gloss: 0.34, bones: ['body'], paint: (x, y, z) => { const r = hypot(x, y - Y), q = 0.05 * noise(x * 13, y * 13, z * 13), spots = smooth(0.6, 0.72, noise((x + q) * 19 + y * 7, (y + q) * 19 - x * 7, z * 19 + 4)); let c = blend(A, C, 0.75 * smooth(0.24, 0.45, r) + 0.2 * noise(x * 5, y * 5, z * 5)); c = blend(c, B, 0.65 * spots); return blend(c, hex('#e08a4a'), 0.5 * smooth(0.09, 0.02, hypot(abs(x) - 0.28, y - 0.53)) * smooth(0, 0.1, z)); } });
  eyes(m, body, { x: 0.148, y: 0.7, r: 0.093, iris: '#e8742a' });
  grin(m, body, { y: 0.49, w: 0.215, h: 0.115, teeth: 7 });
  m.part(mirror(strand([[0.035, 0.735, 0.262, 0.026], [0.13, 0.806, 0.27, 0.036], [0.265, 0.862, 0.2, 0.021]], 0.02)), { lo: [-0.33, 0.68, 0.1], hi: [0.33, 0.93, 0.34], h: 0.0085, keep: 0.4, gloss: 0.3, bones: ['brows'], paint: (x, y, z) => blend(B, A, 0.4 * noise(x * 20, y * 20, z * 20)) });
  m.part(su(0.02, strand([[0, 1.04, 0, 0.04], [0.012, 1.14, 0, 0.026], [-0.012, 1.24, 0.01, 0.022]], 0.03), leaf([-0.01, 1.23, 0.01], [0.85, 0.75, 0.15], 0.26, 0.075, 0.5, 0.017), leaf([-0.01, 1.23, 0.01], [-0.8, 0.85, 0.05], 0.21, 0.062, 0.45, 0.017)), { lo: [-0.28, 0.98, -0.1], hi: [0.32, 1.5, 0.14], h: 0.0085, keep: 0.42, gloss: 0.35, bones: ['sprout'], paint: (x, y, z) => blend(blend(hex('#e9e2a0'), hex('#6fae3a'), smooth(1.08, 1.22, y)), hex('#c8e06a'), smooth(0.01, 0, abs(y - 1.24 - abs(x) * 0.6)) * 0.5) });
  const root = hex('#b98a52'), pale = hex('#e6cf9a'), P = (x, y, z) => blend(root, pale, smooth(0.35, 0.8, noise(x * 26, y * 26, z * 26)) * 0.7);
  m.part(mirror(su(0.03, strand([[0.4, 0.57, 0, 0.042], [0.52, 0.47, 0.03, 0.035], [0.6, 0.38, 0.05, 0.036]], 0.02), ball([0.625, 0.34, 0.065], 0.055), strand([[0.64, 0.34, 0.08, 0.028], [0.7, 0.29, 0.13, 0.021], [0.69, 0.23, 0.16, 0.01]]), strand([[0.65, 0.32, 0.06, 0.028], [0.72, 0.25, 0.07, 0.02], [0.7, 0.18, 0.09, 0.01]]), strand([[0.6, 0.34, 0.1, 0.026], [0.57, 0.28, 0.16, 0.019], [0.58, 0.23, 0.18, 0.01]]))), { lo: [-0.78, 0.12, -0.08], hi: [0.78, 0.66, 0.24], h: 0.0092, keep: 0.42, gloss: 0.22, bones: ['armL', 'armR', 'handL', 'handR'], paint: P });
  m.part(mirror(su(0.035, limb([0.16, 0.27, 0], [0.18, 0.09, 0], 0.052, 0.046), ell([0.19, 0.05, 0.05], [0.075, 0.05, 0.105]), ball([0.15, 0.035, 0.14], 0.032), ball([0.2, 0.035, 0.155], 0.032), ball([0.245, 0.035, 0.125], 0.029))), { lo: [-0.32, -0.01, -0.1], hi: [0.32, 0.36, 0.22], h: 0.0095, keep: 0.42, gloss: 0.22, bones: ['legL', 'legR'], paint: P });
  return m;
};
function ring3([cx, cy, cz], R, r) { return (x, y, z) => hypot(hypot(x - cx, y - cy) - R, z - cz) - r; }
