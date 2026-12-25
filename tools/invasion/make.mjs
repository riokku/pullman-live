// Sculpts the fight's characters with their bones, and writes them to public/models/invasion/cast.glb:
//   node tools/invasion/make.mjs     (under a minute)
import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { cook } from '../people/body.mjs';
import { writeGlb } from '../people/glb.mjs';
import { farmer } from './farmer.mjs';
import { roly } from './foes.mjs';
import { drift } from './drift.mjs';
import { light } from './light.mjs';
import { snap } from './snap.mjs';

/** Everyone in the fight, how many triangles they're drawn with, and how they're made that light. */
const CAST = { cook: [cook, 13000, thin], roly: [roly, 3600, thin], farmer: [farmer, 13000, light], snap: [snap, 3600, light], drift: [drift, 3600, light] };
const out = new URL('../../public/models/invasion/', import.meta.url);

await MeshoptSimplifier.ready;
const cast = await Promise.all(Object.entries(CAST).map(async ([name, [sculpt, triangles, lighten]]) => {
  const model = await sculpt().build(), shape = await lighten(model, triangles);
  console.log(name, model.out.i.length / 3, '->', shape.index.length / 3, 'triangles');
  return { name, shapes: { close: shape }, joints: { bones: model.bones.map((b) => ({ name: b.name, parent: b.parent, at: b.at.map((v) => Math.round(v * 1e4) / 1e4) })) } };
}));
mkdirSync(out, { recursive: true });
const glb = await writeGlb(cast);
writeFileSync(new URL('cast.glb', out), glb);
console.log(Math.round(glb.length / 1024), 'KB');

/** Fewer triangles, keeping the shape, the paint and the way it bends. */
function thin({ out: o }, triangles) {
  const count = o.p.length / 3, extra = new Float32Array(count * 7);
  for (let v = 0; v < count; v++) {
    for (let k = 0; k < 3; k++) { extra[v * 7 + k] = o.n[v * 3 + k]; extra[v * 7 + 3 + k] = o.c[v * 3 + k]; }
    extra[v * 7 + 6] = o.g[v];
  }
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(o.i), Float32Array.from(o.p), 3, extra, 7, [0.25, 0.25, 0.25, 0.9, 0.9, 0.9, 0.3], null, triangles * 3, 1, ['Prune']);
  const used = new Map(), order = [], index = Array.from(kept, (v) => { if (!used.has(v)) { used.set(v, order.length); order.push(v); } return used.get(v); });
  const pick = (from, size) => { const to = new Float32Array(order.length * size); order.forEach((v, i) => { for (let k = 0; k < size; k++) to[i * size + k] = from[v * size + k]; }); return to; };
  const c = pick(o.c, 3), paint = new Float32Array(order.length * 4);
  order.forEach((v, i) => paint.set([c[i * 3], c[i * 3 + 1], c[i * 3 + 2], o.g[v]], i * 4));
  return { index, position: pick(o.p, 3), normal: pick(o.n, 3), paint, j: pick(o.j, 4), w: pick(o.w, 4) };
}
