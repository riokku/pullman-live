import * as THREE from 'three';
import type { MapData, MapPostBox } from './data';
import { Part } from './drive/streetKit';
import { paintedFinish } from './storybook';

/**
 * Pullman's fire hydrants and post boxes, where OpenStreetMap maps them: 80
 * hydrants (all of those with a colour noted are yellow) and six post boxes,
 * the Postal Service's blue collection boxes and a FedEx and a UPS drop box
 * beside one of them. Each stands clear of the street and turns its front to
 * it. See docs/decisions/0067-fire-hydrants-and-post-boxes.md.
 */

/** Something stands at least this far back from a street's edge (metres)... */
export const CLEAR_OF_STREET = 0.6;
/** ...stepped back from the street up to this far to get there; if that isn't enough, it's left out. */
const MAX_STEP = 4;
/** Only streets this close are looked at (metres). */
const NEARBY = 40;

/** Where a hydrant or post box stands, and which way it turns: `heading` turns its front (+z) to the nearest street. */
export interface StreetSpot {
  x: number;
  z: number;
  heading: number;
}

export interface PostBoxSpot extends StreetSpot {
  /** whose box: 'f' FedEx, 'u' UPS, or nothing for a blue Postal Service box */
  o?: MapPostBox['o'];
}

/** The nearest point on any street to (x, z), and how far past that street's edge (x, z) is (negative: on the street). */
function nearestStreet(x: number, z: number, roads: MapData['roads']): { px: number; pz: number; gap: number } | null {
  let best: { px: number; pz: number; gap: number } | null = null;
  for (const road of roads) {
    if (road.k === 'path') continue;
    const p = road.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az;
      if (Math.min(ax, ax + dx) - NEARBY > x || Math.max(ax, ax + dx) + NEARBY < x) continue;
      if (Math.min(az, az + dz) - NEARBY > z || Math.max(az, az + dz) + NEARBY < z) continue;
      const len2 = dx * dx + dz * dz;
      const t = len2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
      const px = ax + dx * t, pz = az + dz * t;
      const gap = Math.hypot(x - px, z - pz) - road.w / 2;
      if (!best || gap < best.gap) best = { px, pz, gap };
    }
  }
  return best;
}

/** Whether (x, z) is inside any building near it. */
function insideBuilding(x: number, z: number, buildings: MapData['buildings']): boolean {
  return buildings.some(({ p }) => {
    let inside = false;
    for (let i = 0, j = p.length - 2; i + 1 < p.length; j = i, i += 2) {
      const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  });
}

/**
 * Where something mapped at (x, z) stands: stepped back off the street if it
 * was mapped on it or too close, outside every building, facing the street.
 * Null if it can't be placed.
 */
export function streetSpot(x: number, z: number, map: Pick<MapData, 'roads' | 'buildings'>): StreetSpot | null {
  // Whether a line or outline comes within reach: its box, grown by NEARBY, holds (x, z).
  const near = (p: readonly number[]) => {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let i = 0; i + 1 < p.length; i += 2) {
      minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]);
      minZ = Math.min(minZ, p[i + 1]); maxZ = Math.max(maxZ, p[i + 1]);
    }
    return x > minX - NEARBY && x < maxX + NEARBY && z > minZ - NEARBY && z < maxZ + NEARBY;
  };
  const roads = map.roads.filter((r) => r.k !== 'path' && near(r.p));
  const buildings = map.buildings.filter((b) => near(b.p));
  const street = nearestStreet(x, z, roads);
  if (!street) return insideBuilding(x, z, buildings) ? null : { x, z, heading: 0 };
  // Away from the street (if it sits right on the street's middle line, any way across will do).
  let ox = x - street.px, oz = z - street.pz;
  const len = Math.hypot(ox, oz);
  if (len < 1e-6) { ox = 1; oz = 0; } else { ox /= len; oz /= len; }
  const fits = (sx: number, sz: number) => {
    const here = nearestStreet(sx, sz, roads);
    return !(here && here.gap < CLEAR_OF_STREET - 1e-6) && !insideBuilding(sx, sz, buildings);
  };
  const facing = (sx: number, sz: number): StreetSpot => {
    const here = nearestStreet(sx, sz, roads)!;
    return { x: sx, z: sz, heading: Math.atan2(here.px - sx, here.pz - sz) };
  };
  // First straight back from the street...
  const step = Math.max(0, CLEAR_OF_STREET - street.gap);
  for (let more = step; more <= step + MAX_STEP; more += 0.25) {
    if (fits(x + ox * more, z + oz * more)) return facing(x + ox * more, z + oz * more);
  }
  // ...then (mapped inside a building, say) the nearest clear spot round about.
  for (let r = 0.5; r <= MAX_STEP; r += 0.5) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, sx = x + Math.sin(a) * r, sz = z + Math.cos(a) * r;
      if (fits(sx, sz)) return facing(sx, sz);
    }
  }
  return null;
}

