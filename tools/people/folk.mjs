// The people of the town. Each has their own age, build, face and clothes, so you'd know them by their outline.
import { ball, bump, both, box, blend, clamp, cut, drum, ell, folds, grow, hex, limb, mirror, mix, noise, plane, ring, shell, smooth, strand, su, turned } from './clay.mjs';
import { cap, curlStyle, grip, hairPaint, heldTool, locks, overalls, partedStyle, person } from './body.mjs';
const { sin, cos, abs, hypot, atan2, PI, max, min } = Math, mod = (v, n) => ((v % n) + n) % n;

/** A skirt, or the tail of a coat: hangs from `y1` down to `y0`, flaring, with soft pleats; `open` leaves a gap in front. */
export const hang = (m, { y1, y0, r1, r0, deep = 0.8, pleats = 9, fold = 0.008, open = 0, paint, tint, thick = 0.0065, bones = ['hips', 'thighL', 'thighR'] }) => {
  const f = (x, y, z) => { const t = clamp((y1 - y) / (y1 - y0)), r = mix(r1, r0, t ** 0.85), a = atan2(x, z), q = r * (1 + (fold / r) * sin(a * pleats) * t * 1.6), d = (hypot(x, z / deep) - q) * 0.8; return max(abs(d) - thick, y - y1, y0 + 0.005 * sin(a * pleats) - y, open ? (z > 0 ? open + 0.05 * t - abs(x) : -1) : -1); };
  m.part((x, y, z) => f(x, y, z) - 0.002, { lo: [-r0 - 0.06, y0 - 0.02, -r0 - 0.04], hi: [r0 + 0.06, y1 + 0.02, r0 + 0.04], h: 0.0078, keep: 0.45, paint, bones, gloss: 0.06, crisp: 2.5, tint, cloth: y0 < 0.72 });
};
export const buttons = (m, f, list, colour, r = 0.0105) => { for (const at of list) m.decal(f, { at, edge: () => r, rings: 5, sides: 20, bulge: 0.006, gloss: 0.8, bones: ['chest', 'spine', 'hips'], paint: (q) => (q > 0.75 ? blend(hex(colour), [0, 0, 0], 0.4) : hex(colour)) }); };
const glasses = (m, { r = 0.044, gap = 0.062, colour = '#4a2c22', y = 1.437 } = {}) => {
  for (const q of [-1, 1]) m.part(turned(ring([q * gap, y, 0.19], r, r, 0.0048), [q * gap, y, 0.19], [PI / 2, 0, 0]), { lo: [q * gap - 0.06, y - 0.065, 0.165], hi: [q * gap + 0.06, y + 0.065, 0.212], h: 0.0036, keep: 0.5, paint: colour, bones: ['head'], gloss: 0.6, ao: 0.1, free: true });
  m.part(su(0.004, limb([-gap + r - 0.002, y + 0.006, 0.191], [gap - r + 0.002, y + 0.006, 0.191], 0.0045), mirror(limb([gap + r, y + 0.008, 0.187], [0.17, y + 0.013, 0.0], 0.0045))), { lo: [-0.19, y - 0.02, -0.02], hi: [0.19, y + 0.04, 0.212], h: 0.0038, keep: 0.5, paint: colour, bones: ['head'], gloss: 0.6, ao: 0.1, free: true });
};
const collar = (m, colour, open = 0.02) => m.part(mirror(turned(box([0.052, 1.19, 0.078], [0.036, 0.0225, 0.0065], 0.006), [0.052, 1.19, 0.078], [-0.45, 0.55, -0.42 + open])), { lo: [-0.13, 1.13, 0.0], hi: [0.13, 1.25, 0.14], h: 0.0052, keep: 0.5, paint: colour, bones: ['chest'], gloss: 0.08 });
/** A jacket's front edges, turned back as lapels. */
const lapels = (m, chest, colour, low = 0.86) => m.part(both(0.005, shell(grow(chest, 0.0145), 0.0065), (x, y, z) => { const e = 0.024 + 0.055 * smooth(low, 1.17, y); return max(-z, abs(abs(x) - e - 0.016) - 0.0175 * smooth(low - 0.02, 1.0, y) - 0.003, low - 0.02 - y, y - 1.2); }), { lo: [-0.18, low - 0.04, 0], hi: [0.18, 1.22, 0.26], h: 0.0055, keep: 0.45, paint: colour, bones: ['chest', 'spine'], gloss: 0.06, crisp: 4 });
/** Paints a jumper or shirt where a jacket falls open. */
const opened = (jacket, under, low = 0.86) => (x, y, z, n) => (z > 0 && y > low - 0.1 && abs(x) < 0.03 + 0.055 * smooth(low, 1.17, y) ? under(x, y, z) : jacket(x, y, z, n));

/* 1. The game-day fan: every home game, whatever the weather */
const CRIMSON = '#a5202f', GREY = '#8d9197', stripes = (v, a = CRIMSON, b = '#d7d8da') => hex(mod(v, 0.074) < 0.037 ? a : b);
export const fan = (wear) => person({
  skin: '#e6ab84', eyes: '#5a7a3a', hair: '#6b4426', shine: '#d99a5c', wide: 1.17, belly: 0.03, legs: 1.08, kind: 0.004, browThick: 0.0105, rosy: true, open: 'LR',
  face: { jaw: 1.13, cheek: 1.12, nose: 1.2, eye: 0.92, mouth: 1.3, smile: 1.65, lopsided: 0 }, top: '#8b9097', trim: '#73787f', sleeve: 1.84, bottom: '#34465f', boots: '#8a4b25', sole: '#efe2c8',
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.4, 0.16], [0.148, 0.155, 0.125]), ell([0, 1.24, 0.02], [0.3, 0.16, 0.24])); m.part(cap(head, line, 0.013), { lo: [-0.2, 1.33, -0.2], hi: [0.2, 1.6, 0.17], h: 0.008, keep: 0.4, paint: P, bones: ['head'], gloss: 0.3 });
    const rib = (x, y, z) => 0.0035 * sin(atan2(x, z) * 34), hat = both(0.02, bump(grow(head, 0.03), rib), plane([0, 1.527, 0.02], [0, -1, 0.12]));
    m.part(su(0.02, hat, ell([0, 1.62, -0.03], [0.12, 0.07, 0.12])), { lo: [-0.23, 1.48, -0.24], hi: [0.23, 1.72, 0.22], h: 0.0078, keep: 0.45, bones: ['head'], gloss: 0.05, paint: (x, y) => hex(y < 1.6 && y > 1.578 ? '#e4e4e4' : CRIMSON) });
    m.part(both(0.012, bump(grow(head, 0.042), rib), (x, y, z) => abs(y - 1.527 - z * 0.12) - 0.029), { lo: [-0.24, 1.46, -0.25], hi: [0.24, 1.6, 0.24], h: 0.0068, keep: 0.45, bones: ['head'], gloss: 0.05, paint: '#d2d4d7' });
    const pom = []; for (let i = 0; i < 40; i++) { const y = 1 - (i + 0.5) / 20, a = i * 2.39996, r = Math.sqrt(1 - y * y); pom.push(limb([0, 1.735, -0.05], [cos(a) * r * 0.068, 1.735 + y * 0.066, -0.05 + sin(a) * r * 0.068], 0.02, 0.014)); }
    m.part(su(0.006, ...pom), { lo: [-0.1, 1.64, -0.15], hi: [0.1, 1.83, 0.05], h: 0.0066, keep: 0.45, bones: ['hair'], gloss: 0.04, paint: (x, y, z) => (noise(x * 34, y * 34, z * 34) > 0.5 ? hex('#efeff0') : hex(CRIMSON)) });
  }, hairPivot: [0, 1.68, -0.04], hairTip: [0, 1.76, -0.05],
  extra: (m, { chest }) => {
    // A long knitted scarf, thrown on in a hurry.
    const knit = (x, y, z) => 0.003 * sin((x + z) * 210) * sin(y * 210);
    m.part(bump(su(0.02, turned(ring([0, 1.215, 0.004], 0.096, 0.095, 0.032, 0.034), [0, 1.215, 0], [0.2, 0, 0]), turned(ring([0, 1.185, 0.01], 0.104, 0.1, 0.028, 0.026), [0, 1.185, 0], [0.28, 0, 0.12])), knit), { lo: [-0.16, 1.1, -0.15], hi: [0.16, 1.29, 0.17], h: 0.0064, keep: 0.5, bones: ['chest', 'neck'], gloss: 0.04, paint: (x, y, z) => stripes(atan2(x, z) * 0.1 + y * 0.12) });
    const tail = (x0, y0) => both(0.006, bump(shell(grow(chest, 0.026), 0.011), knit), (x, y, z) => max(-z, abs(x - x0 - (1.18 - y) * 0.1 * Math.sign(x0)) - 0.043, y0 + (mod(x * 130, 1) > 0.5 ? 0.02 : 0) - y, y - 1.18));
    m.part(su(0.004, tail(0.055, 0.83), tail(-0.05, 0.95)), { lo: [-0.17, 0.79, 0], hi: [0.17, 1.2, 0.27], h: 0.0062, keep: 0.5, bones: ['chest', 'spine'], gloss: 0.04, crisp: 4, paint: (x, y) => (y < (x > 0 ? 0.855 : 0.975) ? hex('#efeff0') : stripes(y)) });
    m.part(both(0.012, shell(grow(chest, 0.01), 0.009), (x, y, z) => max(-z, abs(x) - 0.12 + 0.045 * smooth(0.82, 0.92, y), abs(y - 0.845) - 0.06)), { lo: [-0.17, 0.76, 0], hi: [0.17, 0.94, 0.25], h: 0.0076, keep: 0.42, bones: ['spine', 'hips'], gloss: 0.05, paint: '#7f848b' });
  },
}, wear);

/* 2. The professor: always mid-thought */
const TWEED = [hex('#7d6248'), hex('#5b4634'), hex('#a88f6c')], tweed = (x, y, z, n) => { const u = (x + z * 0.8) * 34, w = abs(mod(u, 2) - 1); let c = blend(TWEED[0], TWEED[1], 0.55 * smooth(-0.3, 0.3, sin(y * 210 + w * 7))); c = blend(c, TWEED[2], 0.22 * noise(x * 60, y * 60, z * 60)); return hypot(abs(x) - 0.3, y - 0.955, (z + 0.055) * 0.7) < 0.05 && n[2] < 0.1 ? hex('#5a2f1e') : c; };
export const professor = (wear) => person({
  skin: '#6f4430', eyes: '#3d2415', hair: '#4a4344', shine: '#c9c4c4', wide: 0.95, legs: 0.92, kind: 0.006, browThick: 0.01, open: 'R', beard: 'open', brows: '#6b6364',
  face: { jaw: 0.9, cheek: 0.93, chin: 0.02, nose: 1.12, noseLong: 0.008, eye: 0.9, gap: 0.0575, mouth: 0.9, smile: 0.75, brow: 0.004 }, top: opened(tweed, (x, y, z) => blend(hex('#2f6f73'), hex('#1f5053'), 0.5 + 0.5 * sin(x * 260))), trim: tweed, sleeve: 1.88, bottom: '#54504c', boots: '#4a2c20', sole: '#2f221e', laces: '#2c1a14',
  style: (m, c) => {
    curlStyle(m, c); const P = hairPaint(c.o); // A trimmed, greying beard.
    const jaw = cut(0.012, grow(c.head, 0.0125), su(0.03, ell([0, 1.44, 0.14], [0.13, 0.062, 0.13]), ell([0, 1.55, -0.02], [0.3, 0.135, 0.3]), ell([0, 1.24, -0.12], [0.3, 0.3, 0.12])), ell([0, 1.3645, 0.18], [0.047, 0.0165, 0.06]));
    m.part(bump(jaw, (x, y, z) => 0.0022 * sin(x * 170) * sin(y * 170) * sin(z * 170)), { lo: [-0.18, 1.23, -0.08], hi: [0.18, 1.46, 0.21], h: 0.0058, keep: 0.5, paint: (x, y, z, n) => blend(P(x, y, z, n), hex('#cfcaca'), 0.55 * smooth(1.35, 1.29, y) * smooth(0.06, 0.02, abs(x))), bones: ['head', 'jaw'], gloss: 0.2 }); glasses(m, { gap: 0.0585, r: 0.041, colour: '#8a5a2a' });
  },
  extra: (m, { chest, H, tilt }) => {
    lapels(m, chest, tweed, 0.88); collar(m, '#f3ead6'); hang(m, { y1: 0.82, y0: 0.6, r1: 0.137, r0: 0.18, deep: 0.84, pleats: 5, fold: 0.004, open: 0.03, paint: (x, y, z) => tweed(x, y, z, [0, 0, 1]) }); buttons(m, grow(chest, 0.0225), [[0.03, 0.85]], '#4a2c20');
    // A stack of well-thumbed books under one arm.
    const c = [H[0] - 0.05, H[1] + 0.055, H[2] + 0.02], T = (f) => turned(f, c, [0, 0, tilt]);
    [['#a5202f', 0, 0.112, 0.082], ['#2f6f73', -0.042, 0.104, 0.076], ['#d99a2b', -0.078, 0.096, 0.07]].forEach(([colour, dx, a, b], i) => { const at = [c[0] + dx, c[1] + 0.008 * i, c[2] + 0.004 * i], cover = box(at, [0.019, a, b], 0.006), pages = box([at[0], at[1], at[2] + 0.006], [0.0135, a - 0.005, b + 0.002], 0.003);
      m.part(T(cut(0.002, cover, box([at[0], at[1], at[2] + 0.02], [0.0135, a + 0.02, b], 0.002))), { lo: [0.1, 0.55, -0.12], hi: [0.6, 0.98, 0.2], h: 0.0062, keep: 0.5, bones: ['handL'], gloss: 0.22, paint: (x, y, z) => blend(hex(colour), [0, 0, 0], 0.18 * noise(x * 40, y * 40, z * 40)) }); m.part(T(pages), { lo: [0.1, 0.55, -0.12], hi: [0.6, 0.98, 0.2], h: 0.0066, keep: 0.4, bones: ['handL'], gloss: 0.05, paint: '#f6ebd2' }); });
  },
}, wear);

