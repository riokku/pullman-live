// Eyes and mouths laid on in flat layers, so they're crisp from close up and take few triangles.
import { blend, clamp, ell, hex, noise, smooth } from '../people/clay.mjs';
const { sin, cos, max, min, sqrt } = Math;

/** How far forward the front of `f` is at (x, y). */
export function front(f, x, y) { let z = 1; for (let i = 0; i < 90; i++) z -= f(x, y, z) * 0.8; return z; }
const oval = (w, h) => (a) => [cos(a) * w, sin(a) * h];

/**
 * A pair of glossy domed eyes on `f`, looking a little inwards. `w` and `h` are half their width and height, `iris`
 * their colour, `ring` the line round them, and `pupil` its half width and height against the iris's.
 */
export function eyes(m, f, { x, y, w, h, iris, ring = '#24140f', under = ring, white = '#fffaf2', shade = '#b9a9b4', bulge = w * 0.42, line = w * 0.14, size = 0.74, pupil = [0.52, 0.52], look = 0.16, fine = 1, bones = ['eyes'] }) {
  const ir = hex(iris), n = (v) => Math.round(v * fine), step = max(0.0009, w * 0.024);
  for (const s of [-1, 1]) {
    const at = [s * x, y], z = front(f, ...at), ball = ell([...at, z - w * 0.9], [w * 1.06, h * 1.06, w * 0.9 + bulge]), dome = (a, b, c) => min(f(a, b, c), ball(a, b, c));
    const layer = (by, more) => m.decal(dome, { gloss: 0.92, bones, lift: 0.0012 + step * by, ...more });
    m.decal(f, { at, bones, gloss: 0.05, lift: 0.0012, sides: n(20), rings: 1, edge: (a) => [cos(a) * (w + line) + s * line * 0.4 * max(0, sin(a)), sin(a) * (h + line) + line * 0.7 * max(0, sin(a))], paint: (r, a) => (sin(a) > 0.05 ? ring : under) });
    layer(0.6, { at, sides: n(20), rings: n(4), edge: oval(w, h), paint: (r, a, px, py) => blend(hex(white), hex(shade), 0.85 * smooth(h * 0.3, h, py - y)) });
    const c = [at[0] - s * w * look, y - h * 0.03], q = w * size;
    layer(2.2, { at: c, sides: n(18), rings: 2, edge: oval(q, q * 1.08), paint: (r, a, px, py) => blend(blend(ir, [0, 0, 0], r > 0.8 ? 0.55 : 0.12), blend(ir, [1, 0.95, 0.75], 0.55), smooth(q * 0.4, -q * 0.9, py - c[1]) * (r > 0.8 ? 0.45 : 1)) });
    layer(3.2, { at: c, sides: n(14), rings: 1, edge: oval(q * pupil[0], q * pupil[1]), paint: () => '#120b0e' });
    layer(4.2, { at: [c[0] + q * 0.34, c[1] + q * 0.42], sides: n(9), rings: 1, edge: oval(q * 0.27, q * 0.29), paint: () => '#ffffff' });
    layer(4.2, { at: [c[0] - q * 0.36, c[1] - q * 0.44], sides: 6, rings: 1, edge: oval(q * 0.14, q * 0.14), paint: () => '#f4ecdf' });
  }
}

/**
 * A grin: a dark mouth, a tongue and uneven pegs for teeth along the top (and `lower` ones, if any). `w` is half its
 * width, `h` its depth and `curl` how far the corners turn up.
 */
export function grin(m, f, { x = 0, y, w, h, curl = 0.55, teeth, lower = 0, tooth = '#f6e7b8', inside = '#4a1420', lip = '#2b0f12', tongue = '#d3574f', long = 0.5, bones = ['jaw'], sides = 22 }) {
  const top = (u) => y + curl * h * u * u + h * 0.16, low = (u) => y - h * sqrt(max(0, 1 - u * u)) + curl * h * u * u, step = max(0.0009, w * 0.009);
  const mouth = (k) => (a) => { const u = cos(a); return [u * (w + k), (sin(a) > 0 ? top(u) + k : low(u) - k) - y]; };
  m.decal(f, { at: [x, y], sides, rings: 1, lift: step, gloss: 0.1, bones, edge: mouth(w * 0.07), paint: () => lip });
  m.decal(f, { at: [x, y], sides, rings: 2, lift: step * 2.2, gloss: 0.3, bones, edge: mouth(0), paint: () => inside });
  m.decal(f, { at: [x, y - h * 0.62], sides: 10, rings: 1, lift: step * 3.2, gloss: 0.4, bones, edge: (a) => [cos(a) * w * 0.42, sin(a) * h * (sin(a) > 0 ? 0.3 : 0.24)], paint: (r) => blend(hex(tongue), [0, 0, 0], r * 0.12) });
  const peg = (i, count, upper) => {
    const u = ((i + 0.5) / count) * 2 - 1, half = (w / count) * 0.88, deep = h * long * (0.75 + 0.5 * noise(i * 3.7, upper ? 2.2 : 5.1, 1)) * (1 - 0.35 * u * u), edge = upper ? (q) => top(q) : (q) => low(q), way = upper ? -1 : 1;
    // Square at the gum and rounded at the tip.
    m.decal(f, { at: [x + u * w, edge(u) + way * (deep * 0.5 - h * 0.13)], sides: 8, rings: 1, lift: step * 4.2, gloss: 0.6, bones, edge: (a) => { const c = cos(a + PI8), s = sin(a + PI8), px = clamp(c * 1.25, -1, 1) * half * (s * way > 0 ? 0.82 : 1), py = clamp(s * 1.25, -1, 1) * deep * 0.5, g = s * way < 0 ? edge(clamp(u + px / w, -0.97, 0.97)) - edge(u) : 0; return [px, py + g]; }, paint: (r, a) => blend(hex(tooth), hex('#c79a55'), sin(a) * way < -0.3 ? 0.45 : 0) });
  };
  for (let i = 0; i < teeth; i++) peg(i, teeth, true);
  for (let i = 0; i < lower; i++) peg(i + 0.5, lower + 1, false);
}
const PI8 = Math.PI / 8;