/** Every hydrant that can be placed. */
export function hydrantSpots(map: Pick<MapData, 'roads' | 'buildings'> & Partial<Pick<MapData, 'hydrants'>>): StreetSpot[] {
  const spots: StreetSpot[] = [];
  const h = map.hydrants ?? [];
  for (let i = 0; i + 1 < h.length; i += 2) {
    const spot = streetSpot(h[i], h[i + 1], map);
    if (spot) spots.push(spot);
  }
  return spots;
}

/** Every post box that can be placed. */
export function postBoxSpots(map: Pick<MapData, 'roads' | 'buildings'> & Partial<Pick<MapData, 'postBoxes'>>): PostBoxSpot[] {
  const spots: PostBoxSpot[] = [];
  for (const box of map.postBoxes ?? []) {
    const spot = streetSpot(box.x, box.z, map);
    if (spot) spots.push({ ...spot, ...(box.o && { o: box.o }) });
  }
  return spots;
}

/** A test for whether a bush of `radius` at (x, z) would grow over a hydrant or post box (keeping half a metre clear round each). */
export function clearOfStreetThings(spots: readonly StreetSpot[]): (x: number, z: number, radius: number) => boolean {
  return (x, z, radius) => {
    const clear = radius + POST_BOX_RADIUS + 0.5;
    return spots.every((s) => Math.abs(s.x - x) >= clear || Math.hypot(s.x - x, s.z - z) >= clear);
  };
}

/** How big each is, for the car to bump in drive mode (metres). */
export const HYDRANT_RADIUS = 0.2;
export const POST_BOX_RADIUS = 0.4;
export const HYDRANT_HEIGHT = 0.8;
export const POST_BOX_HEIGHT = 1.3;

const YELLOW = '#e9b92f';
const YELLOW_DARK = '#c99a22';
const BOLT = '#8c7a4a';

/**
 * A hydrant, about 0.8 m tall: a round foot on the ground, a fat yellow
 * barrel with a band round its waist, a domed bonnet with a five-sided nut on
 * top, two small hose outlets on its sides and a big one at the front.
 */
export function hydrantShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.17, 0.19, 0.06, 12).translate(0, 0.03, 0), YELLOW_DARK);
  part.add(new THREE.CylinderGeometry(0.13, 0.14, 0.5, 12).translate(0, 0.31, 0), YELLOW);
  part.add(new THREE.CylinderGeometry(0.155, 0.155, 0.05, 12).translate(0, 0.5, 0), YELLOW_DARK);
  part.add(new THREE.CylinderGeometry(0.15, 0.13, 0.08, 12).translate(0, 0.59, 0), YELLOW);
  part.add(new THREE.SphereGeometry(0.15, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.63, 0), YELLOW);
  part.add(new THREE.CylinderGeometry(0.035, 0.045, 0.07, 5).translate(0, 0.76, 0), BOLT);
  // Two small hose outlets either side, each with its cap and nut...
  for (const side of [-1, 1]) {
    part.add(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 10).rotateZ(Math.PI / 2).translate(side * 0.17, 0.4, 0), YELLOW);
    part.add(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 10).rotateZ(Math.PI / 2).translate(side * 0.235, 0.4, 0), YELLOW_DARK);
    part.add(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 5).rotateZ(Math.PI / 2).translate(side * 0.265, 0.4, 0), BOLT);
  }
  // ...and the big one at the front, facing the street, for the fire engine's hose.
  part.add(new THREE.CylinderGeometry(0.065, 0.07, 0.12, 12).rotateX(Math.PI / 2).translate(0, 0.37, 0.17), YELLOW);
  part.add(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12).rotateX(Math.PI / 2).translate(0, 0.37, 0.24), YELLOW_DARK);
  part.add(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 5).rotateX(Math.PI / 2).translate(0, 0.37, 0.275), BOLT);
  return part.finish(HYDRANT_HEIGHT);
}