/* 3. Nan: grows the best sweet peas on her street, and knows everyone */
export const nan = (wear) => person({
  skin: '#f1c9a6', eyes: '#4a6f94', hair: '#e2dfe2', shine: '#ffffff', brows: '#bdb6b8', wide: 1.04, belly: 0.052, kind: 0.011, browThick: 0.0065, arch: 0.016, rosy: true, open: 'R', legs: 0.8, lashes: true,
  face: { jaw: 1.06, cheek: 1.2, nose: 0.95, eye: 0.93, mouth: 1.02, smile: 0.9 }, top: '#f2e2ea', trim: '#8a6fb0', sleeve: 1.84, bottom: '#c98f6f', boots: '#6b3a4a', sole: '#3a2430', laces: null,
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.385, 0.16], [0.15, 0.158, 0.125]), ell([0, 1.24, 0.02], [0.3, 0.165, 0.22]), ell([0, 1.2, -0.1], [0.3, 0.13, 0.3])), l = [];
    for (let i = -3; i <= 3; i++) l.push([[i * 0.016, 1.612, 0.1 - abs(i) * 0.008, 0.024], [i * 0.043, 1.638 - abs(i) * 0.012, 0.03, 0.031], [i * 0.04, 1.63 - abs(i) * 0.01, -0.07, 0.03], [i * 0.018, 1.6, -0.14, 0.022]]);
    m.part(su(0.014, cap(head, line, 0.017), locks(l, 0.006), mirror(strand([[0.12, 1.55, 0.085, 0.022], [0.163, 1.49, 0.06, 0.021], [0.172, 1.44, 0.01, 0.018], [0.15, 1.45, -0.08, 0.018]]))), { lo: [-0.22, 1.33, -0.21], hi: [0.22, 1.71, 0.19], h: 0.0066, keep: 0.48, paint: P, bones: ['head'], gloss: 0.35 });
    const twist = []; for (let i = 0; i <= 20; i++) { const a = i * 0.62, r = 0.05 * (1 - i / 30); twist.push([cos(a) * r, 1.655 + i * 0.0032, -0.11 + sin(a) * r, 0.027 - i * 0.0006]); }
    m.part(su(0.01, strand(twist, 0.006), ball([0, 1.66, -0.11], 0.045)), { lo: [-0.11, 1.58, -0.22], hi: [0.11, 1.78, 0.0], h: 0.0066, keep: 0.48, paint: P, bones: ['hair'], gloss: 0.35 }); glasses(m, { r: 0.04, colour: '#b3405a', y: 1.43 });
  }, hairPivot: [0, 1.62, -0.1], hairTip: [0, 1.72, -0.11],
  extra: (m, { chest, H, tilt, J }) => {
    const lilac = hex('#8a6fb0'), knit = (x, y, z) => blend(lilac, hex('#5b4482'), 0.32 * (0.5 + 0.5 * sin(y * 380)) * (0.55 + 0.45 * sin((x + z) * 280)));
    m.part(both(0.006, shell(grow(chest, 0.0135), 0.008), (x, y, z) => max(z > 0 ? 0.03 + 0.045 * smooth(0.98, 1.17, y) - abs(x) : -1, 0.72 - y, y - 1.205)), { lo: [-0.28, 0.7, -0.24], hi: [0.28, 1.24, 0.28], h: 0.0072, keep: 0.45, bones: ['chest', 'spine', 'hips'], gloss: 0.04, crisp: 4, paint: knit });
    const sleeve = su(0.03, limb(J.shoulder, J.elbow, 0.086, 0.075), limb(J.elbow, J.elbow.map((v, i) => mix(v, J.wrist[i], 0.9)), 0.075, 0.061)); m.part(mirror(bump(sleeve, folds(16, 0.006))), { lo: [-0.52, 0.76, -0.12], hi: [0.52, 1.24, 0.13], h: 0.0085, keep: 0.4, bones: ['chest', 'armL', 'armR', 'foreL', 'foreR'], crisp: 5, gloss: 0.04, paint: knit });
    hang(m, { y1: 0.815, y0: 0.36, r1: 0.182, r0: 0.262, deep: 0.94, pleats: 12, fold: 0.012, paint: (x, y) => (y < 0.4 ? hex('#ffe6dc') : hex('#c4506a')), bones: ['hips', 'thighL', 'thighR', 'skirt'] }); buttons(m, grow(chest, 0.023), [[-0.042, 0.8], [-0.044, 0.88], [-0.047, 0.96]], '#ffe6dc');
    m.part(ell([0.0, 1.158, 0.128], [0.019, 0.024, 0.01]), { lo: [-0.03, 1.12, 0.1], hi: [0.03, 1.2, 0.15], h: 0.005, keep: 0.6, bones: ['chest'], gloss: 0.85, paint: '#e6b84a' });
    // A basket of sweet peas over her arm.
    const w = [J.wrist[0] - 0.02, 0.55, J.wrist[2] + 0.03], lo = [w[0] - 0.21, 0.38, w[2] - 0.22], hi = [w[0] + 0.21, 0.98, w[2] + 0.22]; m.bone('basket', 'foreL', [w[0], 0.86, w[2]], w);
    const weave = (x, y, z) => { const a = atan2(z - w[2], x - w[0]); return 0.006 * sin(a * 22 + (Math.floor(y * 46) % 2) * PI) * cos(y * 145); }, bowl = (x, y, z) => { const t = clamp((y - 0.46) / 0.13), r = mix(0.095, 0.142, t); return max((hypot(x - w[0], (z - w[2]) * 0.86) - r) * 0.9, abs(y - 0.525) - 0.065); };
    m.part(su(0.006, bump(cut(0.006, bowl, drum([w[0], 0.62, w[2]], 0.118, 0.075, 0.01)), weave), ring([w[0], 0.59, w[2]], 0.142, 0.164, 0.0115), turned(ring([w[0], 0.72, w[2]], 0.142, 0.15, 0.0095), [w[0], 0.72, w[2]], [0, 0, PI / 2])), { lo, hi, h: 0.0066, keep: 0.45, bones: ['basket'], gloss: 0.15, paint: (x, y, z) => blend(hex('#d3a15a'), hex('#80502a'), 0.6 * smooth(-0.002, 0.004, weave(x, y, z)) + 0.2) });
    const blooms = ['#e0608f', '#b06ad0', '#fff0f5', '#ff9ab5']; blooms.forEach((colour, k) => { const s = []; for (let i = 0; i < 7; i++) { const a = (i * 4 + k) * 2.39996, r = 0.1 * Math.sqrt((i * 4 + k + 0.5) / 28), x = w[0] + cos(a) * r, z = w[2] + sin(a) * r, y = 0.635 + 0.05 * noise(i, k, 3) - r * 0.2; s.push(ell([x, y, z], [0.022, 0.016, 0.022]), ell([x + 0.012, y + 0.014, z], [0.015, 0.018, 0.015]), ell([x - 0.012, y + 0.012, z + 0.006], [0.015, 0.017, 0.014])); } m.part(su(0.005, ...s), { lo, hi, h: 0.0068, keep: 0.5, bones: ['basket'], gloss: 0.1, paint: colour }); });
    m.part(ell([w[0], 0.6, w[2]], [0.112, 0.028, 0.125]), { lo, hi, h: 0.009, keep: 0.4, bones: ['basket'], gloss: 0.1, paint: '#5f9a3c' });
  },
}, wear);

/* 4. Pip: five and three quarters, dressed as a frog */
export const pip = (wear) => person({
  skin: '#d99c70', eyes: '#5a341c', hair: '#2c1a18', shine: '#8a5a48', wide: 0.98, kind: 0.012, browThick: 0.0075, rosy: true, legs: 1.02, open: 'L', lashes: false,
  face: { jaw: 1.02, cheek: 1.22, nose: 0.72, eye: 1.14, eyeTall: 1.04, gap: 0.064, mouth: 1.1, smile: 1.5, lopsided: 0, brow: 0.005 }, top: '#6fae3a', trim: '#5a9430', sleeve: 1.86, bottom: '#34507c', boots: '#f0b52e', sole: '#c98a1c', laces: null, tucked: true,
  style: (m, { head, o }) => {
    const P = hairPaint(o), l = []; for (let i = -3; i <= 3; i++) l.push([[i * 0.025, 1.6, 0.1, 0.028], [i * 0.036, 1.565, 0.142 - abs(i) * 0.006, 0.025], [i * 0.039 + 0.006, 1.527 + abs(i) * 0.003, 0.15 - abs(i) * 0.01, 0.01]]); m.part(locks(l, 0.006), { lo: [-0.17, 1.48, 0.03], hi: [0.17, 1.65, 0.2], h: 0.006, keep: 0.5, paint: P, bones: ['head'], gloss: 0.4 });
    // The hood, with a frog's eyes and smile.
    const face = su(0.05, ell([0, 1.44, 0.16], [0.142, 0.15, 0.17]), ell([0, 1.2, 0.06], [0.1, 0.1, 0.12])), hood = cut(0.02, su(0.04, grow(head, 0.038), ell([0, 1.29, -0.05], [0.15, 0.1, 0.13])), face, plane([0, 1.21, 0], [0, 1, 0])), G = hex('#6fae3a'), eyes = mirror(ball([0.1, 1.678, 0.03], 0.057));
    m.part(su(0.03, hood, eyes), { lo: [-0.25, 1.18, -0.26], hi: [0.25, 1.77, 0.2], h: 0.0082, keep: 0.45, paint: (x, y, z) => blend(G, hex('#a8d65c'), 0.5 * smooth(1.5, 1.72, y)), bones: ['head'], gloss: 0.5 });
    m.part(mirror(ball([0.104, 1.688, 0.062], 0.04)), { lo: [-0.16, 1.63, 0.01], hi: [0.16, 1.74, 0.12], h: 0.0056, keep: 0.5, gloss: 0.9, bones: ['head'], paint: (x, y, z) => (hypot(abs(x) - 0.098, y - 1.69) < 0.0185 && z > 0.06 ? hex('#1d120f') : hex('#fff8ea')) });
  },
  extra: (m, { chest, H, tilt, J }) => {
    const coat = hex('#6fae3a'), P = (x, y, z) => (y < 0.565 ? hex('#a8d65c') : blend(coat, hex('#4f8a2a'), 0.3 * noise(x * 9, y * 9, z * 9))); hang(m, { y1: 0.87, y0: 0.54, r1: 0.138, r0: 0.236, deep: 0.88, pleats: 6, fold: 0.007, paint: P, thick: 0.008 });
    buttons(m, grow(chest, 0.004), [[0, 0.88], [0, 0.97], [0, 1.06]], '#f0b52e', 0.0165);
    m.part(mirror(su(0.01, limb([J.ankle[0], 0.28, 0.0], [J.ankle[0], 0.09, -0.01], 0.072, 0.063), ring([J.ankle[0], 0.285, 0], 0.07, 0.072, 0.011))), { lo: [-0.24, 0.05, -0.12], hi: [0.24, 0.32, 0.12], h: 0.0076, keep: 0.42, bones: ['shinL', 'shinR'], gloss: 0.6, paint: '#f0b52e' });
    // A paper pinwheel that turns in the wind.
    const at = grip(H, tilt), { local, lo, hi } = heldTool(m, at, 0.4); m.part(local(limb([at[0], at[1] - 0.09, at[2]], [at[0], at[1] + 0.4, at[2]], 0.0085)), { lo, hi, h: 0.0058, keep: 0.45, bones: ['tool'], gloss: 0.2, paint: '#f3e6cc' });
    const L = PI / 2 - 0.3, q = [at[0], at[1] + 0.39 * cos(L) - 0.026, at[2] + 0.39 * sin(L)]; m.bone('spin', 'tool', q, q); const box3 = { lo: [q[0] - 0.19, q[1] - 0.06, q[2] - 0.19], hi: [q[0] + 0.19, q[1] + 0.04, q[2] + 0.19] };
    ['#e2503f', '#f0b52e', '#3f8fc4', '#fff3df'].forEach((colour, i) => { const a = (i * PI) / 2, c = cos(a), s = sin(a), f = (x, y, z) => { const u = (x - q[0]) * c + (z - q[2]) * s, v = -(x - q[0]) * s + (z - q[2]) * c; return max(abs(y - q[1] + 0.028 * smooth(0, 0.1, v) - 0.004) - 0.0035, -v, v - 0.02 - u * 0.75, u - 0.165 + v * 0.35, -u) - 0.0015; }; m.part(f, { ...box3, h: 0.0052, keep: 0.45, bones: ['spin'], gloss: 0.15, paint: colour, ao: 0.4 }); });
    m.part(ball([q[0], q[1] - 0.008, q[2]], 0.017), { ...box3, h: 0.0052, keep: 0.5, bones: ['spin'], gloss: 0.8, paint: '#e6b84a' });
  },
}, wear);

