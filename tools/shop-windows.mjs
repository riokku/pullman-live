// Finds the big street-level windows of the downtown shops, for the displays behind them (`src/shopWindows.ts`).
// Usage: node tools/shop-windows.mjs            writes src/shopPanes.json
//        node tools/shop-windows.mjs --list     prints them instead
//   Run it again when one of these models is made again. It reads the models; it never changes them.
//
// Each pane is [x, z, bottom, width, height, facing]: the middle of its foot on the map (metres), how high its
// foot is above the model's own ground, its size, and which way it looks out (radians; 0 is south, as in the map).
// The models' walls lean and twist a little, so after those come how far out the glass is from the pane's flat
// middle (centimetres), at COLUMNS + 1 places across for each of ROWS + 1 heights, from the foot up.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptDecoder } from 'meshoptimizer';
import { fileURLToPath } from 'node:url';

/** The shops with displays, by their model. */
export const SHOPS = [
  'neills_coffee', 'neills_flowers', 'main_north_shop', 'main_red_brick_block', 'creative_image_studio', 'main_grand_corner_shop', 'ricos',
  'hitek_nails', 'dregs_block', 'market_on_main', 'bridgeway_centre_west', 'bridgeway_centre_corner',
  'bl_bicycles', 'jh_printing', 'saunders_interiors', 'main_grey_shop', 'brused_books', 'main_buff_brick_three_storey', 'black_cypress_block', 'town_centre', 'etsi_bravo_corner',
];
const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** A shop window is at least this wide and tall, and starts no higher than this (metres). */
const WIDE = 1.15, TALL = 1, LOW = 1;
/** A door stands this close to its glass, and its frame this much past it on each side (metres). */
/** How finely a pane's leaning glass is followed. */
export const COLUMNS = 4, ROWS = 3;
const DOOR_REACH = 0.6, DOOR_FRAME = 0.12;

const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** A model's triangles of one material (its glass, or its wooden doors), in its own metres. */
async function trianglesOf(stem, material) {
  await MeshoptDecoder.ready;
  const file = readFileSync(`${ROOT}public/models/landmarks/${stem}.glb`), jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + jsonLength)), bin = file.subarray(28 + jsonLength);
  const read = (index) => {
    const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView], packed = view.extensions?.EXT_meshopt_compression, size = SIZES[a.type];
    const stride = (packed ?? view).byteStride ?? 0, out = [];
    let bytes;
    if (packed) {
      bytes = new Uint8Array(packed.count * packed.byteStride);
      MeshoptDecoder.decodeGltfBuffer(bytes, packed.count, packed.byteStride, bin.subarray(packed.byteOffset ?? 0, (packed.byteOffset ?? 0) + packed.byteLength), packed.mode, packed.filter);
    } else bytes = new Uint8Array(bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength));
    const Kind = ARRAYS[a.componentType], each = Kind.BYTES_PER_ELEMENT, step = stride || each * size;
    for (let i = 0; i < a.count; i++) {
      const row = new Kind(bytes.slice((a.byteOffset ?? 0) + i * step, (a.byteOffset ?? 0) + i * step + each * size).buffer);
      out.push(a.normalized ? [...row].map((n) => n / (2 ** (each * 8 - (Kind.name.startsWith('U') ? 0 : 1)) - 1)) : [...row]);
    }
    return out;
  };
  const triangles = [];
  for (const node of gltf.nodes) {
    if (node.mesh === undefined) continue;
    if (node.rotation || node.matrix) throw new Error(`${stem}: a turned node, which this can't read`);
    const s = node.scale ?? [1, 1, 1], t = node.translation ?? [0, 0, 0];
    for (const part of gltf.meshes[node.mesh].primitives) {
      if (!material.test(gltf.materials[part.material].name)) continue;
      const at = read(part.attributes.POSITION).map((p) => p.map((n, k) => n * s[k] + t[k]));
      const order = part.indices === undefined ? at.map((_, i) => i) : read(part.indices).map(([i]) => i);
      for (let i = 0; i < order.length; i += 3) triangles.push([at[order[i]], at[order[i + 1]], at[order[i + 2]]]);
    }
  }
  return triangles;
}

/** Joins triangles that share two corners into flat panes. */
function panesOf(triangles) {
  const key = (p) => p.map((n) => Math.round(n * 50)).join(), flat = [];
  for (const [a, b, c] of triangles) {
    const u = b.map((n, k) => n - a[k]), v = c.map((n, k) => n - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], size = Math.hypot(...n);
    if (size > 1e-6 && Math.abs(n[1] / size) < 0.3) flat.push({ points: [a, b, c], facing: Math.atan2(n[0], n[2]), area: size / 2 });
  }
  const panes = [];
  for (const tri of flat) {
    const keys = new Set(tri.points.map(key));
    const joins = panes.filter((p) => Math.cos(p.facing - tri.facing) > 0.995 && [...keys].filter((k) => p.keys.has(k)).length >= 2);
    const pane = { points: [...tri.points], keys, facing: tri.facing, area: tri.area };
    for (const other of joins) {
      pane.points.push(...other.points);
      other.keys.forEach((k) => pane.keys.add(k));
      pane.area += other.area;
      panes.splice(panes.indexOf(other), 1);
    }
    panes.push(pane);
  }
  return panes.map(({ points, facing, area }) => {
    const ax = Math.cos(facing), az = -Math.sin(facing), along = points.map((p) => p[0] * ax + p[2] * az), ys = points.map((p) => p[1]);
    const left = Math.min(...along), right = Math.max(...along), bottom = Math.min(...ys), top = Math.max(...ys), out = points[0][0] * Math.sin(facing) + points[0][2] * Math.cos(facing);
    const middle = (left + right) / 2;
    return { points, x: middle * ax + out * Math.sin(facing), z: middle * az + out * Math.cos(facing), bottom, width: right - left, height: top - bottom, facing, full: area / ((right - left) * (top - bottom)) };
  });
}

