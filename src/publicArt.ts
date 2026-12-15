import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapData } from './data';
import { Part } from './drive/streetKit';
import { streetSpot } from './hydrantsAndPostBoxes';
import { paintedFinish } from './storybook';
import { box } from './vehicleKit';

/**
 * The statues and sculptures OpenStreetMap maps around Pullman (decision 0079): the bronze
 * cougar on campus, a bronze figure where a statue of a person is mapped, and a twisting
 * bronze column for any other sculpture, each on a stone plinth facing the nearest path.
 */

/** What stands on the plinth. */
export type ArtKind = 'cougar' | 'statue' | 'sculpture';

/** Where a piece of public art stands, which way it faces (`heading` turns its front from +z), and what it is. */
export interface ArtSpot {
  x: number;
  z: number;
  heading: number;
  kind: ArtKind;
}

/** How far the plinth reaches from its middle, for bumping in drive mode and keeping bushes off (metres). */
export const PLINTH_REACH: Record<ArtKind, number> = { cougar: 1.6, statue: 0.8, sculpture: 0.75 };
/** A piece turns to face a path or street this close (metres). */
const FACE_WITHIN = 25;
/** The cougar is a little bigger than life, and so is the statue of a person, as bronzes often are. */
const COUGAR_SCALE = 1.35;
const STATUE_SCALE = 1.15;

const STONE = '#a59f94';
const STONE_DARK = '#8b857a';
const BRONZE = '#8c6a3c';
const BRONZE_DARK = '#6e5230';
const BRONZE_LIGHT = '#a07c48';

/** The heading from (x, z) towards the nearest point on any path or street within `FACE_WITHIN` metres, or null. */
function facingPath(x: number, z: number, roads: MapData['roads']): number | null {
  let best = FACE_WITHIN, heading: number | null = null;
  for (const { p } of roads) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az;
      const len2 = dx * dx + dz * dz;
      if (!len2) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < best && d > 1e-6) { best = d; heading = Math.atan2(px - x, pz - z); }
    }
  }
  return heading;
}

/** Every artwork that can be placed: stepped clear of streets and buildings, facing the nearest path. */
export function artSpots(map: Pick<MapData, 'roads' | 'buildings'> & Partial<Pick<MapData, 'artworks'>>): ArtSpot[] {
  const spots: ArtSpot[] = [];
  for (const a of map.artworks ?? []) {
    const spot = streetSpot(a.x, a.z, map);
    if (!spot) continue;
    const kind: ArtKind = a.k === 'c' ? 'cougar' : a.k === 's' ? 'statue' : 'sculpture';
    spots.push({ x: spot.x, z: spot.z, heading: facingPath(spot.x, spot.z, map.roads) ?? spot.heading, kind });
  }
  return spots;
}

/** Circles for the car to bump in drive mode, and to keep bushes off: one round each plinth. */
export function artCircles(spots: readonly ArtSpot[]): { x: number; z: number; r: number }[] {
  return spots.map((s) => ({ x: s.x, z: s.z, r: PLINTH_REACH[s.kind] }));
}

/** A stone plinth with a plinth cap, `w` wide (x), `l` long (z) and `h` tall, its bottom sunk a little into the ground. */
function plinth(w: number, l: number, h: number): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(w + 0.16, 0.18, l + 0.16, 0, -0.1, 0), STONE_DARK);
  part.add(box(w, h - 0.12, l, 0, 0.08, 0), STONE);
  part.add(box(w + 0.08, 0.1, l + 0.08, 0, h - 0.1, 0), STONE_DARK);
  return part.finish(h);
}

/** A bronze built at plinth height `top`, grown by `scale` (bigger than life) from the middle of the plinth's top, on its plinth. */
function onPlinth(stone: THREE.BufferGeometry, bronze: THREE.BufferGeometry, top: number, scale: number): THREE.BufferGeometry {
  bronze.translate(0, -top, 0).scale(scale, scale, scale).translate(0, top, 0);
  return mergeGeometries([stone, bronze])!;
}

/** A stretched, faceted lump: a low-poly ball scaled to (sx, sy, sz), tipped by `tilt` about x, at (x, y, z). */
function lump(sx: number, sy: number, sz: number, x: number, y: number, z: number, tilt = 0): THREE.BufferGeometry {
  return new THREE.IcosahedronGeometry(1, 1).scale(sx, sy, sz).rotateX(tilt).translate(x, y, z);
}

/** A tapered rod from point `a` to point `b`, `r` thick at `a`. */
function rod(r: number, a: [number, number, number], b: [number, number, number]): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const along = to.clone().sub(from);
  const geometry = new THREE.CylinderGeometry(r * 0.8, r, along.length(), 6).translate(0, along.length() / 2, 0);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
  return geometry.translate(from.x, from.y, from.z);
}

/**
 * A bronze cougar prowling on a long plinth, its front towards +z: a long low body, a small
 * round head with ears, four legs mid-stride and a long tail curling down behind.
 */
