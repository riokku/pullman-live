// Makes a sculpted person light enough for the map: stands them as they'll walk, leaves out what never
// shows, and keeps only the triangles that matter at each distance.
import { MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { hex, skin } from './clay.mjs';

/** Triangles kept for each part of a person: to look at (`close`), and across the street (`near`). */
const KEEP = {
  close: { head: 2100, body: 3300, eye: 340, mouth: 110, patch: 60 },
  near: { head: 520, body: 900, eye: 84, mouth: 18, patch: 0 },
};
/** The far shape: one skin over everything, built from cells this big (metres) and then thinned to this many triangles. */
const FAR = { cell: 0.032, grow: 0.007, triangles: 340 };
/** Which way a corner moves: see `LIMB` in src/peopleKit.ts. */
const LIMB = { body: 0, thighL: 1, thighR: 2, shinL: 3, shinR: 4, armL: 5, armR: 6 };
/** Rings of hidden triangles kept round the edge of what shows. */
const MARGIN = 3;
const HEAD = new Set(['head', 'eyes', 'brows', 'jaw', 'hair']);
/** People stand a little shorter in the neck than they're sculpted. */
const NECK = 0.036;
/** Garments that change colour keep their shading, brightest at this. */
export const TINT_ROOM = 1.25;

export async function lighten(model, person) {
  await MeshoptSimplifier.ready;
  const full = corners(model), stand = standing(model, person);
  const dropped = new Set(person.without.map((n) => model.bones.findIndex((b) => b.name === n)));
  const index = showing(full, triangles(model.out.i).filter((t) => !t.every((v) => dropped.has(full.bone[v]))));
  const shapes = {};
  for (const [detail, keep] of Object.entries(KEEP)) {
    const all = [];
    for (const [group, count] of Object.entries(keep)) {
      const own = index.filter((t) => full.group[t[0]] === group);
      if (own.length && count) all.push(thin(full, own.flat(), count));
    }
    shapes[detail] = stand.pose(join(all));
  }
  shapes.far = stand.pose(farShape(model, full, index, dropped));
  // Everyone's feet are on the ground, whichever shape is drawn.
  const low = Math.min(...ys(shapes.close.position));
  for (const s of Object.values(shapes)) { const own = s === shapes.far ? Math.min(...ys(s.position)) : low; for (let i = 1; i < s.position.length; i += 3) s.position[i] = Math.max(0, s.position[i] - own); }
  const garment = model.parts.find((p) => p.tint)?.tint, { hip, knee, shoulder } = stand.joints, r = (v) => Math.round(v * 1e4) / 1e4;
  return { shapes, joints: { hipY: r(hip.y - low), hipX: r(hip.x), kneeY: r(knee.y - low), shoulder: [r(shoulder.x), r(shoulder.y - low), r(shoulder.z)], height: person.size, ...(garment ? { garment } : {}) } };
}

const triangles = (list) => Array.from({ length: list.length / 3 }, (_, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]]);
const ys = (p) => { const out = []; for (let i = 1; i < p.length; i += 3) out.push(p[i]); return out.length > 60000 ? [out.reduce((a, b) => Math.min(a, b))] : out; };

/** The sculpture's corners, with what each belongs to. */
function corners(model) {
  const o = model.out, n = o.p.length / 3, at = Object.fromEntries(model.bones.map((b, i) => [b.name, i])), under = (v, names) => { let s = 0; for (let k = 0; k < 4; k++) if (names.has(o.j[v * 4 + k])) s += o.w[v * 4 + k]; return s; };
  const branch = (root) => { const set = new Set([at[root]]); for (let grew = true; grew;) { grew = false; model.bones.forEach((b, i) => { if (set.has(b.parent) && !set.has(i)) { set.add(i); grew = true; } }); } return set; };
  const parts = Object.fromEntries(['thighL', 'thighR', 'shinL', 'shinR', 'armL', 'armR'].map((k) => [k, branch(k)]));
  const heads = new Set([...HEAD].map((k) => at[k]));
  const group = [], bone = [], moves = new Float32Array(n * 4), paint = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    let best = 0; for (let k = 1; k < 4; k++) if (o.w[v * 4 + k] > o.w[v * 4 + best]) best = k;
    bone[v] = o.j[v * 4 + best]; const f = o.f[v]; group[v] = f.decal ?? (heads.has(bone[v]) ? 'head' : 'body');
    // How much it goes with a leg or an arm, and how much of that with the shin below the knee.
    const w = Object.fromEntries(Object.entries(parts).map(([k, set]) => [k, under(v, set)])), leg = w.thighL - w.thighR, side = leg >= 0 ? 'L' : 'R', arm = Math.max(w.armL, w.armR);
    let kind = LIMB.body, give = 0, bend = 0, cloth = 0;
    if (f.cloth) cloth = 1;
    else if (arm > 0.02) { kind = w.armL > w.armR ? LIMB.armL : LIMB.armR; give = arm; }
    else if (Math.abs(leg) > 0.02) { give = Math.abs(leg); bend = w['shin' + side] / Math.max(1e-6, w['thigh' + side]); kind = LIMB[(bend > 0.02 ? 'shin' : 'thigh') + side]; }
    moves.set([kind, give * 255, bend * 255, cloth * 255], v * 4);
    const c = [o.c[v * 3], o.c[v * 3 + 1], o.c[v * 3 + 2]], tint = f.tint && hex(f.tint);
    paint.set(tint ? [...c.map((q, k) => q / Math.max(0.04, tint[k]) / TINT_ROOM), 1] : [...c, 0], v * 4);
  }
  return { position: Float32Array.from(o.p), normal: Float32Array.from(o.n), paint, moves, j: Float32Array.from(o.j), w: Float32Array.from(o.w), group, bone };
}

