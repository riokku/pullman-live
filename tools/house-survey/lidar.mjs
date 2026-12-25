// Step 2: reads the USGS lidar over the hill and keeps the points a roof could have: hits near a house
// that aren't the ground, where the laser came back only once (it comes back several times through leaves).
// The tiles (about 45 MB each) are read straight from the web and not kept.
import { closeSync, openSync, writeSync } from 'node:fs';
import proj4 from 'proj4';
import { createLazPerf } from 'laz-perf';
import { toLocal } from '../area.mjs';
import { BASE, bounds, load, makeCache, toLonLat } from './shared.mjs';

const TILES = 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/WA_6County_A24/WA_6County_1_A24/LAZ/USGS_LPC_WA_6County_A24_';
/** Each tile is this many feet square, and named after its south-west corner. */
const TILE = 2250;
// NAD83(HARN) / Washington South (US survey feet), as in tools/fetch-trees.mjs.
const STATE_PLANE = '+proj=lcc +lat_0=45.3333333333333 +lon_0=-120.5 +lat_1=47.3333333333333 +lat_2=45.8333333333333 ' +
  '+x_0=500000.0001016 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=us-ft +no_defs';
const FOOT = 0.3048006096012192;
const GROUND = 2, NOISE = new Set([7, 18]);
/** Points are kept this far round each house (metres): its outline may be a few metres out. */
const ROUND = 5;

/** Which square metres are near a house. */
function nearHouses(houses) {
  const [west, north, east, south] = bounds(houses.map((h) => h.ring), ROUND + 1).map(Math.floor), wide = east - west + 2, deep = south - north + 2;
  const near = new Uint8Array(wide * deep);
  for (const { ring } of houses) {
    const [x0, z0, x1, z1] = bounds([ring], ROUND);
    for (let z = Math.floor(z0) - north; z < z1 - north; z++) near.fill(1, z * wide + Math.floor(x0) - west, z * wide + Math.ceil(x1) - west);
  }
  return (x, z) => x > west && z > north && x < east && z < south && near[Math.floor(z - north) * wide + Math.floor(x - west)] === 1;
}

function tilesOver(houses) {
  const names = new Set();
  for (const { ring } of houses) for (const [x, z] of ring) for (const [a, b] of [[-ROUND, -ROUND], [ROUND, -ROUND], [-ROUND, ROUND], [ROUND, ROUND]]) {
    const [e, n] = proj4('WGS84', STATE_PLANE, toLonLat(x + a, z + b)).map((feet) => Math.floor(feet / TILE) * TILE);
    names.add(`w${e}n${n}`);
  }
  return [...names].sort();
}

/** Tile feet to map metres: a straight-line fit over one tile is accurate to millimetres. */
function feetToMap(e0, n0, e1, n1) {
  const at = (e, n) => { const [lon, lat] = proj4(STATE_PLANE, 'WGS84', [e, n]); return toLocal(lat, lon); };
  const o = at(e0, n0), e = at(e1, n0), n = at(e0, n1);
  return (x, y) => {
    const u = (x - e0) / (e1 - e0), v = (y - n0) / (n1 - n0);
    return [o.x + u * (e.x - o.x) + v * (n.x - o.x), o.z + u * (e.z - o.z) + v * (n.z - o.z)];
  };
}

/** USGS sends each file slowly, so this many are fetched at a time. */
const AT_ONCE = 8;

/** Fetches files a few at a time, and hands them on in order. */
async function* fetched(names) {
  const coming = [];
  const start = (name) => {
    const got = fetch(`${TILES}${name}.laz`).then((res) => { if (!res.ok) throw new Error(`${name} -> ${res.status}`); return res.arrayBuffer(); });
    got.catch(() => {}); // told of when its turn comes
    coming.push([name, got]);
  };
  let next = 0;
  while (next < names.length || coming.length) {
    while (next < names.length && coming.length < AT_ONCE) start(names[next++]);
    const [name, got] = coming.shift();
    yield [name, new Uint8Array(await got)];
  }
}

export async function readLidar(hill) {
  const houses = load(hill, 'houses.json'), near = nearHouses(houses), laz = await createLazPerf();
  const file = openSync(makeCache(hill, 'points.bin'), 'w');
  const names = tilesOver(houses);
  let kept = 0;
  for await (const [name, bytes] of fetched(names)) {
    const head = new DataView(bytes.buffer);
    const scale = [131, 139, 147].map((at) => head.getFloat64(at, true)), offset = [155, 163, 171].map((at) => head.getFloat64(at, true));
    const [e1, e0, n1, n0] = [179, 187, 195, 203].map((at) => head.getFloat64(at, true)), toMap = feetToMap(e0, n0, e1, n1);
    const filePtr = laz._malloc(bytes.length);
    laz.HEAPU8.set(bytes, filePtr);
    const zip = new laz.LASZip();
    zip.open(filePtr, bytes.length);
    const length = zip.getPointLength(), count = zip.getCount(), pointPtr = laz._malloc(length);
    let out = new Float32Array(3 << 20), n = 0;
    for (let i = 0; i < count; i++) {
      zip.getPoint(pointPtr);
      const p = new DataView(laz.HEAPU8.buffer, pointPtr, length), kind = p.getUint8(16);
      if (kind === GROUND || NOISE.has(kind) || p.getUint8(14) >> 4 !== 1) continue;
      const [x, z] = toMap(p.getInt32(0, true) * scale[0] + offset[0], p.getInt32(4, true) * scale[1] + offset[1]);
      if (!near(x, z)) continue;
      if (n + 3 > out.length) { const more = new Float32Array(out.length * 2); more.set(out); out = more; }
      out[n++] = x; out[n++] = z; out[n++] = (p.getInt32(8, true) * scale[2] + offset[2]) * FOOT - BASE;
    }
    laz._free(pointPtr);
    laz._free(filePtr);
    zip.delete();
    writeSync(file, new Uint8Array(out.buffer, 0, n * 4));
    kept += n / 3;
    console.log(`${name}: ${count} points, ${n / 3} kept (${names.indexOf(name) + 1} of ${names.length})`);
  }
  closeSync(file);
  console.log(`${kept} points`);
}