/** Each company's colours: the box's body, its trim, and its legs or foot. */
const BOX_COLOURS: Record<'usps' | 'f' | 'u', { body: string; trim: string; foot: string }> = {
  usps: { body: '#2f5fa6', trim: '#244b86', foot: '#1f2a3a' },
  f: { body: '#eceae4', trim: '#5b2e8c', foot: '#4a4c52' },
  u: { body: '#5b3a22', trim: '#d9a534', foot: '#33241a' },
};

/**
 * A post box about 1.3 m tall: a box with a rounded top on four short legs
 * (the Postal Service's), or on a plinth (the parcel companies' drop boxes),
 * with a pull-down mail slot near the top of its front.
 */
export function postBoxShape(company?: 'f' | 'u'): THREE.BufferGeometry {
  const c = BOX_COLOURS[company ?? 'usps'];
  const part = new Part();
  const w = 0.5, d = 0.5, legs = company ? 0 : 0.18;
  if (company) {
    part.add(new THREE.BoxGeometry(w + 0.04, 0.1, d + 0.04).translate(0, 0.05, 0), c.foot);
  } else {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) part.add(new THREE.BoxGeometry(0.05, legs, 0.05).translate(sx * (w / 2 - 0.04), legs / 2, sz * (d / 2 - 0.04)), c.foot);
  }
  const bottom = company ? 0.1 : legs;
  const body = POST_BOX_HEIGHT - bottom - w / 2;
  part.add(new THREE.BoxGeometry(w, body, d).translate(0, bottom + body / 2, 0), c.body);
  // The rounded top: a half-cylinder running front to back.
  part.add(new THREE.CylinderGeometry(w / 2, w / 2, d, 14, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, bottom + body, 0), c.body);
  // A band of trim round the box and the mail slot's handle at the front.
  part.add(new THREE.BoxGeometry(w + 0.01, 0.06, d + 0.01).translate(0, bottom + body - 0.05, 0), c.trim);
  part.add(new THREE.BoxGeometry(0.3, 0.12, 0.03).translate(0, bottom + body - 0.18, d / 2 + 0.01), c.trim);
  part.add(new THREE.BoxGeometry(0.16, 0.03, 0.04).translate(0, bottom + body - 0.15, d / 2 + 0.03), '#d8dade');
  return part.finish(POST_BOX_HEIGHT);
}

function painted(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  return material;
}

function instances(geometry: THREE.BufferGeometry, spots: readonly StreetSpot[], groundAt: (x: number, z: number) => number, name: string): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, painted(), spots.length);
  const up = new THREE.Vector3(0, 1, 0);
  spots.forEach(({ x, z, heading }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(
    new THREE.Vector3(x, groundAt(x, z) + 0.01, z),
    new THREE.Quaternion().setFromAxisAngle(up, heading),
    new THREE.Vector3(1, 1, 1),
  )));
  mesh.name = name;
  return mesh;
}

/** All the hydrants and post boxes, as a few instanced meshes. */
export function buildHydrantsAndPostBoxes(hydrants: readonly StreetSpot[], boxes: readonly PostBoxSpot[], groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hydrants-and-post-boxes';
  if (hydrants.length) group.add(instances(hydrantShape(), hydrants, groundAt, 'fire-hydrants'));
  for (const company of [undefined, 'f', 'u'] as const) {
    const these = boxes.filter((b) => b.o === company);
    if (these.length) group.add(instances(postBoxShape(company), these, groundAt, `post-boxes-${company ?? 'usps'}`));
  }
  return group;
}
