import type { FlatPoints, MapRoad } from '../data';

/** How far to move a car to get it clear of something, and which way that something faces. */
export interface Push {
  dx: number;
  dz: number;
  /** the direction pointing away from the obstacle (unit length) */
  nx: number;
  nz: number;
}

/** A round obstacle, such as another car or part of a bus. */
export interface Circle { x: number; z: number; r: number }

const CELL = 40;

/** A stretch of street that runs under a building, or another way through one, from a to b. */
interface Passage { ax: number; az: number; bx: number; bz: number; half: number }

/** A street under a building has this much headroom (metres): the camera ducks below it. */
const HEADROOM = 3.9;
/** A passage reaches this far out past the building at each end (metres), so nothing catches the car on its way in. */
const WAY_IN = 3;

interface Outline { p: FlatPoints; h: number; minX: number; minZ: number; maxX: number; maxZ: number }

/** Buildings without a known height are taken to be this tall (metres). */
const USUAL_HEIGHT = 6;
/** Room for a pitched roof above the walls (metres). */
const ROOF_ALLOWANCE = 2;
/** How often to check along a line of sight (metres). */
const SIGHT_STEP = 0.5;

/**
 * Building outlines, filed by grid square, so a car can be kept out of them.
 * Outlines are closed rings of x, z points (the last point repeats the first).
 */
export class BuildingIndex {
  private readonly grid = new Map<string, Outline[]>();
  private readonly passages: Passage[];

  /**
   * @param roads the streets, to find any that run under a building (College Mall goes under the Owen library)
   * @param waysThrough other ways through a building, such as a car wash's tunnel, each reaching a little out of both ends
   */
  constructor(buildings: readonly { p: FlatPoints; h?: number }[], roads: readonly MapRoad[] = [], waysThrough: readonly Passage[] = []) {
    this.passages = [...waysThrough];
    for (const { p, h } of buildings) {
      if (p.length < 8) continue;
      const outline: Outline = { p, h: h ?? USUAL_HEIGHT, minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
      for (let i = 0; i < p.length; i += 2) {
        outline.minX = Math.min(outline.minX, p[i]); outline.maxX = Math.max(outline.maxX, p[i]);
        outline.minZ = Math.min(outline.minZ, p[i + 1]); outline.maxZ = Math.max(outline.maxZ, p[i + 1]);
      }
      for (let cx = Math.floor(outline.minX / CELL); cx <= Math.floor(outline.maxX / CELL); cx++) {
        for (let cz = Math.floor(outline.minZ / CELL); cz <= Math.floor(outline.maxZ / CELL); cz++) {
          const key = `${cx},${cz}`;
          const list = this.grid.get(key);
          if (list) list.push(outline);
          else this.grid.set(key, [outline]);
        }
      }
    }
    // Public streets only: a lane or a parking aisle drawn under a building's edge is as likely a slip of the map's pen.
    for (const road of roads) if (road.k === 'major' || road.k === 'minor') this.findPassages(road);
  }

  private findPassages({ p, w }: MapRoad): void {
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], length = Math.hypot(p[i] - ax, p[i + 1] - az);
      const ux = (p[i] - ax) / length, uz = (p[i + 1] - az) / length;
      let from = -1;
      for (let d = 0; d <= length + 1; d++) {
        const under = d <= length && this.tallestAt(ax + ux * d, az + uz * d) > 0;
        if (under && from < 0) from = d;
        if (under || from < 0) continue;
        this.passages.push({ ax: ax + ux * (from - WAY_IN), az: az + uz * (from - WAY_IN), bx: ax + ux * (d + WAY_IN), bz: az + uz * (d + WAY_IN), half: w / 2 });
        from = -1;
      }
    }
  }

  /** How far (x, z) is out from the middle of the passage it's in, and which way; null if it isn't in one. */
  private inPassage(x: number, z: number): { out: number; nx: number; nz: number; half: number } | null {
    for (const { ax, az, bx, bz, half } of this.passages) {
      const dx = bx - ax, dz = bz - az, t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);
      if (t < 0 || t > 1) continue;
      const ox = x - ax - dx * t, oz = z - az - dz * t, out = Math.hypot(ox, oz);
      if (out <= half) return { out, nx: out ? ox / out : 0, nz: out ? oz / out : 0, half };
    }
    return null;
  }

  /** How tall the building standing at (x, z) is, to the top of its roof (0 if there's none). */
  tallestAt(x: number, z: number): number {
    let tallest = 0;
    for (const o of this.grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      if (x < o.minX || x > o.maxX || z < o.minZ || z > o.maxZ || !insideOutline(o.p, x, z)) continue;
      tallest = Math.max(tallest, o.h + ROOF_ALLOWANCE);
    }
    return tallest;
  }

  /**
   * How far along the line of sight from `from` to `to` you can see before a
   * building is in the way: 1 if nothing is, 0.5 if one starts halfway, and so
   * on. `groundAt` gives the ground height, which buildings stand on.
   */
  clearSight(
    from: { x: number; y: number; z: number },
    to: { x: number; y: number; z: number },
    groundAt: (x: number, z: number) => number,
  ): number {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.ceil(length / SIGHT_STEP);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
      const tall = this.tallestAt(x, z);
      if (tall === 0) continue;
      const up = from.y + (to.y - from.y) * t - groundAt(x, z);
      if (up < tall && !(up < HEADROOM && this.inPassage(x, z))) return (i - 1) / steps;
    }
    return 1;
  }

  /**
   * If a round car body of `radius` at (x, z) overlaps a building, how to move
   * it back out (to just touching the nearest wall), or null if it's clear.
   */
  push(x: number, z: number, radius: number): Push | null {
    // Under a building, only the passage's sides are in the way.
    const passage = this.inPassage(x, z);
    if (passage) {
      const over = passage.out + radius - passage.half;
      return over > 0 ? { dx: -passage.nx * over, dz: -passage.nz * over, nx: -passage.nx, nz: -passage.nz } : null;
    }
    let best: Push | null = null;
    let bestDepth = 0;
    const seen = new Set<Outline>();
    for (let cx = Math.floor((x - radius) / CELL); cx <= Math.floor((x + radius) / CELL); cx++) {
      for (let cz = Math.floor((z - radius) / CELL); cz <= Math.floor((z + radius) / CELL); cz++) {
        for (const o of this.grid.get(`${cx},${cz}`) ?? []) {
          if (seen.has(o)) continue;
          seen.add(o);
          if (x < o.minX - radius || x > o.maxX + radius || z < o.minZ - radius || z > o.maxZ + radius) continue;
          const push = pushOutOfOutline(o.p, x, z, radius);
          if (!push) continue;
          const depth = Math.hypot(push.dx, push.dz);
          if (depth > bestDepth) { best = push; bestDepth = depth; }
        }
      }
    }
    return best;
  }
}

