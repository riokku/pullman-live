// The body, hair and clothes the townspeople share, so they look like one family.
import { ball, bump, both, box, blend, clamp, cut, drum, ell, folds, grow, hex, limb, mirror, mix, Model, noise, plane, ring, shell, smooth, strand, su, turned } from './clay.mjs';

const { sin, cos, abs, hypot, atan2, PI, max, min, sqrt } = Math;
const L = (p) => [-p[0], p[1], p[2]];

/** Where the joints are, for a build: `wide` shoulders and `belly`. */
const joints = (o) => {
  const s = o.wide ?? 1;
  return {
    hip: [0.088 * mix(1, s, 0.6), 0.7, 0], knee: [0.104 * mix(1, s, 0.6), 0.39, 0.012], ankle: [0.112 * mix(1, s, 0.6), 0.1, -0.012], toe: [0.128 * mix(1, s, 0.6), 0.045, 0.13],
    shoulder: [0.168 * s, 1.135, -0.004], elbow: [0.168 * s + 0.135, 0.955, -0.012], wrist: [0.168 * s + 0.262, 0.79, 0.024], hand: [0.168 * s + 0.312, 0.722, 0.045],
  };
};

/** `wear` (if given) changes what they have on before they're sculpted (see `winter.mjs`). `o.coat` is how thick a coat they have on over their shape (metres), and `o.quilted` stitches it in rows. `o.gloves` go over the cuffs, unless they're `o.mittens`, tucked in. */
export function person(o, wear) {
  if (wear) o = wear(o);
  const m = new Model(), J = joints(o), s = o.wide ?? 1, belly = o.belly ?? 0, skin = hex(o.skin), blush = blend(skin, hex('#d8553f'), 0.32), warm = blend(skin, hex('#b8482f'), 0.2);
  m.bone('root', null, [0, 0, 0]).bone('hips', 'root', [0, 0.72, 0], [0, 0.8, 0]).bone('spine', 'hips', [0, 0.86, 0], [0, 0.98, 0]).bone('chest', 'spine', [0, 1.02, 0], [0, 1.15, 0])
    .bone('neck', 'chest', [0, 1.2, -0.005], [0, 1.27, 0]).bone('head', 'neck', [0, 1.29, 0], [0, 1.6, 0]).bone('eyes', 'head', [0, 1.437, 0.15]).bone('brows', 'head', [0, 1.49, 0.15]).bone('jaw', 'head', [0, 1.36, 0.14])
    .bone('hair', 'head', o.hairPivot ?? [0, 1.56, -0.12], o.hairTip ?? [0, 1.6, -0.3]);
  for (const [n, f] of [['L', (p) => p], ['R', L]]) {
    m.bone('arm' + n, 'chest', f(J.shoulder), f(J.elbow)).bone('fore' + n, 'arm' + n, f(J.elbow), f(J.wrist)).bone('hand' + n, 'fore' + n, f(J.wrist), f(J.hand))
      .bone('thigh' + n, 'hips', f(J.hip), f(J.knee)).bone('shin' + n, 'thigh' + n, f(J.knee), f(J.ankle)).bone('foot' + n, 'shin' + n, f(J.ankle), f(J.toe));
  }
  m.bone('skirt', 'hips', [0, 0.74, 0.1], [0, 0.5, 0.16]).bone('pack', 'chest', [0, 1.02, -0.2]);

  /* head */
  const F = { jaw: 1, cheek: 1, chin: 0, nose: 1, noseLong: 0, gap: 0.0605, eye: 1, eyeTall: 1, mouth: 1, smile: 1, ...o.face };
  const head = su(0.05, ell([0, 1.465, -0.012], [0.158, 0.166, 0.166]), ell([0, 1.39, 0.03], [0.124 * F.jaw, 0.102, 0.122]), mirror(ball([0.068 * F.jaw, 1.392, 0.082], 0.058 * F.cheek)), ell([0, 1.322 - F.chin, 0.074], [0.044 * F.jaw, 0.034, 0.05]), ...(F.chin > 0 ? [ell([0, 1.35 - F.chin * 0.6, 0.05], [0.078 * F.jaw, 0.05, 0.07])] : []));
  const N = F.nose, nl = F.noseLong, nose = su(0.02, ell([0, 1.412 - nl, 0.165 + nl * 0.4], [0.021 * N, 0.018 * N, 0.022 * N]), limb([0, 1.455, 0.142], [0, 1.418 - nl, 0.16 + nl * 0.3], 0.011 * N, 0.015 * N), mirror(ball([0.015 * N, 1.406 - nl, 0.156], 0.011 * N)));
  const ears = mirror(cut(0.01, ell([0.16, 1.425, -0.012], [0.02, 0.043, 0.032]), ell([0.18, 1.428, 0.002], [0.012, 0.026, 0.018])));
  const sockets = mirror(ell([F.gap + 0.0015, 1.437, 0.178], [0.04, 0.034, 0.02]));
  const neck = limb([0, 1.17, -0.012], [0, 1.32, -0.006], 0.058 * mix(1, s, 0.6), 0.054 * mix(1, s, 0.6));
  const face = su(0.016, cut(0.03, su(0.03, head, neck), sockets), nose, ears);
  m.part(face, {
    lo: [-0.2, 1.14, -0.2], hi: [0.2, 1.66, 0.2], h: 0.0072, keep: 0.5, gloss: 0.32, bones: ['head', 'neck', 'chest'], crisp: 12,
    paint: (x, y, z) => {
      let c = skin;
      c = blend(c, blush, 0.75 * smooth(0.075, 0.015, hypot(abs(x) - 0.092, y - 1.385, (z - 0.115) * 0.7)));
      c = blend(c, blush, 0.6 * smooth(0.036, 0.008, hypot(x, y - 1.41, z - 0.18)));
      c = blend(c, warm, 0.6 * smooth(0.145, 0.175, abs(x)));
      if (o.freckles && z > 0.08) c = blend(c, hex('#a85a35'), 0.55 * smooth(0.66, 0.78, noise(x * 120, y * 120, 4)) * smooth(0.12, 0.05, hypot(x * 0.8, (y - 1.4) * 2.2)));
      if (o.rosy) c = blend(c, hex('#e0604c'), 0.45 * smooth(0.055, 0.012, hypot(abs(x) - 0.092, y - 1.388, (z - 0.115) * 0.7)));
      return blend(c, warm, 0.35 * smooth(1.33, 1.24, y));
    },
  });

  /* face paint: eyes, lids, brows, mouth */
  const iris = hex(o.eyes ?? '#6b4226'), lid = blend(skin, hex('#7a2f22'), 0.42), ink = hex('#2b1a18');
  for (const side of [-1, 1]) {
    const at = [side * F.gap, 1.437], w = 0.031 * F.eye, h = 0.0385 * F.eye * F.eyeTall, q = w / 0.031;
    m.decal(face, { at, sides: 48, rings: 3, lift: 0.0012, gloss: 0.05, bones: ['eyes'], edge: (a) => [cos(a) * (w + 0.0045) + side * 0.002 * max(0, sin(a)), sin(a) * (h + 0.0045) + (sin(a) > 0.2 ? 0.0035 : 0)], paint: (r, a) => (sin(a) > 0.05 ? ink : lid) });
    m.decal(face, { at, sides: 48, rings: 22, lift: 0.003, bulge: 0.009, gloss: 0.92, bones: ['eyes'], edge: (a) => [cos(a) * w, sin(a) * h], paint: (r, a, x, y) => {
      const dx = (x - at[0]) / q + side * 0.0055, dy = (y - at[1]) / q + 0.001, d = hypot(dx, dy * 0.92);
      let c = blend(hex('#fffaf2'), hex('#b9a9b4'), smooth(0.012, 0.038, y - at[1]) * 0.8);
      c = blend(c, blend(hex('#1a1014'), blend(iris, hex('#ffd9a0'), smooth(0.004, -0.022, dy) * 0.55), smooth(0.0235, 0.0195, d)), smooth(0.0255, 0.0232, d));
      c = blend(c, hex('#120b0e'), smooth(0.0125, 0.0105, d));
      c = blend(c, [1, 1, 1], smooth(0.0068, 0.005, hypot(dx - 0.008, dy - 0.0105)));
      return blend(c, [1, 0.96, 0.9], 0.8 * smooth(0.0042, 0.003, hypot(dx + 0.0085, dy + 0.0105)));
    } });
    const thick = o.browThick ?? 0.0085, arch = o.arch ?? 0.012;
    m.part(strand([-1, -0.7, -0.4, 0, 0.4, 0.7, 1].map((t) => { const x = side * (F.gap + 0.002 + t * 0.036), y = 1.4925 + (F.brow ?? 0) + arch * (1 - t * t) - (t > 0 ? t * 0.004 : 0) - t * (o.kind ?? 0); let z = 0.3; for (let i = 0; i < 60; i++) z -= face(x, y, z) * 0.9; return [x, y, z + 0.0035, thick * (1 - 0.45 * max(0, t)) * (t === -1 ? 0.8 : 1)]; }), 0.004), {
      lo: [side > 0 ? 0.01 : -0.12, 1.46, 0.08], hi: [side > 0 ? 0.12 : -0.01, 1.54, 0.2], h: 0.0036, keep: 0.5, paint: o.brows ?? o.hair, bones: ['brows'], gloss: 0.1, ao: 0.2,
    });
  }
  // Lashes for some, and the soft lines of age.
  if (o.lashes) for (const s of [-1, 1]) for (const [a, l] of [[0.25, 0.016], [0.6, 0.013]]) { const x = s * (F.gap + cos(a) * 0.034 * F.eye), y = 1.437 + sin(a) * 0.043 * F.eye * F.eyeTall; let z = 0.3; for (let i = 0; i < 60; i++) z -= face(x, y, z) * 0.9; m.part(limb([x - s * 0.008, y - 0.004, z + 0.004], [x + s * l * 0.9, y + l * 0.75, z + 0.005], 0.0046, 0.0016), { lo: [x - 0.03, y - 0.02, z - 0.02], hi: [x + 0.03, y + 0.03, z + 0.03], h: 0.0026, keep: 0.6, paint: '#24140f', bones: ['eyes'], ao: 0 }); }
  if (!o.beard || o.beard === 'open') {
    // An easy half smile, lifted a little on one side, with a line of teeth.
    m.decal(face, { at: [0.004, 1.3615], sides: 96, rings: 30, lift: 0.0014, bones: ['head', 'neck', 'chest'], crisp: 12, gloss: 0.35, edge: (a) => { const x = cos(a) * 0.041 * F.mouth, k = cos(a) ** 2; return [x, (sin(a) > 0 ? 0.0028 : -0.016 * F.smile) * abs(sin(a)) * (1 - k * 0.3) + k * 0.0105 + x * (F.lopsided ?? 0.07)]; },
      paint: (r, a, x, y) => { const k = ((x - 0.004) / (0.041 * F.mouth)) ** 2, top = 1.3615 + k * 0.0105 + 0.0028; if (r > 0.93) return blend(skin, hex('#7c2a22'), 0.72); return y > top - 0.0088 ? hex('#fff6ea') : y < 1.3615 - 0.0085 * F.smile ? hex('#d9665c') : hex('#6b2123'); } });
  }

  /* hair, beard and hat */
  o.style?.(m, { head, face, o });

  /* top */
  const coat = o.coat ?? 0, chest = grow(su(0.07, ell([0, 1.06, -0.004], [0.166 * s, 0.158, 0.122 * mix(1, s, 0.8)]), ell([0, 0.9, 0.006 + belly * 0.5], [0.146 * s + belly * 0.5, 0.15, 0.116 + belly]), ell([0, 0.795, 0.002 + belly * 0.3], [0.146 * mix(1, s, 0.8) + belly * 0.3, 0.085, 0.113 + belly * 0.7]), mirror(ell([0.115 * s, 1.135, -0.006], [0.085, 0.06, 0.082]))), coat);
  const cuffAt = o.sleeve ?? 0.92, cuff = cuffAt > 1 ? J.elbow.map((v, i) => mix(v, J.wrist[i], cuffAt - 1)) : J.elbow.map((v, i) => mix(J.shoulder[i], v, cuffAt));
  const sleeve = cuffAt > 1 ? su(0.03, limb(J.shoulder, J.elbow, 0.07 * mix(1, s, 0.7), 0.058 * mix(1, s, 0.6)), limb(J.elbow, cuff, 0.058 * mix(1, s, 0.6), 0.05 * mix(1, s, 0.5))) : limb(J.shoulder, cuff, 0.07 * mix(1, s, 0.7), 0.06 * mix(1, s, 0.6));
  // Sleeves stop inside their cuffs, and short ones are wider there.
  const along = J[cuffAt > 1 ? 'wrist' : 'elbow'].map((v, i) => v - J[cuffAt > 1 ? 'elbow' : 'shoulder'][i]), far = hypot(...along), band = cuffAt > 1 ? 0.05 * mix(1, s, 0.6) : mix(0.07 * mix(1, s, 0.7), 0.06 * mix(1, s, 0.6), 0.9);
  const arm = cut(0.006, sleeve, plane(cuff.map((v, i) => v + (along[i] / far) * 0.006), along.map((v) => -v / far)));
  const crease = (x, y, z) => { const ax = abs(x), e = hypot(ax - J.elbow[0], y - J.elbow[1]), k = smooth(0.12, 0.02, e); return 0.0055 * k * sin((ax * 0.7 - y * 0.75) * 190) + 0.004 * smooth(0.9, 0.8, y) * smooth(0.25, 0.2, ax) * sin(y * 150 + x * 16 + z * 10); };
  // A down coat is stitched across in rows that puff out between the seams.
  const rows = (y) => abs(sin((y - 0.71) * 36)), quilted = (x, y, z) => (o.quilted ? 0.016 * (0.6 - sqrt(rows(y))) : 0) + folds(13, 0.01)(x, y, z);
  const neckHole = turned(drum([0, 1.23, 0.0], 0.066 * mix(1, s, 0.5), 0.05, 0.02), [0, 1.23, 0], [0.28, 0, 0]);
  const top = cut(0.012, bump(su(0.045, chest, grow(mirror(arm), coat * 0.75)), (x, y, z) => (coat ? quilted(x, y, z) : crease(x, y, z) + folds(13, 0.016)(x, y, z))), neckHole);
  const topPaint = typeof o.top === 'function' ? o.top : hex(o.top);
  const armBones = ['chest', 'spine', 'hips', 'armL', 'armR', 'foreL', 'foreR'];
  m.part(top, { lo: [-0.52, 0.68, -0.25], hi: [0.52, 1.27, 0.3], h: o.fine ? 0.0062 : 0.0085, keep: o.fine ? 0.7 : 0.42, bones: armBones, crisp: 5, body: chest, gloss: 0.06, tint: o.tint ? o.top : null, paint: (x, y, z, n) => (typeof topPaint === 'function' ? topPaint(x, y, z, n) : o.quilted ? blend(topPaint, [0, 0, 0], 0.5 * smooth(0.3, 0.05, rows(y))) : topPaint) });
  const trim = o.trim ?? o.top, dir = [J.wrist[0] - J.elbow[0], J.wrist[1] - J.elbow[1], J.wrist[2] - J.elbow[2]], tilt = atan2(dir[0], -dir[1]);
  if (typeof trim === 'string') {
    const t = blend(hex(trim), [0, 0, 0], 0.1), rib = (x, y, z) => blend(t, [0, 0, 0], 0.16 * (0.5 + 0.5 * sin(atan2(z, abs(x) - cuff[0]) * 22)));
    m.part(mirror(turned(ring(cuff, band + coat * 0.6, band + coat * 0.6, 0.013, 0.021), cuff, [0, 0, cuffAt > 1 ? tilt : atan2(J.elbow[0] - J.shoulder[0], J.shoulder[1] - J.elbow[1])])), { lo: [-0.52, cuff[1] - 0.09, -0.1], hi: [0.52, cuff[1] + 0.09, 0.13], h: 0.006, keep: 0.5, paint: rib, bones: ['armL', 'armR', 'foreL', 'foreR'], gloss: 0.05, tint: o.tint && !o.edged ? o.top : null });
    if (!o.tucked) m.part(ring([0, 0.735, 0.002 + belly * 0.25], 0.152 * mix(1, s, 0.75) + belly * 0.35 + coat * 0.8, 0.121 + belly * 0.7 + coat * 0.8, 0.0175, 0.028), { lo: [-0.26, 0.69, -0.2], hi: [0.26, 0.78, 0.26], h: 0.0066, keep: 0.45, paint: (x, y, z) => blend(t, [0, 0, 0], 0.16 * (0.5 + 0.5 * sin(atan2(z, x) * 46))), bones: ['hips'], gloss: 0.05, tint: o.tint ? o.top : null });
  }

  /* arms and fists, curled round whatever they hold */
  const lower = limb(J.elbow, J.wrist, 0.043 * mix(1, s, 0.8), 0.033 * mix(1, s, 0.8)), fore = cuffAt > 1 ? lower : su(0.02, lower, limb(J.shoulder.map((v, i) => mix(v, J.elbow[i], 0.3)), J.elbow, 0.05 * mix(1, s, 0.6), 0.043 * mix(1, s, 0.8)));
  const H = J.hand, fist = () => turned(su(0.01, box([H[0] + 0.006, H[1] + 0.012, H[2]], [0.026, 0.037, 0.046], 0.022), limb([H[0], H[1] + 0.03, H[2]], [H[0] - 0.004, H[1] + 0.075, H[2] - 0.006], 0.032, 0.03),
    ...[0, 1, 2, 3].map((i) => { const z = H[2] + 0.037 - i * 0.0245, w = 0.0142 - i * 0.0007, d = i === 0 || i === 3 ? 0.003 : 0; return strand([[H[0] + 0.019, H[1] - 0.004, z, w], [H[0] + 0.013, H[1] - 0.036 + d, z, w * 1.04], [H[0] - 0.02, H[1] - 0.041 + d, z, w], [H[0] - 0.036, H[1] - 0.017, z, w * 0.94]], 0.004); }),
    strand([[H[0] - 0.008, H[1] + 0.045, H[2] + 0.032, 0.0175], [H[0] - 0.034, H[1] + 0.014, H[2] + 0.05, 0.0155], [H[0] - 0.05, H[1] - 0.016, H[2] + 0.024, 0.013]], 0.004)), H, [0, 0, tilt]);
  const palm = () => turned(su(0.012, box([H[0] + 0.004, H[1] + 0.014, H[2]], [0.021, 0.042, 0.044], 0.02), limb([H[0], H[1] + 0.03, H[2]], [H[0] - 0.004, H[1] + 0.078, H[2] - 0.006], 0.031, 0.03),
    ...[0, 1, 2, 3].map((i) => { const z = H[2] + 0.034 - i * 0.0232, w = 0.0136 - i * 0.0006, d = [0.004, 0, 0.003, 0.014][i], c = i * 0.003; return strand([[H[0] + 0.007, H[1] - 0.02, z, w], [H[0] + 0.004 - c, H[1] - 0.05 + d * 0.5, z + 0.002, w * 0.97], [H[0] - 0.012 - c, H[1] - 0.08 + d, z + 0.003, w * 0.82]], 0.004); }),
    strand([[H[0] - 0.006, H[1] + 0.04, H[2] + 0.03, 0.0165], [H[0] - 0.02, H[1] + 0.006, H[2] + 0.052, 0.0148], [H[0] - 0.026, H[1] - 0.024, H[2] + 0.055, 0.0115]], 0.004)), H, [0, 0, tilt]);
  const hands = su(0.02, fore, fist()), openHands = su(0.02, fore, palm());
  const reach = cuffAt > 1 ? 0.2 : 0.12;
  const hand = (side, f, extra) => m.part(side > 0 ? f : (x, y, z) => f(-x, y, z), { lo: side > 0 ? [reach, 0.6, -0.1] : [-0.58, 0.6, -0.1], hi: side > 0 ? [0.58, cuffAt > 1 ? 1.02 : 1.2, 0.18] : [-reach, cuffAt > 1 ? 1.02 : 1.2, 0.18], h: 0.0058, keep: 0.5, bones: side > 0 ? ['foreL', 'handL', 'armL'] : ['foreR', 'handR', 'armR'], crisp: 7, gloss: 0.3, paint: (x, y, z) => blend(skin, warm, 0.6 * smooth(0.05, 0.0, abs(y - H[1] - 0.01)) * smooth(0.06, 0.09, z)), ...extra });
  if (o.gloves) { hand(1, hands, {}); hand(-1, hands, {}); const g = hex(o.gloves), glove = su(0.02, grow(fist(), 0.005), limb(J.wrist.map((v, i) => mix(v, J.elbow[i], o.mittens ? 0.1 : 0.28)), J.wrist, o.mittens ? 0.038 : 0.05, 0.041)); for (const q of [1, -1]) hand(q, glove, { paint: (x, y, z) => blend(g, [0, 0, 0], 0.12 * noise(x * 60, y * 60, z * 60)), gloss: 0.12 }); }
  else { hand(-1, (o.open ?? '').includes('R') ? openHands : hands); if (!o.mitt) hand(1, (o.open ?? '').includes('L') ? openHands : hands); }
  if (o.mitt) {
    hand(1, fore);
    const mitt = bump(su(0.03, turned(box([H[0] + 0.004, H[1] - 0.004, H[2] + 0.012], [0.04, 0.068, 0.052], 0.036), H, [0, 0, tilt]), turned(strand([[H[0] - 0.02, H[1] + 0.03, H[2] + 0.02, 0.028], [H[0] - 0.052, H[1] + 0.03, H[2] + 0.064, 0.023]]), H, [0, 0, tilt]), limb(J.wrist.map((v, i) => mix(v, J.elbow[i], 0.35)), J.wrist, 0.052, 0.044)), (x, y, z) => 0.0025 * sin((x + y) * 120) * sin((x - y) * 120));
    const a = hex(o.mitt); hand(1, mitt, { gloss: 0.08, paint: (x, y, z) => ((x * 0.62 - y * 0.78) > -0.33 - 0.012 && (x * 0.62 - y * 0.78) < -0.33 + 0.012 ? hex('#fff1d8') : blend(a, [0, 0, 0], 0.15 * noise(x * 50, y * 50, z * 50))) });
  }

  /* legs */
  if (o.bottom) {
    const thick = o.legs ?? 1, trousers = su(0.05, ell([0, 0.735, 0.004 + belly * 0.2], [0.146 * mix(1, s, 0.8) + belly * 0.35, 0.08, 0.112 + belly * 0.7]), mirror(limb(J.hip, J.knee, 0.082 * thick * mix(1, s, 0.6), 0.066 * thick)), mirror(limb(J.knee, [J.ankle[0], o.shorts ? 0.36 : 0.15, J.ankle[2] * 0.6], 0.066 * thick, 0.063 * thick)));
    const wrinkle = (x, y, z) => { const ax = abs(x); return 0.006 * smooth(0.09, 0.0, abs(y - 0.39)) * sin(y * 130 + z * 40) + 0.0055 * smooth(0.27, 0.15, y) * sin(y * 145 + z * 22 + ax * 20) + folds(14, 0.012)(x, y, z); };
    const legs = cut(0.006, o.tucked ? trousers : cut(0.006, trousers, plane([0, 0.748, 0], [0, -1, 0])), plane([0, 0.142, 0], [0, 1, 0]));
    const cloth = hex(o.bottom), pale = blend(cloth, [1, 1, 1], 0.22), trouser = o.shorts ? cut(0.01, bump(trousers, wrinkle), plane([0, o.shorts, 0], [0, 1, 0])) : bump(legs, wrinkle);
    m.part(trouser, { lo: [-0.32, o.shorts ? o.shorts - 0.02 : 0.07, -0.22], hi: [0.32, 0.84, 0.28], h: 0.0088, keep: 0.42, gloss: 0.07, bones: ['hips', 'thighL', 'thighR', 'shinL', 'shinR'], crisp: 6,
      paint: (x, y, z, n) => { let c = blend(cloth, pale, 0.65 * smooth(0.11, 0.02, hypot(abs(x) - J.knee[0], (y - 0.42) * 0.8, z - 0.09)) + 0.18 * noise(x * 22, y * 9, z * 22)); if (o.seams) c = blend(c, hex(o.seams), 0.75 * smooth(0.003, 0.0015, abs(z - 0.008)) * smooth(0.4, 0.7, abs(n[0]))); return c; } });
    if (!o.shorts) m.part(mirror(ring([J.ankle[0], 0.152, -0.007], 0.06 * thick, 0.062 * thick, 0.0135, 0.026)), { lo: [-0.24, 0.11, -0.12], hi: [0.24, 0.2, 0.12], h: 0.0066, keep: 0.45, paint: (x, y, z) => blend(pale, cloth, 0.3 + 0.3 * noise(x * 40, y * 40, z * 40)), bones: ['shinL', 'shinR'], gloss: 0.05 });
    if (o.shorts) m.part(mirror(limb([J.knee[0], 0.42, 0.008], J.ankle, 0.05, 0.036)), { lo: [-0.2, 0.06, -0.08], hi: [0.2, 0.5, 0.1], h: 0.008, keep: 0.4, paint: o.skin, bones: ['thighL', 'thighR', 'shinL', 'shinR'], gloss: 0.25 });
  }
  /* boots */
  const f = J.ankle[0], boot = mirror(su(0.035, limb([f, 0.15, -0.014], [f, 0.075, -0.012], 0.053, 0.05), limb([f, 0.062, -0.022], [f + 0.012, 0.058, 0.098], 0.047, 0.05), ell([f + 0.014, 0.062, 0.115], [0.057, 0.046, 0.055])));
  const last = mirror(su(0.03, limb([f, 0.02, -0.03], [f + 0.013, 0.02, 0.112], 0.051, 0.062)));
  const sole = both(0.006, last, (x, y, z) => abs(y - 0.0165) - 0.0165), upper = cut(0.006, boot, plane([0, 0.03, 0], [0, 1, 0]));
  const leather = hex(o.boots ?? '#7a4526');
  m.part(upper, { lo: [-0.25, 0.02, -0.12], hi: [0.25, 0.21, 0.2], h: 0.0066, keep: 0.42, bones: ['footL', 'footR'], gloss: 0.38, paint: (x, y, z) => { const c = blend(leather, [1, 0.8, 0.6], 0.12 * noise(x * 30, y * 30, z * 30)); return blend(c, blend(leather, [0, 0, 0], 0.35), smooth(0.004, 0.002, abs(z - 0.075 + (y - 0.06) * 0.5))); } });
  m.part(sole, { lo: [-0.25, -0.01, -0.12], hi: [0.25, 0.045, 0.22], h: 0.0066, keep: 0.4, bones: ['footL', 'footR'], gloss: 0.1, paint: o.sole ?? '#efe2c8' });
  const lace = o.laces ?? '#f5e7c8';
  if (lace) for (const i of [0, 1, 2]) m.part(mirror(limb([f - 0.022, 0.1 + i * 0.02, 0.07 - i * 0.017], [f + 0.03, 0.1 + i * 0.02, 0.07 - i * 0.017], 0.0055)), { lo: [-0.18, 0.08, 0], hi: [0.18, 0.17, 0.11], h: 0.005, keep: 0.5, paint: lace, bones: ['footL', 'footR'], ao: 0.4 });
  o.extra?.(m, { J, s, belly, chest, top, head, face, tilt, H });
  return m;
}

