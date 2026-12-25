import * as THREE from 'three';
import { circleIslandAt } from './circleIslands';
import type { FlatPoints, MapData, MapRoad } from './data';
import type { StreetSides } from './curbs';
import { distanceToSegment } from './lines';
import { PALETTE } from './palette';
import { paintedFinish } from './storybook';

/**
 * The round ends of Pullman's dead-end streets, and its mini roundabouts. OpenStreetMap marks 99
 * turning circles; nearly all are at the end of a court in the newer neighbourhoods, and aerial
 * photos show each as a round bulb of asphalt about 22 to 27 m across, with a curb around it and,
 * where the street has a sidewalk behind its curb, the sidewalk carrying on round the bulb. The
 * map drew the street simply stopping there. The six mini roundabouts are a small raised round
 * island in the middle of a junction. See docs/decisions/0074-turning-circles.md.
 */

/** A bulb's asphalt reaches this far from its middle (metres), if the houses around leave room... */
export const BULB_RADIUS = 12;
/** ...keeping its edge at least this far short of the nearest building (curb, sidewalk and a bit of yard)... */
export const BULB_SETBACK = 6.5;
/** ...and a bulb with less room than this is left out (the street just ends there, as before). */
const SMALLEST_BULB = 6;
/** A turning circle counts as a street's end if it's this close to the end of its line (metres). */
const AT_END = 1.5;
/** A mini roundabout's island: how far across it is from its middle, and how high its curb stands (metres). */
export const ISLAND_RADIUS = 2.5;
const ISLAND_CURB = 0.18;

/** One round bulb at a street's end. */
export interface Bulb {
  x: number;
  z: number;
  /** how far its asphalt reaches from the middle */
  r: number;
  /** which road (index into the map's roads) it ends, and what kind of street that is */
  road: number;
  kind: MapRoad['k'];
  /** the street's half-width */
  half: number;
  /** unit direction from the bulb's middle back up the street */
  dx: number;
  dz: number;
  /** a curb round it (the street has a curb on at least one side), and a sidewalk behind the curb */
  curb: boolean;
  sidewalk: boolean;
}

/**
 * The bulbs: one at each turning circle that ends exactly one street (not a service road or a
 * path), sized to fit between the houses around it.
 *
 * @param sides each road's sides, as `streetSides` gives them (one per road)
 */
export function bulbPlaces(map: Pick<MapData, 'roads' | 'buildings' | 'turns'>, sides: readonly (StreetSides | null)[]): Bulb[] {
  const turns = map.turns ?? [];
  const bulbs: Bulb[] = [];
  for (let t = 0; t + 1 < turns.length; t += 2) {
    const x = turns[t], z = turns[t + 1];
    const ends: { road: number; dx: number; dz: number }[] = [];
    let passesThrough = false;
    map.roads.forEach((road, i) => {
      if (road.k !== 'minor' && road.k !== 'major') return;
      const p = road.p, n = p.length;
      if (Math.abs(p[0] - x) > 300 && Math.abs(p[n - 2] - x) > 300) return;
      if (Math.hypot(p[0] - x, p[1] - z) < AT_END) ends.push({ road: i, ...awayFrom(x, z, p[2], p[3]) });
      else if (Math.hypot(p[n - 2] - x, p[n - 1] - z) < AT_END) ends.push({ road: i, ...awayFrom(x, z, p[n - 4], p[n - 3]) });
      else if (nearLine(p, x, z, AT_END)) passesThrough = true;
    });
    if (ends.length !== 1 || passesThrough) continue;
    const { road, dx, dz } = ends[0];
    const street = map.roads[road];
    const room = nearestBuilding(map.buildings, x, z) - BULB_SETBACK;
    const r = Math.min(BULB_RADIUS, room);
    if (r < Math.max(SMALLEST_BULB, street.w / 2 + 1)) continue;
    const s = sides[road];
    const curb = !!s && (s.left !== 'n' || s.right !== 'n');
    // Where a photo shows a wider circle round an island, that one.
    const wide = circleIslandAt(x, z)?.paved;
    const p = street.p, back = Math.hypot(p[0] - x, p[1] - z) < AT_END ? 2 : p.length - 4;
    bulbs.push({ x, z, r, dx, dz, ...(wide && { ...wide, ...awayFrom(wide.x, wide.z, p[back], p[back + 1]) }), road, kind: street.k, half: street.w / 2, curb, sidewalk: !!s && (s.left === 'y' || s.right === 'y') });
  }
  return bulbs;
}

