import type { FlatPoints } from './data';
import { placed, strip } from './parkShapes';
import type { Paving } from './parkSurfaces';

/** Ball fields and courts for the parks (see `parks.ts`), laid out where aerial photos show them. */

export interface BallField {
  /** Home plate, and second base straight out from it. */
  home: [number, number];
  second: [number, number];
  /** The bare dirt: usually the whole infield, or pieces round a grass one. */
  dirt: FlatPoints[];
  /** How far the chalk foul lines run from home (metres). */
  foul: number;
}

/** A ball field's dirt, foul lines, batter's boxes and bases. The bases stand square between home and second. */
export function ballField({ home: [hx, hz], second: [sx, sz], dirt, foul }: BallField): Paving[] {
  const out = Math.hypot(sx - hx, sz - hz), ux = (sx - hx) / out, uz = (sz - hz) / out, half = out / 2;
  // `a` metres out towards second and `b` metres to its right.
  const at = (a: number, b: number): [number, number] => [hx + a * ux - b * uz, hz + a * uz + b * ux];
  const chalk = (p: FlatPoints): Paving => ({ p, s: 'chalk' });
  const patch = (a: number, b: number, size: number, turned: boolean) => {
    const [x, z] = at(a, b), r = size / 2, d = Math.SQRT1_2;
    return chalk(placed([-r, -r, r, -r, r, r, -r, r], x, z, turned ? (ux - uz) * d : ux, turned ? (uz + ux) * d : uz));
  };
  const line = (a0: number, b0: number, a1: number, b1: number) => chalk(strip(...at(a0, b0), ...at(a1, b1), 0.09));
  const far = foul * Math.SQRT1_2;
  return [
    ...dirt.map((p): Paving => ({ p, s: 'infield' })),
    ...[-1, 1].flatMap((side) => {
      const near = side * 0.45, wide = side * 1.65;
      return [line(1.2, side * 1.2, far, side * far), line(-0.9, near, 0.9, near), line(-0.9, wide, 0.9, wide), line(-0.9, near, -0.9, wide), line(0.9, near, 0.9, wide)];
    }),
    patch(0, 0, 0.5, false), patch(half, half, 0.5, true), patch(half, -half, 0.5, true), patch(out, 0, 0.5, true),
  ];
}

/** A tennis court's or pickleball court's painted middle and its white lines, lying along the unit direction `(ux, uz)`. */
export function racketCourt(kind: 'tennis' | 'pickleball', x: number, z: number, ux: number, uz: number, s: Paving['s'] | null = 'courtBlue'): Paving[] {
  const [half, side, service] = kind === 'tennis' ? [11.885, 5.485, 6.4] : [6.705, 3.05, 2.13], w = 0.09;
  const at = (a: number, b: number): [number, number] => [x + a * ux - b * uz, z + a * uz + b * ux];
  const line = (a0: number, b0: number, a1: number, b1: number): Paving => ({ p: strip(...at(a0, b0), ...at(a1, b1), w), s: 'chalk' });
  const inner = kind === 'tennis' ? 4.115 : side;
  return [
    ...(s ? [{ p: placed([-half, -side, half, -side, half, side, -half, side], x, z, ux, uz), s }] : []),
    ...[-side, side].map((b) => line(-half, b, half, b)), ...[-half, half].map((a) => line(a, -side, a, side)),
    ...[-service, service].map((a) => line(a, -inner, a, inner)),
    ...(kind === 'tennis' ? [...[-inner, inner].map((b) => line(-half, b, half, b)), line(-service, 0, service, 0)] : [line(-half, 0, -service, 0), line(service, 0, half, 0)]),
  ];
}