/* hair: locks swept over the skull. Each lock is [x, y, z, thickness] points */
export const locks = (list, k = 0.012) => su(k, ...list.map((l) => strand(l, 0.02)));
export const hairPaint = (o) => { const c = hex(o.hair), hi = blend(c, hex(o.shine ?? '#ffb070'), 0.38), lo = blend(c, [0.06, 0.02, 0.08], 0.45); return (x, y, z, n) => { const g = noise(x * 34, y * 12, z * 34); return blend(blend(lo, c, smooth(0.0, 0.55, g + n[1] * 0.35 + 0.15)), hi, smooth(0.5, 1.1, n[1] * 0.75 + g * 0.5) * 0.8); }; };
export const cap = (head, line, thick = 0.02) => cut(0.014, grow(head, thick), line);

const puffStyle = (m, { head, o }) => {
  const line = su(0.05, ell([0, 1.375, 0.155], [0.158, 0.162, 0.13]), ell([0, 1.24, 0.02], [0.3, 0.17, 0.2]), ell([0, 1.2, -0.1], [0.3, 0.13, 0.3])), P = hairPaint(o);
  const combed = (x, y, z) => { const u = (y - 1.46) * 0.88 + z * 0.48; return 0.0032 * smooth(0.0, 0.05, line(x, y, z)) * sin(atan2(x, u) * 34 + 3 * noise(x * 14, y * 14, z * 14)); };
  const swept = locks([
    [[-0.075, 1.6, 0.085, 0.04], [0.02, 1.592, 0.142, 0.038], [0.095, 1.548, 0.137, 0.03], [0.148, 1.482, 0.092, 0.013]],
    [[-0.09, 1.6, 0.05, 0.04], [0.0, 1.63, 0.092, 0.042], [0.1, 1.598, 0.085, 0.034], [0.166, 1.517, 0.032, 0.014]],
    [[-0.08, 1.585, 0.1, 0.032], [-0.128, 1.535, 0.105, 0.028], [-0.158, 1.47, 0.066, 0.012]],
    [[-0.09, 1.61, 0.03, 0.036], [-0.146, 1.55, 0.03, 0.028], [-0.167, 1.47, 0.0, 0.012]],
  ], 0.008);
  m.part(su(0.012, bump(cap(head, line, 0.024), combed), swept), { lo: [-0.22, 1.3, -0.24], hi: [0.22, 1.7, 0.21], h: 0.0068, keep: 0.5, paint: P, bones: ['head'], gloss: 0.42 });
  // A big curly puff behind, tied with a band.
  const curls = []; for (let i = 0; i < 26; i++) { const t = i * 2.39996, y = 1 - (i + 0.5) / 13, r = Math.sqrt(1 - y * y); curls.push(ball([cos(t) * r * 0.088, 1.665 + y * 0.08, -0.2 + sin(t) * r * 0.085], 0.047 + 0.012 * noise(i * 3.1, 2, 5))); }
  m.part(su(0.012, ball([0, 1.665, -0.2], 0.09), ...curls), { lo: [-0.2, 1.5, -0.37], hi: [0.2, 1.82, -0.03], h: 0.0085, keep: 0.45, paint: P, bones: ['hair'], gloss: 0.35 });
  m.part(turned(ring([0, 1.59, -0.128], 0.05, 0.05, 0.017), [0, 1.59, -0.128], [-0.75, 0, 0]), { lo: [-0.1, 1.5, -0.22], hi: [0.1, 1.68, -0.04], h: 0.006, keep: 0.5, paint: o.band ?? '#f2b632', bones: ['head'], gloss: 0.2 });
};

