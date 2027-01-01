/**
 * Reaney Park's summer: the National Lentil Festival, on the third Saturday of August from noon to
 * ten, and the band on the 1915 bandstand on Wednesday evenings in July and August (decision 0311).
 * Only rules, no drawing (`lentilFestPicture.ts`).
 */
import type { Visitor } from './crowd';
import type { Picnic } from './fourth';
import { seededRandom } from './random';

export type InThePark = 'festival' | 'concert' | null;

/** The bandstand: its middle, how high its deck is and how far out it reaches (m, as `parkThings.ts` builds it). */
export const BANDSTAND = { x: 311.8, z: -41.8, deck: 1.07, reach: 3.75 } as const;
/** The way the band faces, over the open lawn to the south-west. */
export const PLAYS_TO = -0.975;
/** The great vat of chili, and the stalls in a row behind it. */
export const VAT = { x: 273.5, z: -38.5, r: 1.15, high: 1.05 } as const;
export const FOODS = ['LENTIL TACOS', 'LENTIL BURGERS', 'LENTIL SOUP', 'LENTIL COOKIES', 'LEMONADE'] as const;
/** The sign over the way in from the path, and who waves you in beside it. */
export const GATE = { x: 268.2, z: -17.4, heading: -0.95 } as const;
export const MASCOT = { x: 271.4, z: -20.6, face: -0.75 } as const;

/** What's on in the park, by Pullman's clock. */
export function inThePark(date: Date): InThePark {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const weekday = part('weekday'), month = Number(part('month')), day = Number(part('day')), hour = Number(part('hour'));
  if (weekday === 'Sat' && month === 8 && day >= 15 && day <= 21 && hour >= 12 && hour < 22) return 'festival';
  const season = (month === 7 && day >= 5) || (month === 8 && day <= 15);
  return weekday === 'Wed' && season && hour >= 18 && hour < 20 ? 'concert' : null;
}

/** Three in the afternoon on this year's festival day: what the button shows. Pullman's 7 hours behind UTC in August. */
export function festivalAfternoon(now: Date): Date {
  const year = now.getUTCFullYear(), first = new Date(Date.UTC(year, 7, 1)).getUTCDay();
  return new Date(Date.UTC(year, 7, 1 + ((6 - first + 7) % 7) + 14, 22));
}

/** What's asked for in the address, on any date: `?reaney=festival`, `?reaney=concert`, or `?reaney=off` for neither. Undefined leaves it to the date. */
export function parkPreview(search: string): InThePark | undefined {
  const asked = new URLSearchParams(search).get('reaney');
  return asked === 'festival' || asked === 'concert' ? asked : asked === 'off' ? null : undefined;
}

type Clear = (x: number, z: number, r: number) => boolean;

/** Blankets on the lawn in curved rows round the bandstand, each facing it, with an aisle up the middle. */
export function lawnPicnics(clear: Clear, phone: boolean): Picnic[] {
  const random = seededRandom(1989), spots: Picnic[] = [];
  for (let r = 11, row = 0; r <= 29; r += phone ? 7 : 5.6, row++) {
    const apart = (phone ? 6.4 : 4.9) / r;
    for (let a = -0.62 + (row % 2) * apart * 0.4; a <= 0.62; a += apart) {
      const way = PLAYS_TO + a, x = BANDSTAND.x + Math.sin(way) * r + (random() - 0.5) * 0.8, z = BANDSTAND.z + Math.cos(way) * r + (random() - 0.5) * 0.8;
      // (`turn` 0 faces north.)
      const turn = way + (random() - 0.5) * 0.3, look = Math.floor(random() * 4);
      if (Math.abs(a) * r < 1.6 || random() < 0.12 || !clear(x, z, 2)) continue;
      spots.push({ x, z, turn, look });
    }
  }
  return spots;
}

/** The food stalls, in a row along the north of the lawn, facing south. */
export function festivalStalls(clear: Clear): { x: number; z: number; heading: number; food: number }[] {
  return FOODS.map((_, food) => ({ x: 265.5 + food * 5.4, z: -52, heading: 0, food })).filter(({ x, z }) => clear(x, z, 1.9));
}

/** The first this many of `listeners` are the band. */
export const BAND = 4;