export function cougarShape(): THREE.BufferGeometry {
  const part = new Part();
  const top = 1.0;
  const hip = top + 0.62;
  // Body, chest and haunches.
  part.add(lump(0.3, 0.3, 0.62, 0, hip + 0.05, 0), BRONZE);
  part.add(lump(0.3, 0.33, 0.3, 0, hip + 0.08, 0.45), BRONZE_LIGHT);
  part.add(lump(0.29, 0.32, 0.3, 0, hip + 0.06, -0.45), BRONZE);
  // Neck and head, low and forward as it prowls.
  part.add(lump(0.17, 0.17, 0.25, 0, hip + 0.12, 0.78, -0.5), BRONZE);
  part.add(lump(0.19, 0.17, 0.21, 0, hip + 0.16, 0.98), BRONZE_LIGHT);
  part.add(lump(0.1, 0.08, 0.1, 0, hip + 0.11, 1.15), BRONZE_DARK);
  for (const side of [-1, 1]) {
    part.add(new THREE.ConeGeometry(0.06, 0.12, 4).translate(side * 0.11, hip + 0.33, 0.95), BRONZE_DARK);
    // Legs mid-stride: on each side one pair reaching forward and the other pushing back.
    const reach = side * 0.16;
    part.add(rod(0.09, [side * 0.17, hip, 0.5], [side * 0.17, top + 0.05, 0.5 + reach]), BRONZE);
    part.add(rod(0.1, [side * 0.17, hip, -0.48], [side * 0.17, top + 0.05, -0.48 - reach]), BRONZE);
    part.add(lump(0.08, 0.05, 0.12, side * 0.17, top + 0.04, 0.5 + reach + 0.03), BRONZE_DARK);
    part.add(lump(0.08, 0.05, 0.12, side * 0.17, top + 0.04, -0.48 - reach + 0.03), BRONZE_DARK);
  }
  // The tail: a long thick rope from the rump, down behind and curling up at the tip.
  const tail: [number, number, number][] = [[0, hip + 0.15, -0.72], [0, hip - 0.1, -0.98], [0.04, hip - 0.38, -1.12], [0.06, hip - 0.5, -1.0], [0.06, hip - 0.42, -0.86]];
  for (let i = 0; i + 1 < tail.length; i++) part.add(rod(0.06 - i * 0.006, tail[i], tail[i + 1]), BRONZE_DARK);
  return onPlinth(plinth(1.3, 2.9, top), part.finish(hip + 0.5), top, COUGAR_SCALE);
}

/** A bronze figure standing on a plinth, facing +z, one arm raised as if calling out. */
export function statueShape(): THREE.BufferGeometry {
  const part = new Part();
  const top = 1.1;
  const waist = top + 0.92;
  // Legs, a long coat over them, and shoes.
  for (const side of [-1, 1]) {
    part.add(rod(0.08, [side * 0.11, top, 0], [side * 0.11, waist, 0]), BRONZE_DARK);
    part.add(lump(0.08, 0.05, 0.14, side * 0.11, top + 0.04, 0.04), BRONZE_DARK);
  }
  part.add(new THREE.CylinderGeometry(0.2, 0.27, 0.55, 8).translate(0, waist - 0.05, 0), BRONZE);
  // Body, shoulders and head.
  part.add(new THREE.CylinderGeometry(0.22, 0.19, 0.6, 8).translate(0, waist + 0.5, 0), BRONZE);
  part.add(lump(0.26, 0.1, 0.15, 0, waist + 0.78, 0), BRONZE);
  part.add(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 6).translate(0, waist + 0.88, 0), BRONZE_LIGHT);
  part.add(lump(0.12, 0.14, 0.13, 0, waist + 1.05, 0.01), BRONZE_LIGHT);
  // One arm down at the side; the other bent, its hand cupped at the mouth as if calling out.
  part.add(rod(0.06, [-0.27, waist + 0.78, 0], [-0.3, waist + 0.18, 0.02]), BRONZE);
  const elbow: [number, number, number] = [0.3, waist + 0.52, 0.16];
  part.add(rod(0.06, [0.27, waist + 0.78, 0], elbow), BRONZE);
  part.add(rod(0.05, elbow, [0.1, waist + 0.98, 0.15]), BRONZE);
  part.add(lump(0.05, 0.06, 0.05, 0.08, waist + 1.0, 0.15), BRONZE_LIGHT);
  return onPlinth(plinth(0.9, 0.9, top), part.finish(waist + 1.2), top, STATUE_SCALE);
}

/** A bronze spiral rising from a low plinth: thin fins stacked on each other, each turned further round and a little smaller. */
export function sculptureShape(): THREE.BufferGeometry {
  const part = new Part();
  const top = 0.6;
  let y = top, size = 0.8;
  for (let k = 0; k < 9; k++) {
    const h = 0.24;
    part.add(new THREE.BoxGeometry(size, h, 0.12).rotateY(k * 0.42).translate(0, y + h / 2, 0), k % 2 ? BRONZE : BRONZE_LIGHT);
    y += h;
    size *= 0.94;
  }
  part.add(new THREE.CylinderGeometry(0.07, 0.09, y - top, 6).translate(0, (y + top) / 2, 0), BRONZE_DARK);
  return onPlinth(plinth(0.95, 0.95, top), part.finish(y), top, 1);
}

function painted(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  return material;
}

/** The town's statues and sculptures, ready to add to the scene. */
export function buildPublicArt(spots: readonly ArtSpot[], groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'public-art';
  if (!spots.length) return group;
  const shapes: Record<ArtKind, THREE.BufferGeometry> = { cougar: cougarShape(), statue: statueShape(), sculpture: sculptureShape() };
  const pieces = spots.map((s) => shapes[s.kind].clone().rotateY(s.heading).translate(s.x, groundAt(s.x, s.z), s.z));
  const mesh = new THREE.Mesh(mergeGeometries(pieces), painted());
  mesh.name = 'public-art';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
