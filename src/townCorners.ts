import { BULB_DEPTH, type BulbOut, lengthOf, onMap } from './bulbOuts';
import { CROSSING_ISLANDS, PAVED_GAPS } from './crossingIslands';
import type { StreetSides } from './curbs';
import type { MapData } from './data';
import { CornerFinder, roundCorners } from './roundCorners';
import type { StreetLight } from './streetLightPoles';
import type { SignalPole } from './trafficLights';
import { type Bulb, ISLAND_RADIUS, miniRoundabouts } from './turningCircles';

/**
 * The town's rounded corners (`roundCorners.ts`), kept off everything drawn at the junctions, and
 * the street lights and signals moved back to stand behind them.
 */

/** @param posts trunks, lamp posts, benches and the like, which stay where they are */
export function townCorners(map: Pick<MapData, 'roads' | 'buildings' | 'minis'>, sides: readonly (StreetSides | null)[], bulbs: readonly Bulb[], bulbOuts: readonly BulbOut[], posts: readonly { x: number; z: number }[]): { corners: CornerFinder; square: number } {
  const zones = [
    ...bulbs.map(({ x, z, r }) => ({ x, z, r: r + 1 })),
    ...bulbOuts.flatMap(bulbOutCircles),
    ...PAVED_GAPS,
    ...CROSSING_ISLANDS.flatMap(({ p }) => Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[i * 2], z: p[i * 2 + 1], r: 1 }))),
    ...miniRoundabouts(map).map(({ x, z }) => ({ x, z, r: ISLAND_RADIUS + 1 })),
  ];
  const { corners, mouths, square } = roundCorners(map.roads, sides, { buildings: map.buildings, posts, zones });
  return { corners: new CornerFinder(corners, mouths), square };
}

/** Circles covering a bulb-out, one every couple of metres along it. */
function bulbOutCircles(b: BulbOut): { x: number; z: number; r: number }[] {
  const count = Math.ceil(lengthOf(b) / BULB_DEPTH);
  return Array.from({ length: count + 1 }, (_, i) => {
    const [x, z] = onMap(b, (lengthOf(b) * i) / count, BULB_DEPTH / 2);
    return { x, z, r: BULB_DEPTH };
  });
}

/** How far behind a curve's edge poles stand (metres): street lights past the sidewalk, signals just behind the curb. */
const LIGHT_BACK = 2.35, SIGNAL_BACK = 1.6;

/** A street light whose pole would stand on a rounded corner, moved back behind it, arm and all. */
export function lightBehindCorner(light: StreetLight, corners: CornerFinder): StreetLight {
  if (!light.pole) return light;
  const pole = corners.stepBack(light.pole, LIGHT_BACK);
  return { x: light.x + pole.x - light.pole.x, z: light.z + pole.z - light.pole.z, pole };
}

/** A signal likewise, its arm reaching that much further so its lights hang over the same lanes. */
export function signalBehindCorner(signal: SignalPole, corners: CornerFinder): SignalPole {
  const moved = corners.stepBack(signal, SIGNAL_BACK);
  const reach = signal.reach + (signal.x - moved.x) * Math.sin(signal.heading) + (signal.z - moved.z) * Math.cos(signal.heading);
  return { ...moved, reach };
}
