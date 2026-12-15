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
export type ArtKind = 'cougar' | 'caringCall' | 'statue' | 'sculpture';

/** Where a piece of public art stands, which way it faces (`heading` turns its front from +z), and what it is. */
export interface ArtSpot {
  x: number;
  z: number;
  heading: number;
  kind: ArtKind;
}

/** How far the plinth reaches from its middle, for bumping in drive mode and keeping bushes off (metres). */
export const PLINTH_REACH: Record<ArtKind, number> = { cougar: 1.7, caringCall: 1.5, statue: 0.8, sculpture: 0.75 };
/** A piece turns to face a path or street this close (metres). */
const FACE_WITHIN = 25;
/** Cougar Pride's cougar is well bigger than life; a statue of a person a little bigger, as bronzes often are. */
const COUGAR_SCALE = 1.6;
const STATUE_SCALE = 1.15;

const STONE = '#a59f94';
const STONE_DARK = '#8b857a';
const BRONZE = '#8c6a3c';
const BRONZE_DARK = '#6e5230';
const BRONZE_LIGHT = '#a07c48';
/** Cougar Pride's pedestal is faced with tan-brown granite, and its cougar stands on a dark bronze rock. */
const GRANITE = '#9a8068';
const GRANITE_DARK = '#806a55';
/** Cougar Pride's bronze is a dark, deep brown. */
const COUGAR = '#6f5640';
const COUGAR_LIGHT = '#82674c';
const COUGAR_DARK = '#57422f';
const ROCK = ['#4f4842', '#5b534b', '#463f3a'];
/** The Caring Call's bronze has weathered to a grey-green patina. */
const PATINA = '#7b8f84';
const PATINA_DARK = '#5f7268';
const PATINA_LIGHT = '#93a69a';
const PAVING = '#c9c3b8';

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
    const kind: ArtKind = a.k === 'c' ? 'cougar' : a.k === 'v' ? 'caringCall' : a.k === 's' ? 'statue' : 'sculpture';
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
 * Cougar Pride, outside the stadium: a bronze cougar, well bigger than life, stepping down a jagged rock,
 * its front towards +z and its head low, on an eight-sided pedestal faced with tan-brown granite.
 */
