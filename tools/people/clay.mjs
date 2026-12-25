// A small sculpting kit for the townspeople. Shapes are "how far am I from the surface" functions that
// blend into each other like clay; each part is then skinned with triangles, shaded and tied to bones.
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

const { hypot, min, max, abs, sin, cos, sqrt, floor, PI } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* shapes */
export const ell = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
  const k0 = hypot(a, b, d), k1 = hypot(a / r[0], b / r[1], d / r[2]);
  return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1;
};
export const ball = (c, r) => (x, y, z) => hypot(x - c[0], y - c[1], z - c[2]) - r;
/** A tapering limb from a to b. */
export const limb = (a, b, r1, r2 = r1) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * d[0] + py * d[1] + pz * d[2]) / l);
    return hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - mix(r1, r2, t);
  };
};
/** A limb through several points, each with its thickness: [x, y, z, r]. */
export const strand = (points, k = 0.01) => su(k, ...points.slice(1).map((p, i) => limb(points[i], p, points[i][3], p[3])));
export const box = (c, h, r = 0.01) => (x, y, z) => {
  const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, d = abs(z - c[2]) - h[2] + r;
  return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r;
};
/** A ring lying flat (its axis up), wider by rx and rz. */
export const ring = (c, rx, rz, r, ry = r) => (x, y, z) => {
  const a = (x - c[0]) / rx, b = (z - c[2]) / rz, l = hypot(a, b) || 1e-9, w = min(rx, rz);
  const q = (l - 1) * mix(w, hypot(a * rx, b * rz) / l, 0.8), u = q / r, v = (y - c[1]) / ry, m = hypot(u, v);
  return (m - 1) * min(r, ry);
};
/** A drum standing up. */
export const drum = (c, r, h, e = 0.01) => (x, y, z) => {
  const a = hypot(x - c[0], z - c[2]) - r + e, b = abs(y - c[1]) - h + e;
  return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - e;
};

/* joining and changing shapes */
export const su = (k, ...f) => (x, y, z) => {
  let d = f[0](x, y, z);
  for (let i = 1; i < f.length; i++) {
    const e = f[i](x, y, z), h = max(k - abs(d - e), 0) / k;
    d = min(d, e) - (h * h * h * k) / 6;
  }
  return d;
};
export const cut = (k, a, ...bs) => (x, y, z) => {
  let d = a(x, y, z);
  for (const b of bs) { const e = -b(x, y, z), h = max(k - abs(d - e), 0) / k; d = max(d, e) + (h * h * h * k) / 6; }
  return d;
};
export const both = (k, a, b) => (x, y, z) => { const d = a(x, y, z), e = b(x, y, z), h = max(k - abs(d - e), 0) / k; return max(d, e) + (h * h * h * k) / 6; };
export const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
export const shell = (f, t) => (x, y, z) => abs(f(x, y, z)) - t;
export const bump = (f, g) => (x, y, z) => f(x, y, z) + g(x, y, z);
export const mirror = (f) => (x, y, z) => f(abs(x), y, z);
export const flip = (f) => (x, y, z) => f(-x, y, z);
/** Half of space: below the plane through p facing n is inside. */
export const plane = (p, n) => { const l = hypot(...n); return (x, y, z) => ((x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2]) / l; };
/** Turned by angles (radians) round x, then y, then z, about c. */
export const turned = (f, c, [ax = 0, ay = 0, az = 0]) => {
  const m = rotation(ax, ay, az);
  return (x, y, z) => {
    const a = x - c[0], b = y - c[1], d = z - c[2];
    return f(c[0] + m[0] * a + m[3] * b + m[6] * d, c[1] + m[1] * a + m[4] * b + m[7] * d, c[2] + m[2] * a + m[5] * b + m[8] * d);
  };
};
export function rotation(ax, ay, az) {
  const [a, b, c, d, e, f] = [cos(ax), sin(ax), cos(ay), sin(ay), cos(az), sin(az)];
  return [c * e, b * d * e - a * f, a * d * e + b * f, c * f, b * d * f + a * e, a * d * f - b * e, -d, b * c, a * c];
}

/* paint */
export const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
export const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, z) => {
  const i = floor(x), j = floor(y), k = floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), w = smooth(0, 1, z - k);
  const at = (a, b, c) => hash(i + a, j + b, k + c);
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
};
/** Soft folds in cloth, round an axis height. */
export const folds = (size, amount) => (x, y, z) => (noise(x * size, y * size * 0.55, z * size) - 0.5) * amount;

export const gradient = (f, x, y, z, e = 0.0015) => {
  const n = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};