/** The unit direction from (x, z) towards (tx, tz). */
function awayFrom(x: number, z: number, tx: number, tz: number): { dx: number; dz: number } {
  const len = Math.hypot(tx - x, tz - z) || 1;
  return { dx: (tx - x) / len, dz: (tz - z) / len };
}

/** Whether (x, z) is within `within` of the line. */
function nearLine(p: FlatPoints, x: number, z: number, within: number): boolean {
  for (let i = 2; i < p.length; i += 2) if (distanceToSegment(x, z, p[i - 2], p[i - 1], p[i], p[i + 1]) < within) return true;
  return false;
}

/** How far it is from (x, z) to the nearest building's wall (metres; 99 if none is near). */
export function nearestBuilding(buildings: MapData['buildings'], x: number, z: number): number {
  let best = 99;
  for (const b of buildings) {
    const p = b.p;
    if (Math.abs(p[0] - x) > 120 || Math.abs(p[1] - z) > 120) continue;
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length;
      best = Math.min(best, distanceToSegment(x, z, p[i], p[i + 1], p[j], p[j + 1]));
    }
  }
  return best;
}

/** Whether (x, z) is within `extra` past the edge of any bulb's asphalt. */
export function insideBulbs(bulbs: readonly Bulb[]): (x: number, z: number, extra?: number) => boolean {
  return (x, z, extra = 0) => bulbs.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + extra);
}

/**
 * The pieces of a line outside every circle: where a line crosses a circle's edge it's cut there exactly.
 * Used to stop the sidewalks behind a dead-end street's curbs where the bulb's own sidewalk takes over.
 */
export function outsideCircles(line: FlatPoints, circles: readonly { x: number; z: number; r: number }[]): number[][] {
  const near = circles.filter((c) => nearLine(line, c.x, c.z, c.r));
  if (!near.length) return [Array.from(line)];
  const inside = (x: number, z: number) => near.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);
  const pieces: number[][] = [];
  let piece: number[] = [];
  const finish = () => {
    if (piece.length >= 4) pieces.push(piece);
    piece = [];
  };
  for (let i = 0; i + 1 < line.length; i += 2) {
    const x = line[i], z = line[i + 1];
    if (i > 0) {
      // Every crossing of a circle's edge along this stretch, in order.
      const x0 = line[i - 2], z0 = line[i - 1];
      const cuts: number[] = [];
      for (const c of near) for (const u of segmentCircle(x0, z0, x, z, c)) cuts.push(u);
      cuts.sort((a, b) => a - b);
      for (const u of cuts) {
        const cx = x0 + (x - x0) * u, cz = z0 + (z - z0) * u;
        // Just past the cut: inside a circle there, or out?
        const ax = x0 + (x - x0) * Math.min(1, u + 1e-4), az = z0 + (z - z0) * Math.min(1, u + 1e-4);
        if (inside(ax, az)) {
          if (piece.length) piece.push(cx, cz);
          finish();
        } else piece.push(cx, cz);
      }
    }
    if (!inside(x, z)) piece.push(x, z);
  }
  finish();
  return pieces;
}

/** Where the stretch from (x0, z0) to (x1, z1) crosses the circle's edge, as shares of the way along (0 to 1). */
function segmentCircle(x0: number, z0: number, x1: number, z1: number, c: { x: number; z: number; r: number }): number[] {
  const dx = x1 - x0, dz = z1 - z0;
  const fx = x0 - c.x, fz = z0 - c.z;
  const a = dx * dx + dz * dz;
  if (a < 1e-12) return [];
  const b = 2 * (fx * dx + fz * dz), k = fx * fx + fz * fz - c.r * c.r;
  const disc = b * b - 4 * a * k;
  if (disc <= 0) return [];
  const root = Math.sqrt(disc);
  return [(-b - root) / (2 * a), (-b + root) / (2 * a)].filter((u) => u > 0 && u < 1);
}