export function cougarShape(): THREE.BufferGeometry {
  const pedestal = new Part();
  const top = 1.1;
  pedestal.add(new THREE.CylinderGeometry(1.55, 1.6, 0.2, 8).translate(0, 0, 0), GRANITE_DARK);
  pedestal.add(new THREE.CylinderGeometry(1.4, 1.45, top - 0.1, 8).translate(0, (top - 0.1) / 2 + 0.1, 0), GRANITE);
  pedestal.add(new THREE.CylinderGeometry(1.48, 1.48, 0.08, 8).translate(0, top - 0.04, 0), GRANITE_DARK);
  // The rock: a jagged heap, higher at the back where the hind paws stand than at the front ledge.
  const rock = new Part();
  const rocks: [number, number, number, number, number, number][] = [
    [1.15, 0.6, 1.25, 0, top + 0.45, -0.1], [0.6, 0.42, 0.62, 0.02, top + 1.0, -0.8], [0.5, 0.45, 0.5, -0.04, top + 0.85, 0.1],
    [0.55, 0.28, 0.5, 0.06, top + 0.6, 1.0], [0.42, 0.35, 0.4, -0.6, top + 0.4, 0.4], [0.4, 0.32, 0.42, 0.62, top + 0.42, -0.5],
  ];
  rocks.forEach(([sx, sy, sz, x, y, z], i) => rock.add(new THREE.IcosahedronGeometry(1, 0).scale(sx, sy, sz).rotateY(i * 1.3).translate(x, y, z), ROCK[i % ROCK.length]));
  // The cougar, built standing on level ground, then tipped nose-down to step down the rock.
  const cat = new Part();
  const hip = 0.62;
  // Body, chest and haunches.
  cat.add(lump(0.3, 0.3, 0.62, 0, hip + 0.05, 0), COUGAR);
  cat.add(lump(0.3, 0.33, 0.3, 0, hip + 0.08, 0.45), COUGAR_LIGHT);
  cat.add(lump(0.29, 0.32, 0.3, 0, hip + 0.06, -0.45), COUGAR);
  // Neck and head, low and forward, looking down.
  cat.add(lump(0.17, 0.17, 0.25, 0, hip + 0.12, 0.78, -0.5), COUGAR);
  cat.add(lump(0.19, 0.17, 0.21, 0, hip + 0.14, 0.98), COUGAR_LIGHT);
  cat.add(lump(0.1, 0.08, 0.1, 0, hip + 0.08, 1.15), COUGAR_DARK);
  for (const side of [-1, 1]) {
    cat.add(new THREE.ConeGeometry(0.06, 0.12, 4).translate(side * 0.11, hip + 0.31, 0.95), COUGAR_DARK);
    // Legs: the front pair reaching down to the ledge, the hind pair braced.
    cat.add(rod(0.09, [side * 0.17, hip, 0.5], [side * 0.17, 0.05, 0.58]), COUGAR);
    cat.add(rod(0.1, [side * 0.17, hip, -0.48], [side * 0.17, 0.05, -0.55]), COUGAR);
    cat.add(lump(0.08, 0.05, 0.12, side * 0.17, 0.04, 0.61), COUGAR_DARK);
    cat.add(lump(0.08, 0.05, 0.12, side * 0.17, 0.04, -0.52), COUGAR_DARK);
  }
  // The tail: a long thick rope from the rump, hanging down behind and curling up at the tip.
  const tail: [number, number, number][] = [[0, hip + 0.15, -0.72], [0, hip - 0.1, -0.98], [0.04, hip - 0.38, -1.12], [0.06, hip - 0.5, -1.0], [0.06, hip - 0.42, -0.86]];
  for (let i = 0; i + 1 < tail.length; i++) cat.add(rod(0.06 - i * 0.006, tail[i], tail[i + 1]), COUGAR_DARK);
  const stands = top + 1.15;
  const bronze = cat.finish(hip + 0.5).scale(COUGAR_SCALE, COUGAR_SCALE, COUGAR_SCALE).rotateX(0.28).translate(0, stands, 0);
  return mergeGeometries([pedestal.finish(top), rock.finish(stands), bronze])!;
}

/**
 * The Caring Call, outside the veterinary college: a 1940s country vet in a cap and tall boots holding up
 * a bottle, his bag at his feet, and a boy kneeling with his arms round his calf, its lead in the vet's
 * other hand. The figures stand on the paving with no plinth, in grey-green weathered bronze, seen from +z.
 */