const apron = (m, { top, chest, belly }) => {
  // The apron: a bib and a skirt that hang a little clear of the clothes.
  const cloth = hex('#f3e3c3'), dirt = hex('#a97b3f'), front = grow(chest, 0.0125);
  const bib = both(0.006, shell(front, 0.005), (x, y, z) => max(abs(x) - mix(0.095, 0.15, smooth(1.12, 0.86, y)), y - 1.11, 0.8 - y, 0.01 - z));
  const lap = both(0.006, shell(bump(ell([0, 0.69, 0.0], [0.176, 0.33, 0.15]), (x, y) => 0.0085 * sin(x * 48) * smooth(0.8, 0.52, y)), 0.005), (x, y, z) => max(abs(x) - 0.158, y - 0.82, 0.475 + 0.012 * sin(x * 30) - y, 0.02 - z));
  const P = (x, y, z) => { let c = cloth; c = blend(c, dirt, 0.3 * smooth(0.6, 0.8, noise(x * 26 + 4, y * 26, 3))); if (y < 0.53 && y > 0.507) c = hex('#c5202f'); return c; };
  m.part(bib, { lo: [-0.19, 0.78, 0], hi: [0.19, 1.13, 0.2], h: 0.0064, keep: 0.4, paint: P, bones: ['chest', 'spine', 'hips'], gloss: 0.05, crisp: 4 });
  m.part(lap, { lo: [-0.2, 0.45, 0], hi: [0.2, 0.84, 0.2], h: 0.0064, keep: 0.4, paint: P, bones: ['hips', 'skirt'], gloss: 0.05, crisp: 3 });
  m.part(ring([0, 0.815, 0.002], 0.158, 0.127, 0.0085, 0.019), { lo: [-0.2, 0.77, -0.17], hi: [0.2, 0.86, 0.17], h: 0.006, keep: 0.45, paint: '#c5202f', bones: ['hips'], gloss: 0.08 });
  m.part(both(0.005, shell(bump(ell([0, 0.655, 0.0], [0.19, 0.3, 0.168]), () => 0), 0.006), (x, y, z) => max(abs(x) - 0.066, abs(y - 0.665) - 0.052, -z)), { lo: [-0.09, 0.59, 0.05], hi: [0.09, 0.74, 0.2], h: 0.0055, keep: 0.45, paint: (x, y) => (y > 0.7 ? hex('#c5202f') : blend(cloth, dirt, 0.14)), bones: ['hips', 'skirt'], gloss: 0.05, crisp: 3 });
};

