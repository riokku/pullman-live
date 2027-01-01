/**
 * Halloween: pumpkins on the doorsteps and ghosts in the yards all over town for the second half of
 * October, and on the 31st, from five to nine, families trick-or-treating on a few streets of
 * Military Hill (decision 0315). Only rules, no drawing (`halloweenPicture.ts`).
 */
import type { Visitor } from './crowd';
import type { FrontDoor } from './houseKit';
import { hashString, seededRandom } from './random';

export interface Halloween { /** The decorations are up. */ decorated: boolean; /** The children are out. */ night: boolean }
const OFF: Halloween = { decorated: false, night: false };

/** The streets with trick-or-treaters: round Lark and Harrison streets, where the houses are close together. */
export const TREATS = { x: -470, z: -640, reach: 95 } as const;
/** A front step in the trick-or-treaters' streets that always has children at it, for the What's on list to show. */
export const ASKING_AT = { x: -500.5, z: -573.7 } as const;

/** What's up and who's out, by Pullman's clock. */
export function halloweenOn(date: Date): Halloween {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => Number(parts.find((p) => p.type === type)!.value), day = part('day'), hour = part('hour');
  if (part('month') !== 10 || day < 15) return OFF;
  return { decorated: true, night: day === 31 && hour >= 17 && hour < 21 };
}

/** Half past six on this year's Halloween, as it gets dark: what the button shows. Pullman's still 7 hours behind UTC that day. */
export function halloweenEvening(now: Date): Date { return new Date(Date.UTC(now.getUTCFullYear(), 10, 1, 1, 30)); }

/** What's asked for in the address, on any date: `?halloween=night`, `?halloween=decorated`, or `?halloween=off`. Undefined leaves it to the date. */
export function halloweenPreview(search: string): Halloween | undefined {
  const asked = new URLSearchParams(search).get('halloween');
  return asked === 'night' ? { decorated: true, night: true } : asked === 'decorated' ? { decorated: true, night: false } : asked === 'off' ? OFF : undefined;
}

export const SPOOKY = ['pumpkin', 'grin', 'ghost', 'graves', 'spider', 'skeleton'] as const;
export type Spooky = (typeof SPOOKY)[number];
export interface Decoration { kind: Spooky; x: number; z: number; heading: number; size: number }
/** How much room each of the yard's things needs (m), and how common it is next to the others. */
const YARD: readonly [Spooky, number, number][] = [['ghost', 0.8, 4], ['graves', 1.3, 3], ['spider', 1.3, 2], ['skeleton', 0.7, 2]];
/** The share of houses with pumpkins by the door, with a second or third, and with something in the yard. */
const PUMPKINS = 0.62, MORE = 0.55, SPOOKS = 0.34;

/**
 * Each house's decorations, the same every year.
 * @param open whether there's nothing else at a spot (no building, walk, tree, bush or street)
 */
export function decorations(doors: readonly FrontDoor[], open: (x: number, z: number) => boolean): Decoration[] {
  const all: Decoration[] = [];
  for (const d of doors) {
    const random = seededRandom(hashString(`halloween:${Math.round(d.x * 4)}:${Math.round(d.z * 4)}`));
    const at = (out: number, side: number) => ({ x: d.x + d.nx * out - d.nz * side, z: d.z + d.nz * out + d.nx * side }), face = Math.atan2(d.nx, d.nz);
    const [home, side, more, spook, which] = Array.from({ length: 5 }, random);
    if (home < PUMPKINS) {
      const way = side < 0.5 ? -1 : 1, lots = more < MORE ? (more < MORE / 2 ? 3 : 2) : 1;
      // Beside the steps: one each side, and a little one in front of the first.
      for (const [i, [out, across, size]] of ([[1.1, 1.5 * way, 1], [1.1, -1.5 * way, 0.85], [1.7, 1.85 * way, 0.65]] as const).entries()) {
        const p = at(out, across);
        if (i < lots && open(p.x, p.z)) all.push({ kind: random() < 0.5 ? 'pumpkin' : 'grin', ...p, heading: face + (random() - 0.5) * 0.6, size });
      }
    }
    if (spook >= SPOOKS) continue;
    let left = which * YARD.reduce((sum, [, , w]) => sum + w, 0);
    const [kind, room] = YARD.find(([, , w]) => (left -= w) < 0) ?? YARD[0];
    for (let t = 0; t < 10; t++) {
      const p = at(3 + random() * 3.5, (random() < 0.5 ? -1 : 1) * (2.4 + random() * 4));
      if (![0, 1, 2, 3, 4, 5].every((a) => open(p.x + Math.sin(a * 1.047) * room, p.z + Math.cos(a * 1.047) * room))) continue;
      all.push({ kind, ...p, heading: face + (random() - 0.5) * 0.8, size: 1 });
      break;
    }
  }
  return all;
}

