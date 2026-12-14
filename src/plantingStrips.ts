import * as THREE from 'three';
import type { MapRoad } from './data';
import { type BulbOut, Pieces, band, fill, inset, shrubRow, snowy, wall } from './bulbOuts';
import { PALETTE } from './palette';
import { paintedFinish } from './storybook';
import { MAIN, mainAt } from './streetTrees';

/**
 * The planting strips on Main east of Pine Street, as an aerial photo from April 2025 shows them:
 * on the north side, one long bulb-out out in the parking lane, its bed planted end to end, with
 * stripes on the street at its nose; on the south side, two raised beds in the wide sidewalk along
 * the curb. See docs/decisions/0042-planting-strips.md.
 */

/** The long bulb-out in the north parking lane, by x (metres east): its nose, facing the oncoming traffic, at `fromX`. */
export const NORTH_STRIP = { fromX: -38.3, toX: -14 } as const;
/** The beds along the south curb, by x. The second starts just east of the lamp post there. */
export const SOUTH_BEDS: readonly { fromX: number; toX: number }[] = [
  { fromX: -71.7, toX: -63.3 },
  { fromX: -55, toX: -42 },
];
/** A south bed's near edge is this far back from the curb's face, and it's this deep (metres). */
export const BED_BACK = 0.4;
export const BED_DEPTH = 2.6;
/** Its rim: a concrete wall this wide on top and this high; the soil inside is a little lower. */
const RIM = 0.15;
export const RIM_HEIGHT = 0.2;
const SOIL = 0.18;
const MULCH = '#5b3e2b';

/** A spot on Main's curb (-1 the north side, 1 the south) at this x, with the way along the curb (east if `east`, else west) and the way out into the street. */
function curbAt(main: readonly MapRoad[], x: number, side: -1 | 1, east: boolean): Omit<BulbOut, 'length'> {
  const at = mainAt(main, x);
  if (!at) throw new Error(`Main Street does not reach x ${x}`);
  let nx = at.dz, nz = -at.dx;
  if (Math.sign(nz) !== side) {
    nx = -nx;
    nz = -nz;
  }
  const half = at.width / 2;
  const ax = (at.dx > 0) === east ? at.dx : -at.dx, az = (at.dx > 0) === east ? at.dz : -at.dz;
  return { x: at.x + nx * half, z: at.z + nz * half, ax, az, ox: -nx, oz: -nz };
}

/**
 * The north strip, as a long bulb-out: its square end at `toX`, its nose and stripes towards the
 * west, laid straight from the curb at one end to the curb at the other (Main bends a little here).
 */
export function plantingStripPlaces(roads: readonly MapRoad[]): BulbOut[] {
  const main = roads.filter((r) => r.n === MAIN && r.k !== 'path');
  const end = curbAt(main, NORTH_STRIP.toX, -1, false), nose = curbAt(main, NORTH_STRIP.fromX, -1, false);
  const ax = nose.x - end.x, az = nose.z - end.z;
  const length = Math.hypot(ax, az);
  // Out into the street: square to the strip, towards Main's middle.
  let ox = -az / length, oz = ax / length;
  if (ox * end.ox + oz * end.oz < 0) {
    ox = -ox;
    oz = -oz;
  }
  return [{ x: end.x, z: end.z, ax: ax / length, az: az / length, ox, oz, length }];
}

/** Where each south bed is: its frame starts on the curb at its west end, along the curb towards the east. */
export function southBedPlaces(roads: readonly MapRoad[]): BulbOut[] {
  const main = roads.filter((r) => r.n === MAIN && r.k !== 'path');
  return SOUTH_BEDS.map(({ fromX, toX }) => ({ ...curbAt(main, fromX, 1, true), length: toX - fromX }));
}

/** A south bed's outline, as (along, out) pairs: back from the curb, into the sidewalk (out is negative there). */
export function bedRectangle(length: number): [number, number][] {
  return [[0, -BED_BACK], [length, -BED_BACK], [length, -BED_BACK - BED_DEPTH], [0, -BED_BACK - BED_DEPTH]];
}

/** The raised beds in the south sidewalk: a concrete rim round mulch, planted with low shrubs. */
export function buildSouthBeds(places: readonly BulbOut[], groundAt: (x: number, z: number) => number): THREE.Mesh {
  const pieces = new Pieces(groundAt);
  const rim = new THREE.Color(PALETTE.curb), mulch = new THREE.Color(MULCH);
  places.forEach((b, i) => {
    const length = b.length ?? 0;
    const outline = bedRectangle(length);
    const ring = [...outline, outline[0]];
    const inner = inset(ring, RIM, true);
    const middle: [number, number] = [length / 2, -BED_BACK - BED_DEPTH / 2];
    wall(pieces, b, ring, 0, RIM_HEIGHT, rim, middle);
    band(pieces, b, ring, inner, RIM_HEIGHT, rim);
    fill(pieces, b, inner.slice(0, -1), SOIL, mulch);
    shrubRow(pieces, b, 2203 + i * 37, 0.6, length - 0.6, middle[1], SOIL);
  });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  snowy(material, 'planting-bed-snow', 0.5);
  const mesh = new THREE.Mesh(pieces.geometry(), material);
  mesh.name = 'planting-beds';
  return mesh;
}