/* 5. The courier: beats the bus up every hill */
export const courier = (wear) => person({
  skin: '#f3c4a2', eyes: '#3f8f7a', hair: '#c4511f', shine: '#ffb066', wide: 0.95, legs: 0.98, kind: 0.003, arch: 0.013, freckles: true, lashes: true, open: 'LR',
  face: { jaw: 0.92, cheek: 0.98, chin: 0.006, nose: 0.85, eye: 1.03, mouth: 1.08, smile: 1.15, lopsided: 0.17 }, top: (x, y, z) => (y > 1.075 - 0.25 * max(0, abs(x) - 0.16) ? hex('#f2803a') : abs(y - 1.066 + 0.25 * max(0, abs(x) - 0.16)) < 0.0105 ? hex('#fff3df') : hex('#2b4a63')), trim: '#1f3a50', sleeve: 1.86, bottom: '#2c2f3a', shorts: 0.42, boots: '#f0ece4', sole: '#f2803a', laces: '#f2803a',
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.04, ell([0, 1.39, 0.16], [0.142, 0.155, 0.13]), ell([0, 1.24, 0.03], [0.3, 0.16, 0.2]), ell([0, 1.2, -0.1], [0.3, 0.14, 0.3])), l = [[[0.05, 1.575, 0.12, 0.024], [0.115, 1.535, 0.125, 0.021], [0.148, 1.47, 0.09, 0.009]], [[-0.02, 1.575, 0.13, 0.024], [-0.1, 1.54, 0.13, 0.02], [-0.145, 1.46, 0.09, 0.009]]];
    m.part(su(0.01, cap(head, line, 0.016), locks(l, 0.006)), { lo: [-0.2, 1.31, -0.21], hi: [0.2, 1.62, 0.19], h: 0.0068, keep: 0.48, paint: P, bones: ['head'], gloss: 0.42 });
    const tail = [[0, 1.45, -0.175, 0.03], [0.004, 1.46, -0.235, 0.046], [0.01, 1.39, -0.285, 0.052], [0.0, 1.29, -0.3, 0.046], [-0.012, 1.2, -0.285, 0.03], [0.004, 1.13, -0.29, 0.008]]; m.part(bump(su(0.014, strand(tail, 0.03), strand(tail.map(([x, y, z, r]) => [x + 0.022, y - 0.01, z - 0.012, r * 0.62]), 0.03)), (x, y) => 0.003 * sin(x * 230 + y * 30)), { lo: [-0.1, 1.09, -0.37], hi: [0.1, 1.53, -0.13], h: 0.0066, keep: 0.48, paint: P, bones: ['hair'], gloss: 0.42 });
    const dome = both(0.018, su(0.03, grow(head, 0.043), ell([0, 1.6, -0.05], [0.165, 0.085, 0.2])), plane([0, 1.545, 0.05], [0, -1, 0.16])), vents = [-0.082, 0, 0.082].map((x) => su(0.01, ell([x, 1.69, 0.06], [0.017, 0.06, 0.075]), ell([x, 1.69, -0.1], [0.017, 0.06, 0.07])));
    m.part(cut(0.01, dome, ...vents), { lo: [-0.24, 1.49, -0.29], hi: [0.24, 1.74, 0.26], h: 0.0076, keep: 0.48, bones: ['head'], gloss: 0.7, paint: (x, y, z) => { const v = min(...vents.map((f) => f(x, y, z))); return v < 0.006 ? hex('#1c2b38') : abs(abs(x) - 0.041) < 0.011 ? hex('#fff3df') : blend(hex('#2f9aa0'), hex('#1f6d78'), smooth(1.63, 1.54, y)); } });
    m.part(mirror(strand([[0.163, 1.53, 0.045, 0.0062], [0.146, 1.42, 0.05, 0.0062], [0.1, 1.33, 0.055, 0.0062], [0, 1.284, 0.07, 0.0062]], 0.004)), { lo: [-0.19, 1.26, 0.01], hi: [0.19, 1.55, 0.1], h: 0.0046, keep: 0.5, bones: ['head'], gloss: 0.1, paint: '#1c2b38', ao: 0.4 });
  }, hairPivot: [0, 1.46, -0.17], hairTip: [0, 1.2, -0.29],
  extra: (m, { chest, J }) => {
    const c = [-0.02, 0.93, -0.215]; m.part(turned(su(0.012, box(c, [0.16, 0.112, 0.062], 0.035), box([c[0], c[1] + 0.03, c[2] - 0.055], [0.163, 0.088, 0.018], 0.016)), c, [0, 0, 0.2]), { lo: [-0.25, 0.75, -0.34], hi: [0.21, 1.1, -0.11], h: 0.0078, keep: 0.45, bones: ['pack'], gloss: 0.15, paint: (x, y, z) => { const b = y - 0.93 - (x - c[0]) * 0.2; return z < c[2] - 0.05 ? (abs(b + 0.03) < 0.012 ? hex('#fff3df') : hex('#e2b23a')) : hex('#a87a1e'); } });
    m.part(both(0.005, shell(grow(chest, 0.012), 0.006), (x, y, z) => abs((y - 1.0) - x * 1.15) / 1.52 - 0.02), { lo: [-0.25, 0.75, -0.19], hi: [0.25, 1.26, 0.2], h: 0.0062, keep: 0.45, bones: ['chest', 'spine'], gloss: 0.12, paint: '#a87a1e' });
    m.part(mirror(bump(limb([J.ankle[0], 0.25, 0.0], [J.ankle[0], 0.13, -0.008], 0.0485, 0.047), (x, y) => 0.0016 * sin(y * 420))), { lo: [-0.18, 0.09, -0.08], hi: [0.18, 0.31, 0.08], h: 0.0066, keep: 0.45, bones: ['shinL', 'shinR'], gloss: 0.04, paint: (x, y) => hex(y > 0.255 && y < 0.275 ? '#f2803a' : '#fff3df') });
  },
}, wear);

/* 6. The bus driver: never late, always waves */
export const driver = (wear) => person({
  skin: '#a9714a', eyes: '#4a2c18', hair: '#241a1c', shine: '#77625c', wide: 1.27, belly: 0.066, legs: 1.14, kind: 0.007, browThick: 0.0125, open: 'LR', beard: true, tucked: false,
  face: { jaw: 1.18, cheek: 1.16, chin: 0.004, nose: 1.34, eye: 0.9, gap: 0.062 }, top: opened((x, y, z) => blend(hex('#2c4470'), hex('#1e2f52'), 0.4 * noise(x * 20, y * 20, z * 20)), () => hex('#e9f0f6'), 0.94), trim: '#1e2f52', sleeve: 1.88, bottom: '#3a3f4c', boots: '#2b2224', sole: '#17110f', laces: null,
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.04, ell([0, 1.42, 0.15], [0.15, 0.175, 0.12]), ell([0, 1.24, 0], [0.26, 0.15, 0.26])); m.part(cap(head, line, 0.012), { lo: [-0.21, 1.33, -0.21], hi: [0.21, 1.6, 0.19], h: 0.0085, keep: 0.4, paint: P, bones: ['head'], gloss: 0.3 });
    // A splendid moustache over a smile.
    m.part(mirror(strand([[0.004, 1.386, 0.182, 0.0185], [0.036, 1.378, 0.182, 0.0215], [0.075, 1.366, 0.154, 0.0165], [0.103, 1.376, 0.13, 0.0095], [0.114, 1.397, 0.118, 0.0035]])), { lo: [-0.14, 1.33, 0.08], hi: [0.14, 1.43, 0.23], h: 0.005, keep: 0.55, paint: P, bones: ['head', 'neck', 'chest'], crisp: 12, gloss: 0.32 });
    const c = [0, 1.585, -0.01], navy = hex('#22375f'), f = (g) => turned(g, c, [-0.09, 0, 0.07]);
    m.part(f(su(0.02, both(0.02, grow(head, 0.02), (x, y) => abs(y - 1.57) - 0.045), ell([0, 1.655, -0.015], [0.218, 0.05, 0.222]))), { lo: [-0.26, 1.48, -0.28], hi: [0.26, 1.75, 0.25], h: 0.0082, keep: 0.45, bones: ['head'], gloss: 0.14, paint: (x, y, z) => blend(navy, [0, 0, 0], 0.2 * noise(x * 40, y * 40, z * 40)) });
    m.part(f(both(0.008, grow(head, 0.0265), (x, y) => abs(y - 1.565) - 0.021)), { lo: [-0.24, 1.5, -0.25], hi: [0.24, 1.63, 0.23], h: 0.0066, keep: 0.45, bones: ['head'], gloss: 0.2, paint: '#e6b84a' });
    m.part(f((x, y, z) => { const r = hypot(x / 0.185, (z - 0.09) / 0.17); return max(abs(y - 1.545 + (z - 0.12) * 0.32 + x * x * 1.6) - 0.007, (r - 1) * 0.15, 0.09 - z) * 0.8; }), { lo: [-0.23, 1.4, 0.06], hi: [0.23, 1.6, 0.3], h: 0.0062, keep: 0.45, bones: ['head'], gloss: 0.85, paint: '#17120f' });
  },
  extra: (m, { chest }) => {
    lapels(m, chest, '#1e2f52', 0.95); collar(m, '#ffffff'); hang(m, { y1: 0.83, y0: 0.655, r1: 0.183, r0: 0.224, deep: 0.98, pleats: 4, fold: 0.003, open: 0.016, paint: '#263b63' }); buttons(m, grow(chest, 0.004), [[0.022, 0.92], [0.022, 0.84]], '#e6b84a', 0.0135);
    m.part(both(0.005, shell(grow(chest, 0.012), 0.006), (x, y, z) => max(-z, abs(x) - (y > 1.165 ? 0.017 : mix(0.029, 0.013, smooth(0.96, 1.16, y))), 0.955 - y + abs(x) * 0.7, y - 1.19)), { lo: [-0.05, 0.93, 0], hi: [0.05, 1.22, 0.28], h: 0.0052, keep: 0.5, bones: ['chest'], gloss: 0.2, crisp: 4, paint: (x, y) => hex(mod(y * 26 + x * 26, 1) < 0.26 ? '#f3cf8c' : '#a5202f') });
  },
}, wear);