/** Only the triangles you could ever see: from some way in front of each, there's a clear line out. */
function showing(full, list) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(full.position, 3)); g.setIndex(list.flat());
  const bvh = new MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), p = full.position, n = full.normal, dir = new THREE.Vector3(), out = new THREE.Vector3(), rays = [];
  for (let i = 0; i < 40; i++) { const y = 1 - (i + 0.5) / 20, a = i * 2.39996, r = Math.sqrt(1 - y * y); rays.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  const seen = list.map((t) => {
    if (full.group[t[0]] !== 'head' && full.group[t[0]] !== 'body') return true;
    out.set(0, 0, 0); ray.origin.set(0, 0, 0);
    for (const v of t) { out.x += n[v * 3]; out.y += n[v * 3 + 1]; out.z += n[v * 3 + 2]; ray.origin.x += p[v * 3] / 3; ray.origin.y += p[v * 3 + 1] / 3; ray.origin.z += p[v * 3 + 2] / 3; }
    out.normalize(); ray.origin.addScaledVector(out, 0.0015);
    return rays.some((r) => { dir.copy(r); if (dir.dot(out) < 0.08) return false; ray.direction.copy(dir); return !bvh.raycastFirst(ray, THREE.DoubleSide); });
  });
  // And a margin tucked under each edge, so no gap opens there.
  const sure = seen.slice();
  for (let ring = 0; ring < MARGIN; ring++) { const near = new Set(); list.forEach((t, i) => { if (seen[i]) for (const v of t) near.add(v); }); list.forEach((t, i) => { seen[i] ||= t.some((v) => near.has(v)); }); }
  full.tucked = new Uint8Array(full.position.length / 3).fill(1); list.forEach((t, i) => { if (sure[i]) for (const v of t) full.tucked[v] = 0; });
  return list.filter((_, i) => seen[i]);
}

/** Thins a list of triangles down to about `count`, keeping shape, shading and paint. */
function thin(full, list, count) {
  const ids = new Map(), back = []; const index = Uint32Array.from(list, (v) => { if (!ids.has(v)) { ids.set(v, back.length); back.push(v); } return ids.get(v); });
  const take = (from, size) => { const to = new Float32Array(back.length * size); back.forEach((v, i) => { for (let k = 0; k < size; k++) to[i * size + k] = from[v * size + k]; }); return to; };
  const position = take(full.position, 3), extra = new Float32Array(back.length * 9);
  back.forEach((v, i) => { for (let k = 0; k < 3; k++) { extra[i * 9 + k] = full.normal[v * 3 + k]; extra[i * 9 + 3 + k] = full.paint[v * 4 + k]; } extra[i * 9 + 6] = full.moves[v * 4 + 1] / 255; extra[i * 9 + 7] = full.moves[v * 4 + 2] / 255; extra[i * 9 + 8] = full.paint[v * 4 + 3]; });
  // (Under a hem or a hat only the outline matters.)
  if (full.tucked) back.forEach((v, i) => { if (full.tucked[v]) for (let k = 0; k < 6; k++) extra[i * 9 + k] = 0; });
  let kept = index;
  if (list.length / 3 > count) [kept] = MeshoptSimplifier.simplifyWithAttributes(index, position, 3, extra, 9, [0.22, 0.22, 0.22, 0.8, 0.8, 0.8, 0.3, 0.3, 0.5], null, count * 3, 1, ['Prune']);
  const used = new Map(), order = []; const next = Uint32Array.from(kept, (v) => { if (!used.has(v)) { used.set(v, order.length); order.push(back[v]); } return used.get(v); });
  const pick = (from, size) => { const to = new Float32Array(order.length * size); order.forEach((v, i) => { for (let k = 0; k < size; k++) to[i * size + k] = from[v * size + k]; }); return to; };
  return { index: next, position: pick(full.position, 3), normal: pick(full.normal, 3), paint: pick(full.paint, 4), moves: pick(full.moves, 4), j: pick(full.j, 4), w: pick(full.w, 4) };
}

function join(list) {
  const out = { index: [] }; let base = 0;
  for (const s of list) { for (const i of s.index) out.index.push(i + base); base += s.position.length / 3; }
  for (const k of ['position', 'normal', 'paint', 'moves', 'j', 'w']) { out[k] = new Float32Array(list.reduce((n, s) => n + s[k].length, 0)); let at = 0; for (const s of list) { out[k].set(s[k], at); at += s[k].length; } }
  return out;
}

