import type { Point } from './houseKit';
import { warmRoof } from './warmRoof';

/**
 * What individual houses really look like (decisions 0248, 0251 and 0257). Their roofs were measured from
 * the lidar survey and an aerial photo (public/data/house-roofs.json, made by tools/house-survey); what they're faced with, and a few colours,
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

/** public/data/house-roofs.json: the measured roofs, one list for each kind of fact. Lengths are in tenths of a metre. */
export interface MeasuredRoofs {
  /** Each house: the middle of its corners in whole metres, counted on from the house before. */
  x: number[];
  z: number[];
  /** Each house's roof colour, without the #, with a space between. */
  colour: string;
  /** How many of each it has. */
  roofs: number[];
  dormers: number[];
  chimneys: number[];
  /** Every kind of roof, as in `ROOF_KINDS`, with `@` and the ridge's place where it's off the middle. */
  kinds: string[];
  /** Each roof, then each dormer, house by house. */
  kind: number[];
  u: number[];
  length: number[];
  w: number[];
  width: number[];
  eaves: number[];
  rise: number[];
  /** Each chimney's u, w and height, one after another. */
  chimney: number[];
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
  /** Its roofs, dormers and chimneys, for a house shaped by hand from photos (written as in tools/house-survey/roofs). */
  shape?: string;
}

export interface HouseSurvey extends HouseFacts {
  roofs: RoofPart[];
  dormers: RoofPart[];
  /** Where its chimneys are, and how far they stand out of the roof. */
  chimneys: { u: number; w: number; up: number }[];
}

const RED_BRICK = '#b8735a', DARK_BRICK = '#8a5244', PLASTER = '#efe6d2';

