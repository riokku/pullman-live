// Makes the second step's fighters light enough to draw, part by part, so an eye or a plaid shirt stays crisp:
//  - what's hidden under something else is left out;
//  - each part keeps the triangles it asks for (`share`), and the others divide what's left;
//  - painted-on shapes, and corners added by hand (`blades`), are kept as they are.
import { MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const SIZES = { p: 3, n: 3, c: 3, g: 1, j: 4, w: 4 };
/** Rings of hidden triangles kept round the edge of what shows, so bending never opens a gap. */
const MARGIN = 2;

export async function light(model, triangles) {
  await MeshoptSimplifier.ready;
  const o = model.out, groups = new Map();
  for (const t of showing(o, list(o.i))) { const own = o.f[t[0]], key = own.part?.share ? own.part : own.part ? 'rest' : 'kept'; (groups.get(key) ?? groups.set(key, []).get(key)).push(...t); }
  const done = [], rest = groups.get('rest') ?? [];
  if (groups.has('kept')) done.push(take(o, groups.get('kept')));
  for (const [part, index] of groups) if (part.share) done.push(part.cut ? whole(part.cut(thin(o, index, part.cutFrom)), part.share) : thin(o, index, part.share));
  const left = triangles - done.reduce((n, s) => n + s.i.length / 3, 0);
  if (rest.length) { if (left < 300) throw new Error(`only ${left} triangles left for the plain parts`); done.push(thin(o, rest, left)); }
  return join(done);
}
const list = (i) => Array.from({ length: i.length / 3 }, (_, k) => [i[k * 3], i[k * 3 + 1], i[k * 3 + 2]]);

/** Only the triangles with a clear line out. (Things held in a hand move about, so they hide nothing.) */
function showing(o, all) {
  const loose = (t) => o.f[t[0]].part?.loose, solid = all.filter((t) => !loose(t) && o.f[t[0]].part);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(o.p), 3)); g.setIndex(solid.flat());
  const bvh = new MeshBVH(g), ray = new THREE.Ray(), out = new THREE.Vector3(), rays = [];
  for (let i = 0; i < 48; i++) { const y = 1 - (i + 0.5) / 24, a = i * 2.39996, r = Math.sqrt(1 - y * y); rays.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  const seen = all.map((t) => {
    if (loose(t) || !o.f[t[0]].part || o.f[t[0]].part.entire) return true;
    out.set(0, 0, 0); ray.origin.set(0, 0, 0);
    for (const v of t) { out.x += o.n[v * 3]; out.y += o.n[v * 3 + 1]; out.z += o.n[v * 3 + 2]; ray.origin.x += o.p[v * 3] / 3; ray.origin.y += o.p[v * 3 + 1] / 3; ray.origin.z += o.p[v * 3 + 2] / 3; }
    out.normalize(); ray.origin.addScaledVector(out, 0.0015);
    return rays.some((r) => r.dot(out) > 0.08 && (ray.direction.copy(r), !bvh.raycastFirst(ray, THREE.DoubleSide)));
  });
  for (let ring = 0; ring < MARGIN; ring++) { const near = new Set(); all.forEach((t, i) => { if (seen[i]) for (const v of t) near.add(v); }); all.forEach((t, i) => { seen[i] ||= t.some((v) => near.has(v)); }); }
  return all.filter((_, i) => seen[i]);
}