const RAINBOW = ['#e0393e', '#f28a2e', '#f6cf3a', '#3fa35a', '#3568c4', '#7f3fa6'].map(hex), rainbow = (v) => RAINBOW[clamp(Math.floor(v * 6), 0, 5)];
/** Bare upper arms, for short sleeves. */
const GLYPH = { S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000' };
/** Is this point (0..1 across, 0..1 up) inside the word? */
const inWord = (word, u, v) => { const n = word.length * 6 - 1, i = Math.floor(u * n), j = Math.floor((1 - v) * 7); if (i < 0 || i >= n || j < 0 || j > 6 || i % 6 === 5) return false; return GLYPH[word[Math.floor(i / 6)]][j * 5 + (i % 6)] === '1'; };

/* 7. The robotics captain: her little robot goes everywhere with her */
export const robotics = (wear) => person({
  skin: '#d8a27a', eyes: '#5b3a1c', hair: '#2a1a16', wide: 0.96, belly: 0.014, legs: 0.85, kind: 0.006, arch: 0.013, lashes: true, open: 'LR',
  face: { jaw: 0.97, cheek: 1.06, nose: 0.92, eye: 1.02, mouth: 1.12, smile: 1.3, lopsided: 0.03 }, top: opened(() => hex('#e0a030'), (x, y) => hex(mod(y, 0.05) < 0.014 ? '#f6ead2' : '#28506e'), 0.8), trim: '#b97d1c', sleeve: 1.86, bottom: '#2f4a63', boots: '#f4efe6', sole: '#d8574a', laces: '#d8574a',
  style: (m, { head }) => {
    const wine = hex('#7c3a78'), light = hex('#b56aa6'), open = su(0.04, ell([0, 1.435, 0.17], [0.112, 0.128, 0.17]), ell([0, 1.36, 0.2], [0.075, 0.062, 0.12]));
    const fold = (x, y, z) => 0.0042 * sin((y * 0.9 + abs(x) * 0.75 - z * 0.35) * 105 + 2 * noise(x * 8, y * 8, z * 8)) * smooth(1.52, 1.36, y);
    const cloth = cut(0.014, bump(su(0.06, grow(head, 0.024), ell([0, 1.55, -0.06], [0.152, 0.13, 0.16]), ell([0, 1.27, -0.01], [0.125, 0.1, 0.125]), ell([0, 1.185, 0.004], [0.185, 0.066, 0.15])), fold), open);
    m.part(cloth, { lo: [-0.25, 1.08, -0.26], hi: [0.25, 1.72, 0.22], h: 0.0076, keep: 0.5, crisp: 4, bones: ['head', 'neck', 'chest'], gloss: 0.1, paint: (x, y, z) => blend(wine, light, 0.28 * smooth(-0.001, 0.004, -fold(x, y, z)) + 0.2 * smooth(1.5, 1.7, y)) });
    m.part(strand([[-0.12, 1.31, 0.1, 0.03], [-0.03, 1.24, 0.148, 0.036], [0.07, 1.2, 0.148, 0.034], [0.15, 1.2, 0.08, 0.026]], 0.03), { lo: [-0.2, 1.12, 0], hi: [0.22, 1.37, 0.22], h: 0.007, keep: 0.45, bones: ['chest', 'neck'], gloss: 0.1, paint: '#8b4486' });
    m.part(both(0.008, grow(head, 0.0135), cut(0.01, su(0.04, ell([0, 1.45, 0.17], [0.122, 0.142, 0.17])), ell([0, 1.42, 0.19], [0.112, 0.128, 0.2]))), { lo: [-0.16, 1.5, 0.05], hi: [0.16, 1.62, 0.2], h: 0.0056, keep: 0.45, bones: ['head'], gloss: 0.1, paint: '#3a1f42' });
    glasses(m, { r: 0.043, colour: '#241c2c' });
  },
  extra: (m, { chest }) => {
    lapels(m, chest, '#b97d1c', 0.82); hang(m, { y1: 0.83, y0: 0.5, r1: 0.142, r0: 0.21, deep: 0.88, pleats: 7, fold: 0.006, open: 0.05, paint: '#e0a030', bones: ['hips', 'thighL', 'thighR', 'skirt'] }); hang(m, { y1: 0.8, y0: 0.17, r1: 0.132, r0: 0.215, deep: 0.92, pleats: 10, fold: 0.011, paint: '#2f4a63', bones: ['hips', 'thighL', 'thighR', 'shinL', 'shinR'] });
    // The robot: big round eyes, rubber tracks, one arm for waving.
    const c = [0, 1.0, 0.345]; m.bone('bot', 'spine', c, [c[0], c[1] + 0.1, c[2]]).bone('botarm', 'bot', [c[0] + 0.07, c[1] + 0.005, c[2]], [c[0] + 0.13, c[1] + 0.01, c[2]]); const lo = [-0.18, 0.86, 0.22], hi = [0.2, 1.26, 0.48], P = (f, paint, gloss, bones = ['bot'], h = 0.0056) => m.part(f, { lo, hi, h, keep: 0.5, bones, gloss, paint });
    P(su(0.006, box([0, 1.0, 0.345], [0.066, 0.046, 0.05], 0.014), box([0, 1.098, 0.35], [0.084, 0.05, 0.053], 0.026)), (x, y) => (y > 1.046 ? hex('#f3ead8') : hex('#3aa6a0')), 0.6);
    P(su(0.004, mirror(box([0.076, 0.945, 0.345], [0.019, 0.03, 0.072], 0.028))), (x, y, z) => (mod(z * 60, 1) < 0.35 ? hex('#454550') : hex('#24242c')), 0.2);
    P(mirror(ball([0.038, 1.1, 0.4], 0.027)), (x, y, z) => { const d = hypot(abs(x) - 0.038, y - 1.1); return d > 0.022 ? hex('#454550') : hypot(abs(x) - 0.038 - 0.006, y - 1.108) < 0.006 ? [1, 1, 1] : d < 0.012 ? hex('#14202c') : hex('#7fe3f0'); }, 0.95, ['bot'], 0.0046);
    P(limb([0, 1.145, 0.345], [0.008, 1.19, 0.345], 0.0055), '#454550', 0.4); P(ball([0.009, 1.2, 0.345], 0.0145), '#e0483c', 0.8);
    P(su(0.004, limb([0.07, 1.005, 0.345], [0.115, 1.02, 0.35], 0.0115), limb([0.115, 1.02, 0.35], [0.142, 1.058, 0.35], 0.0095), limb([0.142, 1.058, 0.35], [0.134, 1.085, 0.35], 0.007), limb([0.142, 1.058, 0.35], [0.161, 1.078, 0.35], 0.007)), '#e0a030', 0.5, ['botarm']); P(limb([-0.07, 1.005, 0.345], [-0.105, 0.972, 0.37], 0.0115, 0.009), '#e0a030', 0.5);
  },
}, wear);

/* 8. The first-year: headphones on, class in four minutes */
export const hoodBack = (m, colour, tint) => m.part(cut(0.012, su(0.03, ell([0, 1.175, -0.1], [0.15, 0.088, 0.09]), turned(ring([0, 1.205, -0.012], 0.105, 0.105, 0.034, 0.03), [0, 1.2, 0], [0.25, 0, 0])), ell([0, 1.25, -0.08], [0.085, 0.075, 0.065])), { lo: [-0.2, 1.06, -0.24], hi: [0.2, 1.3, 0.16], h: 0.0076, keep: 0.45, bones: ['chest', 'neck'], gloss: 0.05, paint: colour, tint });
export const freshman = (wear) => person({
  skin: '#9a623c', eyes: '#3a2112', hair: '#1c1416', shine: '#6d5a6c', wide: 0.9, legs: 1.02, kind: 0.009, browThick: 0.0112, open: 'L',
  face: { jaw: 0.86, cheek: 0.9, chin: 0.016, nose: 1.14, noseLong: 0.006, eye: 0.98, mouth: 0.95, smile: 0.95, lopsided: 0.14 }, top: '#3f7f58', tint: true, trim: '#2f6345', sleeve: 1.9, bottom: '#8e8a86', boots: '#e9e4dc', sole: '#ffffff', laces: '#3f7f58',
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.04, ell([0, 1.395, 0.16], [0.138, 0.155, 0.13]), ell([0, 1.24, 0.03], [0.3, 0.17, 0.22])), l = [];
    for (let i = 0; i < 24; i++) { const a = i * 2.39996, r = 0.13 * Math.sqrt((i + 0.5) / 24), x = cos(a) * r, z = sin(a) * r * 1.05 - 0.01, y = 1.625 - r * r * 3.2; l.push([[x * 0.75, y - 0.012, z * 0.75, 0.03], [x * 1.12, y + 0.018, z * 1.1 + 0.008, 0.025], [x * 1.42 + 0.012 * sin(i * 5), y + 0.004 - r * 0.25, z * 1.36 + 0.02, 0.006]]); }
    for (let i = -2; i <= 2; i++) l.push([[i * 0.04, 1.6, 0.11, 0.027], [i * 0.048 + 0.012, 1.572, 0.154, 0.021], [i * 0.05 + 0.034, 1.53 + abs(i) * 0.004, 0.157, 0.005]]);
    m.part(su(0.01, cap(head, line, 0.018), locks(l, 0.005)), { lo: [-0.23, 1.33, -0.24], hi: [0.23, 1.7, 0.22], h: 0.0066, keep: 0.5, paint: P, bones: ['head'], gloss: 0.42 });
    m.part(both(0.004, turned(ring([0, 1.47, -0.005], 0.196, 0.212, 0.0115, 0.02), [0, 1.47, -0.005], [PI / 2, 0, 0]), plane([0, 1.47, 0], [0, -1, 0])), { lo: [-0.24, 1.44, -0.05], hi: [0.24, 1.72, 0.05], h: 0.0062, keep: 0.45, bones: ['head'], gloss: 0.4, paint: '#2a2c38' });
    m.part(mirror(su(0.01, ell([0.182, 1.43, -0.004], [0.024, 0.052, 0.046]), ell([0.2, 1.43, -0.004], [0.018, 0.04, 0.035]))), { lo: [-0.24, 1.35, -0.08], hi: [0.24, 1.51, 0.07], h: 0.0058, keep: 0.5, bones: ['head'], gloss: 0.45, paint: (x, y, z) => (abs(x) > 0.205 ? hex('#f2803a') : hex('#2a2c38')) });
  },
  extra: (m, { chest, H, tilt }) => {
    hoodBack(m, '#3a7551', '#3f7f58'); m.part(mirror(strand([[0.03, 1.165, 0.115, 0.0055], [0.034, 1.09, 0.142, 0.0055], [0.03, 1.04, 0.146, 0.0075]])), { lo: [-0.06, 1.0, 0.06], hi: [0.06, 1.2, 0.18], h: 0.0044, keep: 0.5, bones: ['chest'], gloss: 0.1, paint: '#f6ead2' });
    m.part(both(0.012, shell(grow(chest, 0.01), 0.009), (x, y, z) => max(-z, abs(x) - 0.105 + 0.045 * smooth(0.82, 0.92, y), abs(y - 0.845) - 0.055)), { lo: [-0.15, 0.77, 0], hi: [0.15, 0.93, 0.2], h: 0.0072, keep: 0.42, bones: ['spine', 'hips'], gloss: 0.05, paint: '#377050', tint: '#3f7f58' });
    const c = [0, 0.99, -0.2], pack = su(0.03, box(c, [0.142, 0.18, 0.068], 0.055), box([0, 0.92, -0.265], [0.108, 0.09, 0.032], 0.028)); m.part(pack, { lo: [-0.18, 0.78, -0.34], hi: [0.18, 1.2, -0.1], h: 0.0085, keep: 0.42, bones: ['pack'], gloss: 0.1, paint: (x, y, z) => (abs(y - 1.03) < 0.006 && z < -0.2 ? hex('#f6ead2') : y < 0.86 ? hex('#6e4526') : hex('#d8574a')) });
    m.part(mirror(strand([[0.095, 1.15, -0.13, 0.017], [0.108, 1.2, -0.02, 0.017], [0.106, 1.14, 0.105, 0.0165], [0.125, 1.02, 0.116, 0.015], [0.145, 0.92, 0.04, 0.013], [0.12, 0.87, -0.12, 0.012]], 0.02)), { lo: [-0.19, 0.83, -0.17], hi: [0.19, 1.25, 0.15], h: 0.0066, keep: 0.45, bones: ['chest', 'spine'], gloss: 0.1, paint: '#a93d33' });
    const f = (g) => (x, y, z) => turned(g, H, [0, 0, tilt])(-x, y, z), p = [H[0] - 0.026, H[1] + 0.0, H[2] + 0.045]; m.part(f(box(p, [0.006, 0.062, 0.034], 0.005)), { lo: [-0.6, 0.6, -0.05], hi: [-0.3, 0.86, 0.18], h: 0.005, keep: 0.5, bones: ['handR'], gloss: 0.8, paint: '#22252f' });
  },
}, wear);