/** Facts about houses by the middle of their corners (x east, z south, metres). */
const FACTS: { at: [number, number][]; facts: HouseFacts }[] = [
  // Red brick: the National Register says brick, but the shade is a guess.
  { at: [[562.1, -816.6], [472.2, -761.3], [509, -694.9], [509.7, -727.3], [472, -653.9], [640.8, -664.7], [610.2, -546.6], [648.1, -624.2], [655.4, -484.1]], facts: { finish: 'brick', wall: RED_BRICK } },
  // Brick, the darker shade in a street photo of its neighbour (a guess for these).
  { at: [[621.1, -528.3]], facts: { finish: 'brick', wall: DARK_BRICK } },
  // Casa Latina: dark red-brown brick with cream trim (photo, 2017).
  { at: [[633.4, -513.3]], facts: { finish: 'brick', wall: DARK_BRICK, trim: '#f4ecd8', chimney: '#8c4a3c',
    // Its wing's gable and tall chimney are from the photo.
    shape: 'gw -7.2 0.2 -1.5 4.4 4.2 3.5,gu 0.2 5.5 -1.5 4.4 2.9 2.6,flat -7.2 -0.8 -2.9 -1.5 2.5 0,su- -0.8 1.6 -2.9 -1.5 2.8 2.3|gu@0.3 -1 0.5 0 2 4.8 0.9|4.8 1.4 2.3,-3 -1 1.2' } },
  // Hollingbery House: red brick, cream trim, a red door and red-brown shingles (photo, 2016).
  { at: [[470.3, -743.1]], facts: { finish: 'brick', wall: '#95503f', trim: '#f4ecd8', door: '#a83a2c', roof: '#86604f', closedPorch: true,
    // Shaped from the photo: the steep, swooping entry gable, the long dormer beside it and the chimney in the middle.
    shape: 'su- -1.7 3 -5.2 7.5 2.4 4.8,su+ -6.6 -1.7 -1 7.5 5.5 1.7,su+ -3.9 -1.7 -5.2 -1 5 2.2,gu@-0.25 0 4.5 -2.7 1.4 1.9 4.9|su- -0.4 1.7 1.9 7 5.1 0.7|-2.1 4.4 0.8' } },
  // McCulloch House: cream walls, a dark green roof and door, and a white-painted chimney (photo, 2016).
  { at: [[470.3, -720.7]], facts: { wall: '#f3ead2', trim: '#fbf7ee', door: '#2f5a4c', roof: '#4c6a58', chimney: '#ece6da', closedPorch: true,
    // Shaped from the photo: the taller part on the right, the lower wing on the left, and three gabled dormers.
    shape: 'gu -6.8 -1.2 -1.5 4.9 2.8 3.3,gu -1.2 8.4 -3.4 4.9 3.9 4.2|gw -4.5 -2.9 1.7 4.3 4.7 0.9,gw 0.6 2.3 0.8 4.6 5.7 1,gw 4.8 6.5 0.8 4.6 5.7 1|7.9 0.8 1.1' } },
  // Beige siding on two floors (photo, 2016).
  { at: [[479.1, -668.4]], facts: { wall: '#e2d3b4', trim: '#fbf7ee' } },
  // Plaster or painted block, by the National Register; the paint is a guess.
  { at: [[662.5, -700], [406.6, -515.1], [523.8, -609.8], [590.2, -809.3], [626.8, -748.8]], facts: { finish: 'stucco', wall: PLASTER } },
  // Front porches the National Register says are glassed in or built in.
  { at: [[347, -471], [567.6, -736.6], [580.3, -698.2], [613.7, -701.7], [423.2, -625], [389.5, -511.5], [437.3, -521.8], [410, -591.6], [567.5, -571.3]], facts: { closedPorch: true } },
  // Two houses below Lawson Gardens, painted as in a photo from the gardens. It is from 2003, so the paint may have
  // changed since; the roofs are from the measured heights, put together by hand. Lavender-grey, with many hips:
  { at: [[80.9, 1123.6]], facts: { wall: '#d2cddc', trim: '#fbf7ee', roof: '#6e7076', chimney: '#c4c0ce',
    shape: 'hip -10.7 12.4 -2.5 8.9 2.5 2.6,hip -10.7 -1.8 -6.5 4 2.5 2.4,hip -2.6 5.6 -1.5 8.9 3.2 2.6||-10 3 1.4' } },
  // Deep teal with paler trim: a steep gable in the middle and a gabled dormer beside it.
  { at: [[154.6, 1153.4]], facts: { wall: '#5b9097', trim: '#8fbdb6',
    shape: 'gu@0.3 -10.9 -2.4 0 6.3 4 1.4,sw+ -10.9 -2.4 -2.1 0 2.2 0.9,gw -2.4 4.5 -2.1 6.3 5.5 2.8,gu@0.3 4.5 12.6 -4.2 6.3 3.3 3|gw 5.2 8.8 3.6 6.3 5 1.6,sw+ 4.5 9.2 -0.3 2.6 6.2 0.8|' } },
  // Off-white, most likely this one, just behind them in the same photo.
  { at: [[110.4, 1152.5]], facts: { wall: '#ece6d8', trim: '#fbf7ee' } },
  // The small building where East Main meets Spring Street, which the map lacks (see buildingFixes.ts). Its roofs are
  // measured from the lidar: a long gable, and a lower one over the part by the drive. The colours are a guess from above.
  { at: [[116.2, 138]], facts: { wall: '#e0cda6', trim: '#fbf7ee', door: '#2f5a4c', roof: '#8c7762',
    shape: 'gu -5.3 8.2 -1.6 6.8 2.8 3,gw -4.3 1.3 -3.7 2.6 2.7 1.9' } },
  // Roof colours the measuring got wrong, in shade or on two-coloured roofs, read from the aerial photo by eye.
  { at: [[437.3, -521.8], [375.2, -533], [486.5, -757.9]], facts: { roof: '#b07a6c' } },
  // A white roof, half in shade.
  { at: [[1021.8, -565.5], [146.9, -352.8], [339.5, -534]], facts: { roof: '#e6e1d6' } },
  // A blue metal roof.
  { at: [[314.3, -581.5]], facts: { roof: '#8fa8cc' } },
];

/** How far a house's middle may be from the one written down (metres). */
const REACH = 1;

const near = ([x, z]: Point, [px, pz]: Point) => Math.abs(px - x) <= REACH && Math.abs(pz - z) <= REACH;

