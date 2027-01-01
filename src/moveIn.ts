/**
 * Move-in weekend at WSU (decision 0327): when it is, and who's where. Families unload their cars
 * in front of three residence halls, and volunteers in crimson T-shirts help. Only rules, no
 * drawing (that's in `moveInPicture.ts`).
 */
import type { Visitor } from './crowd';
import { seededRandom } from './random';

export type Ride = 'van' | 'pickup' | 'truck';
/** How long each is (m). */
export const LONG: Record<Ride, number> = { van: 4.9, pickup: 5.4, truck: 6.8 };

/**
 * An unloading zone: the middle of its row of vehicles, and the way they face (0 is south). The hall is on
 * their right. Distances `along` the row go forwards and `out` from it towards the hall (m).
 */
export interface Zone {
  hall: string; x: number; z: number; heading: number;
  rides: readonly (readonly [Ride, number])[];
  /** Where people walk, between the vehicles and the hall: how far out, and from where to where along. */
  walk: { out: number; from: number; to: number };
  /** The welcome tent, where there's lawn for one; it faces the vehicles. */
  tent?: { along: number; out: number };
}

/** From the map's own drives and doors. */
export const ZONES: readonly Zone[] = [
  { hall: 'Rogers Hall', x: 975.1, z: 548, heading: 0, rides: [['van', -13], ['truck', -3.5], ['pickup', 6.5], ['van', 15]], walk: { out: 3.4, from: -9, to: 12 }, tent: { along: 3, out: -5.2 } },
  { hall: 'Northside Hall', x: 1166, z: -403.9, heading: 1.683, rides: [['truck', -17], ['van', -6.5], ['van', 2.5], ['pickup', 12]], walk: { out: 4.9, from: -12, to: 17 }, tent: { along: -2, out: -7 } },
  { hall: 'Stephenson Hall North', x: 858, z: 499, heading: 0, rides: [['van', -12], ['pickup', -3], ['van', 6]], walk: { out: 2.5, from: -13, to: 12 } },
];

/** Whether it's move-in weekend, 8 am to 5 pm by Pullman's clock: the Saturday and Sunday nine and eight days before fall classes start (August 15 and 16 in 2026). */
export function moveInOn(date: Date): boolean {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value, day = Number(part('day')), hour = Number(part('hour'));
  const saturday = part('weekday') === 'Sat' ? day : part('weekday') === 'Sun' ? day - 1 : 0;
  return part('month') === '8' && saturday >= 9 && saturday <= 15 && hour >= 8 && hour < 17;
}

/** Half past ten on this year's move-in Saturday: what the button shows. Pullman's 7 hours behind UTC in August. */
export function moveInMorning(now: Date): Date {
  const year = now.getUTCFullYear(), ninth = new Date(Date.UTC(year, 7, 9)).getUTCDay();
  return new Date(Date.UTC(year, 7, 9 + ((6 - ninth + 7) % 7), 17, 30));
}

/** What's asked for in the address, on any date: `?movein=on` or `=off`. Undefined leaves it to the date. */
export function moveInPreview(search: string): boolean | undefined {
  const asked = new URLSearchParams(search).get('movein');
  return asked === 'on' ? true : asked === 'off' ? false : undefined;
}

/** A place in a zone. */
export function inZone({ x, z, heading }: Zone, along: number, out: number): { x: number; z: number } {
  const s = Math.sin(heading), c = Math.cos(heading);
  return { x: x + s * along - c * out, z: z + c * along + s * out };
}

/** What stands on the ground behind and beside each vehicle, out of everyone's way. */
export function pilesIn(zone: Zone): { x: number; z: number; heading: number; kind: number }[] {
  return zone.rides.map(([ride, along], i) => ({ ...inZone(zone, along - LONG[ride] / 2 + 0.9, 1.55), heading: zone.heading + i * 1.9, kind: i % 2 }));
}

/** WSU's crimson, for the volunteers' T-shirts. */
const SHIRT = '#a6192e';
/** What's carried in. */
export const LOADS = ['box', 'tub', 'pillow', 'lamp'] as const;

/** Everybody at the three halls. Fewer for phones. */
export function movers(phone: boolean): Visitor[] {
  const random = seededRandom(815), all: Visitor[] = [];
  ZONES.forEach((zone, z) => {
    const forward = zone.heading, toHall = forward - Math.PI / 2, fromHall = forward + Math.PI / 2;
    zone.rides.forEach(([ride, along], i) => {
      const back = along - LONG[ride] / 2;
      // Someone unloading at the back, and the family talking beside it.
      all.push({ act: 'serve', ...inZone(zone, back - (ride === 'truck' ? 2.9 : 1.1), ride === 'truck' ? 0.9 : 0.25), face: forward, grownUp: true, ...(i === 1 ? { colour: SHIRT } : {}) });
      if (phone && i % 2) return;
      const at = inZone(zone, along + 0.9, 1.75), turn = random() * 0.8 - 0.4;
      all.push({ act: 'chat', ...at, face: forward + turn, grownUp: true });
      all.push({ act: i % 2 ? 'chat' : 'watch', x: at.x + Math.sin(forward + turn) * 0.95, z: at.z + Math.cos(forward + turn) * 0.95, face: forward + turn + Math.PI, ...(i === 2 ? { held: 'phone' } : {}) });
      if (i === 0) all.push({ act: 'watch', ...inZone(zone, along - 0.1, 1.8), face: forward, young: true });
    });
    // Carrying it in, in ones and twos, and coming back for more.
    const { out, from, to } = zone.walk, walkers = phone ? 3 : 7;
    for (let i = 0; i < walkers; i++) {
      const start = from + (i % 3) * 1.6, pair = i % 2;
      all.push({ act: 'carry', ...inZone(zone, start, out + pair * 0.95 - 0.1), face: forward, far: to - start, beat: i * 2.9 + z, held: LOADS[(i + z) % LOADS.length], grownUp: true, ...(i % 3 === 1 ? { colour: SHIRT } : {}) });
    }
    // The volunteer waving the next car in.
    const first = zone.rides[zone.rides.length - 1];
    all.push({ act: 'cheer', ...inZone(zone, first[1] + LONG[first[0]] / 2 + 2, 0.9), face: forward, grownUp: true, colour: SHIRT });
    if (!zone.tent) return;
    const { along, out: aside } = zone.tent;
    for (const side of [-0.55, 0.55]) all.push({ act: 'serve', ...inZone(zone, along + side, aside - 0.35), face: toHall, grownUp: true, colour: SHIRT });
    all.push({ act: 'browse', ...inZone(zone, along - 0.3, aside + 1.75), face: fromHall, held: 'balloons' });
    if (!phone) all.push({ act: 'browse', ...inZone(zone, along + 0.7, aside + 1.8), face: fromHall });
  });
  return all;
}