const scarf = (colour, spots) => (m) => {
  const c = hex(colour), P = (x, y, z) => { const a = atan2(z, x) * 9, b = (y - 1.2) * 70; return spots && hypot(((a % 1) + 1) % 1 - 0.5, ((b % 1) + 1) % 1 - 0.5) < 0.23 ? hex(spots) : c; };
  m.part(bump(su(0.02, turned(ring([0, 1.215, 0.004], 0.086, 0.085, 0.024, 0.027), [0, 1.215, 0], [0.22, 0, 0]), ell([0.0, 1.17, 0.103], [0.045, 0.045, 0.02]), limb([0, 1.18, 0.105], [0.006, 1.112, 0.126], 0.03, 0.007)), folds(30, 0.012)), { lo: [-0.14, 1.09, -0.13], hi: [0.14, 1.27, 0.16], h: 0.006, keep: 0.45, paint: P, bones: ['chest', 'neck'], gloss: 0.07 });
};

/* things to hold, built round the right or left fist */
export const grip = (H, tilt) => { const d = [-0.014, -0.02]; return [-(H[0] + d[0] * cos(tilt) - d[1] * sin(tilt)), H[1] + d[0] * sin(tilt) + d[1] * cos(tilt), H[2]]; };
const LEAN = PI / 2 - 0.3;
export const heldTool = (m, at, far) => { m.bone('tool', 'handR', at, [at[0], at[1] + far * cos(LEAN), at[2] + far * sin(LEAN)]); return { local: (f) => turned(f, at, [LEAN, 0, 0]), lo: [at[0] - 0.33, at[1] - 0.4, at[2] - 0.4], hi: [at[0] + 0.33, at[1] + 0.75, at[2] + 1.25] }; };