/** Skins a shape with triangles ("surface nets"): cells of size h between lo and hi. */
export function skin(f, lo, hi, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 2), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k), B = 8, reach = B * h * 1.0;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const d = f(lo[0] + (i0 + B / 2) * h, lo[1] + (j0 + B / 2) * h, lo[2] + (k0 + B / 2) * h), far = abs(d) > reach * 1.7;
    for (let k = k0; k < min(nz, k0 + B); k++) for (let j = j0; j < min(ny, j0 + B); j++) for (let i = i0; i < min(nx, i0 + B); i++)
      v[at(i, j, k)] = far ? d : f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const ids = new Int32Array(nx * ny * nz).fill(-1), points = [], faces = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const edge = (a, b, c0, d, e, g) => {
      const p = v[at(i + a, j + b, k + c0)], q = v[at(i + d, j + e, k + g)];
      if (p < 0 === q < 0) return;
      const t = p / (p - q); sx += a + (d - a) * t; sy += b + (e - b) * t; sz += c0 + (g - c0) * t; c++;
    };
    for (const a of [0, 1]) for (const b of [0, 1]) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    if (c) { ids[at(i, j, k)] = points.length / 3; points.push(lo[0] + (i + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h); }
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = v[at(i, j, k)] < 0;
    const quad = (q, a, b, c, d) => { if (p === q || a < 0 || b < 0 || c < 0 || d < 0) return; if (p) faces.push(a, b, c, a, c, d); else faces.push(a, c, b, a, d, c); };
    quad(v[at(i + 1, j, k)] < 0, ids[at(i, j - 1, k - 1)], ids[at(i, j, k - 1)], ids[at(i, j, k)], ids[at(i, j - 1, k)]);
    quad(v[at(i, j + 1, k)] < 0, ids[at(i - 1, j, k - 1)], ids[at(i - 1, j, k)], ids[at(i, j, k)], ids[at(i, j, k - 1)]);
    quad(v[at(i, j, k + 1)] < 0, ids[at(i - 1, j - 1, k)], ids[at(i, j - 1, k)], ids[at(i, j, k)], ids[at(i - 1, j, k)]);
  }
  // Settle each point onto the true surface.
  for (let i = 0; i < points.length; i += 3) for (let s = 0; s < 2; s++) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]], d = f(x, y, z);
    if (abs(d) > h) break;
    const g = gradient(f, x, y, z); points[i] -= g[0] * d * 0.9; points[i + 1] -= g[1] * d * 0.9; points[i + 2] -= g[2] * d * 0.9;
  }
  return { points, faces };
}

