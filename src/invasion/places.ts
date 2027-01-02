import type { RunawayKind } from './runaway';
import { type Arena, type Block, type BlockKind, placeBlock, type Wave, WAVES, Wheel } from './fight';

export type { Arena };
/** Where you can fight. Each is a real spot in town, with its own slopes, things about it and mix of enemies. */
export type PlaceKind = 'main' | 'hill' | 'field' | 'campus' | 'park';
export interface Place {
  kind: PlaceKind;
  /** On its card, in the first hint, and once it's won. */
  name: string; is: string; safe: string;
  arena: Arena;
  /** What stands about: where along and across it (metres), and how far its long side is turned from along (radians). */
  blocks: readonly [kind: BlockKind, along: number, across: number, turn: number][];
  wheels: readonly [along: number, across: number][];
  /** Real trees growing in it, to run round (and send people into). */
  trees?: readonly [along: number, across: number][];
  waves: readonly Wave[];
  /** What comes right through now and then. */
  runaway?: RunawayKind;
  /** How far beyond the far end of it a clock tower stands (metres): when it strikes, jump. */
  tower?: number;
  /** Where a great vat of chili stands, to send people into. It boils over now and then. */
  vat?: readonly [along: number, across: number];
}

const { PI } = Math;

/** Main Street between Kamiaken and Pine, with a strip of pavement either side. */
export const MAIN_STREET: Arena = { x: -183, z: 154.4, alongX: 0.9975, alongZ: 0.0706, halfLength: 21, halfWidth: 7.7 };

