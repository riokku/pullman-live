import type { FlatPoints } from './data';

/** Outlines for the parks' round shapes (see `parks.ts`). Angles run from east towards south, in turns of a whole circle. */

/** An outline with its corners rounded off, for shapes poured or dug freehand. */
export function rounded(p: FlatPoints, times = 2): FlatPoints {
  let ring = p;
  for (let t = 0; t < times; t++) {
    const next: FlatPoints = [];
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length;
      next.push(ring[i] * 0.75 + ring[j] * 0.25, ring[i + 1] * 0.75 + ring[j + 1] * 0.25, ring[i] * 0.25 + ring[j] * 0.75, ring[i + 1] * 0.25 + ring[j + 1] * 0.75);
    }
    ring = next;
  }
  return ring;
}

/** A round outline. */
export function disc(x: number, z: number, r: number, sides = 24): FlatPoints {
  return arc(x, z, r, 0, 1 - 1 / sides, sides - 1);
}

/** Points along part of a circle. */
export function arc(x: number, z: number, r: number, from: number, to: number, steps = 12): FlatPoints {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const a = (from + ((to - from) * k) / steps) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  }).flat();
}

/** A stretch of a ring between two circles: a curved bed or path. */
export function curvedBand(x: number, z: number, inner: number, outer: number, from: number, to: number, steps = 12): FlatPoints {
  const back = arc(x, z, inner, to, from, steps);
  return [...arc(x, z, outer, from, to, steps), ...back];
}

/** A strip `wide` across along a straight line. */
export function strip(x0: number, z0: number, x1: number, z1: number, wide: number): FlatPoints {
  const l = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / l) * (wide / 2), nz = ((x1 - x0) / l) * (wide / 2);
  return [x0 + nx, z0 + nz, x1 + nx, z1 + nz, x1 - nx, z1 - nz, x0 - nx, z0 - nz];
}

/** The strip beside a straight line, from `near` to `far` metres to its right (walking from the first point to the second; to its left if negative). */
export function beside(x0: number, z0: number, x1: number, z1: number, near: number, far: number): FlatPoints {
  const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l;
  return [x0 + nx * near, z0 + nz * near, x1 + nx * near, z1 + nz * near, x1 + nx * far, z1 + nz * far, x0 + nx * far, z0 + nz * far];
}

/** A shape drawn along its own axes, set down round a middle with its first axis pointing along `(ux, uz)` (a unit direction). */
export function placed(p: FlatPoints, x: number, z: number, ux: number, uz: number): FlatPoints {
  return p.map((_, i) => (i % 2 === 0 ? x + p[i] * ux - p[i + 1] * uz : z + p[i - 1] * uz + p[i] * ux));
}
