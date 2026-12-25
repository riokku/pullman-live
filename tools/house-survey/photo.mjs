// The aerial photo (Esri World Imagery), read a tile at a time from the web and kept in the cache.
// For measuring and checking only: none of it goes into the project.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { bounds, load, makeCache, sharp, toLonLat } from './shared.mjs';

const TILES = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';
/** The closest view there is of Pullman: about 5 dots to the metre. */
const ZOOM = 19;
const SIZE = 256, WORLD = 2 ** ZOOM * SIZE;

/** Where a spot on the map is in the world's picture, in dots. */
function dot(x, z) {
  const [lon, lat] = toLonLat(x, z), north = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * WORLD, ((1 - Math.log(Math.tan(north) + 1 / Math.cos(north)) / Math.PI) / 2) * WORLD];
}

/** The hill's photo. `colour(x, z)` needs the tiles round a spot read in first, with `ready`. */
export class Photo {
  tiles = new Map();

  constructor(hill) { this.hill = hill; }

  async tile(i, j) {
    const key = `${i}_${j}`;
    if (this.tiles.has(key)) return;
    const at = makeCache(this.hill, `photo/${key}.jpg`);
    if (!existsSync(at)) {
      const res = await fetch(`${TILES}/${ZOOM}/${j}/${i}`);
      if (!res.ok) throw new Error(`photo ${key} -> ${res.status}`);
      writeFileSync(at, Buffer.from(await res.arrayBuffer()));
    }
    if (this.tiles.size > 600) this.tiles.delete(this.tiles.keys().next().value);
    this.tiles.set(key, await sharp(readFileSync(at)).removeAlpha().toColourspace('srgb').raw().toBuffer());
  }

  /** Reads in the photo from one corner to the other. */
  async ready(x0, z0, x1, z1) {
    const [a, b] = dot(x0, z0), [c, d] = dot(x1, z1), wanted = [];
    for (let i = Math.floor(a / SIZE); i <= Math.floor(c / SIZE); i++) for (let j = Math.floor(b / SIZE); j <= Math.floor(d / SIZE); j++) wanted.push(this.tile(i, j));
    await Promise.all(wanted);
  }

  colour(x, z) {
    const [a, b] = dot(x, z), tile = this.tiles.get(`${Math.floor(a / SIZE)}_${Math.floor(b / SIZE)}`);
    const o = ((Math.floor(b) % SIZE) * SIZE + (Math.floor(a) % SIZE)) * 3;
    return tile ? [tile[o], tile[o + 1], tile[o + 2]] : [0, 0, 0];
  }

  /** A square of the photo, `half` metres each way from a spot, as raw dots `size` across. */
  async square(x, z, half, size) {
    await this.ready(x - half, z - half, x + half, z + half);
    const out = Buffer.alloc(size * size * 3), step = (half * 2) / size;
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
      out.set(this.colour(x - half + (col + 0.5) * step, z - half + (row + 0.5) * step), (row * size + col) * 3);
    }
    return out;
  }
}

/** Step 3: reads in the photo round every house, a few tiles at a time. */
export async function readPhoto(hill) {
  const photo = new Photo(hill), houses = load(hill, 'houses.json');
  for (let k = 0; k < houses.length; k += 4) await Promise.all(houses.slice(k, k + 4).map((h) => photo.ready(...bounds([h.ring], 8))));
  console.log('photo read');
}