export const PLACES: Record<PlaceKind, Place> = {
  main: {
    kind: 'main', name: 'Main Street', is: 'Flat and friendly', safe: 'Main Street’s safe!', arena: MAIN_STREET, waves: WAVES,
    blocks: [['crates', 8.2, -3.9, 0.3], ['crates', -9, 3.8, PI + 0.25], ['hay', -13.8, -3.6, 0.15], ['stall', -3.4, -5.2, 0.05], ['stall', 15.6, -4, -0.12]],
    wheels: [[12.6, 3.4]],
  },
  // Monroe Street on College Hill drops eight metres in this one block. Looking along it is looking down.
  hill: {
    kind: 'hill', runaway: 'wagon', name: 'Monroe Street', is: 'Steep: send them downhill', safe: 'Monroe Street’s safe!',
    arena: { x: 541.9, z: -644, alongX: -0.001, alongZ: -1, halfLength: 22, halfWidth: 6.6, baled: true },
    blocks: [['crates', 9.5, 3.6, -0.2], ['hay', 3.2, -3.9, 0.12], ['wagon', -8, 2.9, 0.1], ['hay', 15.5, -2.4, PI / 2]],
    wheels: [[-17.4, -2.6], [-16.8, 2.4], [-4.6, -3.2]],
    // Rolys, mostly.
    waves: [
      { roly: 7, snap: 0, drift: 0, most: 5, attackers: 2 },
      { roly: 11, snap: 4, drift: 0, most: 9, attackers: 3 },
      { roly: 13, snap: 5, drift: 4, most: 12, attackers: 4 },
      { roly: 18, snap: 6, drift: 6, most: 14, attackers: 5 },
    ],
  },
  // The top of a wheat field, with the whole of the north side of town below it.
  field: {
    kind: 'field', runaway: 'combine', name: 'Harvest Hill', is: 'They come from every side', safe: 'Harvest Hill’s safe!',
    arena: { x: 2509, z: -1930, alongX: Math.cos(7 * PI / 8), alongZ: Math.sin(7 * PI / 8), halfLength: 19, halfWidth: 14, baled: true, open: true },
    blocks: [['wagon', 6.2, -6.4, 0.6], ['hay', -6.8, 5.6, 0.4], ['hay', 9.4, 6.4, -0.7], ['hay', -11, -6, PI / 2 + 0.3], ['crates', 0.4, 9.6, 0.2]],
    wheels: [[3.4, 4.2], [-3.8, -4.6]],
    // More of the ones that spit and dive.
    waves: [
      { roly: 6, snap: 1, drift: 0, most: 5, attackers: 2 },
      { roly: 7, snap: 4, drift: 3, most: 8, attackers: 2 },
      { roly: 9, snap: 5, drift: 6, most: 11, attackers: 3 },
      { roly: 11, snap: 6, drift: 8, most: 13, attackers: 4 },
    ],
  },
  // The lawn on Bryan Hall's west side, square on to the clock tower and climbing two metres to its door, with the stands of a student clubs' fair out.
  campus: {
    kind: 'campus', tower: 9, name: 'Bryan Hall', is: 'Jump when the clock strikes', safe: 'Bryan Hall’s safe!',
    arena: { x: 853, z: -42.7, alongX: 0.9984, alongZ: 0.0566, halfLength: 20, halfWidth: 9.5, baled: true },
    blocks: [['stall', -12, -6.2, 0.05], ['stall', -3.6, -6.4, -0.06], ['stall', 5.2, -6.2, 0.08], ['crates', 0.6, 5.6, PI + 0.2], ['stall', -9.4, 6.2, PI + 0.06], ['hay', 13.6, -4.4, 0.2]],
    wheels: [[-15.4, 2.2], [14.6, 1.6]],
    // The great tree on the lawn.
    trees: [[7.3, 5.3]],
    // More Snaps, up on the stands out of the clock's way.
    waves: [
      { roly: 6, snap: 1, drift: 0, most: 5, attackers: 2 },
      { roly: 8, snap: 5, drift: 0, most: 9, attackers: 3 },
      { roly: 10, snap: 7, drift: 3, most: 11, attackers: 4 },
      { roly: 13, snap: 9, drift: 5, most: 13, attackers: 5 },
    ],
  },
  // The lawn below the 1915 bandstand at Reaney Park, climbing gently towards it, on the day of the Lentil Festival.
  park: {
    kind: 'park', name: 'Reaney Park', is: 'Knock them into the chili', safe: 'The Lentil Festival’s safe!',
    arena: { x: 289.4, z: -26.7, alongX: 0.828, alongZ: -0.561, halfLength: 19, halfWidth: 9.5, baled: true },
    vat: [6.5, 0],
    blocks: [['stall', -11, -6.3, 0.05], ['stall', -3.4, -6.5, -0.06], ['stall', 13, -5.6, 0.25], ['crates', -6.4, 5.7, 0.2], ['hay', 2.4, 6.3, 0.1], ['crates', 13.4, 5.4, PI - 0.3]],
    wheels: [[-14.6, 1.8], [15.4, 0.4]],
    // Lots about at once, to give the vat plenty to do.
    waves: [
      { roly: 7, snap: 0, drift: 0, most: 6, attackers: 2 },
      { roly: 11, snap: 0, drift: 3, most: 10, attackers: 3 },
      { roly: 13, snap: 4, drift: 4, most: 12, attackers: 4 },
      { roly: 17, snap: 6, drift: 6, most: 14, attackers: 5 },
    ],
  },
};
export const PLACE_KINDS = Object.keys(PLACES) as PlaceKind[];

/** A spot so far along and across an arena. */
export const spotIn = (a: Arena, along: number, across: number) => ({ x: a.x + along * a.alongX - across * a.alongZ, z: a.z + along * a.alongZ + across * a.alongX });

/** Everything that stands about there, fresh. */
export function furnish({ arena, blocks, wheels, vat }: Place): { blocks: Block[]; wheels: Wheel[]; vat?: { x: number; z: number } } {
  const along = Math.atan2(arena.alongX, arena.alongZ);
  return {
    blocks: blocks.flatMap(([kind, l, w, turn], pile) => { const { x, z } = spotIn(arena, l, w); return placeBlock(kind, pile, x, z, along + turn); }),
    // (Side on to the way along, so it's plain they'd roll.)
    wheels: wheels.map(([l, w]) => new Wheel(spotIn(arena, l, w), along)),
    ...(vat && { vat: spotIn(arena, ...vat) }),
  };
}
