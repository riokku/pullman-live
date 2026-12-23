// Placing buses on their route line, so they follow the streets instead of
// cutting corners between position reports.

export interface ShapeLine {
  /** x, z pairs */
  p: number[];
  /** distance along the line at each point, in metres */
  d: number[];
}

export interface Projection {
  /** distance along the line, in metres */
  distance: number;
  /** how far the point is from the line, in metres */
  offset: number;
}

/**
 * The closest point on a route line to (x, z).
 *
 * Routes in Pullman loop back on themselves, so the same street can appear
 * twice on one line. Given a hint (where the bus was last), points just ahead
 * of it are preferred, so a bus doesn't jump to the other pass along the street.
 */
export function projectOntoShape(shape: ShapeLine, x: number, z: number, hint?: number): Projection {
  if (hint !== undefined) {
    const near = closest(shape, x, z, hint - 50, hint + 2500);
    if (near && near.offset < 40) return near;
  }
  return closest(shape, x, z, -Infinity, Infinity) ?? { distance: 0, offset: Infinity };
}

/** The closest point to (x, z) on the part of a route line between `from` and `to` metres along it. */
export function closest(shape: ShapeLine, x: number, z: number, from: number, to: number): Projection | null {
  const { p, d } = shape;
  let best: Projection | null = null;
  for (let i = 0; i + 1 < d.length; i++) {
    if (d[i + 1] < from || d[i] > to) continue;
    const x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[i * 2 + 2], z1 = p[i * 2 + 3];
    const dx = x1 - x0, dz = z1 - z0;
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq > 0 ? Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / lengthSq)) : 0;
    const offset = Math.hypot(x0 + dx * t - x, z0 + dz * t - z);
    if (!best || offset < best.offset - 0.01) best = { distance: d[i] + (d[i + 1] - d[i]) * t, offset };
  }
  return best;
}

/**
 * Where the bus should be heading along its line: toward a new report, at a
 * steady speed that gets it there in about `seconds`. Small backward steps
 * (GPS wobble) are ignored; big jumps mean the bus should be moved at once.
 */
export function planGlide(current: number, reported: number, seconds: number): { jump: boolean; target: number; speed: number } {
  if (Math.abs(reported - current) > 1500) return { jump: true, target: reported, speed: 0 };
  if (reported <= current) return { jump: false, target: current, speed: 0 };
  return { jump: false, target: reported, speed: (reported - current) / seconds };
}
