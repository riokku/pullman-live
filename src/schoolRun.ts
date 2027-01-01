/**
 * The school run: yellow buses in the drop-off loops of the elementary schools, before the first
 * bell and after the last (decision 0325). Only rules, no drawing (`schoolRunPicture.ts`).
 */
import type { Visitor } from './crowd';
import { seededRandom } from './random';

export type Run = 'arriving' | 'leaving';

/** A school's loop: the middle of its front bus, the way the buses face (0 is south), and how many wait. The school is on their right. */
export interface Loop { school: string; x: number; z: number; heading: number; buses: number }

/** From the map's own driveways, by the front doors. (Older pupils ride Pullman Transit, so there are none at the middle school.) */
export const LOOPS: readonly Loop[] = [
  { school: 'Jefferson Elementary School', x: -333.2, z: -1028.6, heading: -2.36, buses: 2 },
  { school: 'Kamiak Elementary School', x: -1347.4, z: -2011.5, heading: -0.2, buses: 2 },
  { school: 'Sunnyside Elementary School', x: -853, z: 361.9, heading: Math.PI / 2, buses: 2 },
];

/** A bus's size, and the gap between two (m). */
export const BUS = { long: 10.6, wide: 2.4, gap: 1.9 } as const;
/** How far ahead of a bus's middle its door is. */
export const DOOR = 3.05;

/** Pullman's clock for a date: the day, and how many minutes into it. */
export function schoolClock(date: Date): { open: boolean; monday: boolean; now: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return { open: schoolDay(part('weekday'), Number(part('month')), Number(part('day'))), monday: part('weekday') === 'Mon', now: Number(part('hour')) * 60 + Number(part('minute')) };
}
/** The first bell and the last (minutes into the day), by Jefferson's: 8:20 to 2:50, and from 8:50 on Mondays. */
export const bells = (monday: boolean) => ({ first: 8 * 60 + (monday ? 50 : 20), last: 14 * 60 + 50 });

/** Whether there's school that day in Pullman: weekdays from September to mid-June, but for Thanksgiving and the winter break. */
function schoolDay(weekday: string, month: number, day: number): boolean {
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  const date = month * 100 + day;
  if (date > 612 && date < 901) return false;
  if (date > 1218 || date < 104) return false;
  return !(month === 11 && ((weekday === 'Thu' && day >= 22 && day <= 28) || (weekday === 'Fri' && day >= 23 && day <= 29)));
}

/** What the buses are doing at the schools, by the bells. */
export function schoolRun(date: Date): Run | null {
  const { open, monday, now } = schoolClock(date), { first, last } = bells(monday);
  if (!open) return null;
  if (now >= first - 25 && now < first) return 'arriving';
  return now >= last - 5 && now < last + 20 ? 'leaving' : null;
}

/** The school run asked for in the address, on any day: `?school=on` (or `?school=home` for the afternoon's), or `?school=off` for none. Undefined leaves it to the date. */
export function schoolPreview(search: string): Run | null | undefined {
  const asked = new URLSearchParams(search).get('school');
  return asked === 'on' ? 'arriving' : asked === 'home' ? 'leaving' : asked === 'off' || asked === 'driving' ? null : undefined;
}

/** A place beside a loop: `along` forward from the front bus's middle, `out` to its right, where the school is. */
export function beside({ x, z, heading }: Loop, along: number, out: number): { x: number; z: number } {
  const s = Math.sin(heading), c = Math.cos(heading);
  return { x: x + s * along - c * out, z: z + c * along + s * out };
}

/** Where every bus stands. */
export function busesAt(loop: Loop): { x: number; z: number; heading: number }[] {
  return Array.from({ length: loop.buses }, (_, i) => ({ ...beside(loop, -i * (BUS.long + BUS.gap), 0), heading: loop.heading }));
}

/** The bags on the children's backs. */
export const BAGS = ['red bag', 'blue bag', 'green bag', 'purple bag'] as const;
/** From the middle of a bus to the curb's edge, and to where people stand. */
const WALK = BUS.wide / 2 + 1.3;

/** Everybody by the buses: children at each door, a few more walking along with their bags, a teacher, a crossing guard, and a family. Fewer for phones. */
export function schoolCrowd(run: Run, phone: boolean): Visitor[] {
  const random = seededRandom(820), all: Visitor[] = [];
  let bag = 0;
  const pupil = () => ({ young: true, worn: BAGS[bag++ % BAGS.length] });
  for (const loop of LOOPS) {
    const toBus = loop.heading + Math.PI / 2, fromBus = loop.heading - Math.PI / 2;
    for (let i = 0; i < loop.buses; i++) {
      const door = DOOR - i * (BUS.long + BUS.gap);
      // In line to get on, or just off and on their way in.
      for (let n = 0; n < (phone ? 2 : 4); n++) {
        const at = beside(loop, door - n * 0.72, WALK - 0.35 + (run === 'arriving' ? (n % 2) * 0.5 : 0));
        all.push({ act: n % 2 ? 'chat' : 'watch', ...at, face: run === 'leaving' ? (n ? loop.heading : toBus) : fromBus + (random() - 0.5) * 1.2, ...pupil() });
      }
      all.push({ act: 'chat', ...beside(loop, door + 1.1, WALK), face: toBus + 0.6, grownUp: true });
      // Friends walking along the curb.
      const from = beside(loop, door - 7.6, WALK + 0.25), beat = all.length;
      for (let n = 0; n < (phone ? 1 : 2); n++) all.push({ act: 'stroll', x: from.x + Math.sin(loop.heading) * n * 0.75, z: from.z + Math.cos(loop.heading) * n * 0.75, face: loop.heading, far: 4.2, beat, ...pupil() });
    }
    all.push({ act: 'watch', ...beside(loop, BUS.long / 2 + 2.2, BUS.wide / 2 - 0.2), face: loop.heading + Math.PI, grownUp: true, held: 'paddle', worn: 'vest' });
    const family = beside(loop, BUS.long / 2 + 1.2, WALK + 0.7);
    all.push({ act: 'chat', ...family, face: fromBus + 0.5, grownUp: true });
    all.push({ act: 'watch', x: family.x + Math.sin(loop.heading) * 0.8, z: family.z + Math.cos(loop.heading) * 0.8, face: toBus + 2.4, ...pupil() });
  }
  return all;
}