const ladle = (m, { H, tilt }) => {
  const at = grip(H, tilt), { local, lo, hi } = heldTool(m, at, 0.85);
  const c = [at[0], at[1] + 0.86, at[2] + 0.03], wood = hex('#a8662f'), steel = hex('#c9d3dc');
  m.part(local(su(0.01, limb([at[0], at[1] - 0.2, at[2]], [at[0], at[1] + 0.42, at[2]], 0.0175, 0.015), ball([at[0], at[1] - 0.21, at[2]], 0.026))), { lo, hi, h: 0.0068, keep: 0.4, bones: ['tool'], gloss: 0.4, paint: (x, y, z) => blend(wood, hex('#6d3b18'), smooth(0.35, 0.75, noise(x * 90, y * 90, z * 14))) });
  m.part(local(su(0.012, limb([at[0], at[1] + 0.38, at[2]], [at[0], at[1] + 0.47, at[2]], 0.0215, 0.018), limb([at[0], at[1] + 0.45, at[2]], [at[0], at[1] + 0.72, at[2] - 0.012], 0.0135, 0.015))), { lo, hi, h: 0.0062, keep: 0.4, bones: ['tool'], gloss: 0.9, paint: '#b9c4ce' });
  // The bowl: a deep steel cup, its mouth towards the front.
  const bowl = both(0.008, shell(ell([c[0], c[1], c[2] + 0.02], [0.142, 0.142, 0.12]), 0.0085), plane([c[0], c[1], c[2] + 0.045], [0, 0.18, 1]));
  const rim = turned(ring([c[0], c[1] - 0.004, c[2] + 0.05], 0.139, 0.139, 0.0125), [c[0], c[1] - 0.004, c[2] + 0.05], [PI / 2 - 0.18, 0, 0]);
  m.part(local(su(0.01, bowl, rim)), { lo, hi, h: 0.0078, keep: 0.4, bones: ['tool'], gloss: 0.96, paint: (x, y, z) => blend(steel, hex('#8593a3'), 0.5 * noise(x * 16, y * 16, z * 16)) });
};
const potLid = (m, { H, tilt }) => {
  const c = [H[0] + 0.085, H[1] + 0.012, H[2] + 0.012]; m.bone('shield', 'handL', c, c);
  const f = (g) => turned(g, c, [0, 0, -PI / 2 + 0.12]), R = 0.235, steel = hex('#d3dbe2'), red = hex('#c5202f');
  const dome = both(0.006, shell(ell([c[0], c[1] - 0.06, c[2]], [R + 0.02, 0.13, R + 0.02]), 0.007), plane([c[0], c[1] - 0.005, c[2]], [0, -1, 0]));
  const lo = [0.2, 0.4, -0.3], hi = [0.95, 1.05, 0.4];
  m.part(f(bump(su(0.01, dome, ring([c[0], c[1] - 0.004, c[2]], R, R, 0.013)), (x, y, z) => 0.004 * smooth(0.05, 0.0, hypot(z - c[2] - 0.09, y - c[1] - 0.08)))), { lo, hi, h: 0.0085, keep: 0.4, bones: ['shield'], gloss: 0.92, paint: (x, y, z) => { const r = hypot(z - c[2], y - c[1]); return r > 0.128 && r < 0.172 ? red : blend(steel, hex('#93a1af'), 0.4 * noise(x * 14, y * 14, z * 14)); } });
  m.part(f(su(0.014, limb([c[0], c[1] + 0.06, c[2]], [c[0], c[1] + 0.098, c[2]], 0.017), ell([c[0], c[1] + 0.113, c[2]], [0.037, 0.021, 0.037]))), { lo, hi, h: 0.0066, keep: 0.45, bones: ['shield'], gloss: 0.5, paint: '#33211c' });
};
const stockpot = (m) => {
  // A dented copper stockpot worn as a rucksack, a wooden spoon and a leek sticking out.
  const c = [0, 1.02, -0.245], f = (g) => turned(g, c, [-0.1, 0, 0.05]), copper = hex('#c9713a'), pot = su(0.012, drum(c, 0.132, 0.125, 0.03), ring([c[0], c[1] + 0.12, c[2]], 0.132, 0.132, 0.012), mirror((x, y, z) => ring([0.145, c[1] + 0.055, c[2]], 0.026, 0.034, 0.0095)(x, y, z)));
  m.part(f(cut(0.008, pot, drum([c[0], c[1] + 0.13, c[2]], 0.114, 0.1, 0.02))), { lo: [-0.24, 0.84, -0.43], hi: [0.24, 1.2, -0.07], h: 0.0085, keep: 0.4, bones: ['pack'], gloss: 0.85, paint: (x, y, z) => blend(blend(copper, hex('#ffb27a'), 0.4 * noise(x * 13, y * 13, z * 13)), hex('#5f3a2a'), 0.55 * smooth(0.97, 0.89, y)) });
  m.part(su(0.01, limb([0.03, 1.05, -0.25], [0.085, 1.34, -0.29], 0.011, 0.012), ell([0.092, 1.385, -0.294], [0.031, 0.045, 0.014])), { lo: [0, 1.04, -0.33], hi: [0.15, 1.45, -0.22], h: 0.0062, keep: 0.45, bones: ['pack'], gloss: 0.3, paint: '#c48a4b' });
  m.part(su(0.012, limb([-0.035, 1.05, -0.235], [-0.055, 1.3, -0.25], 0.024, 0.021), ...[-0.075, -0.03, 0.02].map((d, i) => strand([[-0.055, 1.28, -0.25, 0.017], [-0.055 + d, 1.38 + i * 0.012, -0.265 - i * 0.012, 0.014], [-0.055 + d * 2.1, 1.44 - abs(d), -0.28, 0.005]]))), { lo: [-0.28, 1.04, -0.34], hi: [0.05, 1.5, -0.2], h: 0.0062, keep: 0.45, bones: ['pack'], gloss: 0.25, paint: (x, y) => blend(hex('#f4f2d6'), hex('#5f9a3c'), smooth(1.16, 1.32, y)) });
  m.part(mirror(strand([[0.095, 1.17, -0.11, 0.015], [0.105, 1.21, -0.02, 0.015], [0.108, 1.155, 0.098, 0.015], [0.128, 1.02, 0.12, 0.014], [0.158, 0.93, 0.03, 0.013], [0.12, 0.9, -0.1, 0.013]], 0.02)), { lo: [-0.2, 0.86, -0.15], hi: [0.2, 1.25, 0.16], h: 0.0066, keep: 0.45, bones: ['chest', 'spine'], gloss: 0.25, paint: '#7c4a28' });
};

