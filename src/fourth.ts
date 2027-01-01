/**
 * The Fourth of July at Sunnyside Park: Pullman's own celebration, from 5 to 11 in the evening,
 * with music, food and fireworks after dark (decision 0308). Only rules, no drawing (`fourthPicture.ts`).
 */
import type { Visitor } from './crowd';
import { seededRandom } from './random';

/** The open lawn by the ball field, where everyone spreads out to face the stage. */
export const LAWN = { x0: -1284, x1: -1240, z0: 207, z1: 238 } as const;
/** The stage, at the lawn's north end, facing south over it: `wide` by `deep`, `high` off the grass (m). */
export const STAGE = { x: -1262, z: 199.5, wide: 8, deep: 5, high: 0.9 } as const;
/** Where the fireworks go up, off beyond the ball field (made up). */
export const LET_OFF = { x: -1238, z: 60 } as const;
export const FOODS = ['BURGERS', 'PIE', 'ICE CREAM', 'LEMONADE', 'CORN DOGS'] as const;

const clockIn = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return { fourth: part('month') === 7 && part('day') === 4, minutes: part('hour') * 60 + part('minute') };
};

/** Whether the celebration's on: the Fourth of July, 5 to 11 in the evening in Pullman. */
export function fourthOn(date: Date): boolean {
  const { fourth, minutes } = clockIn(date);
  return fourth && minutes >= 17 * 60 && minutes < 23 * 60;
}

/** Whether the fireworks are going up, by Pullman's clock: once it's dark, a quarter to ten until a quarter past. */
export function fireworksOn(date: Date): boolean {
  const { minutes } = clockIn(date);
  return minutes >= 21 * 60 + 45 && minutes < 22 * 60 + 15;
}

/** The evening of the Fourth this year, just as the fireworks start: what the button shows. Pullman's 7 hours behind UTC in July. */
export function fourthEvening(now: Date): Date { return new Date(Date.UTC(now.getUTCFullYear(), 6, 5, 4, 46)); }

/** The celebration asked for in the address, on any date: `?july4=on`, or `?july4=off` for none. Undefined leaves it to the date. */
export function fourthPreview(search: string): boolean | undefined {
  const asked = new URLSearchParams(search).get('july4');
  return asked === 'on' ? true : asked === 'off' ? false : undefined;
}

/** The food stalls, in a row along the lawn's far side, facing it (`heading` as the market's). */
export function foodStalls(clear: (x: number, z: number, r: number) => boolean): { x: number; z: number; heading: number; food: number }[] {
  return FOODS.map((_, food) => ({ x: -1283 + food * 6, z: 244.5, heading: Math.PI, food })).filter(({ x, z }) => clear(x, z, 1.9));
}

export interface Picnic { x: number; z: number; turn: number; look: number }
/** Blankets in loose rows across the lawn, leaving an aisle down the middle and grass to dance on by the stage. */
export function picnics(clear: (x: number, z: number, r: number) => boolean, phone: boolean): Picnic[] {
  const random = seededRandom(1776), spots: Picnic[] = [];
  for (let z = LAWN.z0 + 6, row = 0; z <= LAWN.z1; z += phone ? 7 : 5.2, row++) {
    for (let x = LAWN.x0 + 2 + (row % 2) * 2.2; x <= LAWN.x1; x += phone ? 6.6 : 5) {
      const at = { x: x + (random() - 0.5) * 1.1, z: z + (random() - 0.5) * 1.1, turn: (random() - 0.5) * 0.5, look: Math.floor(random() * 4) };
      if (Math.abs(at.x - STAGE.x) < 2 || random() < 0.12 || !clear(at.x, at.z, 1.9)) continue;
      spots.push(at);
    }
  }
  return spots;
}

/** Where the lawn chairs go round a blanket: behind it, turned a little to each other. */
export const CHAIRS: readonly { x: number; z: number; turn: number }[] = [{ x: -0.5, z: 1.15, turn: -0.2 }, { x: 0.45, z: 1.2, turn: 0.2 }];

/** Everyone there: the band, families on their blankets, dancers, children with sparklers, and the queues for food. */
export function merrymakers(spots: readonly Picnic[], stalls: readonly { x: number; z: number }[], phone: boolean): Visitor[] {
  const random = seededRandom(74), all: Visitor[] = [], facing = Math.PI;
  const { x, z } = STAGE;
  // (The band stand on the stage: `up` is added by the picture.)
  all.push({ act: 'strum', x, z: z + 1.2, face: 0, held: 'guitar' }, { act: 'strum', x: x - 2.3, z: z + 0.5, face: 0.15, held: 'guitar' }, { act: 'drum', x: x + 0.4, z: z - 1.35, face: 0, grownUp: true }, { act: 'cheer', x: x + 2.3, z: z + 0.9, face: -0.15, grownUp: true });
  spots.forEach((s, i) => {
    const at = (px: number, pz: number) => ({ x: s.x + Math.cos(s.turn) * px + Math.sin(s.turn) * pz, z: s.z - Math.sin(s.turn) * px + Math.cos(s.turn) * pz });
    for (const c of CHAIRS) if (random() < 0.85) all.push({ act: 'sit', ...at(c.x, c.z), face: facing + s.turn + c.turn, held: random() < 0.75 ? 'lemonade' : undefined, seat: 0.44 });
    const more = i % 3;
    if (more === 0) all.push({ act: 'sparkle', ...at(-1.55, -0.9), face: facing + 0.6, held: 'sparkler', young: true });
    if (more === 1) all.push({ act: 'watch', ...at(1.5, -0.2), face: facing - 0.3, held: 'flag', young: random() < 0.6 });
  });
  for (const [n, dx] of (phone ? [-2.6, 2] : [-4.6, -3, -1.2, 1.1, 2.9, 4.5]).entries()) all.push({ act: 'dance', x: x + dx, z: LAWN.z0 + (n % 2 ? 0.9 : -0.4), face: facing + (n % 2 ? 0.5 : -0.5) });
  for (const s of stalls) {
    all.push({ act: 'serve', x: s.x + 0.3, z: s.z + 0.35, face: Math.PI }, { act: 'browse', x: s.x + 0.4, z: s.z - 2.15, face: 0 });
    if (!phone) all.push({ act: 'chat', x: s.x - 0.35, z: s.z - 3, face: 0.25 });
  }
  return all;
}
/** The first this many of `merrymakers` are the band, up on the stage. */
export const BAND = 4;