/**
 * The arc of a circle about the bulb's middle, `radius` out, all the way round except where the
 * street comes in: it stops where it meets a line `offset` out from the street's middle on each side
 * (where the street's own curb or sidewalk runs), so the two join up. Points about every `step` metres.
 */
export function bulbArc(bulb: Pick<Bulb, 'x' | 'z' | 'dx' | 'dz'>, radius: number, offset: number, step = 1): number[] {
  if (offset >= radius) return [];
  const toward = Math.atan2(bulb.dz, bulb.dx);
  const gap = Math.asin(offset / radius);
  const start = toward + gap, sweep = Math.PI * 2 - gap * 2;
  const parts = Math.max(8, Math.ceil((sweep * radius) / step));
  const out: number[] = [];
  for (let i = 0; i <= parts; i++) {
    const a = start + (sweep * i) / parts;
    out.push(bulb.x + Math.cos(a) * radius, bulb.z + Math.sin(a) * radius);
  }
  return out;
}

/** The mini roundabouts' middles. */
export function miniRoundabouts(map: Pick<MapData, 'minis'>): { x: number; z: number }[] {
  const minis = map.minis ?? [];
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i + 1 < minis.length; i += 2) out.push({ x: minis[i], z: minis[i + 1] });
  return out;
}

/** How many points round an island's edge. */
const ISLAND_SIDES = 28;

/**
 * Each mini roundabout's island, as one mesh: a pale concrete curb ring standing `ISLAND_CURB` over
 * the street, and a low painted dome of concrete inside it.
 *
 * @param streetTop the top of the drawn street at a point
 */
export function buildMiniIslands(minis: readonly { x: number; z: number }[], streetTop: (x: number, z: number) => number): THREE.Mesh | null {
  if (!minis.length) return null;
  const positions: number[] = [];
  const colours: number[] = [];
  const indices: number[] = [];
  const curb = new THREE.Color(PALETTE.curb);
  const top = curb.clone().multiplyScalar(0.8);
  const shade = curb.clone().multiplyScalar(0.72);
  for (const { x, z } of minis) {
    const base = streetTop(x, z);
    const start = positions.length / 3;
    // Rings from the street up: the curb's face, its top edge, then in over the dome to its crown.
    const rings: [number, number, THREE.Color][] = [
      [ISLAND_RADIUS, base - 0.05, shade],
      [ISLAND_RADIUS, base + ISLAND_CURB, curb],
      [ISLAND_RADIUS - 0.2, base + ISLAND_CURB, curb],
      [ISLAND_RADIUS * 0.65, base + ISLAND_CURB + 0.16, top],
      [ISLAND_RADIUS * 0.3, base + ISLAND_CURB + 0.26, top],
    ];
    for (const [r, y, c] of rings) {
      for (let s = 0; s < ISLAND_SIDES; s++) {
        const a = (s / ISLAND_SIDES) * Math.PI * 2;
        positions.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
        colours.push(c.r, c.g, c.b);
      }
    }
    positions.push(x, base + ISLAND_CURB + 0.29, z);
    colours.push(top.r, top.g, top.b);
    const crown = positions.length / 3 - 1;
    for (let ring = 0; ring + 1 < rings.length; ring++) {
      for (let s = 0; s < ISLAND_SIDES; s++) {
        const a = start + ring * ISLAND_SIDES + s, b = start + ring * ISLAND_SIDES + ((s + 1) % ISLAND_SIDES);
        indices.push(a, a + ISLAND_SIDES, b, b, a + ISLAND_SIDES, b + ISLAND_SIDES);
      }
    }
    const last = start + (rings.length - 1) * ISLAND_SIDES;
    for (let s = 0; s < ISLAND_SIDES; s++) indices.push(last + s, crown, last + ((s + 1) % ISLAND_SIDES));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  paintedFinish(material);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'mini-roundabouts';
  return mesh;
}