export function caringCallShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(1.45, 1.45, 0.06, 16).translate(0, 0.0, 0), PAVING);
  // The vet, facing the calf (towards -x).
  const vx = 0.65;
  for (const z of [-0.11, 0.11]) {
    part.add(rod(0.085, [vx, 0.02, z], [vx, 0.5, z]), PATINA_DARK);
    part.add(lump(0.13, 0.05, 0.08, vx - 0.04, 0.04, z), PATINA_DARK);
    part.add(rod(0.075, [vx, 0.5, z], [vx, 0.95, z]), PATINA);
  }
  part.add(new THREE.CylinderGeometry(0.19, 0.23, 0.45, 8).translate(vx, 1.02, 0), PATINA);
  part.add(new THREE.CylinderGeometry(0.21, 0.18, 0.45, 8).translate(vx, 1.45, 0), PATINA);
  part.add(lump(0.12, 0.08, 0.24, vx, 1.66, 0), PATINA);
  part.add(lump(0.1, 0.12, 0.1, vx - 0.02, 1.82, 0), PATINA_LIGHT);
  part.add(new THREE.CylinderGeometry(0.11, 0.115, 0.07, 10).translate(vx, 1.92, 0), PATINA_DARK);
  part.add(box(0.12, 0.02, 0.2, vx - 0.13, 1.89, 0), PATINA_DARK);
  // One arm down, the calf's lead in its hand; the other bent, holding a bottle up to look at.
  const leadHand: [number, number, number] = [vx - 0.06, 1.02, 0.27];
  part.add(rod(0.05, [vx, 1.62, 0.24], leadHand), PATINA);
  const elbow: [number, number, number] = [vx - 0.18, 1.38, -0.22];
  part.add(rod(0.05, [vx, 1.62, -0.24], elbow), PATINA);
  part.add(rod(0.045, elbow, [vx - 0.3, 1.62, -0.12]), PATINA);
  part.add(new THREE.CylinderGeometry(0.04, 0.045, 0.16, 6).translate(vx - 0.32, 1.72, -0.12), PATINA_LIGHT);
  // His bag on the ground beside him.
  part.add(box(0.42, 0.2, 0.22, vx - 0.55, 0.02, 0.4), PATINA_DARK);
  part.add(new THREE.TorusGeometry(0.07, 0.015, 4, 8, Math.PI).translate(vx - 0.55, 0.22, 0.4), PATINA_DARK);
  // The calf, facing the boy (towards -x).
  const cx = -0.2;
  part.add(lump(0.36, 0.2, 0.16, cx, 0.62, 0), PATINA);
  for (const lx of [cx - 0.24, cx + 0.24]) for (const z of [-0.09, 0.09]) part.add(rod(0.04, [lx, 0.58, z], [lx, 0.02, z]), PATINA_DARK);
  part.add(rod(0.08, [cx - 0.3, 0.68, 0], [cx - 0.45, 0.8, 0]), PATINA);
  part.add(lump(0.14, 0.1, 0.09, cx - 0.55, 0.8, 0), PATINA_LIGHT);
  for (const z of [-0.09, 0.09]) part.add(new THREE.ConeGeometry(0.03, 0.1, 4).rotateZ(Math.PI / 2).translate(cx - 0.47, 0.88, z), PATINA_DARK);
  part.add(rod(0.02, [cx + 0.36, 0.66, 0], [cx + 0.42, 0.38, 0]), PATINA_DARK);
  // The lead, sagging from the calf's neck to the vet's hand.
  const sag: [number, number, number] = [0.15, 0.42, 0.2];
  part.add(rod(0.012, [cx - 0.42, 0.74, 0.07], sag), PATINA_DARK);
  part.add(rod(0.012, sag, leadHand), PATINA_DARK);
  // The boy, kneeling on one knee by the calf's head, facing it (towards +x), his arms round its neck.
  const bx = -1.05;
  part.add(rod(0.06, [bx - 0.3, 0.05, -0.1], [bx - 0.02, 0.07, -0.1]), PATINA_DARK);
  part.add(rod(0.065, [bx - 0.02, 0.07, -0.1], [bx - 0.05, 0.5, -0.09]), PATINA);
  part.add(rod(0.06, [bx + 0.28, 0.03, 0.11], [bx + 0.3, 0.42, 0.11]), PATINA_DARK);
  part.add(rod(0.065, [bx + 0.3, 0.42, 0.11], [bx - 0.05, 0.5, 0.09]), PATINA);
  part.add(new THREE.CylinderGeometry(0.15, 0.17, 0.45, 8).translate(0, 0.225, 0).rotateZ(-0.15).translate(bx - 0.05, 0.48, 0), PATINA);
  part.add(lump(0.1, 0.11, 0.1, bx + 0.08, 1.06, 0), PATINA_LIGHT);
  for (const z of [-0.15, 0.15]) part.add(rod(0.04, [bx + 0.02, 0.88, z], [cx - 0.5, 0.74, z * 0.7]), PATINA);
  return part.finish(1.9);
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
  const shapes: Record<ArtKind, THREE.BufferGeometry> = { cougar: cougarShape(), caringCall: caringCallShape(), statue: statueShape(), sculpture: sculptureShape() };
  const pieces = spots.map((s) => shapes[s.kind].clone().rotateY(s.heading).translate(s.x, groundAt(s.x, s.z), s.z));
  const mesh = new THREE.Mesh(mergeGeometries(pieces), painted());
  mesh.name = 'public-art';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
