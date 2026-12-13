// Finds Pullman's real trees in the USGS 3DEP lidar point cloud (project
// WA_6County_A24, flown Sept–Dec 2024, the same survey as the hills) and
// writes public/data/trees.json: where each tree stands, how tall it is, how
// wide its crown is, and whether it looks like an evergreen.
//
// How: the laser hits the ground and everything on it. For every square metre
// we keep the lowest ground hit and the highest other hit; the difference is
// how tall whatever stands there is. Tall things that aren't buildings, where
// the laser also hit branches at most heights between the top and the ground,
// are trees (a roof has nothing under it, and overhead wires sit at only two
// or three heights). Each local high point is
// one treetop. Evergreens have pointed crowns, so their height drops off
// steadily from the top, where a leafy tree's crown is rounder.
//
// The tiles (about 2.6 GB) are downloaded once into tools/.cache/lidar-points.
import { readFile, writeFile, mkdir, readdir, rename } from 'node:fs/promises';
import { existsSync, createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import proj4 from 'proj4';
import { createLazPerf } from 'laz-perf';
import { AREA, toLocal } from './area.mjs';
import { findBushes, MIN_BUSH, MAX_BUSH } from './bushes.mjs';

const CACHE = 'tools/.cache/lidar-points';
const TILE_LIST =
  'https://tnmaccess.nationalmap.gov/api/v1/products?datasets=Lidar%20Point%20Cloud%20(LPC)&outputFormat=JSON&max=300' +
  `&bbox=${AREA.west},${AREA.south},${AREA.east},${AREA.north}`;
const PROJECT = 'WA_6County_A24';
// NAD83(HARN) / Washington South (US survey feet), EPSG:2927, from the tiles' own description.
const STATE_PLANE = '+proj=lcc +lat_0=45.3333333333333 +lon_0=-120.5 +lat_1=47.3333333333333 +lat_2=45.8333333333333 ' +
  '+x_0=500000.0001016 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=us-ft +no_defs';
const FOOT = 0.3048006096012192;

const CELL = 1; // metres
const MIN_TREE = 3; // metres: anything shorter is a bush, a car or a fence
/** Bushes letting less of the laser through to the ground than this are evergreens (tools/bushes.mjs). */
const EVERGREEN_THROUGH = 0.15;
const NOISE = new Set([7, 18]);
const GROUND = 2, WATER = 9, BUILDING = 6, BRIDGE = 17;

// ---- The grid over the map area (x = east, z = south, metres) ----
const map = JSON.parse(await readFile('public/data/map.json', 'utf8'));
const nw = toLocal(AREA.north, AREA.west), se = toLocal(AREA.south, AREA.east);
const minX = Math.floor(nw.x), minZ = Math.floor(nw.z);
const cols = Math.ceil(se.x - minX) + 1, rows = Math.ceil(se.z - minZ) + 1;
const cells = cols * rows;
const ground = new Float32Array(cells).fill(Infinity);
const top = new Float32Array(cells).fill(-Infinity);
const hits = new Uint16Array(cells); // non-ground hits
const layers = new Uint32Array(cells); // which metres above the ground have hits (bit n: n to n+1 m up)
const solid = new Uint8Array(cells); // buildings, water and bridges
const groundHits = new Uint16Array(cells);
const low = new Uint16Array(cells); // hits low enough for a bush (tools/bushes.mjs)...
const lowMulti = new Uint16Array(cells); // ...and how many of them came back more than once, as through leaves

// ---- Download the tiles ----
async function tiles() {
  await mkdir(CACHE, { recursive: true });
  const list = await (await fetch(TILE_LIST)).json();
  const urls = list.items.map((i) => i.downloadURL).filter((u) => u?.includes(`/${PROJECT}/`));
  const files = [];
  for (const url of urls) {
    const file = `${CACHE}/${url.split('/').pop()}`;
    if (!existsSync(file)) {
      console.log(`Downloading ${url.split('/').pop()} (${files.length + 1}/${urls.length})…`);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url} -> ${res.status}`);
      await pipeline(Readable.fromWeb(res.body), createWriteStream(`${file}.part`));
      await rename(`${file}.part`, file);
    }
    files.push(file);
  }
  return files;
}

/** State-plane feet to map metres: a straight-line fit over one tile is accurate to millimetres. */
function tileToLocal(minE, minN, maxE, maxN) {
  const at = (e, n) => { const [lon, lat] = proj4(STATE_PLANE, 'WGS84', [e, n]); return toLocal(lat, lon); };
  const o = at(minE, minN), ex = at(maxE, minN), ny = at(minE, maxN);
  const de = maxE - minE, dn = maxN - minN;
  const ax = (ex.x - o.x) / de, az = (ex.z - o.z) / de, bx = (ny.x - o.x) / dn, bz = (ny.z - o.z) / dn;
  return (e, n) => [o.x + (e - minE) * ax + (n - minN) * bx, o.z + (e - minE) * az + (n - minN) * bz];
}

/** Calls `visit(cell, height, class, returns)` for every point in the map area that isn't noise. */
async function readTile(laz, file, visit) {
  const bytes = await readFile(file);
  const head = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const scale = [head.getFloat64(131, true), head.getFloat64(139, true), head.getFloat64(147, true)];
  const offset = [head.getFloat64(155, true), head.getFloat64(163, true), head.getFloat64(171, true)];
  const [maxE, minE, maxN, minN] = [179, 187, 195, 203].map((at) => head.getFloat64(at, true));
  const toMap = tileToLocal(minE, minN, maxE, maxN);
  const filePtr = laz._malloc(bytes.length);
  laz.HEAPU8.set(bytes, filePtr);
  const zip = new laz.LASZip();
  zip.open(filePtr, bytes.length);
  const length = zip.getPointLength(), count = zip.getCount(), format = zip.getPointFormat();
  if (format < 6) throw new Error(`${file}: expected LAS 1.4 points (format 6+), got ${format}`);
  const pointPtr = laz._malloc(length);
  let kept = 0;
  for (let i = 0; i < count; i++) {
    zip.getPoint(pointPtr);
    const p = new DataView(laz.HEAPU8.buffer, pointPtr, length);
    const cls = p.getUint8(16);
    if (NOISE.has(cls)) continue;
    const e = p.getInt32(0, true) * scale[0] + offset[0];
    const n = p.getInt32(4, true) * scale[1] + offset[1];
    const [x, z] = toMap(e, n);
    const c = Math.floor((x - minX) / CELL), r = Math.floor((z - minZ) / CELL);
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    const at = r * cols + c;
    kept++;
    visit(at, (p.getInt32(8, true) * scale[2] + offset[2]) * FOOT, cls, p.getUint8(14) >> 4);
  }
  laz._free(pointPtr);
  laz._free(filePtr);
  zip.delete();
  return kept;
}

/** Fills gaps in the ground (under buildings) from the nearest ground around, coarsest first. */
function fillGround() {
  let level = { grid: ground, cols, rows };
  const levels = [level];
  while (level.cols > 2 && level.rows > 2) {
    const c2 = Math.ceil(level.cols / 2), r2 = Math.ceil(level.rows / 2);
    const g = new Float32Array(c2 * r2).fill(Infinity);
    for (let r = 0; r < r2; r++) for (let c = 0; c < c2; c++) {
      let sum = 0, n = 0;
      for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 2; dc++) {
        const rr = r * 2 + dr, cc = c * 2 + dc;
        if (rr >= level.rows || cc >= level.cols) continue;
        const v = level.grid[rr * level.cols + cc];
        if (v !== Infinity) { sum += v; n++; }
      }
      if (n) g[r * c2 + c] = sum / n;
    }
    level = { grid: g, cols: c2, rows: r2 };
    levels.push(level);
  }
  for (let i = levels.length - 2; i >= 0; i--) {
    const fine = levels[i], coarse = levels[i + 1];
    for (let r = 0; r < fine.rows; r++) for (let c = 0; c < fine.cols; c++) {
      const at = r * fine.cols + c;
      if (fine.grid[at] === Infinity) fine.grid[at] = coarse.grid[(r >> 1) * coarse.cols + (c >> 1)];
    }
  }
}

/** Marks OpenStreetMap's buildings (and a metre round them) and water as solid, so roofs aren't trees. */
function markFromMap() {
  const fill = (p, grow) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    for (let z = Math.floor(z0 - grow); z <= z1 + grow; z++) {
      const r = z - minZ;
      if (r < 0 || r >= rows) continue;
      // Where this row crosses the outline.
      const xs = [];
      for (let i = 0; i < p.length - 2; i += 2) {
        const za = p[i + 1], zb = p[i + 3];
        if ((za <= z + 0.5) !== (zb <= z + 0.5)) xs.push(p[i] + ((z + 0.5 - za) / (zb - za)) * (p[i + 2] - p[i]));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.floor(xs[k] - grow); x <= xs[k + 1] + grow; x++) {
          const c = x - minX;
          if (c >= 0 && c < cols) solid[r * cols + c] = 1;
        }
      }
    }
  };
  for (const b of map.buildings) fill(b.p, 1);
  for (const a of map.areas) if (a.k === 'water') fill(a.p, 0);
}

/** How tall the trees are in each square metre (0 where there are none), lightly smoothed. */
function canopy() {
  const raw = new Float32Array(cells);
  for (let i = 0; i < cells; i++) {
    if (solid[i] || top[i] === -Infinity) continue;
    const h = top[i] - ground[i];
    if (h >= MIN_TREE) raw[i] = Math.min(h, 60);
  }
  // Hits at most heights from 2 m up to the top, nearby: branches.
  const filled = new Float32Array(raw);
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const at = r * cols + c;
    if (!raw[at]) continue;
    let seen = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) seen |= layers[at + dr * cols + dc];
    const span = Math.min(31, Math.floor(raw[at])) - 2;
    let heights = 0;
    for (let b = 2; b < 2 + span; b++) if (seen & (1 << b)) heights++;
    if (heights < Math.max(3, span * 0.4)) filled[at] = 0;
  }
  raw.set(filled);
  // Wires and poles are a line of single squares; a crown fills the squares around it.
  const bushy = new Float32Array(cells);
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const at = r * cols + c;
    if (!raw[at]) continue;
    let around = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (raw[at + dr * cols + dc]) around++;
    if (around >= 6) bushy[at] = raw[at];
  }
  // Put back the crowns' edges.
  const kept = new Float32Array(cells);
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const at = r * cols + c;
    if (!raw[at]) continue;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (bushy[at + dr * cols + dc]) kept[at] = raw[at];
  }
  const out = new Float32Array(cells);
  const w = [1, 2, 1];
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const at = r * cols + c;
    if (!kept[at]) continue;
    let sum = 0, n = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const v = kept[at + dr * cols + dc];
      if (v) { const k = w[dr + 1] * w[dc + 1]; sum += v * k; n += k; }
    }
    out[at] = sum / n;
  }
  return out;
}

/** Each treetop: a high point with nothing taller within a distance that grows with its height. */
function treetops(chm) {
  const trees = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const h = chm[r * cols + c];
    if (h < MIN_TREE) continue;
    const reach = Math.min(6, Math.max(1.5, 0.8 + h * 0.12));
    const R = Math.ceil(reach);
    let highest = true;
    for (let dr = -R; dr <= R && highest; dr++) for (let dc = -R; dc <= R; dc++) {
      if ((dr || dc) && dr * dr + dc * dc <= reach * reach) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
        const v = chm[rr * cols + cc];
        // Ties go to the first one found, so a flat top makes one tree.
        if (v > h || (v === h && (dr < 0 || (dr === 0 && dc < 0)))) { highest = false; break; }
      }
    }
    if (highest) trees.push(crown(chm, r, c, h));
  }
  return trees;
}

/** How wide the crown is, and how pointed (evergreens drop away steadily from the top). */
function crown(chm, r, c, h) {
  const dirs = 8, ends = [];
  let shoulder = 0, shoulders = 0;
  for (let k = 0; k < dirs; k++) {
    const a = (k / dirs) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let last = h, end = 0.5;
    for (let d = 1; d <= Math.min(14, h * 0.6 + 2); d++) {
      const rr = Math.round(r + dz * d), cc = Math.round(c + dx * d);
      if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) break;
      const v = chm[rr * cols + cc];
      if (v < h * 0.35 || v > last + 0.6) break; // the crown's edge, or the next tree rising
      last = Math.min(last, v);
      end = d;
    }
    ends.push(end);
  }
  const radius = Math.max(1, ends.reduce((s, e) => s + e, 0) / dirs);
  // Height halfway out to the crown's edge, compared with the top.
  for (let k = 0; k < dirs; k++) {
    const a = (k / dirs) * Math.PI * 2, d = radius / 2;
    const rr = Math.round(r + Math.sin(a) * d), cc = Math.round(c + Math.cos(a) * d);
    if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
    const v = chm[rr * cols + cc];
    if (v) { shoulder += v; shoulders++; }
  }
  const drop = shoulders ? (h - shoulder / shoulders) / (radius / 2) : 0; // metres lost per metre out
  // A crown reaches out most ways (less where it meets a neighbour); a line of wires
  // reaches far only two ways, along itself.
  const sorted = [...ends].sort((p, q) => p - q);
  const round = sorted[5] * 3 >= sorted[7];
  return { x: minX + c + 0.5, z: minZ + r + 0.5, height: h, radius, drop, round };
}

/** True on a road (trees overhang streets; their trunks stand beside them). */
function onRoad() {
  const roadCell = new Uint8Array(cells);
  for (const road of map.roads) {
    if (road.k === 'path') continue;
    const half = road.w / 2;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const [ax, az, bx, bz] = road.p.slice(i, i + 4);
      const len = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= len; s += 0.5) {
        const x = ax + ((bx - ax) * s) / (len || 1), z = az + ((bz - az) * s) / (len || 1);
        for (let dz = -half; dz <= half; dz++) for (let dx = -half; dx <= half; dx++) {
          if (dx * dx + dz * dz > half * half) continue;
          const c = Math.floor(x + dx - minX), r = Math.floor(z + dz - minZ);
          if (c >= 0 && r >= 0 && c < cols && r < rows) roadCell[r * cols + c] = 1;
        }
      }
    }
  }
  return (x, z) => roadCell[Math.floor(z - minZ) * cols + Math.floor(x - minX)] === 1;
}

// `--cached` tries it on just the tiles already downloaded, without fetching the rest.
const files = process.argv.includes('--cached')
  ? (await readdir(CACHE)).filter((f) => f.endsWith('.laz')).map((f) => `${CACHE}/${f}`)
  : await tiles();
const laz = await createLazPerf();
let points = 0;
// First the ground and the tops...
const firstLook = (at, h, cls) => {
  if (cls === GROUND) { if (h < ground[at]) ground[at] = h; if (groundHits[at] < 65535) groundHits[at]++; return; }
  if (cls === WATER || cls === BUILDING || cls === BRIDGE) { solid[at] = 1; return; }
  if (h > top[at]) top[at] = h;
  if (hits[at] < 65535) hits[at]++;
};
for (const [i, file] of files.entries()) {
  points += await readTile(laz, file, firstLook);
  console.log(`read ${file.split('/').pop()} (${i + 1}/${files.length}), ${(points / 1e6).toFixed(0)} M points in the area so far`);
}
fillGround();
// ...then, knowing both, what's in between.
const secondLook = (at, h, cls, returns) => {
  if (cls === GROUND) return;
  const up = h - ground[at];
  const metre = Math.floor(up);
  if (metre >= 0) layers[at] |= 1 << Math.min(31, metre);
  if (cls === WATER || cls === BUILDING || cls === BRIDGE || up < MIN_BUSH / 2 || up >= MAX_BUSH || low[at] === 65535) return;
  low[at]++;
  if (returns > 1) lowMulti[at]++;
};
for (const [i, file] of files.entries()) {
  await readTile(laz, file, secondLook);
  console.log(`looked between ground and top in ${i + 1}/${files.length}`);
}
markFromMap();
const chm = canopy();
const road = onRoad();
const found = treetops(chm);
// A lone high point (a wire, a pole, a lamp) has hardly any crown.
const trees = found.filter((t) => t.radius >= 1.5 && t.round && !road(t.x, t.z));
// Evergreens have pointed crowns: they lose about a metre of height for each metre out from the top.
const evergreen = (t) => t.drop >= 0.9 && t.height >= 5;

const round1 = (v) => Math.round(v * 10) / 10;
await writeFile('public/data/trees.json', JSON.stringify({
  source: `USGS 3DEP lidar point cloud, project ${PROJECT} (flown Sept–Dec 2024)`,
  fields: 'x, z (m, as in map.json), height (m), crown radius (m), evergreen (1) or leafy (0)',
  // Whole metres across (the grid is a metre), tenths of a metre up and out.
  trees: trees.flatMap((t) => [Math.round(t.x), Math.round(t.z), round1(t.height), round1(t.radius), evergreen(t) ? 1 : 0]),
}));
const ever = trees.filter(evergreen).length;
console.log(`${trees.length} trees (${found.length - trees.length} over roads or too thin left out), ${ever} evergreen, ${trees.length - ever} leafy, from ${files.length} tiles`);

// The bushes and hedges (tools/bushes.mjs).
const bushes = findBushes({ cols, rows, minX, minZ, ground, top, solid, low, lowMulti, groundHits, canopy: chm, road });
// Evergreen shrubs are dense all year: hardly any of the laser gets through them to the ground.
const evergreenBush = (b) => b.through < EVERGREEN_THROUGH;
await writeFile('public/data/bushes.json', JSON.stringify({
  source: `USGS 3DEP lidar point cloud, project ${PROJECT} (flown Sept–Dec 2024)`,
  fields: 'x, z (m, as in map.json), height (m), radius (m), evergreen (1) or leafy (0)',
  bushes: bushes.flatMap((b) => [b.x, b.z, round1(b.height), round1(b.radius), evergreenBush(b) ? 1 : 0]),
}));
const everBushes = bushes.filter(evergreenBush).length;
console.log(`${bushes.length} bushes, ${everBushes} evergreen, ${bushes.length - everBushes} leafy`);
if (process.argv.includes('--bush-stats')) {
  const hist = (key, step) => {
    const counts = new Map();
    for (const b of bushes) { const k = Math.floor(b[key] / step) * step; counts.set(k, (counts.get(k) ?? 0) + 1); }
    console.log(key, [...counts].sort((p, q) => p[0] - q[0]).map(([k, n]) => `${k.toFixed(2)}:${n}`).join(' '));
  };
  hist('height', 0.25); hist('radius', 0.25); hist('through', 0.05);
}

// `--picture=x,z,metres` draws a square (400 m unless given) around a spot for checking by eye
// (tools/.cache/trees-check.png): tree height in grey, buildings dark, each found tree a cross with a ring as wide as its crown (white for evergreens, black for leafy trees),
// and each bush a small ring.
const picture = process.argv.find((a) => a.startsWith('--picture='));
if (picture) {
  const { toPng } = await import('./terrain-codec.mjs');
  const [cx, cz, metres = 400] = picture.slice(10).split(',').map(Number);
  const size = 600, k = metres / size, img = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = Math.floor(cx - metres / 2 + x * k - minX), r = Math.floor(cz - metres / 2 + y * k - minZ);
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    const at = r * cols + c;
    img[y * size + x] = solid[at] ? 25 : chm[at] ? 70 + Math.min(130, chm[at] * 6) : 0;
  }
  for (const t of trees) {
    const x = Math.round((t.x - cx + metres / 2) / k), y = Math.round((t.z - cz + metres / 2) / k);
    // A ring the size of the crown, and a cross on the top.
    for (let a = 0; a < 40; a++) {
      const px = Math.round(x + Math.cos(a / 40 * 6.283) * t.radius / k), py = Math.round(y + Math.sin(a / 40 * 6.283) * t.radius / k);
      if (px >= 0 && py >= 0 && px < size && py < size) img[py * size + px] = evergreen(t) ? 255 : 0;
    }
    for (let d = -2; d <= 2; d++) for (const [px, py] of [[x + d, y], [x, y + d]]) {
      if (px >= 0 && py >= 0 && px < size && py < size) img[py * size + px] = evergreen(t) ? 255 : 230;
    }
  }
  // Each bush a small ring (white for evergreens, mid grey for leafy ones).
  for (const b of bushes) {
    const x = (b.x - cx + metres / 2) / k, y = (b.z - cz + metres / 2) / k;
    for (let a = 0; a < 24; a++) {
      const px = Math.round(x + Math.cos(a / 24 * 6.283) * b.radius / k), py = Math.round(y + Math.sin(a / 24 * 6.283) * b.radius / k);
      if (px >= 0 && py >= 0 && px < size && py < size) img[py * size + px] = evergreenBush(b) ? 255 : 150;
    }
  }
  await writeFile('tools/.cache/trees-check.png', await toPng(img, size));
}
