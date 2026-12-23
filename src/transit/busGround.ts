import type * as THREE from 'three';
import type { RoadTops } from '../drive/roadTops';
import { tiltOnGround } from '../groundTilt';

/** Where the wheels meet the road, ahead and behind the bus's middle and to each side (metres). */
export const WHEELS_ALONG = 2.7;
export const WHEELS_ACROSS = 1.15;

type HeightAt = (x: number, z: number) => number;

/**
 * Stands a bus facing (fx, fz) on the street as it's drawn, which floats a little above the land
 * (see `roadTops.ts`), turning `out` to lean with it, and gives its height. A wheel over the
 * street's edge, as at a kerbside stop, stands as high above the land as the others do, so the bus
 * doesn't tip. `near` is about how high the bus is, so it stays on or under a bridge. With no
 * street there, or before the streets are ready (`tops` null), it stands on the land.
 */
export function standOnRoad(tops: Pick<RoadTops, 'at'> | null, landAt: HeightAt, x: number, z: number, fx: number, fz: number, near: number, out: THREE.Quaternion): number {
  const length = Math.hypot(fx, fz) || 1, ax = (fx / length) * WHEELS_ALONG, az = (fz / length) * WHEELS_ALONG;
  const sx = (fz / length) * WHEELS_ACROSS, sz = (-fx / length) * WHEELS_ACROSS;
  let lift: number | null = null;
  for (const [dx, dz] of [[0, 0], [ax, az], [-ax, -az], [sx, sz], [-sx, -sz]]) {
    const top = tops?.at(x + dx, z + dz, near) ?? null;
    if (top !== null) lift = Math.max(lift ?? -Infinity, top - landAt(x + dx, z + dz));
  }
  return tiltOnGround((px, pz) => tops?.at(px, pz, near) ?? landAt(px, pz) + (lift ?? 0), x, z, fx, fz, WHEELS_ALONG, WHEELS_ACROSS, out, true);
}
