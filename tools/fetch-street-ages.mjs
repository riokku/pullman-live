// Which streets are newer: not yet there in 1975. Writes public/data/street-ages.json.
//
// The USGS's 1975 map of the Pullman quadrangle is an orthophotoquad: an aerial photo of the town
// with the map's grid on it (public domain). A street that was there shows in the photo as a pale
// paved strip, brighter than the lots either side; where a subdivision came later, the photo shows
// a wheat field. So each stretch of today's streets (from OpenStreetMap, public/data/map.json) is
// checked against the photo, and then each neighbourhood is called older or newer by what most of
// its stretches show. The map's northern edge reaches a little past the photo; the 1964 Albion map
// shows only fields and the highway there, so streets beyond the photo count as newer.
// See docs/decisions/0058-metal-poles-on-newer-streets.md.
//
// The photo is 12 MB, so it is downloaded once into tools/.cache. Run after fetch-map.
// Add --picture to draw tools/.cache/street-ages.png for checking by eye: the photo, with a dot on
// each stretch of street, black where older and white where newer.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fromFile } from 'geotiff';
import proj4 from 'proj4';
import { AREA, ORIGIN } from './area.mjs';
import { toPng } from './terrain-codec.mjs';

const PHOTO_URL = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Maps/HistoricalTopo/GeoTIFF/WA/WA_Pullman_243318_1975_24000_geo.tif';
const PHOTO_FILE = 'tools/.cache/pullman-1975.tif';
// The photo's own projection, as its GeoTIFF gives it (Lambert conformal conic on NAD27).
const PHOTO_PROJECTION = '+proj=lcc +lat_0=46.625 +lon_0=-117.188 +lat_1=33 +lat_2=45 +x_0=0 +y_0=0 +ellps=clrk66 +towgs84=-8,160,176,0,0,0,0 +units=m +no_defs';
/** The photo's northern edge (the quadrangle's), in degrees. */
const PHOTO_NORTH = 46.75;

/** Streets are checked in stretches this long (metres)... */
const STRETCH = 40;
/** ...at points this far apart along them... */
const STEP = 4;
/** ...across the street from this far either side of the middle (metres), every 2 m. */
const ACROSS = 20;
/** The photo and today's map can be this far apart (metres): the street is looked for within it. */
const SLIP = 6;
/** A stretch was there if its pale strip is this much brighter (0 to 255) than the lots beside it... */
const PALER = 35;
/** ...or if it's this dark (0 to 255) on average: under the trees of an older neighbourhood. Fields are pale. */
const SHADED = 75;
/** A neighbourhood is the stretches within this far (metres)... */
const NEIGHBOURHOOD = 150;
/** ...and the answer is kept on a grid of squares this size (metres). */
const CELL = 50;

const METERS_PER_DEG_LAT = 110_540;
const METERS_PER_DEG_LON = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const toLatLon = (x, z) => [ORIGIN.lat - z / METERS_PER_DEG_LAT, ORIGIN.lon + x / METERS_PER_DEG_LON];

