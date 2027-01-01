/**
 * The Pullman Farmers Market: Wednesdays from 3:30 to 6:30 in the afternoon, mid-May to mid-October,
 * at the Brelsford WSU Visitor Center (decision 0307). Only rules, no drawing (`marketPicture.ts`).
 */
import type { Visitor } from './crowd';
import { seededRandom } from './random';

/** What a stall sells, in the order their signs are drawn. */
export const WARES = ['veggies', 'berries', 'flowers', 'bread', 'honey', 'plants', 'eggs', 'crafts'] as const;
export type Wares = (typeof WARES)[number];

/** A stall: the middle of its 3 m canopy, facing the aisle (`heading` 0 faces south). */
export interface Stall { x: number; z: number; heading: number; wares: Wares }

/** The lawn beside the visitor center: the aisle runs east along it, from just in from the front walk. */
export const MARKET = { x: 221, z: 108.1 } as const;
const AISLE = { from: 206.5, to: 234.5, z: 108.1, half: 3.9 } as const;
const STALLS_APART = 4;

/** When it's on, in Pullman's own time. */
export function marketOn(date: Date): boolean {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const day = Number(part('month')) * 100 + Number(part('day')), minutes = Number(part('hour')) * 60 + Number(part('minute'));
  return part('weekday') === 'Wed' && day >= 515 && day <= 1015 && minutes >= 15 * 60 + 30 && minutes < 18 * 60 + 30;
}

/** Five o'clock on a market day in July, for showing it on any other day. */
export function marketAfternoon(now: Date): Date {
  const day = new Date(Date.UTC(now.getUTCFullYear(), 6, 8));
  // (The second Wednesday: five in Pullman is midnight in London's time.)
  day.setUTCDate(day.getUTCDate() + ((3 - day.getUTCDay() + 7) % 7) + 1);
  return day;
}

/** The market asked for in the address, on any day: `?market=on`, or `?market=off` for none. Undefined leaves it to the date. */
export function marketPreview(search: string): boolean | undefined {
  const asked = new URLSearchParams(search).get('market');
  return asked === 'on' ? true : asked === 'off' ? false : undefined;
}

/** Two rows of stalls facing each other over the aisle. */
export function marketStalls(): Stall[] {
  const stalls: Stall[] = [];
  for (const side of [-1, 1]) {
    for (let x = AISLE.from, i = 0; x <= AISLE.to; x += STALLS_APART, i++) {
      // The two rows sell their things in a different order, so nobody faces a stall just like theirs.
      stalls.push({ x, z: AISLE.z + side * AISLE.half, heading: side < 0 ? 0 : Math.PI, wares: WARES[(side < 0 ? i : i + 4) % WARES.length] });
    }
  }
  return stalls;
}

/** Where the busker plays, by the way in from the walk. */
export const BUSKER = { x: 201.6, z: 109.6, face: Math.PI / 2 - 0.5 } as const;

/** Everyone there: someone behind every table, people looking, chatting and strolling, and a few by the busker. Fewer for phones. */
export function marketGoers(stalls: readonly Stall[], phone: boolean): Visitor[] {
  const random = seededRandom(2030), goers: Visitor[] = [];
  stalls.forEach((s, i) => {
    const out = s.heading === 0 ? 1 : -1;
    goers.push({ act: 'serve', x: s.x + (random() - 0.5) * 1.2, z: s.z - out * 0.35, face: s.heading });
    if (i % 2 && phone) return;
    // At the table, looking in.
    const lookers = i % 3 === 0 ? 2 : 1;
    for (let n = 0; n < lookers; n++) goers.push({ act: 'browse', x: s.x + (lookers === 2 ? n * 1.1 - 0.55 : (random() - 0.5) * 1.2), z: s.z + out * 2.3, face: s.heading + Math.PI, held: random() < 0.75 ? 'basket' : undefined });
  });
  // Friends who've met in the aisle, face to face.
  for (const x of phone ? [216.5] : [211.5, 220.5, 231]) {
    for (const side of [-1, 1]) goers.push({ act: 'chat', x: x + side * 0.48, z: AISLE.z + 0.05 * side, face: -side * Math.PI / 2, held: side < 0 ? 'bouquet' : 'basket' });
  }
  // Strollers keep to their own lines, clear of the friends and the tables.
  for (const [n, z] of (phone ? [-0.85, 0.85] : [-0.85, 0.85, -0.85, 0.85]).entries()) goers.push({ act: 'stroll', x: n < 2 ? 204.5 : 221, z: AISLE.z + z, face: Math.PI / 2, far: n < 2 ? 14 : 13, held: n % 2 ? 'basket' : 'bouquet' });
  goers.push({ act: 'strum', x: BUSKER.x, z: BUSKER.z, face: BUSKER.face, held: 'guitar' });
  for (const [dx, dz] of phone ? [[2.3, 1.6]] : [[2.3, 1.6], [3, 0.8], [1.4, 2.4]]) goers.push({ act: 'watch', x: BUSKER.x + dx, z: BUSKER.z + dz, face: Math.atan2(-dx, -dz) });
  return goers;
}
