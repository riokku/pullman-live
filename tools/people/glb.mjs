// Packs the people into one .glb, squeezed with meshopt.
import { MeshoptEncoder } from 'meshoptimizer';

/** Corners are packed in thousandths of this many metres... */
const REACH = 2.4;

export async function writeGlb(people) {
  await MeshoptEncoder.ready;
  const json = {
    asset: { version: '2.0', generator: 'tools/people/make.mjs' }, extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], extensionsRequired: ['EXT_meshopt_compression', 'KHR_mesh_quantization'],
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }, { byteLength: 0, extensions: { EXT_meshopt_compression: { fallback: true } } }],
  };
  const chunks = []; let at = 0, loose = 0;
  const view = (data, count, stride, mode, target) => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength), packed = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode);
    const pad = (4 - (packed.length % 4)) % 4; chunks.push(packed, new Uint8Array(pad));
    json.bufferViews.push({ buffer: 1, byteOffset: loose, byteLength: bytes.length, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: at, byteLength: packed.length, byteStride: stride, count, mode } } });
    at += packed.length + pad; loose += bytes.length + ((4 - (bytes.length % 4)) % 4);
    return json.bufferViews.length - 1;
  };
  const accessor = (data, count, stride, componentType, type, normalized, more = {}) => {
    json.accessors.push({ bufferView: view(data, count, stride, type === 'SCALAR' ? 'TRIANGLES' : 'ATTRIBUTES', type === 'SCALAR' ? 34963 : 34962), componentType, count, type, ...(normalized ? { normalized } : {}), ...more });
    return json.accessors.length - 1;
  };
  for (const person of people) for (const [detail, s] of Object.entries(person.shapes)) {
    const index = Uint32Array.from(s.index), [remap, count] = MeshoptEncoder.reorderMesh(index, true, true);
    const place = (from, size, wide, Kind, by) => { const to = new Kind(count * wide); for (let v = 0; v < remap.length; v++) if (remap[v] !== 0xffffffff) for (let k = 0; k < size; k++) to[remap[v] * wide + k] = by(from[v * size + k], k); return to; };
    const p = place(s.position, 3, 4, Int16Array, (v) => Math.round((v / REACH) * 32767)), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
    for (let v = 0; v < count; v++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[v * 4 + k]); hi[k] = Math.max(hi[k], p[v * 4 + k]); }
    const attributes = {
      POSITION: accessor(p, count, 8, 5122, 'VEC3', true, { min: lo.map((v) => Math.max(v / 32767, -1)), max: hi.map((v) => v / 32767) }),
      NORMAL: accessor(place(s.normal, 3, 4, Int8Array, (v) => Math.round(v * 127)), count, 4, 5120, 'VEC3', true),
      _PAINTED: accessor(place(s.paint, 4, 4, Uint8Array, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), count, 4, 5121, 'VEC4', true),
      ...(s.moves ? { _MOVES: accessor(place(s.moves, 4, 4, Uint8Array, (v) => Math.round(v)), count, 4, 5121, 'VEC4', false) } : {}),
      // (Figures with bones, for the fight: see tools/invasion.)
      ...(s.j ? { JOINTS_0: accessor(place(s.j, 4, 4, Uint8Array, (v) => v), count, 4, 5121, 'VEC4', false), WEIGHTS_0: accessor(place(s.w, 4, 4, Uint8Array, (v) => Math.round(v * 255)), count, 4, 5121, 'VEC4', true) } : {}),
    };
    const indices = accessor(Uint16Array.from(index), index.length, 2, 5123, 'SCALAR', false);
    json.meshes.push({ name: `${person.name}_${detail}`, primitives: [{ attributes, indices }] });
    json.scenes[0].nodes.push(json.nodes.push({ name: `${person.name}_${detail}`, mesh: json.meshes.length - 1, scale: [REACH, REACH, REACH], extras: person.joints }) - 1);
  }
  json.buffers[0].byteLength = at; json.buffers[1].byteLength = loose;
  const text = new TextEncoder().encode(JSON.stringify(json)), room = Math.ceil(text.length / 4) * 4, all = new Uint8Array(12 + 8 + room + 8 + at), head = new DataView(all.buffer);
  head.setUint32(0, 0x46546c67, true); head.setUint32(4, 2, true); head.setUint32(8, all.length, true);
  head.setUint32(12, room, true); head.setUint32(16, 0x4e4f534a, true); all.fill(32, 20, 20 + room); all.set(text, 20);
  head.setUint32(20 + room, at, true); head.setUint32(24 + room, 0x004e4942, true);
  let o = 28 + room; for (const c of chunks) { all.set(c, o); o += c.length; }
  return all;
}