/** Is (x, z) inside the outline? (The ray-crossing test.) */
function insideOutline(p: FlatPoints, x: number, z: number): boolean {
  let inside = false;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1];
    if ((az > z) !== (bz > z) && x < ax + ((z - az) * (bx - ax)) / (bz - az)) inside = !inside;
  }
  return inside;
}

/** Keeps a circle out of one outline: null if it's clear. */
export function pushOutOfOutline(p: FlatPoints, x: number, z: number, radius: number): Push | null {
  let inside = false;
  let nearest = Infinity, px = 0, pz = 0;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1];
    // Ray-crossing test for "is the middle of the car inside the building?"
    if ((az > z) !== (bz > z) && x < ax + ((z - az) * (bx - ax)) / (bz - az)) inside = !inside;
    const ex = bx - ax, ez = bz - az;
    const len2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / len2));
    const qx = ax + ex * t, qz = az + ez * t;
    const d = Math.hypot(x - qx, z - qz);
    if (d < nearest) { nearest = d; px = qx; pz = qz; }
  }
  if (!inside && nearest >= radius) return null;
  // Away from the wall: from the wall point to the car, flipped if the car is already inside.
  let nx = x - px, nz = z - pz;
  const len = Math.hypot(nx, nz) || 1;
  nx /= len; nz /= len;
  if (inside) { nx = -nx; nz = -nz; }
  const move = inside ? nearest + radius : radius - nearest;
  return { dx: nx * move, dz: nz * move, nx, nz };
}

/** Keeps a circle out of another circle: null if they don't touch. */
export function pushOutOfCircle(x: number, z: number, radius: number, c: Circle): Push | null {
  const dx = x - c.x, dz = z - c.z;
  const d = Math.hypot(dx, dz);
  const gap = radius + c.r - d;
  if (gap <= 0) return null;
  const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
  return { dx: nx * gap, dz: nz * gap, nx, nz };
}

/** A car or bus as a row of circles along its length (heading 0 = facing +z). */
export function vehicleCircles(x: number, z: number, heading: number, length: number, width: number): Circle[] {
  const r = width / 2;
  const count = Math.max(1, Math.round(length / width));
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const out: Circle[] = [];
  for (let i = 0; i < count; i++) {
    const along = count === 1 ? 0 : -length / 2 + r + ((length - width) * i) / (count - 1);
    out.push({ x: x + fx * along, z: z + fz * along, r });
  }
  return out;
}