/* 9. The artist: paints the town, in a jacket they made themselves */
export const artist = (wear) => person({
  skin: '#efc0a0', eyes: '#6a5a9a', hair: '#1f9c9a', shine: '#a8fff0', brows: '#3a2a2a', wide: 0.94, legs: 1.2, kind: 0.002, arch: 0.01, browThick: 0.0092, lashes: true, open: 'R',
  face: { jaw: 0.93, cheek: 0.98, chin: 0.005, nose: 0.94, eye: 1.04, gap: 0.062, mouth: 0.96, smile: 1.05, lopsided: 0.16 }, top: opened((x, y, z) => blend(hex('#5b86b8'), hex('#a9c8e4'), 0.45 * noise(x * 18, y * 18, z * 18)), (x, y) => hex(mod(y, 0.044) < 0.022 ? '#f6ead2' : '#2a2c38'), 0.84), trim: '#7fa6cf', sleeve: 1.7, bottom: '#5a2f4f', boots: '#2a2126', sole: '#f2c14a', laces: '#f2c14a',
  style: (m, { head, o }) => {
    const P = hairPaint(o), dark = hex('#3a2a2a'), line = su(0.04, ell([0, 1.4, 0.16], [0.146, 0.158, 0.13]), ell([0, 1.24, 0.02], [0.3, 0.19, 0.26]));
    m.part(cap(head, line, 0.006), { lo: [-0.19, 1.36, -0.2], hi: [0.19, 1.65, 0.18], h: 0.0076, keep: 0.42, paint: (x, y, z) => blend(dark, hex('#6b5550'), 0.5 * noise(x * 90, y * 90, z * 90)), bones: ['head'], gloss: 0.15 });
    // Long on top, swept across and falling past one eye; shaved close on the other side.
    const l = [], drop = [0.0, 0.03, -0.012, 0.024, -0.02, 0.015, -0.01, 0.02]; // Eight loose locks, each ending in its own point.
    for (let i = 0; i < 8; i++) { const u = i / 7, z = 0.128 - u * 0.27, f = smooth(0.3, 0, u), d = drop[i], r = 0.024 + 0.005 * ((i * 3) % 2); l.push([[-0.088, 1.572 - 0.03 * u, z, 0.011], [-0.045, 1.625 - 0.02 * u + d * 0.4, z + 0.012, r * 0.95], [0.028, 1.646 - 0.03 * u + d * 0.5 - 0.02 * f, z + 0.03 * f + 0.008, r * 1.1], [0.1, 1.59 - 0.02 * u + d * 0.4 - 0.025 * f, z * 0.98 + 0.035 * f + 0.014, r], [0.148 + d * 0.3, 1.508 + d - 0.01 * f, z * 0.93 + 0.022, r * 0.72], [0.158 + d * 0.5, 1.43 + d * 1.6 - 0.02 * f, z * 0.86 + 0.034, 0.0035]]); }
    l.push([[0.0, 1.61, 0.12, 0.014], [0.04, 1.59, 0.165, 0.021], [0.085, 1.535, 0.168, 0.015], [0.105, 1.478, 0.158, 0.003]], [[-0.05, 1.6, 0.11, 0.013], [-0.02, 1.603, 0.156, 0.019], [0.022, 1.563, 0.178, 0.013], [0.046, 1.52, 0.176, 0.003]]);
    m.part(su(0.003, both(0.014, grow(head, 0.0145), plane([-0.03, 1.56, 0], [-1, -0.75, 0.12])), locks(l, 0.0025)), { lo: [-0.15, 1.34, -0.21], hi: [0.23, 1.71, 0.22], h: 0.0052, keep: 0.55, paint: (x, y, z, n) => blend(P(x, y, z, n), hex('#7a5ad0'), 0.8 * smooth(1.5, 1.42, y)), bones: ['head'], gloss: 0.42 });
    m.part(su(0.002, ball([-0.176, 1.39, 0.0], 0.0085), ball([-0.18, 1.408, -0.012], 0.006), turned(ring([0.176, 1.375, 0.0], 0.014, 0.014, 0.0035), [0.176, 1.375, 0], [0, 0, PI / 2])), { lo: [-0.2, 1.34, -0.04], hi: [0.2, 1.43, 0.04], h: 0.0042, keep: 0.55, bones: ['head'], gloss: 0.95, paint: '#e6b84a' });
  },
  extra: (m, { chest, J }) => {
    lapels(m, chest, '#7fa6cf', 0.8); collar(m, '#5b86b8', -0.1); hang(m, { y1: 0.79, y0: 0.7, r1: 0.141, r0: 0.162, deep: 0.82, pleats: 3, fold: 0.002, open: 0.04, paint: '#4f78a8' });
    const front = grow(chest, 0.018), dot = (at, r, paint) => m.decal(front, { at, edge: () => r, rings: 8, sides: 32, bulge: 0.005, gloss: 0.75, bones: ['chest'], paint }); // Badges, and a rainbow patch across the back.
    dot([0.118, 1.09], 0.0185, (r, a, x, y) => (r > 0.88 ? hex('#fff6ea') : rainbow(1 - (y - 1.0715) / 0.037))); dot([0.126, 1.042], 0.0135, (r, a) => (r < 0.45 ? hex('#f6cf3a') : hex('#fff6ea'))); dot([-0.12, 1.08], 0.016, (r, a, x, y) => (y > 1.078 ? hex(hypot(mod(x * 90, 1) - 0.5, mod(y * 90, 1) - 0.5) < 0.25 ? '#ffffff' : '#d8574a') : hex('#f6ead2')));
    m.part(both(0.004, shell(grow(chest, 0.016), 0.0055), (x, y, z) => max(z, abs(x) - 0.092, abs(y - 1.02) - 0.075)), { lo: [-0.12, 0.92, -0.22], hi: [0.12, 1.12, 0], h: 0.0056, keep: 0.5, crisp: 4, bones: ['chest'], gloss: 0.08, paint: (x, y) => (abs(x) > 0.084 || abs(y - 1.02) > 0.067 ? hex('#fff6ea') : rainbow((1.087 - y) / 0.134)) });
    // A canvas bag of paints and brushes on one shoulder.
    const c = [0.215, 0.72, -0.075]; m.bone('bag', 'hips', [0.2, 0.95, -0.04], c); const lo = [0.08, 0.52, -0.22], hi = [0.36, 1.22, 0.16];
    m.part(cut(0.006, box(c, [0.046, 0.108, 0.1], 0.02), box([c[0], c[1] + 0.1, c[2]], [0.036, 0.06, 0.09], 0.01)), { lo, hi, h: 0.0066, keep: 0.45, bones: ['bag'], gloss: 0.05, paint: (x, y, z) => (x > c[0] + 0.035 && hypot(y - c[1] + 0.01, z - c[2]) < 0.05 ? hex(hypot(y - c[1] + 0.01, z - c[2]) < 0.026 ? '#f2c14a' : '#1f9c9a') : hex('#eadcc0')) });
    m.part(strand([[0.2, 0.82, -0.14, 0.0125], [0.155, 1.0, -0.13, 0.0125], [0.132, 1.17, -0.075, 0.0125], [0.14, 1.215, -0.005, 0.0125], [0.15, 1.12, 0.1, 0.0125], [0.18, 0.95, 0.075, 0.0125], [0.21, 0.82, -0.01, 0.0125]], 0.02), { lo, hi, h: 0.0062, keep: 0.45, bones: ['chest', 'spine', 'bag'], gloss: 0.05, paint: '#d9c6a0' });
    [['#d8574a', -0.05, 0.03], ['#f2c14a', -0.015, 0.075], ['#3568c4', 0.03, 0.05]].forEach(([k, dz, up]) => { const z = c[2] + dz; m.part(su(0.003, limb([c[0], c[1] + 0.02, z], [c[0] + dz * 0.3, c[1] + 0.14 + up, z], 0.0065), ell([c[0] + dz * 0.35, c[1] + 0.162 + up, z], [0.009, 0.022, 0.009])), { lo, hi, h: 0.0048, keep: 0.5, bones: ['bag'], gloss: 0.3, paint: (x, y) => (y > c[1] + 0.143 + up ? hex(k) : hex('#c48a4b')) }); });
  },
}, wear);

/* 10. The mechanic: can hear what's wrong from across the street */
export const mechanic = (wear) => person({
  skin: '#c98d62', eyes: '#4a3016', hair: '#2a1a18', shine: '#8a5a40', wide: 1.12, belly: 0.03, legs: 1.14, kind: 0.003, browThick: 0.0105, open: 'L',
  face: { jaw: 1.08, cheek: 1.08, nose: 1.06, eye: 0.95, mouth: 1.12, smile: 1.1, lopsided: 0.2 }, top: '#f3ead6', trim: '#eadfc6', sleeve: 0.62, tucked: true, bottom: '#3d5a78', seams: '#e8c070', boots: '#5a3a28', sole: '#2b2224', laces: '#c98d2b',
  style: (m, { head, o, face }) => {
    const P = hairPaint(o), line = su(0.04, ell([0, 1.4, 0.16], [0.148, 0.155, 0.13]), ell([0, 1.24, 0.02], [0.3, 0.155, 0.22])); m.part(cap(head, line, 0.0165), { lo: [-0.2, 1.33, -0.21], hi: [0.2, 1.6, 0.17], h: 0.0072, keep: 0.45, paint: P, bones: ['head'], gloss: 0.4 });
    m.part(locks([[[-0.03, 1.59, 0.13, 0.026], [0.03, 1.575, 0.165, 0.023], [0.075, 1.53, 0.155, 0.006]], [[0.0, 1.6, 0.12, 0.025], [0.075, 1.58, 0.14, 0.021], [0.118, 1.52, 0.132, 0.006]]], 0.006), { lo: [-0.07, 1.48, 0.07], hi: [0.15, 1.64, 0.2], h: 0.0058, keep: 0.5, paint: P, bones: ['head'], gloss: 0.42 });
    const red = hex('#c2352f'), P2 = (x, y, z) => { const a = atan2(x, z) * 8, b = y * 26, i = Math.floor(b); return hypot(mod(a + (i % 2) / 2, 1) - 0.5, mod(b, 1) - 0.5) < 0.2 ? hex('#fff1d8') : red; };
    m.part(su(0.012, bump(both(0.012, grow(head, 0.028), (x, y, z) => 1.545 + z * 0.3 - y), folds(24, 0.008)), ell([0.03, 1.662, 0.095], [0.032, 0.022, 0.024]), limb([0.03, 1.665, 0.1], [0.085, 1.72, 0.1], 0.013, 0.021), limb([0.03, 1.665, 0.1], [-0.025, 1.722, 0.105], 0.013, 0.021)), { lo: [-0.22, 1.46, -0.23], hi: [0.22, 1.76, 0.2], h: 0.0068, keep: 0.5, paint: P2, bones: ['head'], gloss: 0.06 });
    m.decal(face, { at: [0.098, 1.372], edge: (a) => [cos(a) * (0.019 + 0.005 * sin(a * 3)), sin(a) * (0.0085 + 0.003 * cos(a * 5))], rings: 5, sides: 28, lift: 0.0012, gloss: 0.15, bones: ['head'], paint: () => hex('#5b4238') });
  },
  extra: (m, { J, s, belly, H, tilt }) => {
 // Overalls worn to the waist, sleeves tied in front.
    const blue = hex('#3d5a78'), P = (x, y, z) => blend(blue, hex('#6d8dae'), 0.4 * noise(x * 20, y * 20, z * 20)); m.part(bump(ring([0, 0.808, 0.012], 0.158 * mix(1, s, 0.7) + 0.012, 0.13 + belly * 0.8, 0.031, 0.036), folds(34, 0.016)), { lo: [-0.25, 0.74, -0.22], hi: [0.25, 0.88, 0.24], h: 0.0072, keep: 0.45, bones: ['hips'], gloss: 0.06, paint: P });
    const z = 0.168 + belly * 0.8; m.part(bump(su(0.014, ell([0, 0.802, z], [0.042, 0.034, 0.03]), strand([[0.01, 0.79, z, 0.027], [0.055, 0.7, z + 0.012, 0.034], [0.07, 0.585, z + 0.006, 0.036]]), strand([[-0.01, 0.79, z, 0.027], [-0.04, 0.71, z + 0.018, 0.034], [-0.07, 0.62, z + 0.016, 0.035]])), folds(34, 0.012)), { lo: [-0.13, 0.52, 0.08], hi: [0.13, 0.86, 0.27], h: 0.0064, keep: 0.45, bones: ['hips', 'skirt'], gloss: 0.06, paint: P });
    const at = grip(H, tilt), { local, lo, hi } = heldTool(m, at, 0.3), top = [at[0], at[1] + 0.24, at[2]], end = [at[0], at[1] - 0.15, at[2]]; m.part(local(su(0.008, cut(0.004, su(0.012, limb([at[0], at[1] - 0.13, at[2]], [at[0], at[1] + 0.2, at[2]], 0.0125, 0.0135), ell(top, [0.018, 0.045, 0.045])), box([top[0], top[1] + 0.035, top[2] + 0.006], [0.04, 0.042, 0.017], 0.004)), turned(ring(end, 0.025, 0.025, 0.0125), end, [0, 0, PI / 2]))), { lo, hi, h: 0.0056, keep: 0.45, bones: ['tool'], gloss: 0.95, paint: '#b9c4ce' });
  },
}, wear);

/* 11. The road crew: rain, snow or harvest */
export const road = (wear) => person({
  skin: '#d79a72', eyes: '#4f6f8a', hair: '#5a3a26', shine: '#c98d5a', wide: 1.22, belly: 0.022, legs: 1.16, kind: 0.002, browThick: 0.0115, gloves: '#d2a35c', beard: 'open',
  face: { jaw: 1.14, cheek: 1.0, chin: 0.012, nose: 1.22, eye: 0.88, mouth: 1.08, smile: 1.1, lopsided: 0.08 }, top: (x, y, z) => blend(hex('#3c4a5e'), hex('#25303f'), 0.5 * noise(x * 16, y * 16, z * 16)), trim: '#2c3848', sleeve: 1.72, bottom: '#8a6a42', seams: '#5f4526', boots: '#c98d3f', sole: '#2b2224', laces: '#5f3a20',
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.4, 0.16], [0.148, 0.155, 0.125]), ell([0, 1.24, 0.02], [0.3, 0.15, 0.24])); m.part(cap(head, line, 0.012), { lo: [-0.2, 1.33, -0.2], hi: [0.2, 1.56, 0.17], h: 0.008, keep: 0.4, paint: P, bones: ['head'], gloss: 0.3 });
    const jaw = cut(0.012, grow(head, 0.016), su(0.03, ell([0, 1.44, 0.14], [0.13, 0.062, 0.13]), ell([0, 1.55, -0.02], [0.3, 0.145, 0.3]), ell([0, 1.24, -0.12], [0.3, 0.3, 0.12])), ell([0, 1.3645, 0.18], [0.05, 0.0165, 0.06])); m.part(bump(jaw, (x, y, z) => 0.0026 * sin(x * 130 + y * 30) * sin(y * 90)), { lo: [-0.19, 1.24, -0.08], hi: [0.19, 1.46, 0.21], h: 0.006, keep: 0.5, paint: P, bones: ['head', 'jaw'], gloss: 0.25 });
    const c = [0, 1.55, -0.01], f = (g) => turned(g, c, [-0.06, 0, 0]), hat = su(0.02, both(0.012, ell(c, [0.196, 0.185, 0.212]), plane(c, [0, -1, 0])), both(0.008, su(0.02, ell(c, [0.212, 0.09, 0.228]), ell([0, 1.55, 0.085], [0.165, 0.05, 0.185])), (x, y) => abs(y - 1.556) - 0.0095)), ridge = su(0.012, limb([0, 1.735, -0.14], [0, 1.735, 0.12], 0.02), mirror(limb([0.062, 1.718, -0.12], [0.062, 1.718, 0.11], 0.013)));
    m.part(f(su(0.014, hat, both(0.01, ridge, grow(ell(c, [0.196, 0.185, 0.212]), 0.012)))), { lo: [-0.25, 1.48, -0.28], hi: [0.25, 1.79, 0.32], h: 0.008, keep: 0.45, bones: ['head'], gloss: 0.72, paint: (x, y, z) => (z > 0.16 && hypot(x, y - 1.635) < 0.026 ? hex('#e0693a') : hex('#f6f0e2')) });
  },
  extra: (m, { chest, J, H, tilt }) => {
    const lime = hex('#d6e63c'), silver = hex('#e8ecef'), orange = hex('#f2762e'), arm = mirror(ell([J.shoulder[0] + 0.03, J.shoulder[1] - 0.02, 0], [0.05, 0.1, 0.11]));
    m.part(cut(0.006, both(0.005, shell(grow(chest, 0.0175), 0.008), (x, y, z) => max(0.74 - y, y - 1.2, z > 0 ? 0.012 + 0.07 * smooth(0.98, 1.17, y) - abs(x) : -1)), arm), { lo: [-0.29, 0.72, -0.24], hi: [0.29, 1.25, 0.26], h: 0.0058, keep: 0.8, crisp: 4, bones: ['chest', 'spine', 'hips'], gloss: 0.3, paint: (x, y, z) => { const v = abs(abs(x) - 0.118) < 0.021 && y > 0.86, band = abs(y - 0.83) < 0.021, d = min(v ? abs(abs(x) - 0.118) : 1, band ? abs(y - 0.83) : 1); if (d < 0.012) return silver; if (d < 0.022) return orange; return lime; } });
    // The sign on a pole.
    const at = grip(H, tilt); m.bone('tool', 'handR', at, [at[0], at[1] + 0.9, at[2]]); const c = [at[0], 1.93, at[2] + 0.02], lo = [at[0] - 0.24, -0.02, at[2] - 0.08], hi = [at[0] + 0.24, 2.2, at[2] + 0.1], R = 0.2, oct = (x, y) => { const X = abs(x - c[0]), Y = abs(y - c[1]); return max(X, Y, (X + Y) * 0.7071) - R; };
    m.part(limb([at[0], 0.03, at[2]], [at[0], 2.08, at[2]], 0.0155), { lo, hi, h: 0.0068, keep: 0.35, bones: ['tool'], gloss: 0.4, paint: (x, y) => hex(y < 0.12 ? '#2b2224' : '#e9c46a') });
    m.part((x, y, z) => max(oct(x, y), abs(z - c[2]) - 0.007) - 0.002, { lo: [lo[0], 1.7, c[2] - 0.03], hi: [hi[0], 2.17, c[2] + 0.03], h: 0.0046, keep: 0.85, bones: ['tool'], gloss: 0.35, paint: (x, y, z) => { const d = oct(x, y), u = (x - c[0] + 0.145) / 0.29, v = (y - c[1] + 0.058) / 0.116; return d > -0.016 ? hex('#fff6ea') : z > c[2] && inWord('STOP', u, v) ? hex('#fff6ea') : hex('#c2272f'); } });
  },
}, wear);