/** The band, the families on their blankets and a few dancing by the bandstand. */
export function listeners(spots: readonly Picnic[], phone: boolean): Visitor[] {
  const random = seededRandom(1915), all: Visitor[] = [], back = PLAYS_TO + Math.PI;
  /** A place `out` in front of the bandstand's middle and `side` to its left. */
  const before = (side: number, out: number) => ({ x: BANDSTAND.x + Math.sin(PLAYS_TO) * out + Math.cos(PLAYS_TO) * side, z: BANDSTAND.z + Math.cos(PLAYS_TO) * out - Math.sin(PLAYS_TO) * side });
  all.push({ act: 'strum', ...before(0, 2.3), face: PLAYS_TO, held: 'guitar' }, { act: 'strum', ...before(-1.8, 1.4), face: PLAYS_TO + 0.2, held: 'guitar' },
    { act: 'drum', ...before(0.4, -1.45), face: PLAYS_TO, grownUp: true }, { act: 'strum', ...before(2, 1.3), face: PLAYS_TO - 0.2, held: 'guitar' });
  for (const s of spots) {
    const at = (px: number, pz: number) => ({ x: s.x + Math.cos(s.turn) * px + Math.sin(s.turn) * pz, z: s.z - Math.sin(s.turn) * px + Math.cos(s.turn) * pz });
    for (const [x, z, turn] of [[-0.5, 1.15, -0.2], [0.45, 1.2, 0.2]]) if (random() < 0.85) all.push({ act: 'sit', ...at(x, z), face: Math.PI + s.turn + turn, held: random() < 0.7 ? 'bowl' : undefined, seat: 0.44 });
    if (random() < 0.5) all.push({ act: 'watch', ...at(1.5, -0.1), face: Math.PI + s.turn - 0.3, young: true });
  }
  for (const [n, side] of (phone ? [-2.5, 2.2] : [-4.4, -2.9, -1.4, 1.3, 2.8, 4.3]).entries()) all.push({ act: 'dance', ...before(side, 6.6 + (n % 2) * 1.1), face: back + (n % 2 ? 0.5 : -0.5) });
  return all;
}

/** Who else comes for the festival: cooks ladling chili, the line for it, people eating, and the stalls' sellers and buyers. */
export function festivalGoers(stalls: readonly { x: number; z: number }[], phone: boolean): Visitor[] {
  const all: Visitor[] = [], { x, z } = VAT;
  // Two cooks across the vat from the line, and another at the table with the bowls.
  all.push({ act: 'serve', x: x - 0.9, z: z - 1.75, face: 0.45 }, { act: 'serve', x: x + 0.95, z: z - 1.7, face: -0.5 }, { act: 'serve', x: x + 3.1, z: z - 0.75, face: 0 });
  // The line, bending round along the lawn.
  const line = phone ? 5 : 10;
  for (let i = 0; i < line; i++) all.push({ act: i % 3 === 1 ? 'chat' : 'watch', x: x + 2.9 - i * 1.05, z: z + 1.9 + 0.35 * Math.sin(i * 0.9), face: i % 3 === 1 ? -Math.PI / 2 : Math.PI / 2 + (i === 0 ? 1.4 : 0) });
  // Friends standing about with a bowl each.
  for (const [cx, cz] of phone ? [[279, -43.5]] : [[279, -43.5], [276.5, -32], [287, -48], [267, -45]]) for (const side of [-1, 1]) all.push({ act: 'chat', x: cx + side * 0.5, z: cz, face: (-side * Math.PI) / 2, held: 'bowl', grownUp: true });
  for (const s of stalls) {
    all.push({ act: 'serve', x: s.x - 0.3, z: s.z - 0.35, face: 0 }, { act: 'browse', x: s.x - 0.4, z: s.z + 2.15, face: Math.PI });
    if (!phone) all.push({ act: 'browse', x: s.x + 0.6, z: s.z + 2.3, face: Math.PI + 0.2 });
  }
  for (const [n, sx] of (phone ? [266] : [266, 281]).entries()) all.push({ act: 'stroll', x: sx, z: -47.6 + n * 0.9, face: Math.PI / 2, far: 13, held: 'bowl' });
  // Having a picture with the lentil.
  all.push({ act: 'cheer', x: MASCOT.x + 1.25, z: MASCOT.z + 0.5, face: MASCOT.face, young: true });
  return all;
}
