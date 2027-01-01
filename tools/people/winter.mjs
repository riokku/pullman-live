// What the townspeople put on when it's cold: down coats, wool coats, knitted hats, scarves and mittens.
// Everyone keeps their own face, hair and way of dressing; these go over or in place of their summer things.
import { CAST } from './cast.mjs';
import { ball, blend, both, bump, cut, ell, grow, hex, limb, mirror, noise, plane, ring, shell, smooth, su, turned } from './clay.mjs';
import * as folk from './folk.mjs';
import { buttons, hang, hoodBack, pack, zip } from './folk.mjs';
const { sin, cos, abs, atan2, PI, max, min } = Math, mod = (v, n) => ((v % n) + n) % n;

/** The edge of a knitted hat: low at the back, clear of the brows in front. A point above it is more than 0. */
const aboveHat = (y, z) => y - 1.522 - z * 0.12;
/** Hair (or another hat) pressed flat under a knitted hat, and free below its edge (but no cap's peak or lock of hair sticks out above `loose`), and tucked into the collar. */
const pressed = (f, head, loose = 1.49) => (x, y, z) => max(f(x, y, z), min(aboveHat(y, z), head(x, y, z) - 0.014), min(y - loose, head(x, y, z) - 0.03), 1.2 - y);
const stripes = (colours, width) => (v) => hex(colours[Math.floor(mod(v, width * colours.length) / width)]);
const fur = (x, y, z) => 0.012 * (noise(x * 55, y * 55, z * 55) - 0.5);