function kindOf(text: string): Pick<RoofPart, 'kind' | 'off'> {
  const [kind, off] = text.split('@');
  return { kind: kind as RoofKind, off: Number(off ?? 0) };
}

function parsePart(text: string): RoofPart {
  const [mark, ...numbers] = text.split(' '), [u0, u1, w0, w1, eaves, rise] = numbers.map(Number);
  return { ...kindOf(mark), u0, u1, w0, w1, eaves, rise };
}

const listed = <T>(text: string, read: (item: string) => T): T[] => (text ? text.split(',').map(read) : []);

type MeasuredHouse = Pick<HouseSurvey, 'roof' | 'roofs' | 'dormers' | 'chimneys'>;

/** Every measured house, filed by the 20 m square its middle is in. */
const filed = new Map<string, { at: Point; house: MeasuredHouse }[]>();
const CELL = 20;

/** Takes in the measured roofs. Until then every house is built from the kit's own guesses. */
export function useMeasuredRoofs(roofs: MeasuredRoofs): void {
  filed.clear();
  const colours = roofs.colour.split(' '), kinds = roofs.kinds.map(kindOf);
  let x = 0, z = 0, part = 0, chimney = 0;
  const nextPart = (): RoofPart => {
    const i = part++, u = roofs.u[i], w = roofs.w[i];
    return { ...kinds[roofs.kind[i]], u0: u / 10, u1: (u + roofs.length[i]) / 10, w0: w / 10, w1: (w + roofs.width[i]) / 10, eaves: roofs.eaves[i] / 10, rise: roofs.rise[i] / 10 };
  };
  const nextLength = () => roofs.chimney[chimney++] / 10;
  const several = <T>(count: number, next: () => T): T[] => Array.from({ length: count }, next);
  roofs.x.forEach((step, i) => {
    x += step;
    z += roofs.z[i];
    const house: MeasuredHouse = {
      roof: colours[i] ? warmRoof(`#${colours[i]}`) : undefined,
      roofs: several(roofs.roofs[i], nextPart),
      dormers: several(roofs.dormers[i], nextPart),
      chimneys: several(roofs.chimneys[i], () => ({ u: nextLength(), w: nextLength(), up: nextLength() })),
    };
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, list = filed.get(key);
    if (list) list.push({ at: [x, z], house }); else filed.set(key, [{ at: [x, z], house }]);
  });
}

function measured(spot: Point): MeasuredHouse | null {
  const i = Math.floor(spot[0] / CELL), j = Math.floor(spot[1] / CELL);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    const found = filed.get(`${a},${b}`)?.find(({ at }) => near(at, spot));
    if (found) return found.house;
  }
  return null;
}

/** What's known of the house with this outline; null if it isn't in the survey. */
export function houseSurvey(ring: readonly Point[]): HouseSurvey | null {
  const spot: Point = [ring.reduce((sum, p) => sum + p[0], 0) / ring.length, ring.reduce((sum, p) => sum + p[1], 0) / ring.length];
  const house = measured(spot);
  const facts = FACTS.filter(({ at }) => at.some((p) => near(p, spot))).reduce<HouseFacts>((all, { facts: more }) => ({ ...all, ...more }), {});
  if (!house) return facts.shape ? { ...shapedByHand(facts.shape), ...facts } : null;
  return { ...house, ...(facts.shape && shapedByHand(facts.shape)), ...facts };
}

/** The roofs, dormers and chimneys of a shape written in `FACTS`. */
function shapedByHand(shape: string): Pick<HouseSurvey, 'roofs' | 'dormers' | 'chimneys'> {
  const [roofs, dormers, chimneys] = shape.split('|');
  return {
    roofs: listed(roofs, parsePart),
    dormers: listed(dormers, parsePart),
    chimneys: listed(chimneys, (item) => { const [u, w, up] = item.split(' ').map(Number); return { u, w, up }; }),
  };
}

/** The middles of the houses with facts written down, for checking that each is really there. */
export const factSpots = (): Point[] => FACTS.flatMap(({ at }) => at);
