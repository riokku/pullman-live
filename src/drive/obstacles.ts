import type { FlatPoints } from '../data';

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

interface Outline { p: FlatPoints; minX: number; minZ: number; maxX: number; maxZ: number }

/**
 * Building outlines, filed by grid square, so a car can be kept out of them.
 * Outlines are closed rings of x, z points (the last point repeats the first).
 */
export class BuildingIndex {
  private readonly grid = new Map<string, Outline[]>();

  constructor(buildings: readonly { p: FlatPoints }[]) {
    for (const { p } of buildings) {
      if (p.length < 8) continue;
      const outline: Outline = { p, minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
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
  }

  /**
   * If a round car body of `radius` at (x, z) overlaps a building, how to move
   * it back out (to just touching the nearest wall), or null if it's clear.
   */
  push(x: number, z: number, radius: number): Push | null {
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