/** A knitted hat in `colour` with a turned-up `band`: `stripe` round it, a `pom` on top, `flaps` over the ears. Hair above `loose` stays close to the head. */
const knitHat = (m, head, { colour, band = colour, stripe, pom, flaps }) => {
  const rib = (x, y, z) => 0.0032 * sin(atan2(x, z) * 34), main = hex(colour);
  const crown = both(0.02, bump(grow(head, 0.034), rib), (x, y, z) => -aboveHat(y, z));
  m.part(su(0.02, crown, ell([0, 1.625, -0.035], [0.115, 0.064, 0.118])), { lo: [-0.23, 1.47, -0.25], hi: [0.23, 1.73, 0.22], h: 0.0078, keep: 0.45, bones: ['head'], gloss: 0.05, paint: (x, y) => (stripe && abs(y - 1.598) < 0.014 ? hex(stripe) : main) });
  m.part(both(0.012, bump(grow(head, 0.046), rib), (x, y, z) => abs(aboveHat(y, z) - 0.005) - 0.029), { lo: [-0.25, 1.44, -0.26], hi: [0.25, 1.61, 0.25], h: 0.0068, keep: 0.45, bones: ['head'], gloss: 0.05, paint: band });
  if (flaps) m.part(both(0.012, grow(head, 0.036), mirror(ell([0.17, 1.455, -0.012], [0.05, 0.095, 0.062]))), { lo: [-0.24, 1.34, -0.1], hi: [0.24, 1.56, 0.08], h: 0.0068, keep: 0.45, bones: ['head'], gloss: 0.05, paint: colour });
  if (pom) {
    const tufts = [];
    for (let i = 0; i < 34; i++) { const y = 1 - (i + 0.5) / 17, a = i * 2.39996, r = Math.sqrt(1 - y * y); tufts.push(limb([0, 1.725, -0.05], [cos(a) * r * 0.058, 1.725 + y * 0.056, -0.05 + sin(a) * r * 0.058], 0.02, 0.014)); }
    m.part(su(0.006, ...tufts), { lo: [-0.09, 1.64, -0.14], hi: [0.09, 1.81, 0.04], h: 0.0066, keep: 0.45, bones: ['head'], gloss: 0.04, paint: pom });
  }
};
/** Fluffy earmuffs on a band over the hair. */
const earmuffs = (m, colour) => {
  m.part(both(0.004, turned(ring([0, 1.46, -0.01], 0.19, 0.21, 0.01, 0.016), [0, 1.46, -0.01], [PI / 2, 0, 0]), plane([0, 1.46, 0], [0, -1, 0])), { lo: [-0.24, 1.43, -0.05], hi: [0.24, 1.72, 0.04], h: 0.0062, keep: 0.45, bones: ['head'], gloss: 0.3, paint: '#4a4450' });
  m.part(mirror(bump(ell([0.188, 1.43, -0.006], [0.034, 0.056, 0.054]), fur)), { lo: [-0.25, 1.35, -0.08], hi: [0.25, 1.51, 0.07], h: 0.0062, keep: 0.5, bones: ['head'], gloss: 0.04, paint: colour });
};
/** A knitted scarf wound round twice, its ends hanging in front (or tucked in). */
const scarf = (m, chest, colours, tucked = false) => {
  const knit = (x, y, z) => 0.003 * sin((x + z) * 210) * sin(y * 210), P = stripes(colours, 0.037);
  m.part(bump(su(0.02, turned(ring([0, 1.222, 0.006], 0.108, 0.106, 0.034, 0.036), [0, 1.215, 0], [0.2, 0, 0]), turned(ring([0, 1.188, 0.014], 0.118, 0.116, 0.03, 0.028), [0, 1.185, 0], [0.28, 0, 0.12])), knit), { lo: [-0.19, 1.09, -0.18], hi: [0.19, 1.3, 0.2], h: 0.0066, keep: 0.5, bones: ['chest', 'neck'], gloss: 0.04, paint: (x, y, z) => P(atan2(x, z) * 0.1 + y * 0.12) });
  if (tucked) return;
  const tail = (x0, y0) => both(0.006, bump(shell(grow(chest, 0.014), 0.012), knit), (x, y, z) => max(-z, abs(x - x0 - (1.18 - y) * 0.1 * Math.sign(x0)) - 0.043, y0 + (mod(x * 130, 1) > 0.5 ? 0.02 : 0) - y, y - 1.19));
  m.part(su(0.004, tail(0.055, 0.86), tail(-0.05, 0.97)), { lo: [-0.19, 0.82, 0], hi: [0.19, 1.21, 0.3], h: 0.0064, keep: 0.5, bones: ['chest', 'spine'], gloss: 0.04, crisp: 4, paint: (x, y) => P(y) });
};
/** Fur round the edge of a hood that's down. */
const furHood = (m, colour, trim, tint) => {
  hoodBack(m, colour, tint);
  m.part(bump(turned(ring([0, 1.222, -0.014], 0.126, 0.13, 0.03, 0.032), [0, 1.2, 0], [0.25, 0, 0]), fur), { lo: [-0.2, 1.12, -0.22], hi: [0.2, 1.32, 0.19], h: 0.007, keep: 0.45, bones: ['chest', 'neck'], gloss: 0.03, paint: trim });
};
/** Snow boots: fleece at the top, rubber at the toe. */
const snowBoots = (m, J, colour, fleece = '#efe6d6') => {
  m.part(mirror(limb([J.ankle[0], 0.255, 0], [J.ankle[0], 0.09, -0.01], 0.081, 0.068)), { lo: [-0.26, 0.05, -0.12], hi: [0.25, 0.31, 0.12], h: 0.0078, keep: 0.42, bones: ['shinL', 'shinR'], gloss: 0.2, paint: colour });
  m.part(mirror(bump(ring([J.ankle[0], 0.272, 0], 0.074, 0.076, 0.02, 0.022), fur)), { lo: [-0.26, 0.23, -0.12], hi: [0.26, 0.32, 0.12], h: 0.007, keep: 0.45, bones: ['shinL', 'shinR'], gloss: 0.04, paint: fleece });
};