/** One character: bones, clay parts and painted-on shapes. */
export class Model {
  bones = []; parts = []; out = { p: [], n: [], c: [], g: [], j: [], w: [], i: [], f: [] };
  bone(name, parent, at, tip) { this.bones.push({ name, parent: this.bones.findIndex((b) => b.name === parent), at, tip: tip ?? at }); return this; }
  /**
   * A clay part. `h` is its detail in metres, `paint` its colour (a hex or a function of place and direction),
   * `gloss` 0 to 1, `bones` the bones it follows, and `keep` the share of triangles kept. `tint` is the colour a
   * garment is painted in when each walker may wear it in another, and `cloth` marks a hanging skirt or coat tail.
   */
  part(f, { lo, hi, h = 0.01, paint, gloss = 0.15, bones, keep = 0.35, crisp = 8, ao = 1, free = false, body, tint = null, cloth = false }) { this.parts.push({ f, lo, hi, h, paint, gloss, bones, keep, crisp, ao, free, body, tint, cloth }); return this; }
  /**
   * A shape painted onto part `f` as seen from the front (or along `from`): `edge(angle)` is how far its outline is
   * from (cx, cy), and `paint(r, angle, x, y)` its colour from the middle (0) to the edge (1).
   */
  decal(f, { at, edge, paint, bones, rings = 6, sides = 40, lift = 0.002, bulge = 0, gloss = 0.2, from = 0, zoom = 1, crisp = 8 }) {
    this.decals ??= []; this.decals.push({ f, at, edge, paint, bones, rings, sides, lift, bulge, gloss, from, zoom, crisp }); return this;
  }
  weights(x, y, z, names, crisp, body) {
    // The sides of the body stay put when the arm beside them lifts.
    const off = body ? max(1e-4, smooth(0.004, 0.03, body(x, y, z)), smooth(1.0, 1.1, y)) : 1;
    const list = names.map((name) => {
      const id = this.bones.findIndex((b) => b.name === name), b = this.bones[id];
      if (!b) throw new Error('no bone ' + name);
      return [id, (/^(arm|fore)/.test(name) ? off : 1) / (max(limb(b.at, b.tip, 0)(x, y, z), 1e-4) ** crisp)];
    }).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const t = list.reduce((s, w) => s + w[1], 0);
    while (list.length < 4) list.push([0, 0]);
    return [list.map((w) => w[0]), list.map((w) => w[1] / t)];
  }
  add(x, y, z, n, colour, gloss, names, crisp, body) {
    const o = this.out, [j, w] = this.weights(x, y, z, names, crisp, body);
    o.p.push(x, y, z); o.n.push(...n); o.c.push(...colour); o.g.push(gloss); o.j.push(...j); o.w.push(...w); o.f.push(this.now);
  }
  async build() {
    await MeshoptSimplifier.ready;
    const solid = this.parts.filter((p) => !p.free).map((p) => p.f), o = this.out;
    const inside = (x, y, z) => { let d = 9; for (const f of solid) d = min(d, f(x, y, z)); return d; };
    const shade = (x, y, z, n, s) => {
      let a = 0;
      for (const [t, w] of [[0.02, 0.4], [0.05, 0.35], [0.1, 0.25], [0.17, 0.2]]) a += w * clamp((t - inside(x + n[0] * t, y + n[1] * t, z + n[2] * t)) / t);
      return 1 - s * clamp(a);
    };
    for (const p of this.parts) {
      this.now = { tint: p.tint, cloth: p.cloth, part: p };
      let { points, faces } = skin(p.f, p.lo, p.hi, p.h);
      if (!points.length) throw new Error('empty part');
      const pos = new Float32Array(points);
      const look = new Float32Array(points.length * 2);
      for (let i = 0; i < points.length; i += 3) { const at = [pos[i], pos[i + 1], pos[i + 2]], n = gradient(p.f, ...at, p.h * 0.35); look.set(n, i * 2); look.set(typeof p.paint === 'function' ? p.paint(...at, n) : hex(p.paint), i * 2 + 3); }
      const target = floor((faces.length * p.keep * 0.62) / 3) * 3;
      if (p.keep < 1) faces = Array.from(MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(faces), pos, 3, look, 6, [0.25, 0.25, 0.25, 0.9, 0.9, 0.9], null, target, 0.08)[0]);
      const ids = new Map(), base = o.p.length / 3;
      for (const i of faces) {
        if (!ids.has(i)) {
          const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], n = gradient(p.f, x, y, z, p.h * 0.35);
          const c = typeof p.paint === 'function' ? p.paint(x, y, z, n) : hex(p.paint);
          ids.set(i, base + ids.size); this.add(x, y, z, n, light(c, n, shade(x, y, z, n, 0.62 * p.ao)), p.gloss, p.bones, p.crisp, p.body);
        }
        o.i.push(ids.get(i));
      }
    }
    for (const d of this.decals ?? []) { this.now = { decal: d.bones[0] === 'eyes' ? 'eye' : d.sides === 96 ? 'mouth' : 'patch' }; this.lay(d); }
    return this;
  }
  lay({ f, at: [cx, cy], edge, paint, bones, rings, sides, lift, bulge, gloss, from, crisp }) {
    const o = this.out, base = o.p.length / 3, ca = cos(from), sa = sin(from);
    const onto = (u, v, up) => {
      let t = 1;
      for (let i = 0; i < 90; i++) { const d = f(u * ca + t * sa, v, -u * sa + t * ca) - up; t -= d * 0.8; if (abs(d) < 1e-4) break; }
      return [u * ca + t * sa, v, -u * sa + t * ca];
    };
    const count = rings * sides + 1;
    for (let q = 0; q < count; q++) {
      const r = q ? floor((q - 1) / sides) + 1 : 0, s = q ? (q - 1) % sides : 0, rho = r / rings, angle = (s / sides) * 2 * PI, e = edge(angle);
      const [dx, dy] = typeof e === 'number' ? [cos(angle) * e, sin(angle) * e] : e;
      const p = onto(cx + dx * rho, cy + dy * rho, lift + bulge * sqrt(max(0, 1 - rho * rho)));
      const n = gradient(f, ...p, 0.004);
      if (bulge) { const k = bulge * 14 * rho; n[0] += (cos(angle) * k) * ca; n[1] += sin(angle) * k; n[2] -= cos(angle) * k * sa; const l = hypot(...n); n[0] /= l; n[1] /= l; n[2] /= l; }
      const c = paint(rho, angle, cx + dx * rho, cy + dy * rho);
      this.add(...p, n, typeof c === 'string' ? hex(c) : c, gloss, bones, crisp);
    }
    for (let s = 0; s < sides; s++) {
      const t = (s + 1) % sides; o.i.push(base, base + 1 + s, base + 1 + t);
      for (let r = 0; r + 1 < rings; r++) { const a = base + 1 + r * sides, b = a + sides; o.i.push(a + s, b + s, b + t, a + s, b + t, a + t); }
    }
  }
}
/** The painted light, as an illustrator lays it in: creases cool and deep, tops a touch warm. */
function light(c, n, a) {
  const up = n[1] * 0.5 + 0.5, deep = [c[0] * 0.42 + 0.02, c[1] * 0.38 + 0.015, c[2] * 0.5 + 0.05];
  const lit = [c[0] * mix(0.93, 1.05, up), c[1] * mix(0.94, 1.02, up), c[2] * mix(1.02, 0.96, up)];
  return blend(deep, lit, a);
}