export const cook = () => person({
  skin: '#c98a5e', eyes: '#7a4a1e', hair: '#3a1c1a', shine: '#c9683a', top: '#b3202f', trim: '#8d1726', sleeve: 1.12, mitt: '#e2902f', bottom: '#3e5f8f', seams: '#e2a04a', boots: '#8a4b25', style: puffStyle, hairPivot: [0, 1.59, -0.13], hairTip: [0, 1.68, -0.24],
  extra: (m, c) => { apron(m, c); scarf('#f2b632')(m); ladle(m, c); potLid(m, c); stockpot(m); },
});

const strawHat = (m) => {
  const c = [0, 1.578, -0.012], f = (g) => turned(g, c, [-0.1, 0, 0.05]), straw = hex('#e9bf62'), dark = hex('#a8742c');
  const weave = (x, y, z) => { const a = atan2(z - c[2], x), r = hypot(x, z - c[2]); return blend(straw, dark, 0.5 * smooth(0.2, 0.9, 0.5 + 0.5 * sin(r * 330 + y * 330)) * (0.55 + 0.45 * sin(a * 60)) + 0.16 * noise(x * 20, y * 20, z * 20)); };
  const brim = (x, y, z) => { const r = hypot(x, (z - c[2]) * 0.94), a = atan2(z, x), h = c[1] + 0.05 * smooth(0.2, 0.36, r) * (0.75 + 0.5 * cos(2 * a)) - 0.012; return max(abs(y - h) * 0.85 - 0.0085, r - 0.325 - 0.007 * sin(a * 17)); };
  const crown = su(0.03, both(0.02, ell([0, c[1] - 0.01, c[2]], [0.172, 0.175, 0.182]), plane([0, c[1] + 0.128, 0], [0, 1, 0])), ell([0, c[1] + 0.02, c[2]], [0.165, 0.05, 0.172]));
  m.part(f(cut(0.012, su(0.025, both(0.004, crown, plane([0, c[1] - 0.02, 0], [0, -1, 0])), brim), ell([0, c[1] + 0.128, c[2]], [0.1, 0.022, 0.05]))), { lo: [-0.37, 1.5, -0.38], hi: [0.37, 1.78, 0.36], h: 0.0085, keep: 0.42, paint: weave, bones: ['head'], gloss: 0.12 });
  m.part(f(ring([0, c[1] + 0.025, c[2]], 0.174, 0.182, 0.0085, 0.022)), { lo: [-0.22, 1.54, -0.23], hi: [0.22, 1.68, 0.22], h: 0.0066, keep: 0.42, paint: '#8e2430', bones: ['head'], gloss: 0.12 });
};
const beardStyle = (m, { head, face, o }) => {
  const P = hairPaint(o), line = su(0.04, ell([0, 1.42, 0.15], [0.15, 0.175, 0.12]), ell([0, 1.24, 0], [0.26, 0.1, 0.26]));
  m.part(cap(head, line, 0.014), { lo: [-0.2, 1.3, -0.22], hi: [0.2, 1.66, 0.19], h: 0.0085, keep: 0.4, paint: P, bones: ['head'], gloss: 0.3 });
  const beard = []; for (let i = -4; i <= 4; i++) { const a = i * 0.29, x = sin(a), z = cos(a), drop = 1 - (i / 4.6) ** 2; beard.push([[x * 0.128, 1.375 - drop * 0.012 + abs(i) * 0.008, z * 0.118 + 0.018, 0.031], [x * 0.115, 1.315 - drop * 0.02, z * 0.118 + 0.03, 0.035], [x * 0.068, 1.255 - drop * 0.045, z * 0.1 + 0.052, 0.013]]); }
  const tache = mirror(strand([[0.004, 1.388, 0.172, 0.0165], [0.035, 1.379, 0.17, 0.0185], [0.068, 1.369, 0.146, 0.0125], [0.088, 1.379, 0.13, 0.005]]));
  m.part(cut(0.008, su(0.012, locks(beard, 0.007), ell([0, 1.33, 0.06], [0.105, 0.05, 0.085])), ell([0, 1.362, 0.16], [0.032, 0.0115, 0.05])), { lo: [-0.19, 1.16, -0.03], hi: [0.19, 1.45, 0.22], h: 0.0064, keep: 0.5, paint: P, bones: ['head', 'jaw'], gloss: 0.25 });
  m.part(tache, { lo: [-0.12, 1.34, 0.09], hi: [0.12, 1.43, 0.21], h: 0.005, keep: 0.55, paint: P, bones: ['jaw'], gloss: 0.25 });
  strawHat(m);
};
export const overalls = (m, { chest, belly, s }) => {
  const denim = hex('#3f659c'), stitch = hex('#efb157'), front = grow(chest, 0.0135);
  const P = (x, y, z) => { let c = blend(denim, hex('#86a8d2'), 0.42 * noise(x * 15, y * 15, z * 15) + 0.2 * smooth(0.12, 0.22, z)); const w = mix(0.115, 0.17, smooth(1.12, 0.88, y)); if (z > 0.03 && y > 0.86 && y < 1.09 && (abs(abs(x) - w + 0.012) < 0.0028)) c = stitch; return c; };
  const bib = both(0.007, shell(front, 0.0065), (x, y, z) => max(y - (z > 0.02 ? 1.107 : 0.93), 0.74 - y, y > 0.9 ? abs(x) - mix(0.115, 0.26, smooth(0.98, 0.87, y)) : -1, y > 0.95 ? 0.02 - z : -1));
  m.part(bib, { lo: [-0.32, 0.72, -0.3], hi: [0.32, 1.13, 0.34], h: 0.0076, keep: 0.42, paint: P, bones: ['chest', 'spine', 'hips'], gloss: 0.07, crisp: 4 });
  m.part(both(0.005, shell(grow(chest, 0.023), 0.006), (x, y, z) => max(abs(x) - 0.066, abs(y - 0.995) - 0.045, -z)), { lo: [-0.1, 0.93, 0], hi: [0.1, 1.06, 0.34], h: 0.006, keep: 0.45, paint: (x, y) => (abs(abs(x) - 0.057) < 0.0025 || abs(y - 1.027) < 0.0028 ? stitch : denim), bones: ['chest', 'spine'], gloss: 0.07, crisp: 4 });
  m.part(both(0.006, shell(grow(chest, 0.014), 0.0085), (x, y, z) => max(abs(abs(x) - 0.088 - 0.02 * smooth(1.1, 1.2, y) + (z < 0 ? smooth(0.0, -0.1, z) * 0.02 : 0)) - 0.021, (z > 0 ? 1.075 : 0.9) - y)), { lo: [-0.2, 0.88, -0.24], hi: [0.2, 1.26, 0.26], h: 0.0066, keep: 0.42, paint: P, bones: ['chest', 'spine'], gloss: 0.07 });
  for (const q of [-1, 1]) m.decal(grow(chest, 0.027), { at: [q * 0.088, 1.082], edge: () => 0.0165, rings: 5, sides: 24, bulge: 0.008, gloss: 0.9, bones: ['chest'], paint: (r) => (r > 0.7 ? '#a8772c' : '#ffd77a') });
};
const baleHammer = (m, { H, tilt }) => {
  const at = grip(H, tilt), { local, lo, hi } = heldTool(m, at, 0.85);
  const c = [at[0], at[1] + 0.82, at[2]], straw = hex('#e6b748'), dark = hex('#a36f22');
  m.part(local(su(0.01, limb([at[0], at[1] - 0.24, at[2]], [at[0], at[1] + 1.06, at[2]], 0.022, 0.024), ball([at[0], at[1] - 0.24, at[2]], 0.031))), { lo, hi, h: 0.0082, keep: 0.38, bones: ['tool'], gloss: 0.35, paint: (x, y, z) => blend(hex('#8f5527'), hex('#5b3216'), smooth(0.3, 0.8, noise(x * 80, y * 80, z * 14))) });
  const bale = bump(box(c, [0.15, 0.145, 0.255], 0.045), (x, y, z) => { const t = min(abs(z - c[2] - 0.115), abs(z - c[2] + 0.115)); return 0.021 * smooth(0.045, 0.0, t) + (noise(x * 95, y * 24, z * 95) - 0.5) * 0.024 + (noise(x * 22, y * 95, z * 60) - 0.5) * 0.013; });
  m.part(local(bale), { lo, hi, h: 0.0095, keep: 0.6, bones: ['tool'], gloss: 0.08, ao: 0.8, paint: (x, y, z) => blend(blend(straw, dark, smooth(0.35, 0.85, noise(x * 100, y * 30, z * 100))), hex('#fff0a8'), 0.45 * smooth(0.6, 0.95, noise(x * 40, y * 110, z * 44))) });
  for (const q of [-1, 1]) m.part(local(both(0.004, shell(box([c[0], c[1], c[2] + q * 0.115], [0.139, 0.134, 0.4], 0.04), 0.0095), (x, y, z) => abs(z - c[2] - q * 0.115) - 0.012)), { lo, hi, h: 0.0076, keep: 0.42, bones: ['tool'], gloss: 0.12, paint: '#b3202f' });
};
const plaid = (a, b, d) => { const A = hex(a), B = hex(b), D = hex(d); return (x, y, z, n) => { const u = abs(n[0]) > 0.75 ? z : x, f = (v, p, w) => (((v / p) % 1) + 1) % 1 < w; let c = A; const p = f(u, 0.062, 0.45), q = f(y, 0.062, 0.45); if (p) c = blend(c, B, 0.5); if (q) c = blend(c, B, 0.5); if (f(u + 0.047, 0.062, 0.07) || f(y + 0.047, 0.062, 0.07)) c = blend(c, D, 0.75); return c; }; };

