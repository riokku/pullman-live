// Builds the map's height grid from the USGS 3DEP 1-metre lidar elevation
// model (project WA_6County_A24, flown in 2024: bare earth, buildings and
// trees removed). Writes public/data/terrain.png + terrain.json.
//
// The lidar tile is 283 MB, so it is downloaded once into tools/.cache.
import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync, createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fromFile } from 'geotiff';
import { AREA, toLocal } from './area.mjs';
import { toUtm } from './utm.mjs';
import { encodeHeights, toPng } from './terrain-codec.mjs';

const LIDAR_URL =
  'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/WA_6County_A24/TIFF/USGS_1M_11_x48y518_WA_6County_A24.tif';
const LIDAR_FILE = 'tools/.cache/pullman-lidar-1m.tif';
const UTM_ZONE = 11;
const SPACING = 4; // meters between height samples in the output grid
const NO_DATA = -999999;

if (!existsSync(LIDAR_FILE)) {
  console.log('Downloading USGS lidar tile (283 MB)…');
  await mkdir('tools/.cache', { recursive: true });
  const res = await fetch(LIDAR_URL);
  if (!res.ok) throw new Error(`${LIDAR_URL} -> ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(LIDAR_FILE));
}

const image = await (await fromFile(LIDAR_FILE)).getImage();
const [originE, originN] = image.getOrigin();
const [resE, resN] = image.getResolution(); // 1, -1

// Read just the part of the tile under the map, with a small margin.
const corners = [
  toUtm(AREA.south, AREA.west, UTM_ZONE), toUtm(AREA.south, AREA.east, UTM_ZONE),
  toUtm(AREA.north, AREA.west, UTM_ZONE), toUtm(AREA.north, AREA.east, UTM_ZONE),
];
const px = (e) => (e - originE) / resE;
const py = (nn) => (nn - originN) / resN;
const left = Math.floor(Math.min(...corners.map((c) => px(c.easting)))) - 8;
const right = Math.ceil(Math.max(...corners.map((c) => px(c.easting)))) + 8;
const top = Math.floor(Math.min(...corners.map((c) => py(c.northing)))) - 8;
const bottom = Math.ceil(Math.max(...corners.map((c) => py(c.northing)))) + 8;
const [raster] = await image.readRasters({ window: [left, top, right, bottom] });
const width = right - left;

/** Average of the lidar pixels in a SPACING-wide square around a point. */
function heightAt(lat, lon) {
  const { easting, northing } = toUtm(lat, lon, UTM_ZONE);
  const cx = px(easting) - left;
  const cy = py(northing) - top;
  const half = SPACING / 2;
  let sum = 0, count = 0;
  for (let y = Math.round(cy - half); y < Math.round(cy + half); y++) {
    for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
      const h = raster[y * width + x];
      if (h !== NO_DATA && h > -1000) { sum += h; count++; }
    }
  }
  return count ? sum / count : NaN;
}

const sw = toLocal(AREA.south, AREA.west);
const ne = toLocal(AREA.north, AREA.east);
const cols = Math.floor((ne.x - sw.x) / SPACING) + 1;
const rows = Math.floor((sw.z - ne.z) / SPACING) + 1;
const heights = new Float64Array(cols * rows);
const latPerZ = (AREA.north - AREA.south) / (sw.z - ne.z);
const lonPerX = (AREA.east - AREA.west) / (ne.x - sw.x);

let missing = 0;
for (let r = 0; r < rows; r++) {
  const lat = AREA.north - r * SPACING * latPerZ;
  for (let c = 0; c < cols; c++) {
    const lon = AREA.west + c * SPACING * lonPerX;
    const h = heightAt(lat, lon);
    if (Number.isNaN(h)) missing++;
    heights[r * cols + c] = h;
  }
}
// Fill any gaps in the lidar from the nearest sample in the same row.
if (missing) {
  for (let i = 0; i < heights.length; i++) {
    if (!Number.isNaN(heights[i])) continue;
    for (let d = 1; d < cols; d++) {
      const a = heights[i - d], b = heights[i + d];
      if (a !== undefined && !Number.isNaN(a)) { heights[i] = a; break; }
      if (b !== undefined && !Number.isNaN(b)) { heights[i] = b; break; }
    }
  }
}

let min = Infinity, max = -Infinity;
for (const h of heights) { min = Math.min(min, h); max = Math.max(max, h); }
const base = Math.floor(min);
// Stored as whole centimetres above the lowest point, to keep the file small.
const packed = new Uint16Array(heights.length);
for (let i = 0; i < heights.length; i++) packed[i] = Math.round((heights[i] - base) * 100);

await mkdir('public/data', { recursive: true });
await writeFile('public/data/terrain.png', await toPng(encodeHeights(packed, cols), cols));
await writeFile('public/data/terrain.json', JSON.stringify({
  source: 'USGS 3DEP 1 m lidar DEM, project WA_6County_A24 (2024)',
  spacing: SPACING, cols, rows,
  minX: sw.x, maxX: sw.x + (cols - 1) * SPACING,
  minZ: ne.z, maxZ: ne.z + (rows - 1) * SPACING,
  baseHeight: base, centimetres: true, encoding: 'predicted byte planes in a greyscale PNG (tools/terrain-codec.mjs)',
  minHeight: Math.round(min * 100) / 100, maxHeight: Math.round(max * 100) / 100,
}, null, 2));
console.log(`terrain ${cols}x${rows} at ${SPACING} m, heights ${min.toFixed(2)}..${max.toFixed(2)} m, ${missing} gaps filled`);
