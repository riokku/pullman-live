import type { Point } from './houseKit';
import { MEASURED_ROOFS } from './houseRoofs';

/**
 * What individual houses really look like (decision 0248): College Hill so far. Their roofs were measured
 * from the lidar survey and an aerial photo (houseRoofs.ts); what they're faced with, and a few colours,
 * come from the National Register's descriptions and photos from the street (`FACTS` below). A house found
 * in neither is built from the kit's own guesses, as before.
 */

/** Which way a roof slopes: a gable with its ridge along `u` or `w`, a hip, flat, or one slope rising towards an end. */
export const ROOF_KINDS = ['gu', 'gw', 'hip', 'flat', 'su+', 'su-', 'sw+', 'sw-'] as const;
export type RoofKind = (typeof ROOF_KINDS)[number];

/** One roof over part of a house, in the house's own directions (see surveyedHouse.ts), in metres. */
export interface RoofPart {
  kind: RoofKind;
  /** For a gable, how far its ridge is off the middle, as a share of half the width. */
  off: number;
  u0: number; u1: number; w0: number; w1: number;
  /** How high its lower edge is over the highest ground under the house, and how far it rises from there. */
  eaves: number;
  rise: number;
}

/** What the walls are faced with. */
export type Finish = 'siding' | 'brick' | 'stucco';

export interface HouseFacts {
  finish?: Finish;
  /** Colours, only where a photo shows them (or for brick, a usual brick). */
  wall?: string;
  trim?: string;
  door?: string;
  chimney?: string;
  roof?: string;
  /** Its front porch is glassed in or built in, so it has walls. */
  closedPorch?: boolean;
}

export interface HouseSurvey extends HouseFacts {
  roofs: RoofPart[];
  dormers: RoofPart[];
  /** Where its chimneys are, and how far they stand out of the roof. */
  chimneys: { u: number; w: number; up: number }[];
}

const RED_BRICK = '#b8735a', DARK_BRICK = '#a8634e', PLASTER = '#efe6d2';

/** Facts about houses by the middle of their corners (x east, z south, metres). */
const FACTS: { at: [number, number][]; facts: HouseFacts }[] = [
  // Red brick: the National Register says brick, but the shade is a guess.
  { at: [[562.1, -816.6], [472.2, -761.3], [509, -694.9], [509.7, -727.3], [472, -653.9], [640.8, -664.7], [610.2, -546.6], [648.1, -624.2], [655.4, -484.1]], facts: { finish: 'brick', wall: RED_BRICK } },
  // Brick, the darker shade in a street photo of its neighbour (a guess for these).
  { at: [[621.1, -528.3]], facts: { finish: 'brick', wall: DARK_BRICK } },
  // Casa Latina: dark red-brown brick with cream trim (photo, 2017).
  { at: [[633.4, -513.3]], facts: { finish: 'brick', wall: DARK_BRICK, trim: '#f4ecd8', chimney: '#8c4a3c' } },
  // Hollingbery House: red brick, cream trim, a red door and red-brown shingles (photo, 2016).
  { at: [[470.3, -743.1]], facts: { finish: 'brick', wall: '#b0614c', trim: '#f4ecd8', door: '#a83a2c', roof: '#94604c' } },
  // McCulloch House: cream walls, a dark green roof and door, and a white-painted chimney (photo, 2016).
  { at: [[470.3, -720.7]], facts: { wall: '#f3ead2', trim: '#fbf7ee', door: '#2f5a4c', roof: '#4c6a58', chimney: '#ece6da' } },
  // Beige siding on two floors (photo, 2016).
  { at: [[479.1, -668.4]], facts: { wall: '#e2d3b4', trim: '#fbf7ee' } },
  // Plaster or painted block, by the National Register; the paint is a guess.
  { at: [[662.5, -700], [406.6, -515.1], [523.8, -609.8], [590.2, -809.3], [626.8, -748.8]], facts: { finish: 'stucco', wall: PLASTER } },
  // Front porches the National Register says are glassed in or built in.
  { at: [[347, -471], [567.6, -736.6], [580.3, -698.2], [613.7, -701.7], [423.2, -625], [389.5, -511.5], [437.3, -521.8], [410, -591.6], [567.5, -571.3]], facts: { closedPorch: true } },
];

/** How far a house's middle may be from the one written down (metres). */
const REACH = 1;

const near = ([x, z]: Point, [px, pz]: Point) => Math.abs(px - x) <= REACH && Math.abs(pz - z) <= REACH;

function parsePart(text: string): RoofPart {
  const [mark, ...numbers] = text.split(' '), [kind, off] = mark.split('@');
  const [u0, u1, w0, w1, eaves, rise] = numbers.map(Number);
  return { kind: kind as RoofKind, off: Number(off ?? 0), u0, u1, w0, w1, eaves, rise };
}

const listed = <T>(text: string, read: (item: string) => T): T[] => (text ? text.split(',').map(read) : []);

/** Every measured house, filed by the 20 m square its middle is in. */
let filed: Map<string, { at: Point; text: string }[]> | null = null;
const CELL = 20;

function measured(spot: Point): string | null {
  if (!filed) {
    filed = new Map();
    for (const line of MEASURED_ROOFS.trim().split('\n')) {
      const [x, z] = line.slice(0, line.indexOf('|')).split(' ').map(Number), key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      const list = filed.get(key), house = { at: [x, z] as Point, text: line };
      if (list) list.push(house); else filed.set(key, [house]);
    }
  }
  const i = Math.floor(spot[0] / CELL), j = Math.floor(spot[1] / CELL);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    const house = filed.get(`${a},${b}`)?.find(({ at }) => near(at, spot));
    if (house) return house.text;
  }
  return null;
}

/** What's known of the house with this outline; null if it isn't in the survey. */
export function houseSurvey(ring: readonly Point[]): HouseSurvey | null {
  const spot: Point = [ring.reduce((sum, p) => sum + p[0], 0) / ring.length, ring.reduce((sum, p) => sum + p[1], 0) / ring.length];
  const text = measured(spot);
  if (!text) return null;
  const [, roof, roofs, dormers, chimneys] = text.split('|');
  return {
    roof: roof || undefined,
    roofs: listed(roofs, parsePart),
    dormers: listed(dormers, parsePart),
    chimneys: listed(chimneys, (item) => { const [u, w, up] = item.split(' ').map(Number); return { u, w, up }; }),
    ...FACTS.find(({ at }) => at.some((p) => near(p, spot)))?.facts,
  };
}

/** The middles of the houses with facts written down, for checking that each is really there. */
export const factSpots = (): Point[] => FACTS.flatMap(({ at }) => at);