export const farmer = () => person({
  wide: 1.34, belly: 0.052, legs: 1.17, skin: '#eab08a', eyes: '#3f7a8c', hair: '#c4652a', shine: '#ffc27a', browThick: 0.0125, arch: 0.004, beard: true, top: plaid('#c8402f', '#54202b', '#ffe0a6'), trim: '#a83227', sleeve: 1.18, tucked: true, gloves: '#d49a4c', bottom: '#3f659c', boots: '#5e3820', sole: '#3a2a22', laces: '#e9c987', style: beardStyle,
  extra: (m, c) => { overalls(m, c); baleHammer(m, c); },
});

/* hair the townspeople share (see town.mjs) */
export const curlStyle = (m, { head, o }) => {
  // Close at the sides, a crop of springy curls on top.
  const P = hairPaint(o), line = su(0.045, ell([0, 1.4, 0.16], [0.14, 0.15, 0.125]), ell([0, 1.25, 0.03], [0.3, 0.16, 0.2]), ell([0, 1.22, -0.1], [0.3, 0.12, 0.3])), curls = [];
  for (let i = 0; i < 74; i++) { const t = i * 2.39996, y = 1 - (i + 0.5) / 118, r = Math.sqrt(1 - y * y), x = cos(t) * r, z = sin(t) * r; if (y < 0.42 + 0.12 * z) continue; const k = 0.027 + 0.009 * noise(i * 3.3, 1, 4); curls.push(turned(ring([x * 0.158, 1.478 + y * 0.166, -0.012 + z * 0.168], k * 0.62, k * 0.62, k * 0.62), [x * 0.158, 1.478 + y * 0.166, -0.012 + z * 0.168], [z * 1.2, 0, -x * 1.2])); }
  m.part(su(0.01, bump(cap(head, line, 0.0085), (x, y, z) => 0.0022 * sin(x * 190) * sin(y * 190) * sin(z * 190)), ...curls), { lo: [-0.23, 1.31, -0.23], hi: [0.23, 1.72, 0.21], h: 0.0066, keep: 0.5, paint: P, bones: ['head'], gloss: 0.3 });
};
export const partedStyle = (m, { head, o }) => {
  // Combed over from a side parting.
  const P = hairPaint(o), line = su(0.045, ell([0.01, 1.395, 0.16], [0.14, 0.158, 0.125]), ell([0, 1.24, 0.03], [0.3, 0.155, 0.2]), ell([0, 1.22, -0.1], [0.3, 0.13, 0.3])), l = [];
  for (let i = 0; i < 10; i++) { const z = 0.1 - i * 0.025, up = Math.sqrt(1 - (z / 0.2) ** 2); l.push([[-0.082, 1.47 + 0.135 * up, z, 0.021], [-0.01, 1.474 + 0.162 * up, z + 0.012, 0.026], [0.085, 1.462 + 0.13 * up, z + 0.01, 0.024], [0.146, 1.475 + 0.012 * up, z * 0.9, 0.02]]); }
  l.push([[-0.09, 1.59, 0.06, 0.02], [-0.02, 1.597, 0.106, 0.026], [0.065, 1.57, 0.112, 0.024], [0.138, 1.5, 0.08, 0.013]]);
  m.part(su(0.012, cap(head, line, 0.013), locks(l, 0.014)), { lo: [-0.21, 1.3, -0.21], hi: [0.21, 1.7, 0.2], h: 0.0066, keep: 0.5, paint: P, bones: ['head'], gloss: 0.32 });
};