/* 12. The morning walker: takes the hill every morning, whatever his knees say */
export const elder = (wear) => person({
  skin: '#e8bd94', eyes: '#3a2418', hair: '#d9d6d4', shine: '#ffffff', brows: '#c9c4c2', wide: 0.92, legs: 1.02, kind: 0.013, browThick: 0.0105, arch: 0.009, open: 'L', rosy: true,
  face: { jaw: 0.94, cheek: 0.98, chin: 0.02, nose: 1.1, noseLong: 0.007, eye: 0.86, eyeTall: 0.86, mouth: 1.05, smile: 0.85, brow: 0.005, lopsided: 0.04 }, top: opened(() => hex('#5f7f5a'), (x, y) => blend(hex('#fbf3e2'), hex('#c9d8e6'), mod(x * 45, 1) < 0.3 ? 0.8 : 0), 0.9), trim: '#4b6848', sleeve: 1.88, bottom: '#a08258', boots: '#6b3f28', sole: '#3a2418', laces: '#3a2418',
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.04, ell([0, 1.41, 0.12], [0.15, 0.17, 0.15]), ell([0, 1.24, 0.02], [0.3, 0.14, 0.24])); m.part(bump(cap(head, line, 0.015), (x, y, z) => 0.002 * sin(y * 190 + z * 90)), { lo: [-0.2, 1.34, -0.2], hi: [0.2, 1.58, 0.17], h: 0.0076, keep: 0.42, paint: P, bones: ['head'], gloss: 0.3 });
    const c = [0, 1.57, 0], f = (g) => turned(g, c, [0.02, 0, -0.03]), wool = (x, y, z) => { const a = mod(x * 24, 1) < 0.14 || mod(z * 24, 1) < 0.14; return blend(hex('#6a5a4a'), hex(a ? '#a88f6c' : '#54473b'), a ? 0.7 : 0.7 * noise(x * 70, y * 70, z * 70)); };
    m.part(f(su(0.07, both(0.02, grow(head, 0.022), (x, y, z) => 1.545 - y), ell([0, 1.612, 0.035], [0.168, 0.046, 0.2]))), { lo: [-0.24, 1.5, -0.25], hi: [0.24, 1.74, 0.27], h: 0.0078, keep: 0.5, bones: ['head'], gloss: 0.05, paint: wool });
    m.part(f((x, y, z) => { const r = hypot(x / 0.142, (z - 0.12) / 0.128); return max(abs(y - 1.578 + (z - 0.14) * 0.28 + x * x * 1.7) - 0.0085, (r - 1) * 0.12, 0.1 - z) * 0.8; }), { lo: [-0.18, 1.48, 0.08], hi: [0.18, 1.62, 0.28], h: 0.0062, keep: 0.45, bones: ['head'], gloss: 0.05, paint: wool });
  },
  extra: (m, { chest, H, tilt }) => {
    lapels(m, chest, '#4b6848', 0.86); collar(m, '#fbf3e2'); buttons(m, grow(chest, 0.005), [[0.012, 0.85], [0.012, 0.79]], '#c98d3f', 0.0115);
    m.part(su(0.006, mirror(both(0.004, ell([0.034, 1.168, 0.118], [0.034, 0.024, 0.014]), (x) => 0.004 - x)), ell([0, 1.168, 0.122], [0.0115, 0.0135, 0.013])), { lo: [-0.08, 1.13, 0.09], hi: [0.08, 1.21, 0.15], h: 0.0046, keep: 0.5, bones: ['chest'], gloss: 0.1, paint: (x, y) => (mod((x + y) * 45, 1) < 0.35 ? hex('#fff1d8') : hex('#a5343a')) });
    const at = grip(H, tilt); m.bone('tool', 'handR', at, [at[0], at[1] - 0.5, at[2]]); const top = at[1] + 0.085;
    m.part(strand([[at[0], 0.02, at[2], 0.0115], [at[0], top, at[2], 0.0135], [at[0], top + 0.035, at[2] + 0.014, 0.0145], [at[0], top + 0.045, at[2] + 0.045, 0.015], [at[0], top + 0.03, at[2] + 0.08, 0.0145], [at[0], top - 0.005, at[2] + 0.092, 0.0135]], 0.006), { lo: [at[0] - 0.05, -0.02, at[2] - 0.05], hi: [at[0] + 0.05, top + 0.1, at[2] + 0.14], h: 0.006, keep: 0.4, bones: ['tool'], gloss: 0.55, paint: (x, y, z) => (y < 0.06 ? hex('#2b2224') : blend(hex('#8a5226'), hex('#5a3014'), noise(x * 60, y * 12, z * 60))) });
  },
}, wear);

/* ---- More of the town: neighbours, students and workers ---- */

/** A ball cap, worn forwards or (`back`) backwards. */
const ballCap = (m, head, colour, { back = false, peak = colour } = {}) => {
  const c = [0, 1.55, 0], f = (g) => turned(g, c, [back ? 0.1 : -0.07, back ? PI : 0, 0]);
  m.part(f(su(0.02, both(0.012, grow(head, 0.024), (x, y, z) => 1.535 + z * 0.02 - y), ball([0, 1.652, -0.01], 0.014))), { lo: [-0.22, 1.48, -0.23], hi: [0.22, 1.7, 0.23], h: 0.0072, keep: 0.45, bones: ['head'], gloss: 0.1, paint: (x, y, z) => blend(hex(colour), [0, 0, 0], abs(x) < 0.003 || abs(z) < 0.003 ? 0.25 : 0.1 * noise(x * 40, y * 40, z * 40)) });
  m.part(f((x, y, z) => { const r = hypot(x / 0.125, (z - 0.13) / 0.16); return max(abs(y - 1.55 + (z - 0.14) * 0.16 + x * x * 2.1) - 0.0075, (r - 1) * 0.12, 0.1 - z) * 0.8; }), { lo: [-0.17, 1.42, -0.32], hi: [0.17, 1.62, 0.32], h: 0.0062, keep: 0.45, bones: ['head'], gloss: 0.12, paint: peak });
};
/** Hair to the shoulders and past them, parted in the middle or swept from one side. */
const longHair = (m, { head, o }, { to = 1.04, part = 0.0, wide = 0.15, wave = 0.004 } = {}) => {
  const P = hairPaint(o), face = su(0.045, ell([0, 1.385, 0.16], [0.128, 0.165, 0.135]), ell([0, 1.2, 0.13], [0.115, 0.17, 0.13])), low = to + 0.13;
  const fall = su(0.05, grow(head, 0.021), ell([0, 1.3, -0.075], [wide, 0.17, 0.09]), ell([0, low, -0.125], [wide * 0.92, 0.14, 0.05]));
  const comb = (x, y, z) => wave * sin(atan2(x, z + 0.02) * 26 + 3 * sin(y * 22)) * smooth(1.62, 1.5, y), split = (x, y, z) => 0.008 * smooth(0.012, 0, abs(x - part)) * smooth(-0.06, 0.02, z);
  m.part(cut(0.016, (x, y, z) => fall(x, y, z) + comb(x, y, z) + split(x, y, z), face), { lo: [-0.23, to - 0.03, -0.24], hi: [0.23, 1.68, 0.2], h: 0.0074, keep: 0.48, paint: P, bones: ['head'], gloss: 0.45 });
};
/** Short hair with a loose fringe. */
const shortHair = (m, { head, o }, { fringe = 0.03, thick = 0.017, capped = false } = {}) => {
  const P = hairPaint(o), line = su(0.045, ell([0, 1.39, 0.16], [0.142, 0.158, 0.128]), ell([0, 1.24, 0.03], [0.3, 0.165, 0.2]), ell([0, 1.2, -0.1], [0.3, 0.14, 0.3])), l = [];
  for (let i = -3; i <= 3; i++) l.push(capped ? [[i * 0.034, 1.535, 0.142 - abs(i) * 0.009, 0.013], [i * 0.04 + 0.014, 1.525 - fringe - abs(i) * 0.004, 0.158 - abs(i) * 0.011, 0.006]] : [[i * 0.028 - 0.03, 1.61, 0.08, 0.026], [i * 0.036 - 0.004, 1.59 - abs(i) * 0.004, 0.138 - abs(i) * 0.007, 0.024], [i * 0.04 + 0.022, 1.56 - fringe - abs(i) * 0.004, 0.155 - abs(i) * 0.011, 0.007]]);
  m.part(su(0.012, cap(head, line, thick), locks(l, 0.008)), { lo: [-0.21, 1.32, -0.21], hi: [0.21, 1.68, 0.21], h: 0.007, keep: 0.48, paint: P, bones: ['head'], gloss: 0.38 });
};
export const pack = (m, colour, trim) => {
  const c = [0, 0.99, -0.2]; m.part(su(0.03, box(c, [0.138, 0.175, 0.066], 0.055), box([0, 0.92, -0.262], [0.104, 0.085, 0.03], 0.028)), { lo: [-0.18, 0.78, -0.34], hi: [0.18, 1.2, -0.1], h: 0.0085, keep: 0.42, bones: ['pack'], gloss: 0.1, paint: (x, y) => (y < 0.86 ? hex(trim) : hex(colour)) });
  m.part(mirror(strand([[0.095, 1.15, -0.13, 0.017], [0.108, 1.2, -0.02, 0.017], [0.106, 1.14, 0.105, 0.0165], [0.125, 1.02, 0.116, 0.015], [0.145, 0.92, 0.04, 0.013], [0.12, 0.87, -0.12, 0.012]], 0.02)), { lo: [-0.19, 0.83, -0.17], hi: [0.19, 1.25, 0.15], h: 0.0066, keep: 0.45, bones: ['chest', 'spine'], gloss: 0.1, paint: trim });
};
export const pocket = (m, chest, colour, tint) => m.part(both(0.012, shell(grow(chest, 0.01), 0.009), (x, y, z) => max(-z, abs(x) - 0.105 + 0.045 * smooth(0.82, 0.92, y), abs(y - 0.845) - 0.055)), { lo: [-0.17, 0.77, 0], hi: [0.17, 0.93, 0.26], h: 0.0072, keep: 0.42, bones: ['spine', 'hips'], gloss: 0.05, paint: colour, tint });
/** A jumper's hem and cuffs aside, a jacket's zip and collar. */
export const zip = (m, chest, colour, low = 0.75) => m.part(both(0.003, shell(grow(chest, 0.006), 0.006), (x, y, z) => max(-z, abs(x) - 0.0075, low - y, y - 1.19)), { lo: [-0.03, low - 0.02, 0], hi: [0.03, 1.21, 0.26], h: 0.005, keep: 0.45, bones: ['chest', 'spine', 'hips'], crisp: 4, gloss: 0.5, paint: colour });

/* 13. You, at the wheel */
export const you = (wear) => person({
  skin: '#dba27a', eyes: '#5a3a22', hair: '#4a2f1e', shine: '#a87048', wide: 1.06, legs: 1.06, open: 'LR', face: { mouth: 1.1, smile: 1.1 }, top: '#a5202f', trim: '#871a26', sleeve: 0.7, bottom: '#3d5a80', boots: '#f0ece4', sole: '#ffffff', laces: '#a5202f',
  style: (m, c) => { shortHair(m, c, { fringe: 0.015, thick: 0.01, capped: true }); ballCap(m, c.head, '#2b2b33'); },
}, wear);