const shade = (colour, t) => `#${blend(hex(colour), [0, 0, 0], t).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;

/**
 * Dresses someone for the cold. `hat` is a knitted hat (see `knitHat`) and `muffs` are earmuffs' colour; `down` is a
 * down coat's colour, which each walker may wear in another, as long as `to` (how far up its hem is, metres); `wool` a
 * plain wool coat's; `fur` a hood's trim; `scarf` its stripes; `boots` snow boots' colour; `bag` a backpack's; `keep` leaves what they
 * usually have with them; `also` changes anything else.
 */
const wrapped = ({ hat, muffs, down, wool, to, fur: trim, scarf: knitted, tucked, mittens, boots, bag, keep, also = {} }) => (o) => {
  const colour = down ?? wool;
  return {
    ...o,
    ...(mittens ? { gloves: mittens, mittens: true, open: '' } : {}),
    ...(colour ? { top: colour, tint: true, trim: shade(colour, 0.14), edged: false, sleeve: 1.94, tucked: to !== undefined, coat: down ? 0.022 : 0.006, quilted: !!down } : {}),
    ...(boots ? { boots, laces: '#e9dcc0', legs: (o.legs ?? 1) * 0.84 } : {}),
    ...also,
    style: (m, c) => {
      const part = m.part;
      if (hat) m.part = (f, q) => (q.hi[1] > 1.2 ? part.call(m, pressed(f, c.head, hat.loose), q) : m);
      o.style?.(m, c);
      delete m.part;
      if (hat) knitHat(m, c.head, hat);
      if (muffs) earmuffs(m, muffs);
    },
    extra: (m, c) => {
      if (!colour || keep) o.extra?.(m, c);
      if (colour) {
        if (to !== undefined) hang(m, { y1: 0.83, y0: to, r1: 0.165 * (c.s * 0.5 + 0.5) + c.belly * 0.5, r0: 0.212 * (c.s * 0.5 + 0.5) + c.belly * 0.5, deep: 0.9, pleats: 4, fold: 0.003, open: 0.01, thick: down ? 0.013 : 0.009, paint: (x, y) => (down ? blend(hex(colour), [0, 0, 0], 0.5 * smooth(0.3, 0.05, abs(sin((y - 0.71) * 36)))) : hex(colour)), tint: colour });
        if (down) zip(m, c.chest, '#e8e2d6', 0.72);
        else buttons(m, grow(c.chest, 0.004), [[0.02, 0.8], [0.02, 0.9], [0.02, 1.0]], '#3a2c26', 0.0145);
        if (trim) furHood(m, shade(colour, 0.08), trim, colour);
        else if (!knitted) hoodBack(m, shade(colour, 0.08), colour);
      }
      if (knitted) scarf(m, c.chest, knitted, tucked);
      if (boots) snowBoots(m, c.J, boots);
      if (bag) pack(m, bag, shade(bag, 0.25));
    },
  };
};

const CRIMSON = '#a5202f', CREAM = '#efe6d2';
/** What each of them puts on. Whoever isn't here (the fan in a bobble hat, the road crew) is dressed for it already. */
const WEAR = {
  fan: { mittens: '#a5202f' },
  professor: { hat: { colour: '#5a4a3c', band: '#4a3c31' }, scarf: ['#2f6f73', '#2f6f73', '#d99a2b'], mittens: '#4a3528' },
  nan: { hat: { colour: '#c4506a', band: '#e6a8b4', pom: '#f4e6ea' }, wool: '#8a6fb0', to: 0.44, scarf: ['#f2e2ea', '#c4506a'], tucked: true, mittens: '#c4506a', boots: '#6b3a4a', also: { bottom: '#5a4a62' } },
  pip: { scarf: ['#f0b52e', '#e2503f'], tucked: true, mittens: '#e2503f' },
  courier: { scarf: ['#f2803a', '#fff3df'], tucked: true, mittens: '#2c2f3a', also: { shorts: undefined, legs: 0.84 } },
  driver: { scarf: ['#8d9197', '#b9bdc2'], tucked: true, mittens: '#2b2224' },
  robotics: { down: '#e0a030', to: 0.5, fur: '#efe6d6', mittens: '#7c3a78', boots: '#7a5a3a', also: { bottom: '#2f4a63' } },
  freshman: { hat: { colour: '#3a3f4c', band: '#565c6b' }, down: '#3f7f58', mittens: '#2a2c38', bag: '#d8574a', also: { boots: '#8a5a34', sole: '#3a2a20', laces: '#e8c070' } },
  artist: { hat: { colour: '#f2c14a', band: '#e0a92e', pom: '#1f9c9a', loose: 1.38 }, wool: '#7a5ad0', to: 0.5, scarf: ['#e0393e', '#f28a2e', '#f6cf3a', '#3fa35a', '#3568c4', '#7f3fa6'], mittens: '#1f9c9a' },
  mechanic: { hat: { colour: '#c2352f', band: '#a82b26' }, down: '#8a6a42', fur: '#d8c6a4', mittens: '#5a3a28' },
  road: {},
  elder: { scarf: ['#a5343a', '#a5343a', CREAM], mittens: '#4a3528' },
  sophomore: { muffs: '#f4dfe4', down: '#c9566a', to: 0.5, fur: '#efe6d6', mittens: '#f0e6e0', boots: '#8a6248' },
  coder: { hat: { colour: '#3f5f7f', band: '#35506b', stripe: CREAM }, wool: '#3a7f8f', to: 0.56, scarf: ['#c98d2b', '#8f5f22'], mittens: '#2b2b33', keep: true },
  nurse: { hat: { colour: CREAM, band: '#dccfb4', pom: CREAM }, down: '#2f6f9a', to: 0.5, scarf: ['#f0b8a8', '#e59a88'], tucked: true, mittens: '#dccfb4', boots: '#5a5048' },
  dad: { scarf: ['#2f4a3c', '#c9a23a'], mittens: '#3a2a20' },
  grower: { hat: { colour: '#c9762f', band: '#b0641f', flaps: true }, wool: '#9a7444', mittens: '#c9a060', fur: '#e6d8bc' },
  teacher: { hat: { colour: '#74394b', band: '#5d2c3b' }, down: '#8f4a5f', to: 0.48, scarf: ['#e6c04a', '#e6c04a', '#f4e3a8'], tucked: true, mittens: '#3a3a48' },
  skipper: { hat: { colour: '#e8505a', band: '#fff0dc', stripe: '#fff0dc', pom: '#f0b63a', flaps: true }, down: '#f0b63a', mittens: '#6a4a94', boots: '#e8505a', keep: true },
  kid: { hat: { colour: '#c2352f', band: '#2b2b33', pom: '#f4f1ea' }, down: '#4a7fc0', mittens: '#c2352f', boots: '#3a3a44', also: { shorts: undefined, bottom: '#4a5060', legs: 1.14 } },
  barista: { hat: { colour: '#6a7a4a', band: '#596740' }, wool: '#54453c', to: 0.46, scarf: [CREAM, '#c9a98a'], mittens: '#3a2c26' },
  scholar: { hat: { colour: '#d8604a', band: '#c04f3b', pom: '#e6b84a' }, down: '#2f7f7a', to: 0.42, fur: '#f0e6d4', mittens: '#d8604a', boots: '#8a5a34', also: { bottom: '#4a3f4a' } },
  shorts: { hat: { colour: CRIMSON, band: '#8d9197' } }, // Still in shorts, on principle.
  jules: { hat: { colour: '#3f6b5a', band: '#35594b' }, down: '#d2704a', scarf: [CREAM, '#3f659c'], mittens: '#3f659c', boots: '#a83a34' },
};

/** Everyone who's out walking, dressed for the cold: the same people, as tall and as easy in their step. */
export const WINTER_CAST = Object.fromEntries(Object.entries(WEAR).map(([name, wear]) => {
  const { pose, without } = CAST[name], armed = ['freshman', 'professor', 'nan'].includes(name) && !wear.keep;
  return [name, { ...CAST[name], without, pose: armed ? { ...pose, foreL: [-0.3, 0, 0], foreR: [-0.3, 0, 0] } : pose, sculpt: () => folk[name](wrapped(wear)) }];
}));