/** The corners these triangles use, on their own. */
function take(o, index) {
  const used = new Map(), order = [], i = Array.from(index, (v) => { if (!used.has(v)) { used.set(v, order.length); order.push(v); } return used.get(v); }), s = { i };
  for (const [k, size] of Object.entries(SIZES)) s[k] = order.flatMap((v) => Array.from({ length: size }, (_, e) => o[k][v * size + e]));
  return s;
}
/** Fewer triangles, keeping the shape and the paint. */
function thin(o, index, count) {
  const s = take(o, index), n = s.p.length / 3, extra = new Float32Array(n * 6);
  for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) { extra[v * 6 + k] = s.n[v * 3 + k]; extra[v * 6 + 3 + k] = s.c[v * 3 + k]; }
  if (s.i.length / 3 <= count) return s;
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(s.i), Float32Array.from(s.p), 3, extra, 6, [0.25, 0.25, 0.25, 0.8, 0.8, 0.8], null, Math.round(count) * 3, 1, ['Prune']);
  return take(s, kept);
}
/** The same, for a shape on its own. */
const whole = (s, count) => thin(s, s.i, count);
function join(shapes) {
  const s = { index: [], position: [], normal: [], paint: [], j: [], w: [] };
  for (const o of shapes) {
    const base = s.position.length / 3;
    for (const v of o.i) s.index.push(v + base);
    for (const [to, from] of [['position', o.p], ['normal', o.n], ['j', o.j], ['w', o.w]]) for (const v of from) s[to].push(v);
    for (let v = 0; v < o.g.length; v++) s.paint.push(o.c[v * 3], o.c[v * 3 + 1], o.c[v * 3 + 2], o.g[v]);
  }
  return s;
}

/**
 * Cuts a thinned part along lines, so a pattern has clean edges however few triangles it has: `along(x, y, z, side)`
 * measures each corner, `lines` are where to cut, and `tone(measures, colour)` paints each piece from its middle.
 * `sides` (if any) says which piece of the garment a triangle's middle is on, each measured its own way.
 */
export const pattern = ({ along, lines, tone, sides = () => 0 }) => (s) => {
  const corner = (v) => ({ p: s.p.slice(v * 3, v * 3 + 3), n: s.n.slice(v * 3, v * 3 + 3), c: s.c.slice(v * 3, v * 3 + 3), g: s.g[v], v });
  const between = (a, b, t) => ({ p: a.p.map((q, k) => q + (b.p[k] - q) * t), n: unit(a.n.map((q, k) => q + (b.n[k] - q) * t)), c: a.c.map((q, k) => q + (b.c[k] - q) * t), g: a.g, m: a.m.map((q, k) => q + (b.m[k] - q) * t), v: t < 0.5 ? a.v : b.v });
  const out = { i: [], p: [], n: [], c: [], g: [], j: [], w: [] }, ids = new Map();
  for (let q = 0; q < s.i.length; q += 3) {
    const tri = [corner(s.i[q]), corner(s.i[q + 1]), corner(s.i[q + 2])], mid = [0, 1, 2].map((k) => (tri[0].p[k] + tri[1].p[k] + tri[2].p[k]) / 3), side = sides(...mid);
    for (const a of tri) a.m = along(...a.p, side);
    let pieces = [tri];
    lines.forEach((at, axis) => { for (const line of at) pieces = pieces.flatMap((p) => split(p, axis, line, between)); });
    for (const p of pieces) {
      const m = tri[0].m.map((_, k) => p.reduce((n, a) => n + a.m[k], 0) / p.length), name = `${side}:${lines.map((at, k) => at.filter((l) => m[k] > l).length).join(',')}`;
      const id = p.map((a) => { const key = name + a.p.map((v) => Math.round(v * 2e5)).join(','); if (!ids.has(key)) { ids.set(key, out.g.length); out.p.push(...a.p); out.n.push(...a.n); out.c.push(...tone(m, a.c)); out.g.push(a.g); out.j.push(...s.j.slice(a.v * 4, a.v * 4 + 4)); out.w.push(...s.w.slice(a.v * 4, a.v * 4 + 4)); } return ids.get(key); });
      for (let k = 1; k + 1 < id.length; k++) if (id[0] !== id[k] && id[k] !== id[k + 1] && id[0] !== id[k + 1]) out.i.push(id[0], id[k], id[k + 1]);
    }
  }
  return out;
};
const unit = (n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l); };
/** One flat piece in two, either side of `line`. (Corners already almost on it are left alone, so no slivers.) */
function split(piece, axis, line, between) {
  const far = piece.map((a) => { const d = a.m[axis] - line; return Math.abs(d) < 1e-3 ? 0 : d; });
  if (!far.some((d) => d > 0) || !far.some((d) => d < 0)) return [piece];
  const over = [], under = [];
  piece.forEach((a, k) => {
    const n = (k + 1) % piece.length, d = far[k], e = far[n];
    if (d >= 0) over.push(a);
    if (d <= 0) under.push(a);
    if (d * e < 0) { const c = between(a, piece[n], d / (d - e)); over.push(c); under.push(c); }
  });
  return [over, under];
}

