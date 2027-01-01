// Softens Apex Cannabis's green and gives its walls trim (decision 0304): a grey foot, a cream band
// under the roof edge with a shadow line, corner boards and two downpipes at the back. It adds to the
// painted model that brick_hall.py made, which has no picture of its own.
// usage: node apex_cannabis_trim.mjs <model .glb> <out .glb>
// needs: npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [, , from, to] = process.argv;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(from);
await doc.transform(dequantize());
const root = doc.getRoot(), node = root.listNodes()[0], scale = node.getScale()[0], offset = node.getTranslation();

// A painted green gone a little soft in the sun (linear, like every colour in the models).
root.listMaterials().find((m) => m.getName().endsWith('_0_paint_trim')).setBaseColorFactor([0.15, 0.36, 0.17, 1]);

/** The walls, from the map's outline, in metres from the model's place on the map (x east, z south). */
const AT = [330.35, -918.78];
const RING = [[325.9, -914.7], [327.4, -918.2], [321.4, -920.8], [325, -929], [343.8, -920.8], [338.6, -909.2]].map(([x, z]) => [x - AT[0], z - AT[1]]);
const TOP = 4.43;
/** One repeat of the sheet's trim tile (metres). */
const TILE = 3;
const turn = Math.sign(RING.reduce((sum, [x, z], i) => { const [u, w] = RING[(i + 1) % RING.length]; return sum + x * w - u * z; }, 0));

const made = { positions: [], colours: [], uvs: [], indices: [] };
function quad(points, uvs, low, high) {
  const first = made.positions.length / 3;
  points.forEach((p, i) => {
    made.positions.push(...p.map((v, k) => (v - offset[k]) / scale));
    const c = i < 2 ? low : high;
    made.colours.push(...c, 1);
    made.uvs.push(...uvs[i]);
  });
  made.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
}
const shade = (c, k) => c.map((v) => v * k);

/** A flat band standing `out` from wall `i`, from `a` to `b` metres along it, closed above and below. */
function band(i, a, b, bottom, top, out, colour) {
  const p = RING[i], q = RING[(i + 1) % RING.length], length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const d = [(q[0] - p[0]) / length, (q[1] - p[1]) / length], n = [d[1] * turn, -d[0] * turn];
  const at = (s, o, y) => [p[0] + d[0] * s + n[0] * o, y, p[1] + d[1] * s + n[1] * o];
  const face = (c, uvs, low, high) => (turn > 0 ? quad([c[1], c[0], c[3], c[2]], [uvs[1], uvs[0], uvs[3], uvs[2]], low, high) : quad(c, uvs, low, high));
  const uv = (s, y) => [s / TILE, y / TILE];
  face([at(a, out, bottom), at(b, out, bottom), at(b, out, top), at(a, out, top)], [uv(a, bottom), uv(b, bottom), uv(b, top), uv(a, top)], shade(colour, 0.86), colour);
  face([at(a, out, top), at(b, out, top), at(b, -0.02, top), at(a, -0.02, top)], [uv(a, 0), uv(b, 0), uv(b, 0.1), uv(a, 0.1)], colour, colour);
  face([at(a, -0.02, bottom), at(b, -0.02, bottom), at(b, out, bottom), at(a, out, bottom)], [uv(a, 0), uv(b, 0), uv(b, 0.1), uv(a, 0.1)], shade(colour, 0.6), shade(colour, 0.6));
  for (const [s, back] of [[a, true], [b, false]]) {
    const near = at(s, back ? -0.02 : out, bottom), far = at(s, back ? out : -0.02, bottom);
    const up = (v) => [v[0], top, v[2]];
    face([near, far, up(far), up(near)], [uv(0, bottom), uv(0.1, bottom), uv(0.1, top), uv(0, top)], shade(colour, 0.7), shade(colour, 0.8));
  }
}

const CREAM = [0.82, 0.76, 0.62], FOOT = [0.3, 0.3, 0.28], SHADOW = [0.11, 0.25, 0.12];
RING.forEach((p, i) => {
  const q = RING[(i + 1) % RING.length], length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  band(i, -0.05, length + 0.05, -1.5, 0.9, 0.05, FOOT);
  band(i, -0.07, length + 0.07, TOP - 0.55, TOP - 0.02, 0.07, CREAM);
  band(i, 0, length, TOP - 0.66, TOP - 0.55, 0.03, SHADOW);
  if (length > 5) for (const s of [0, length - 0.2]) band(i, s, s + 0.2, 0.9, TOP - 0.55, 0.045, CREAM);
});
// Downpipes on the long back wall.
for (const s of [5.2, 15]) band(3, s, s + 0.11, 0.1, TOP - 0.55, 0.13, shade(CREAM, 0.85));

const buffer = root.listBuffers()[0], accessor = (array, type) => doc.createAccessor().setArray(array).setType(type).setBuffer(buffer);
const material = doc.createMaterial('apex_cannabis_8_paint_trim').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.9).setMetallicFactor(0);
node.getMesh().addPrimitive(doc.createPrimitive().setMaterial(material)
  .setAttribute('POSITION', accessor(new Float32Array(made.positions), 'VEC3'))
  .setAttribute('COLOR_0', accessor(new Float32Array(made.colours), 'VEC4'))
  .setAttribute('TEXCOORD_0', accessor(new Float32Array(made.uvs), 'VEC2'))
  .setIndices(accessor(new Uint16Array(made.indices), 'SCALAR')));
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(to, doc);
