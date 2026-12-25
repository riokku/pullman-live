// What the steps of the house survey share: where things are kept, map metres, and small geometry.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ORIGIN, toLocal } from '../area.mjs';

/** Every hill the survey can do: its outline in src/houseKit.ts, and the file of roofs it makes. */
export const HILLS = {
  'college-hill': { outline: 'COLLEGE_HILL', title: 'College Hill', file: 'collegeHill.ts' },
  'pioneer-hill': { outline: 'PIONEER_HILL', title: 'Pioneer Hill', file: 'pioneerHill.ts' },
  'military-hill': { outline: 'MILITARY_HILL', title: 'Military Hill', file: 'militaryHill.ts' },
  'sunnyside-hill': { outline: 'SUNNYSIDE_HILL', title: 'Sunnyside Hill', file: 'sunnysideHill.ts' },
};

export const ROOT = new URL('../../', import.meta.url);
/** Nothing in here is committed: the lidar points near houses, the photo's tiles and each step's results. */
const CACHE = process.env.HOUSE_SURVEY_CACHE ? pathToFileURL(`${process.env.HOUSE_SURVEY_CACHE}/`) : new URL('tools/.cache/house-survey/', ROOT);
export const cache = (hill, name) => new URL(`${hill}/${name}`, CACHE);
export const makeCache = (hill, name = '') => { const at = cache(hill, name); mkdirSync(new URL('.', at), { recursive: true }); return at; };
export const load = (hill, name) => {
  const at = cache(hill, name);
  if (!existsSync(at)) throw new Error(`${name} for ${hill} isn't made yet: run the steps in order (see README.md)`);
  return JSON.parse(readFileSync(at, 'utf8'));
};
export const save = (hill, name, what) => writeFileSync(makeCache(hill, name), JSON.stringify(what));

/** The picture library comes with wrangler, so the project needn't have it twice. */
export const sharp = (() => {
  const from = (require, name) => createRequire(require.resolve(name));
  const wrangler = from(createRequire(import.meta.url), 'wrangler');
  return from(wrangler, 'miniflare')('sharp');
})();

/** The map counts heights from this many metres above the sea (public/data/terrain.json). */
export const BASE = JSON.parse(readFileSync(new URL('public/data/terrain.json', ROOT), 'utf8')).baseHeight;

const east = toLocal(ORIGIN.lat, ORIGIN.lon + 1).x, north = -toLocal(ORIGIN.lat + 1, ORIGIN.lon).z;
/** Map metres back to longitude and latitude. */
export const toLonLat = (x, z) => [ORIGIN.lon + x / east, ORIGIN.lat - z / north];

export function pointInRing([x, z], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) inside = !inside;
  }
  return inside;
}

/** The direction of an outline's longest wall, as `mainDirection` in src/houseKit.ts. */
export function mainDirection(ring) {
  let longest = -1, best = [1, 0];
  ring.forEach(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length], length = Math.hypot(x1 - x0, z1 - z0);
    if (length > longest) { longest = length; best = [(x1 - x0) / length, (z1 - z0) / length]; }
  });
  return best;
}

/** The middle of an outline's corners: how a house is found in the finished file. */
export const middle = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);

/** The smallest and largest x and z of some outlines, with a margin: [west, north, east, south]. */
export function bounds(rings, margin = 0) {
  const all = rings.flat();
  const least = (k) => all.reduce((v, p) => Math.min(v, p[k]), Infinity), most = (k) => all.reduce((v, p) => Math.max(v, p[k]), -Infinity);
  return [least(0) - margin, least(1) - margin, most(0) + margin, most(1) + margin];
}

export const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
