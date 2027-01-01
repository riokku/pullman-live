import type { ParkingSpace } from './parkedCars';

/**
 * Football game days in Pullman: which days they are, where the fans sit in Martin Stadium and
 * where the tailgates set up. Only rules, no drawing (that's in gameDayPicture.ts).
 */
export interface HomeGame { /** In Pullman, as YYYY-MM-DD. */ date: string; against: string }

/**
 * The Cougars' home games. Add each new season's here, from wsucougars.com. For 2027, the
 * conference games hadn't been announced yet when this was written (December 2026).
 */
export const HOME_GAMES: readonly HomeGame[] = [
  { date: '2027-08-28', against: 'Washington' },
  { date: '2027-09-04', against: 'Idaho' },
  { date: '2027-09-11', against: 'Kansas' },
];

/** The home game on now: from 8 in the morning in Pullman, when the tailgates set up, until midnight. */
export function homeGameOn(date: Date, games: readonly HomeGame[] = HOME_GAMES): HomeGame | null {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  return Number(part('hour')) >= 8 ? games.find((game) => game.date === today) ?? null : null;
}

/** One o'clock on a Saturday in October, for showing a game on a day without one. */
export function gameAfternoon(now: Date): Date {
  const day = new Date(Date.UTC(now.getUTCFullYear(), 9, 8, 20));
  day.setUTCDate(day.getUTCDate() + (6 - day.getUTCDay()));
  return day;
}

/** A game day asked for in the address, on any date: `?gameday=on`, or `?gameday=off` for none. Undefined leaves it to the date. */
export function gameDayPreview(search: string): boolean | undefined {
  const asked = new URLSearchParams(search).get('gameday');
  return asked === 'on' ? true : asked === 'off' ? false : undefined;
}

/** Martin Stadium: the middle of its field, and the long box the rows of seats go round. */
export const STADIUM = { x: 1263.5, z: -91.5, box: { x0: 1184, x1: 1312, z0: -119, z1: -66 } } as const;
/** Rows this far apart, and fans in a row (metres). */
const ROW = 0.95, SEAT = 0.72;
/** Rows of seats are found this far out from the box (metres), and this high over the field. */
const ROWS_TO = 56, LOWEST = 2.4, HIGHEST = 24;
/** How steep the stands are (metres up for each metre back): less is a walkway, more is a wall. */
const SLOPE = [0.28, 0.85] as const;

/** A fan's seat, looking at the field, and how far round the stadium it is (radians), for the wave. */
export interface Seat { x: number; y: number; z: number; heading: number; round: number }

/**
 * Seats in rows round the field, wherever `top` (how high the building is over a spot, or null)
 * slopes up away from it like a stand. `field` is how high the field is. When there are more than
 * `most`, a scattering of them all round is left empty.
 */
export function fanSeats(top: (x: number, z: number) => number | null, field: number, random: () => number, most: number): Seat[] {
  const { x0, x1, z0, z1 } = STADIUM.box, seats: Seat[] = [];
  const sides = [[x0, z0, 1, 0, x1 - x0], [x1, z0, 0, 1, z1 - z0], [x1, z1, -1, 0, x1 - x0]] as const;
  const sit = (px: number, pz: number, ox: number, oz: number, out: number) => {
    // (Nobody sits quite in line.)
    const aside = (random() - 0.5) * SEAT * 0.55, x = px + ox * out + oz * aside, z = pz + oz * out - ox * aside, y = top(x, z);
    if (y === null || y - field < LOWEST || y - field > HIGHEST) return;
    const behind = top(x + ox * 0.5, z + oz * 0.5), before = top(x - ox * 0.5, z - oz * 0.5);
    if (behind === null || before === null || behind - y < SLOPE[0] / 2 || y - before < SLOPE[0] / 2 || behind - y > SLOPE[1] / 2 || y - before > SLOPE[1] / 2) return;
    seats.push({ x, y, z, heading: Math.atan2(-ox, -oz), round: Math.atan2(z - STADIUM.z, x - STADIUM.x) });
  };
  for (let out = 3; out < ROWS_TO; out += ROW) {
    sides.forEach(([sx, sz, dx, dz, long], i) => {
      for (let t = SEAT / 2; t < long; t += SEAT) sit(sx + dx * t, sz + dz * t, dz, -dx, out);
      if (i === 2) return;
      // Round the corner to the next side.
      const cx = sx + dx * long, cz = sz + dz * long, turn = SEAT / out;
      for (let a = turn / 2; a < Math.PI / 2; a += turn) sit(cx, cz, dz * Math.cos(a) + dx * Math.sin(a), -dx * Math.cos(a) + dz * Math.sin(a), out);
    });
  }
  const share = Math.min(0.92, most / Math.max(1, seats.length));
  return seats.filter(() => random() < share);
}

/** Tailgates set up within this far of the stadium (metres), this far apart, and clear of parked cars by this much. */
export const TAILGATE_WITHIN = 420, TAILGATES_APART = 6.5, CLEAR_OF_CARS = 2.4;

/** Where the tailgates go: empty parking spaces near the stadium, the nearest first. */
export function tailgateSpots(spaces: readonly ParkingSpace[], cars: readonly { x: number; z: number }[], most: number): ParkingSpace[] {
  const far = (s: { x: number; z: number }) => Math.hypot(s.x - STADIUM.x, s.z - STADIUM.z), spots: ParkingSpace[] = [];
  const near = cars.filter((car) => far(car) < TAILGATE_WITHIN + 5);
  for (const space of spaces.filter((s) => far(s) < TAILGATE_WITHIN).sort((a, b) => far(a) - far(b))) {
    if (spots.length >= most) break;
    if (near.some((car) => Math.hypot(car.x - space.x, car.z - space.z) < CLEAR_OF_CARS) || spots.some((s) => Math.hypot(s.x - space.x, s.z - space.z) < TAILGATES_APART)) continue;
    spots.push(space);
  }
  return spots;
}