/** Adds corners and triangles made by hand once a figure's clay is built. `make(put, face)` places them. */
function byHand(model, { bones, gloss = 0.1, loose = false, crisp = 4 }, make) {
  const build = model.build.bind(model);
  model.build = async () => {
    await build();
    const o = model.out;
    model.now = { loose };
    make((p, n, c) => { model.add(...p, n, c, gloss, bones, crisp); return o.g.length - 1; }, (...t) => o.i.push(...t));
    return model;
  };
}
/**
 * Thin spikes and stalks: each a curve of points [x, y, z, thickness] ending in a tip, `sides` round (2 is a flat
 * blade), painted by `paint(how far along, which one)`.
 */
export function blades(model, { list: curves, sides = 3, paint, ...held }) {
  byHand(model, held, (put, face) => curves.forEach((curve, which) => {
    const last = curve.length - 1, d = unit([0, 1, 2].map((k) => curve[last][k] - curve[0][k])), a = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a);
    const rings = curve.slice(0, last).map(([x, y, z, r], ring) => Array.from({ length: sides }, (_, s) => {
      const q = (s / sides) * 2 * Math.PI + which * 1.7, n = [0, 1, 2].map((k) => a[k] * Math.cos(q) + b[k] * Math.sin(q));
      return put([x + n[0] * r, y + n[1] * r, z + n[2] * r], sides > 2 ? n : unit(b.map((v, k) => v + d[k] * 0.2)), paint(ring / last, which));
    }));
    const tip = put(curve[last].slice(0, 3), unit(d), paint(1, which));
    for (let s = 0; s < (sides > 2 ? sides : 1); s++) {
      const t = (s + 1) % sides;
      for (let ring = 0; ring + 1 < last; ring++) { const u = rings[ring], v = rings[ring + 1]; face(u[s], u[t], v[t], u[s], v[t], v[s]); }
      face(rings[last - 1][s], rings[last - 1][t], tip);
    }
  }));
}
/**
 * Flat leaves folded along the middle: `rib` is the points along it, `wide` how far each edge is from it there (a
 * jagged edge is wide, narrow, wide), `side` which way the edges go and `fold` how far they're lifted, as a share.
 */
export function leaves(model, { list, paint, ...held }) {
  byHand(model, held, (put, face) => list.forEach(({ rib, wide, side, fold = 0.3 }, which) => {
    const last = rib.length - 1, d = unit([0, 1, 2].map((k) => rib[last][k] - rib[0][k])), out = unit(side), up = unit(cross(out, d));
    const rows = rib.map((p, i) => {
      const at = (e) => [0, 1, 2].map((k) => p[k] + out[k] * e * wide[i] + up[k] * Math.abs(e) * wide[i] * fold), lean = (e) => unit(up.map((v, k) => v - out[k] * e * fold * 1.4)), t = i / last;
      return [put(at(-1), lean(-1), paint(t, 1, which, wide[i])), put(p, up, paint(t, 0, which, wide[i])), put(at(1), lean(1), paint(t, 1, which, wide[i]))];
    });
    for (let i = 0; i < last; i++) { const [a, b, c] = rows[i], [e, f, g] = rows[i + 1]; face(a, b, f, a, f, e, b, c, g, b, g, f); }
  }));
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The last part added to a figure keeps this many triangles; `cut` first cuts a `pattern` into it, `loose` things hide nothing behind them, and `entire` ones keep what's hidden (bending uncovers it). */
export const share = (model, count, more = {}) => Object.assign(model.parts.at(-1), { share: count, ...more });