/** What's left of a pane on each side of the doors in it. */
function besideDoors(pane, doors) {
  const ax = Math.cos(pane.facing), az = -Math.sin(pane.facing), ox = Math.sin(pane.facing), oz = Math.cos(pane.facing);
  let parts = [[-pane.width / 2, pane.width / 2]];
  for (const door of doors) {
    const near = door.filter((p) => Math.abs((p[0] - pane.x) * ox + (p[2] - pane.z) * oz) < DOOR_REACH);
    if (near.length < 3) continue;
    const along = near.map((p) => (p[0] - pane.x) * ax + (p[2] - pane.z) * az), from = Math.min(...along) - DOOR_FRAME, to = Math.max(...along) + DOOR_FRAME;
    parts = parts.flatMap(([a, b]) => (to <= a || from >= b ? [[a, b]] : [[a, from], [to, b]]));
  }
  return parts.filter(([a, b]) => b - a >= WIDE).map(([a, b]) => ({ ...pane, width: b - a, x: pane.x + ((a + b) / 2) * ax, z: pane.z + ((a + b) / 2) * az }));
}

/** How far out the glass is at each place on a pane (centimetres): on the triangle that's there, or the nearest corner. */
function leanOf(pane) {
  const ax = Math.cos(pane.facing), az = -Math.sin(pane.facing), ox = Math.sin(pane.facing), oz = Math.cos(pane.facing), lean = [];
  const flat = pane.points.map((p) => [(p[0] - pane.x) * ax + (p[2] - pane.z) * az, p[1] - pane.bottom, (p[0] - pane.x) * ox + (p[2] - pane.z) * oz]);
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++) {
      // (Just inside the edge, as the glass's own edges aren't quite straight.)
      const u = (column / COLUMNS - 0.5) * pane.width * 0.96, v = pane.height * (0.02 + (row / ROWS) * 0.96);
      let best = -Infinity, out = 0;
      for (let i = 0; i < flat.length; i += 3) {
        const [a, b, c] = flat.slice(i, i + 3), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        if (Math.abs(d) < 1e-9) continue;
        const p = ((b[1] - c[1]) * (u - c[0]) + (c[0] - b[0]) * (v - c[1])) / d, q = ((c[1] - a[1]) * (u - c[0]) + (a[0] - c[0]) * (v - c[1])) / d, r = 1 - p - q, inside = Math.min(p, q, r);
        if (inside > best) { best = inside; out = p * a[2] + q * b[2] + r * c[2]; }
      }
      lean.push(Math.round(out * 1000) / 10);
    }
  }
  return lean;
}

/** Every shop's display windows, by model, each row in order along the street. */
export async function shopPanes() {
  const list = readFileSync(`${ROOT}src/landmarks.ts`, 'utf8'), shops = {};
  for (const stem of SHOPS) {
    const [, x, z, turn] = list.match(new RegExp(`landmarks/${stem}\\.glb', x: (-?[\\d.]+), z: (-?[\\d.]+), rotationDegrees: (-?[\\d.]+)`));
    if (+turn !== 0) throw new Error(`${stem} is turned, which this can't read`);
    const doors = await trianglesOf(stem, /_paint_wood/);
    shops[stem] = panesOf(await trianglesOf(stem, /_paint_glass/))
      .filter((p) => p.width >= WIDE && p.height >= TALL && p.bottom < LOW && p.full > 0.9)
      .flatMap((p) => besideDoors(p, doors))
      .map((p) => [...[+x + p.x, +z + p.z, p.bottom, p.width, p.height, p.facing].map((n) => +n.toFixed(2)), ...leanOf(p)])
      .sort((a, b) => a[5] - b[5] || a[0] - b[0] || a[1] - b[1]);
  }
  return shops;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const shops = await shopPanes();
  if (process.argv.includes('--list')) for (const [stem, panes] of Object.entries(shops)) { console.log(stem); for (const p of panes) console.log('  ', p.join('  ')); }
  else writeFileSync(`${ROOT}src/shopPanes.json`, `{\n${Object.entries(shops).map(([stem, panes]) => `  "${stem}": [\n${panes.map((p) => `    ${JSON.stringify(p)}`).join(',\n')}\n  ]`).join(',\n')}\n}\n`);
}