if (!existsSync(PHOTO_FILE)) {
  console.log('Downloading the USGS 1975 orthophoto map of Pullman (12 MB)…');
  await mkdir('tools/.cache', { recursive: true });
  const res = await fetch(PHOTO_URL);
  if (!res.ok) throw new Error(`${PHOTO_URL} -> ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(PHOTO_FILE));
}

const image = await (await fromFile(PHOTO_FILE)).getImage();
const width = image.getWidth(), height = image.getHeight();
const [originE, originN] = image.getOrigin();
const [resE, resN] = image.getResolution();
const rgb = await image.readRGB({ interleave: true });
const toPhoto = proj4('EPSG:4326', PHOTO_PROJECTION);

/** How bright the photo is (0 to 255) at a spot on the map, or NaN off the photo. */
function brightness(x, z) {
  const [lat, lon] = toLatLon(x, z);
  if (lat > PHOTO_NORTH) return NaN;
  const [e, n] = toPhoto.forward([lon, lat]);
  const col = Math.floor((e - originE) / resE), row = Math.floor((n - originN) / resN);
  if (col < 0 || row < 0 || col >= width || row >= height) return NaN;
  const i = (row * width + col) * 3;
  return 0.299 * rgb[i] + 0.587 * rgb[i + 1] + 0.114 * rgb[i + 2];
}

const map = JSON.parse(await readFile('public/data/map.json', 'utf8'));
const offsets = [];
for (let o = -ACROSS; o <= ACROSS; o += 2) offsets.push(o);

/** Each stretch of street: its middle, and whether the photo shows it. */
const stretches = [];
for (const road of map.roads) {
  if (road.k !== 'minor' && road.k !== 'major') continue;
  let profile = offsets.map(() => 0), count = 0, sumX = 0, sumZ = 0;
  const finish = () => {
    if (count >= 3) stretches.push({ x: sumX / count, z: sumZ / count, seen: shows(profile.map((v) => v / count)) });
    profile = offsets.map(() => 0); count = 0; sumX = 0; sumZ = 0;
  };
  for (let i = 0; i + 3 < road.p.length; i += 2) {
    const ax = road.p[i], az = road.p[i + 1], bx = road.p[i + 2], bz = road.p[i + 3];
    const length = Math.hypot(bx - ax, bz - az);
    if (length === 0) continue;
    const dx = (bx - ax) / length, dz = (bz - az) / length;
    for (let s = 0; s < length; s += STEP) {
      const x = ax + dx * s, z = az + dz * s;
      offsets.forEach((o, k) => { profile[k] += brightness(x - dz * o, z + dx * o); });
      count++; sumX += x; sumZ += z;
      if (count >= STRETCH / STEP) finish();
    }
  }
  finish();
}

/** Whether a street's average brightness across it shows a pale strip near its middle, or deep shade. */
function shows(profile) {
  if (profile.some(Number.isNaN)) return false;
  const mean = profile.reduce((a, b) => a + b, 0) / profile.length;
  if (mean < SHADED) return true;
  let best = -Infinity;
  offsets.forEach((o, k) => {
    if (Math.abs(o) > SLIP) return;
    const beside = offsets.flatMap((p, j) => (Math.abs(p - o) >= 12 && Math.abs(p - o) <= 20 ? [profile[j]] : []));
    best = Math.max(best, profile[k] - beside.reduce((a, b) => a + b, 0) / beside.length);
  });
  return best >= PALER;
}

// Each square of the grid: newer where most of the stretches within a neighbourhood of it weren't there in 1975.
const westX = (AREA.west - ORIGIN.lon) * METERS_PER_DEG_LON, northZ = -(AREA.north - ORIGIN.lat) * METERS_PER_DEG_LAT;
const columns = Math.ceil(((AREA.east - AREA.west) * METERS_PER_DEG_LON) / CELL);
const rows = Math.ceil(((AREA.north - AREA.south) * METERS_PER_DEG_LAT) / CELL);
const newer = [];
for (let j = 0; j < rows; j++) {
  let row = '';
  for (let i = 0; i < columns; i++) {
    const cx = westX + (i + 0.5) * CELL, cz = northZ + (j + 0.5) * CELL;
    let near = 0, seen = 0;
    for (const s of stretches) {
      if ((s.x - cx) ** 2 + (s.z - cz) ** 2 < NEIGHBOURHOOD ** 2) { near++; if (s.seen) seen++; }
    }
    row += near > 0 && seen < near / 2 ? '1' : '0';
  }
  newer.push(row);
}

await writeFile('public/data/street-ages.json', JSON.stringify({
  source: 'USGS 1:24,000 orthophoto map of Pullman, WA, 1975 (public domain), checked against OpenStreetMap streets',
  cell: CELL, west: Math.round(westX * 100) / 100, north: Math.round(northZ * 100) / 100,
  newer,
}, null, 0) + '\n');
const newerStretches = stretches.filter((s) => {
  const i = Math.floor((s.x - westX) / CELL), j = Math.floor((s.z - northZ) / CELL);
  return newer[j]?.[i] === '1';
}).length;
console.log(`${stretches.length} stretches of street, ${stretches.filter((s) => s.seen).length} in the 1975 photo; ${newerStretches} in newer neighbourhoods`);

if (process.argv.includes('--picture')) await drawPicture();

/** The photo under the map, every 4 m, with a dot on each stretch: black where older, white ringed in black where newer. */
async function drawPicture() {
  const scale = 4;
  const w = Math.ceil((columns * CELL) / scale), h = Math.ceil((rows * CELL) / scale);
  const img = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const b = brightness(westX + x * scale, northZ + y * scale);
      img[y * w + x] = Number.isNaN(b) ? 255 : Math.round(b);
    }
  }
  for (const s of stretches) {
    const i = Math.floor((s.x - westX) / CELL), j = Math.floor((s.z - northZ) / CELL);
    const isNewer = newer[j]?.[i] === '1';
    const px = Math.round((s.x - westX) / scale), py = Math.round((s.z - northZ) / scale);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = px + dx, y = py + dy;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const edge = Math.abs(dx) === 2 || Math.abs(dy) === 2;
      img[y * w + x] = isNewer && !edge ? 255 : 0;
    }
  }
  await writeFile('tools/.cache/street-ages.png', await toPng(img, w));
  console.log('Drew tools/.cache/street-ages.png');
}