export const COSTUMES = ['ghost', 'witch', 'wizard', 'pumpkin', 'bat', 'hero', 'lentil', 'cougar'] as const;
/** How far from the door the children stand, and whoever's answered it (m). */
export const ASKING = 2.6, ANSWERING = 0.75;

/** A straight piece of street: its middle line, which way it runs, and how far its sidewalks are from the middle. */
export interface Block { x: number; z: number; heading: number; long: number; walk: number }

/** The blocks near the trick-or-treaters' streets long enough to stroll along. */
export function blocks(roads: readonly { k: string; p: readonly number[]; w: number }[]): Block[] {
  const all: Block[] = [];
  for (const r of roads) {
    if (r.k !== 'minor') continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const [x0, z0, x1, z1] = r.p.slice(i, i + 4), long = Math.hypot(x1 - x0, z1 - z0) - 14;
      if (long < 14 || Math.hypot((x0 + x1) / 2 - TREATS.x, (z0 + z1) / 2 - TREATS.z) > TREATS.reach + 25) continue;
      const heading = Math.atan2(x1 - x0, z1 - z0);
      all.push({ x: x0 + Math.sin(heading) * 7, z: z0 + Math.cos(heading) * 7, heading, long, walk: r.w / 2 + 1.1 });
    }
  }
  return all;
}

/** Everybody out on the night: children at doors with buckets held out, somebody answering, parents waiting, and more on their way along the sidewalks. */
export function trickOrTreaters(doors: readonly FrontDoor[], streets: readonly Block[], clear: (x: number, z: number) => boolean, phone: boolean): Visitor[] {
  const random = seededRandom(1031), all: Visitor[] = [];
  let costume = Math.floor(random() * COSTUMES.length);
  // (Three on from the last, so friends are never dressed alike.)
  const dressed = () => ({ worn: COSTUMES[(costume = (costume + 3) % COSTUMES.length)], held: 'bucket', young: true });
  const near = doors.filter((d) => Math.hypot(d.x - TREATS.x, d.z - TREATS.z) < TREATS.reach);
  for (const d of near) {
    if (random() > (phone ? 0.25 : 0.48)) continue;
    const at = (out: number, side: number) => ({ x: d.x + d.nx * out - d.nz * side, z: d.z + d.nz * out + d.nx * side }), out = Math.atan2(d.nx, d.nz), p = at(ASKING, 0);
    if (!clear(p.x, p.z)) continue;
    all.push({ act: 'serve', ...at(ANSWERING, 0), face: out, grownUp: true });
    const many = phone ? 2 : 2 + Math.floor(random() * 2);
    for (let i = 0; i < many; i++) all.push({ act: random() < 0.5 ? 'cheer' : 'watch', ...at(ASKING + (i % 2) * 0.35, (i - (many - 1) / 2) * 0.8), face: out + Math.PI + (random() - 0.5) * 0.4, ...dressed() });
    const waits = at(ASKING + 2.6, 0.9);
    if (clear(waits.x, waits.z)) all.push({ act: 'chat', ...waits, face: out + Math.PI, held: 'torch', grownUp: true });
  }
  for (const b of streets) for (const side of [-1, 1]) {
    if (random() > (phone ? 0.3 : 0.65)) continue;
    // A family walking together: children ahead, a grown-up with a torch behind.
    const from = random() * 6, far = Math.min(40, b.long - 8);
    const place = (back: number, across: number) => {
      const along = from - back + 4, off = side * (b.walk + across);
      return { x: b.x + Math.sin(b.heading) * along + Math.cos(b.heading) * off, z: b.z + Math.cos(b.heading) * along - Math.sin(b.heading) * off, face: b.heading, far };
    };
    const beat = all.length;
    for (const [back, across] of phone ? [[0, 0.3]] : [[0, -0.3], [0.5, 0.45]]) all.push({ act: 'stroll', ...place(back, across), ...dressed(), beat });
    all.push({ act: 'stroll', ...place(1.5, 0.1), held: 'torch', grownUp: true, beat });
  }
  return all;
}