/* 14. The sophomore: always a coffee behind */
export const sophomore = (wear) => person({
  skin: '#f0c9a4', eyes: '#3a2418', hair: '#231a1e', shine: '#7a6474', wide: 0.9, legs: 0.86, lashes: true, arch: 0.013, browThick: 0.0075, open: 'LR', face: { jaw: 0.92, cheek: 1.04, nose: 0.8, eye: 1.02, eyeTall: 0.94, mouth: 0.95, smile: 1.05 },
  top: '#c9566a', tint: true, trim: '#a8424f', sleeve: 1.92, bottom: '#2c2d38', boots: '#f4efe6', sole: '#ffffff', laces: '#c9c4ba',
  style: (m, c) => longHair(m, c, { to: 0.98, part: 0.03 }), extra: (m, { chest }) => { hoodBack(m, '#b84c5f', '#c9566a'); pocket(m, chest, '#b64b5e', '#c9566a'); },
}, wear);

/* 15. The programmer: third draft of a thesis, second pair of glasses */
export const coder = (wear) => person({
  skin: '#f4cfb2', eyes: '#4a7a92', hair: '#8a5a34', shine: '#e0a868', wide: 0.88, legs: 0.9, kind: 0.008, open: 'LR', face: { jaw: 0.86, cheek: 0.9, chin: 0.018, nose: 1.12, noseLong: 0.007, eye: 0.98, mouth: 0.95, smile: 0.9, lopsided: 0.12 },
  top: '#3a7f8f', tint: true, trim: '#2f6875', sleeve: 0.72, bottom: '#8f7a5a', boots: '#3a3f4c', sole: '#e8e4da', laces: '#e8e4da',
  style: (m, c) => { partedStyle(m, c); glasses(m, { r: 0.042, colour: '#22252f' }); },
  extra: (m, { chest, J }) => {

    m.part(both(0.005, shell(grow(chest, 0.012), 0.006), (x, y, z) => abs((y - 1.0) + x * 1.15) / 1.52 - 0.021), { lo: [-0.25, 0.75, -0.19], hi: [0.25, 1.26, 0.2], h: 0.0062, keep: 0.45, bones: ['chest', 'spine'], gloss: 0.12, paint: '#4a3a2c' });
    const c = [0.185, 0.72, -0.06]; m.part(box(c, [0.042, 0.095, 0.125], 0.022), { lo: [0.1, 0.6, -0.22], hi: [0.26, 0.85, 0.1], h: 0.0076, keep: 0.42, bones: ['hips'], gloss: 0.12, paint: (x, y) => hex(y > 0.735 ? '#7a5a3a' : '#694c30') });
  },
}, wear);

/* 16. The nurse, home from a night shift */
export const nurse = (wear) => person({
  skin: '#7d4e36', eyes: '#33201a', hair: '#1c1518', shine: '#5c4a50', wide: 0.98, belly: 0.018, legs: 1.0, lashes: true, arch: 0.012, open: 'LR', face: { jaw: 0.96, cheek: 1.1, nose: 1.08, eye: 1.0, mouth: 1.12, smile: 1.25, lopsided: 0.02 },
  top: '#2f9a94', tint: true, trim: '#277f7a', sleeve: 0.78, tucked: true, bottom: '#2a5a6b', boots: '#f4f1ea', sole: '#d8d4ca', laces: null,
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.4, 0.16], [0.146, 0.165, 0.125]), ell([0, 1.24, 0.02], [0.3, 0.16, 0.24])); m.part(cap(head, line, 0.011), { lo: [-0.2, 1.33, -0.2], hi: [0.2, 1.66, 0.17], h: 0.0076, keep: 0.42, paint: P, bones: ['head'], gloss: 0.3 });
    const puff = bump(ell([0, 1.65, -0.09], [0.115, 0.095, 0.105]), (x, y, z) => 0.012 * (noise(x * 55, y * 55, z * 55) - 0.5)); m.part(puff, { lo: [-0.15, 1.53, -0.22], hi: [0.15, 1.78, 0.04], h: 0.0078, keep: 0.5, paint: P, bones: ['hair'], gloss: 0.15 });
    m.part(turned(ring([0, 1.583, -0.062], 0.092, 0.088, 0.013), [0, 1.583, -0.062], [-0.35, 0, 0]), { lo: [-0.13, 1.5, -0.18], hi: [0.13, 1.66, 0.06], h: 0.006, keep: 0.45, paint: '#e8a33a', bones: ['head'], gloss: 0.2 });
  },
  extra: (m, { chest, J }) => {
 hang(m, { y1: 0.79, y0: 0.66, r1: 0.156, r0: 0.176, deep: 0.86, pleats: 3, fold: 0.002, paint: '#2d938d', tint: '#2f9a94' });
    m.part(both(0.004, shell(grow(chest, 0.009), 0.006), (x, y, z) => max(-z, abs(x - 0.06) - 0.024, abs(y - 0.985) - 0.032)), { lo: [0.03, 0.94, 0], hi: [0.1, 1.03, 0.2], h: 0.005, keep: 0.5, bones: ['chest'], gloss: 0.5, paint: (x, y) => hex(y > 1.0 ? '#2a5a6b' : '#fbf7ee') });
  },
}, wear);

/* 17. The weekend dad: snacks in every pocket */
export const dad = (wear) => person({
  skin: '#e2ab86', eyes: '#4f7a5a', hair: '#6a4228', shine: '#b98350', wide: 1.16, belly: 0.034, legs: 1.1, beard: 'open', open: 'LR', browThick: 0.0112, face: { jaw: 1.06, cheek: 1.04, chin: 0.006, nose: 1.14, eye: 0.92, mouth: 1.08, smile: 1.15 },
  top: '#d8d2c4', trim: '#c4bdac', sleeve: 1.9, bottom: '#4a5a72', boots: '#7a5232', sole: '#3a2a20', laces: '#d8b070',
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.4, 0.16], [0.148, 0.155, 0.125]), ell([0, 1.24, 0.02], [0.3, 0.15, 0.24])); m.part(cap(head, line, 0.012), { lo: [-0.2, 1.33, -0.2], hi: [0.2, 1.56, 0.17], h: 0.008, keep: 0.4, paint: P, bones: ['head'], gloss: 0.3 });
    const jaw = cut(0.012, grow(head, 0.0135), su(0.03, ell([0, 1.44, 0.14], [0.13, 0.062, 0.13]), ell([0, 1.55, -0.02], [0.3, 0.145, 0.3]), ell([0, 1.24, -0.12], [0.3, 0.3, 0.12])), ell([0, 1.3645, 0.18], [0.05, 0.0165, 0.06])); m.part(jaw, { lo: [-0.19, 1.24, -0.08], hi: [0.19, 1.46, 0.21], h: 0.006, keep: 0.5, paint: P, bones: ['head', 'jaw'], gloss: 0.25 });
    const rib = (x, y, z) => 0.003 * sin(atan2(x, z) * 34); m.part(su(0.02, both(0.02, bump(grow(head, 0.027), rib), (x, y, z) => 1.53 + z * 0.1 - y), ell([0, 1.62, -0.05], [0.11, 0.06, 0.11])), { lo: [-0.23, 1.48, -0.24], hi: [0.23, 1.7, 0.22], h: 0.0076, keep: 0.45, bones: ['head'], gloss: 0.05, paint: (x, y, z) => hex(y - z * 0.1 < 1.575 ? '#2f4a3c' : '#3f6350') });
  },
  extra: (m, { chest, J }) => {
    // A quilted waistcoat.
    const arm = mirror(ell([J.shoulder[0] + 0.03, J.shoulder[1] - 0.02, 0], [0.05, 0.1, 0.11])), quilt = (x, y, z) => 0.006 * abs(sin((y - 0.72) * 46)) * -1;
    m.part(cut(0.006, both(0.008, bump(shell(grow(chest, 0.02), 0.011), quilt), (x, y, z) => max(0.72 - y, y - 1.215, z > 0 ? 0.016 + 0.05 * smooth(1.0, 1.2, y) - abs(x) : -1)), arm), { lo: [-0.3, 0.7, -0.26], hi: [0.3, 1.25, 0.29], h: 0.007, keep: 0.55, crisp: 4, bones: ['chest', 'spine', 'hips'], gloss: 0.2, tint: '#c9762f', paint: (x, y, z) => blend(hex('#c9762f'), [0.25, 0.1, 0.05], 0.4 * smooth(0.25, 0.0, abs(sin((y - 0.72) * 46)))) });
  },
}, wear);

/* 18. The wheat grower: fifty harvests, same cap */
export const grower = (wear) => person({
  skin: '#dc9c78', eyes: '#5f8aa8', hair: '#e4e0da', shine: '#ffffff', brows: '#d4cec6', wide: 1.18, belly: 0.05, legs: 1.12, kind: 0.008, browThick: 0.0118, beard: true, rosy: true, open: 'LR', face: { jaw: 1.1, cheek: 1.06, chin: 0.008, nose: 1.26, eye: 0.86, mouth: 1.05, smile: 1 },
  top: '#7d97b4', tint: true, trim: '#6a83a0', sleeve: 1.82, tucked: true, bottom: '#3f5f8c', seams: '#e2a04a', boots: '#6b4426', sole: '#2f221c', laces: '#c9a060',
  style: (m, c) => {
    const P = hairPaint(c.o), line = su(0.045, ell([0, 1.4, 0.16], [0.148, 0.155, 0.125]), ell([0, 1.24, 0.02], [0.3, 0.155, 0.24])); m.part(cap(c.head, line, 0.013), { lo: [-0.2, 1.33, -0.2], hi: [0.2, 1.58, 0.17], h: 0.008, keep: 0.4, paint: P, bones: ['head'], gloss: 0.3 });
    m.part(mirror(strand([[0.004, 1.386, 0.182, 0.018], [0.036, 1.378, 0.182, 0.021], [0.072, 1.362, 0.154, 0.016], [0.09, 1.345, 0.135, 0.006]])), { lo: [-0.14, 1.31, 0.08], hi: [0.14, 1.43, 0.23], h: 0.005, keep: 0.55, paint: P, bones: ['head', 'neck', 'chest'], crisp: 12, gloss: 0.32 }); ballCap(m, c.head, '#3f6b3a', { peak: '#e6c04a' });
  },
  extra: (m, c) => { overalls(m, c); collar(m, '#8ca5c0'); },
}, wear);

/* 19. The tai chi teacher: first in Reaney Park every morning */
export const teacher = (wear) => person({
  skin: '#efc79e', eyes: '#33221a', hair: '#b9b6ba', shine: '#ffffff', brows: '#8a8488', wide: 0.96, belly: 0.024, legs: 0.96, kind: 0.01, browThick: 0.007, rosy: true, open: 'LR', face: { jaw: 1.0, cheek: 1.16, nose: 0.84, eye: 0.88, eyeTall: 0.84, mouth: 1.0, smile: 1.0 },
  top: '#8f4a5f', tint: true, trim: '#74394b', sleeve: 1.86, tucked: true, bottom: '#3a3a48', boots: '#2b2b33', sole: '#e8e2d4', laces: null,
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.385, 0.16], [0.146, 0.16, 0.128]), ell([0, 1.24, 0.03], [0.3, 0.17, 0.22]), ell([0, 1.2, -0.1], [0.3, 0.13, 0.3])), curls = [];
    for (let i = 0; i < 46; i++) { const t = i * 2.39996, y = 1 - (i + 0.5) / 34, r = Math.sqrt(max(0, 1 - y * y)), x = cos(t) * r, z = sin(t) * r; if (z > 0.55 && y < 0.62) continue; if (y < -0.35 || (z > 0.2 && y < 0.05)) continue; curls.push(ell([x * 0.166, 1.475 + y * 0.166, -0.012 + z * 0.172], [0.036, 0.03, 0.036])); }
    m.part(su(0.014, cap(head, line, 0.02), ...curls), { lo: [-0.24, 1.32, -0.24], hi: [0.24, 1.71, 0.22], h: 0.0076, keep: 0.48, paint: P, bones: ['head'], gloss: 0.35 });
  },
  extra: (m, { chest }) => {
    hang(m, { y1: 0.82, y0: 0.64, r1: 0.15, r0: 0.18, deep: 0.88, pleats: 4, fold: 0.003, paint: '#87455a', tint: '#8f4a5f' }); m.part(turned(ring([0, 1.2, 0], 0.078, 0.076, 0.012, 0.022), [0, 1.2, 0], [0.24, 0, 0]), { lo: [-0.12, 1.14, -0.12], hi: [0.12, 1.26, 0.13], h: 0.0062, keep: 0.45, bones: ['chest', 'neck'], gloss: 0.1, paint: '#e6c04a' });
    for (const y of [1.12, 1.04, 0.96, 0.88]) m.part(both(0.004, limb([-0.034, y, 0.0], [0.034, y, 0], 0.4), both(0.003, shell(grow(chest, 0.006), 0.007), (x, v, z) => max(-z, abs(x) - 0.036, abs(v - y) - 0.007))), { lo: [-0.05, y - 0.02, 0], hi: [0.05, y + 0.02, 0.24], h: 0.0048, keep: 0.5, bones: ['chest', 'spine'], gloss: 0.4, paint: '#e6c04a' });
  },
}, wear);