/** One simple skin over the whole person, painted from the corners it covers. */
function farShape(model, full, shown, dropped) {
  const h = FAR.cell, parts = model.parts.filter((p) => !p.free && !p.bones.every((b) => dropped.has(model.bones.findIndex((q) => q.name === b))));
  const f = (x, y, z) => { let d = 0.2; for (const p of parts) { const a = Math.max(p.lo[0] - x, x - p.hi[0], p.lo[1] - y, y - p.hi[1], p.lo[2] - z, z - p.hi[2], 0); if (a < d) d = Math.min(d, a > 0 ? a + 0.01 : p.f(x, y, z) - FAR.grow); } return d; };
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of parts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.lo[k] - h); hi[k] = Math.max(hi[k], p.hi[k] + h); }
  const { points, faces } = skin(f, lo, hi, h, true), count = points.length / 3, cell = 0.05, near = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (const v of new Set(shown.flat())) { const k = key(full.position[v * 3], full.position[v * 3 + 1], full.position[v * 3 + 2]); (near.get(k) ?? near.set(k, []).get(k)).push(v); }
  const s = { position: Float32Array.from(points), normal: new Float32Array(count * 3), paint: new Float32Array(count * 4), moves: new Float32Array(count * 4), j: new Float32Array(count * 4), w: new Float32Array(count * 4), group: [] };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.position, 3)); g.setIndex(faces); g.computeVertexNormals(); s.normal.set(g.getAttribute('normal').array);
  for (let v = 0; v < count; v++) {
    const [x, y, z] = [points[v * 3], points[v * 3 + 1], points[v * 3 + 2]], c = [0, 0, 0, 0]; let best = -1, least = 9, total = 0, plain = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) for (const u of near.get(key(x + a * cell, y + b * cell, z + d * cell)) ?? []) {
      const q = Math.hypot(full.position[u * 3] - x, full.position[u * 3 + 1] - y, full.position[u * 3 + 2] - z); if (q < least) { least = q; best = u; }
    }
    if (best < 0) throw new Error('nothing to paint from');
    const tinted = full.paint[best * 4 + 3];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) for (const u of near.get(key(x + a * cell, y + b * cell, z + d * cell)) ?? []) {
      const q = Math.hypot(full.position[u * 3] - x, full.position[u * 3 + 1] - y, full.position[u * 3 + 2] - z); if (q > least + 0.02 || full.paint[u * 4 + 3] !== tinted) continue;
      const k = 1 / (0.004 + q); total += k; plain += k; for (let e = 0; e < 3; e++) c[e] += full.paint[u * 4 + e] * k;
    }
    s.paint.set([c[0] / total, c[1] / total, c[2] / total, tinted], v * 4);
    for (const k of ['moves', 'j', 'w']) for (let e = 0; e < 4; e++) s[k][v * 4 + e] = full[k][best * 4 + e];
  }
  return thin(s, faces, FAR.triangles);
}

/** How this person stands on the map: arms down, their own height, head and legs. */
function standing(model, person) {
  const pose = person.pose, h = person.head / person.size ** 0.5, at = Object.fromEntries(model.bones.map((b, i) => [b.name, i]));
  const shift = { head: -NECK - 0.17 * Math.max(0, 1 - h), shinL: -person.leg, shinR: -person.leg, footL: -person.leg * 0.8, footR: -person.leg * 0.8 };
  const world = [], move = [];
  model.bones.forEach((b, i) => {
    const from = b.parent < 0 ? [0, 0, 0] : model.bones[b.parent].at, p = new THREE.Vector3(b.at[0] - from[0], b.at[1] - from[1] + (shift[b.name] ?? 0), b.at[2] - from[2]);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(pose[b.name] ?? [0, 0, 0]), 'YXZ')), s = b.name === 'head' ? h : 1;
    const local = new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s));
    world[i] = b.parent < 0 ? local : world[b.parent].clone().multiply(local);
    move[i] = world[i].clone().multiply(new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2]));
  });
  const joint = (name) => new THREE.Vector3().setFromMatrixPosition(world[at[name]]).multiplyScalar(person.size);
  return {
    joints: { hip: joint('thighL'), knee: joint('shinL'), shoulder: joint('armL') },
    pose(s) {
      const p = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), position = new Float32Array(s.position.length), normal = new Float32Array(s.normal.length);
      for (let v = 0; v < position.length / 3; v++) {
        p.fromArray(s.position, v * 3); n.fromArray(s.normal, v * 3); a.set(0, 0, 0); b.set(0, 0, 0);
        for (let k = 0; k < 4; k++) { const w = s.w[v * 4 + k]; if (!w) continue; const m = move[s.j[v * 4 + k]]; a.addScaledVector(p.clone().applyMatrix4(m), w); b.addScaledVector(n.clone().transformDirection(m), w); }
        a.multiplyScalar(person.size).toArray(position, v * 3); b.normalize().toArray(normal, v * 3);
      }
      return { index: s.index, position, normal, paint: s.paint, moves: s.moves };
    },
  };
}
