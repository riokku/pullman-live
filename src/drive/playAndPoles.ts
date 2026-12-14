import type { PlayKind, PlayPiece } from '../playgrounds';
import type { StreetLight } from '../streetLightPoles';
import type { Circle } from './obstacles';

/**
 * The street-light poles along the town's streets and the playgrounds' equipment are solid in
 * drive mode: the car bumps off them, as it does off downtown's lamp posts (see
 * `streetFurniture.ts`). Each is one or a few circles, the same as the car's own body.
 * See docs/decisions/0054-car-bumps-playgrounds-and-poles.md.
 */

/** How far from a street light's pole's middle the car touches it: a wooden pole's foot is 0.16 m round, a metal one's 0.17 m. */
export const POLE_RADIUS = 0.2;

/**
 * Each piece of play equipment as circles, in its own frame (before it's turned by its heading),
 * sized from its shape in `playgrounds.ts`:
 * - the tower: its square deck (behind the middle), the ladder up the back and the slide down the front;
 * - the swings: each end's splayed legs, and the two seats between them;
 * - the climbing frame: its 1.8 m square of bars, as four overlapping circles;
 * - the see-saw: its 3 m plank along x, as three circles end to end;
 * - a spring rider: its round body.
 */
export const PLAY_CIRCLES: Record<PlayKind, readonly Circle[]> = {
  tower: [
    { x: 0, z: -0.9, r: 1 },
    { x: 0, z: -2.1, r: 0.35 },
    { x: 0, z: 0.4, r: 0.45 }, { x: 0, z: 1.25, r: 0.45 }, { x: 0, z: 2.1, r: 0.45 },
  ],
  swings: [
    { x: -2.1, z: 0, r: 1 }, { x: 2.1, z: 0, r: 1 },
    { x: -0.85, z: 0, r: 0.35 }, { x: 0.85, z: 0, r: 0.35 },
  ],
  climber: [
    { x: -0.45, z: -0.45, r: 0.5 }, { x: 0.45, z: -0.45, r: 0.5 },
    { x: -0.45, z: 0.45, r: 0.5 }, { x: 0.45, z: 0.45, r: 0.5 },
  ],
  seesaw: [{ x: -1.05, z: 0, r: 0.45 }, { x: 0, z: 0, r: 0.45 }, { x: 1.05, z: 0, r: 0.45 }],
  rider: [{ x: 0, z: 0, r: 0.35 }],
};

/** Each street light's pole as a circle (lights on a bridge have no pole of their own). */
export function poleCircles(lights: readonly StreetLight[]): Circle[] {
  return lights.flatMap(({ pole }) => (pole ? [{ x: pole.x, z: pole.z, r: POLE_RADIUS }] : []));
}

/** Every piece of play equipment's circles, turned and moved to where it stands. */
export function playCircles(pieces: readonly PlayPiece[]): Circle[] {
  return pieces.flatMap(({ kind, x, z, heading }) => {
    // Turning about the up axis by `heading`, as the drawn piece is.
    const cos = Math.cos(heading), sin = Math.sin(heading);
    return PLAY_CIRCLES[kind].map((c) => ({ x: x + c.x * cos + c.z * sin, z: z - c.x * sin + c.z * cos, r: c.r }));
  });
}