/* 20. Nine, and faster than her big brother */
export const skipper = (wear) => person({
  skin: '#8a5638', eyes: '#3a2016', hair: '#1f1618', shine: '#6a5258', wide: 0.94, legs: 0.86, lashes: true, arch: 0.012, open: 'LR', face: { jaw: 0.98, cheek: 1.2, nose: 0.82, eye: 1.1, gap: 0.063, mouth: 1.12, smile: 1.45, lopsided: 0 },
  top: '#f0b63a', tint: true, trim: '#d99a26', sleeve: 0.66, bottom: '#6a4a94', boots: '#e8505a', sole: '#fff6ea', laces: '#fff6ea', tucked: true,
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.4, 0.16], [0.146, 0.162, 0.125]), ell([0, 1.24, 0.02], [0.3, 0.17, 0.24])); m.part(cut(0.006, cap(head, line, 0.012), (x, y, z) => max(abs(x) - 0.0028, z - 0.12)), { lo: [-0.2, 1.33, -0.2], hi: [0.2, 1.66, 0.17], h: 0.0076, keep: 0.42, paint: P, bones: ['head'], gloss: 0.3 });
    m.part(mirror(bump(ball([0.132, 1.632, -0.03], 0.074), (x, y, z) => 0.014 * (noise(x * 60, y * 60, z * 60) - 0.5))), { lo: [-0.23, 1.54, -0.13], hi: [0.23, 1.73, 0.07], h: 0.0076, keep: 0.5, paint: P, bones: ['head'], gloss: 0.15 });
    m.part(mirror(turned(ring([0.094, 1.582, -0.022], 0.038, 0.038, 0.012), [0.094, 1.582, -0.022], [0, 0, -0.75])), { lo: [-0.15, 1.52, -0.08], hi: [0.15, 1.64, 0.04], h: 0.0056, keep: 0.45, paint: '#e8505a', bones: ['head'], gloss: 0.4 });
  },
  extra: (m, { chest, J }) => { hang(m, { y1: 0.86, y0: 0.47, r1: 0.138, r0: 0.235, deep: 0.92, pleats: 9, fold: 0.01, paint: (x, y) => (y < 0.5 ? hex('#ffe9b8') : hex('#f0b63a')), tint: '#f0b63a' }); pack(m, '#3f8fc4', '#2f6f9c'); },
}, wear);

/* 21. Eleven: a skateboard, a scab and a plan */
export const kid = (wear) => person({
  skin: '#f0c2a0', eyes: '#4a86a0', hair: '#d9a85a', shine: '#fff0b8', brows: '#a87a3a', wide: 0.96, legs: 1.0, freckles: true, open: 'LR', face: { jaw: 0.98, cheek: 1.08, nose: 0.82, eye: 1.08, mouth: 1.12, smile: 1.3, lopsided: 0.16 },
  top: '#4a7fc0', tint: true, trim: '#3a68a2', sleeve: 1.9, bottom: '#6f6a58', shorts: 0.38, boots: '#2b2b33', sole: '#f4f1ea', laces: '#f4f1ea',
  style: (m, c) => { shortHair(m, c, { fringe: 0.03, thick: 0.01, capped: true }); ballCap(m, c.head, '#c2352f', { back: true }); },
  extra: (m, { chest, J }) => { hoodBack(m, '#4374b2', '#4a7fc0'); pocket(m, chest, '#4070ac', '#4a7fc0'); m.part(mirror(limb([J.ankle[0], 0.24, 0.0], [J.ankle[0], 0.13, -0.008], 0.0465, 0.046)), { lo: [-0.18, 0.09, -0.08], hi: [0.18, 0.3, 0.08], h: 0.0068, keep: 0.45, bones: ['shinL', 'shinR'], gloss: 0.04, paint: (x, y) => hex(y > 0.24 && y < 0.262 ? '#c2352f' : '#fff6ea') }); },
}, wear);

/* 22. The barista: knows your order before you do */
export const barista = (wear) => person({
  skin: '#94603f', eyes: '#3a2418', hair: '#241a1a', shine: '#7a5c4a', wide: 1.02, legs: 0.98, kind: 0.004, browThick: 0.0108, open: 'LR', face: { jaw: 1.0, cheek: 1.0, chin: 0.01, nose: 1.14, eye: 0.96, mouth: 1.1, smile: 1.2, lopsided: 0.12 },
  top: '#33343e', trim: '#262730', sleeve: 1.4, bottom: '#54607a', boots: '#8a5a34', sole: '#2b2224', laces: '#e9c987',
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.4, 0.16], [0.146, 0.162, 0.125]), ell([0, 1.24, 0.02], [0.3, 0.17, 0.24])), l = []; m.part(cap(head, line, 0.012), { lo: [-0.2, 1.33, -0.2], hi: [0.2, 1.66, 0.17], h: 0.0076, keep: 0.42, paint: P, bones: ['head'], gloss: 0.25 });
    for (let i = 0; i < 13; i++) { const a = (i / 13) * 2 * PI, x = cos(a), z = sin(a); l.push([[x * 0.12, 1.57, -0.02 + z * 0.12, 0.018], [x * 0.055, 1.655, -0.05 + z * 0.05, 0.018], [x * 0.05, 1.715, -0.07 + z * 0.045, 0.017], [x * 0.1, 1.735 - (i % 3) * 0.018, -0.08 + z * 0.095, 0.015], [x * 0.128, 1.69 - (i % 4) * 0.014, -0.085 + z * 0.12, 0.012]]); }
    m.part(locks(l, 0.003), { lo: [-0.18, 1.52, -0.25], hi: [0.18, 1.79, 0.13], h: 0.0066, keep: 0.5, paint: P, bones: ['hair'], gloss: 0.3 });
  },
  extra: (m, { chest, belly = 0 }) => {
    // A canvas apron.
    const c = hex('#8a5a3c'); m.part(both(0.007, shell(grow(chest, 0.0145), 0.0065), (x, y, z) => max(-z, y - 1.12, 0.74 - y, abs(x) - mix(0.075, 0.16, smooth(1.08, 0.86, y)))), { lo: [-0.22, 0.72, 0], hi: [0.22, 1.15, 0.27], h: 0.0076, keep: 0.42, bones: ['chest', 'spine', 'hips'], crisp: 4, gloss: 0.08, paint: (x, y) => (abs(y - 0.9) < 0.052 && abs(x) < 0.075 && (abs(abs(x) - 0.068) < 0.004 || abs(y - 0.942) < 0.004) ? hex('#e9c987') : c) });
    m.part(both(0.006, shell((x, y, z) => hypot(x, z / 0.86) - 0.163 - 0.03 * smooth(0.78, 0.45, y), 0.0065), (x, y, z) => max(y - 0.79, 0.42 - y, 0.03 - z)), { lo: [-0.22, 0.4, 0], hi: [0.22, 0.81, 0.2], h: 0.0078, keep: 0.42, bones: ['hips', 'thighL', 'thighR'], crisp: 2.5, cloth: true, gloss: 0.08, paint: '#8a5a3c' });
    m.part(mirror(both(0.005, shell(grow(chest, 0.014), 0.006), (x, y, z) => max(abs(x - 0.07 - 0.012 * smooth(1.1, 1.2, y)) - 0.013, z > 0 ? 1.1 - y : 0.95 - y))), { lo: [-0.13, 0.94, -0.2], hi: [0.13, 1.25, 0.2], h: 0.0062, keep: 0.42, bones: ['chest'], gloss: 0.1, paint: '#5a3a28' });
  },
}, wear);

/* 23. The doctoral student, eight thousand miles from home and glad of the snow */
export const scholar = (wear) => person({
  skin: '#b87c54', eyes: '#3a2114', hair: '#1c1416', shine: '#64505a', wide: 0.92, legs: 0.84, lashes: true, arch: 0.014, browThick: 0.0092, open: 'LR', face: { jaw: 0.92, cheek: 1.02, nose: 1.0, noseLong: 0.003, eye: 1.03, mouth: 1.02, smile: 1.15 },
  top: '#2f7f7a', tint: true, trim: '#e6b84a', edged: true, sleeve: 1.62, bottom: '#f0e2c4', boots: '#b07a3a', sole: '#5a3a20', laces: null, tucked: true,
  style: (m, { head, o }) => {
    const P = hairPaint(o), line = su(0.045, ell([0, 1.385, 0.16], [0.142, 0.17, 0.128]), ell([0, 1.24, 0.03], [0.3, 0.16, 0.2])); m.part((x, y, z) => cap(head, line, 0.0165)(x, y, z) + 0.007 * smooth(0.01, 0, abs(x)) * smooth(-0.05, 0.02, z), { lo: [-0.2, 1.31, -0.21], hi: [0.2, 1.66, 0.19], h: 0.0072, keep: 0.46, paint: P, bones: ['head'], gloss: 0.45 });
    // One thick plait over her shoulder.
    const knots = [[0.03, 1.36, -0.17], [0.075, 1.29, -0.165], [0.12, 1.225, -0.1], [0.135, 1.185, -0.02], [0.125, 1.135, 0.075], [0.115, 1.07, 0.125], [0.11, 1.0, 0.14], [0.108, 0.935, 0.14], [0.106, 0.88, 0.138]]; m.part(su(0.006, ...knots.map(([x, y, z], i) => ell([x, y, z], [0.036 - i * 0.0015, 0.043, 0.034 - i * 0.0014]))), { lo: [-0.03, 0.8, -0.24], hi: [0.2, 1.42, 0.2], h: 0.0066, keep: 0.48, paint: P, bones: ['chest', 'neck', 'head'], crisp: 3, gloss: 0.45 });
    m.part(ell([0.105, 0.842, 0.136], [0.022, 0.026, 0.022]), { lo: [0.06, 0.8, 0.09], hi: [0.15, 0.89, 0.18], h: 0.0056, keep: 0.5, paint: '#e6b84a', bones: ['chest', 'spine'], gloss: 0.4 });
  },
  extra: (m, { chest }) => {
    // A long tunic edged in gold, and a shawl.
    hang(m, { y1: 0.84, y0: 0.42, r1: 0.138, r0: 0.2, deep: 0.88, pleats: 6, fold: 0.005, paint: (x, y) => (y < 0.465 && y > 0.44 ? hex('#e6b84a') : hex('#2f7f7a')), tint: '#2f7f7a' }); zip(m, chest, '#e6b84a', 0.98);
    m.part(bump(su(0.02, turned(ring([0, 1.2, 0.004], 0.112, 0.1, 0.03, 0.026), [0, 1.2, 0], [0.2, 0, -0.08]), both(0.008, shell(grow(chest, 0.022), 0.01), (x, y, z) => max(z, abs(x + 0.07) - 0.045, 0.84 - y, y - 1.2))), folds(26, 0.012)), { lo: [-0.18, 0.8, -0.22], hi: [0.18, 1.28, 0.16], h: 0.007, keep: 0.45, bones: ['chest', 'spine'], gloss: 0.1, paint: '#d8604a' });
  },
}, wear);

/* 24. Shorts all winter, on principle */
export const shorts = (wear) => person({
  skin: '#eeb492', eyes: '#4f8a6a', hair: '#b8602a', shine: '#ffb870', wide: 1.24, belly: 0.036, legs: 1.14, beard: 'open', rosy: true, open: 'LR', browThick: 0.011, face: { jaw: 1.12, cheek: 1.12, nose: 1.1, eye: 0.93, mouth: 1.15, smile: 1.4, lopsided: 0.06 },
  top: '#8d9197', tint: true, trim: '#74787e', sleeve: 1.9, bottom: '#b9a27a', shorts: 0.4, boots: '#5a6472', sole: '#f0ece4', laces: '#f0ece4',
  style: (m, c) => {
    shortHair(m, c, { fringe: 0.02 }); const P = hairPaint(c.o), jaw = cut(0.012, grow(c.head, 0.012), su(0.03, ell([0, 1.44, 0.14], [0.13, 0.062, 0.13]), ell([0, 1.55, -0.02], [0.3, 0.145, 0.3]), ell([0, 1.24, -0.12], [0.3, 0.3, 0.12])), ell([0, 1.3645, 0.18], [0.05, 0.0165, 0.06])); m.part(jaw, { lo: [-0.19, 1.24, -0.08], hi: [0.19, 1.46, 0.21], h: 0.006, keep: 0.5, paint: P, bones: ['head', 'jaw'], gloss: 0.25 });
  },
  extra: (m, { chest }) => { hoodBack(m, '#83878d', '#8d9197'); pocket(m, chest, '#7f838a', '#8d9197'); },
}, wear);

/* 25. Jules: fixes bikes, plants tomatoes, plays bass */
export const jules = (wear) => person({
  skin: '#f2c8ac', eyes: '#5a8a9a', hair: '#e6c26a', shine: '#fff6cc', brows: '#a8803a', wide: 0.96, belly: 0.01, legs: 1.06, arch: 0.01, lashes: true, open: 'LR', face: { jaw: 0.95, cheek: 1.02, chin: 0.004, nose: 0.92, eye: 1.0, mouth: 1.06, smile: 1.2, lopsided: 0.14 },
  top: '#e8d9b8', tint: true, trim: '#d6c49e', sleeve: 0.74, tucked: true, bottom: '#3f659c', seams: '#efb157', boots: '#a83a34', sole: '#f2ead8', laces: '#f2ead8',
  style: (m, c) => { shortHair(m, c, { fringe: 0.012, thick: 0.02 }); }, extra: (m, c) => { overalls(m, c); m.decal(grow(c.chest, 0.0215), { at: [-0.05, 1.045], edge: () => 0.018, rings: 8, sides: 32, bulge: 0.005, gloss: 0.75, bones: ['chest'], paint: (r, a, x, y) => (r > 0.88 ? hex('#fff6ea') : rainbow(1 - (y - 1.027) / 0.036)) }); },
}, wear);
