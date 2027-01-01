/**
 * Graduation day at WSU (decision 0321): when it is, and who's where. Graduates in cap and gown and
 * their families are on the lawn below Beasley Coliseum's front steps, where the ceremony is, and at the
 * bronze cougar by the stadium, taking turns for a photo. Only rules, no drawing (that's in `graduationPicture.ts`).
 */
import type { Visitor } from './crowd';
import { seededRandom } from './random';

/** What a graduate wears at WSU: black for a bachelor's degree, gray for a master's, crimson for a doctorate; `capless` has just thrown theirs. */
export const GOWNS = ['bachelor', 'master', 'doctor', 'capless'] as const;
export type Gown = (typeof GOWNS)[number];
/** What shows of the clothes under it: the sleeves. */
export const SLEEVES: Record<Gown, string> = { bachelor: '#2c2a30', capless: '#2c2a30', master: '#8b9095', doctor: '#a6192e' };

/** The foot of Beasley's front steps, in the middle: `along` the steps and `out` from them, as directions. */
export const STEPS = { x: 1461.5, z: -411.5, along: { x: 0.937, z: -0.35 }, out: { x: 0.35, z: 0.937 } } as const;
/** Facing away from the steps, towards the lawn. */
const OUTWARD = Math.atan2(STEPS.out.x, STEPS.out.z);
/** Where the caps go up: on the lawn, left of the front walk. */
export const TOSS = onLawn(-16.5, 8.5);
/** The bronze cougar, which looks east to the sidewalk. */
export const COUGAR = { x: 1369.2, z: -160.8 } as const;

/** A place on the lawn: `along` the steps (east) and `out` from them (m). */
export function onLawn(along: number, out: number): { x: number; z: number } {
  return { x: STEPS.x + STEPS.along.x * along + STEPS.out.x * out, z: STEPS.z + STEPS.along.z * along + STEPS.out.z * out };
}

/** Whether it's graduation day: the second Saturday in May, from 8 in the morning till 5, by Pullman's clock. */
export function graduationOn(date: Date): boolean {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)!.value, day = Number(part('day')), hour = Number(part('hour'));
  return part('weekday') === 'Sat' && part('month') === '5' && day >= 8 && day <= 14 && hour >= 8 && hour < 17;
}

/** Noon on this year's graduation day: what the button shows. Pullman's 7 hours behind UTC in May. */
export function graduationNoon(now: Date): Date {
  const year = now.getUTCFullYear(), first = new Date(Date.UTC(year, 4, 1)).getUTCDay();
  return new Date(Date.UTC(year, 4, 1 + ((6 - first + 7) % 7) + 7, 19));
}

/** What's asked for in the address, on any date: `?graduation=on` or `=off`. Undefined leaves it to the date. */
export function graduationPreview(search: string): boolean | undefined {
  const asked = new URLSearchParams(search).get('graduation');
  return asked === 'on' ? true : asked === 'off' ? false : undefined;
}

type Clear = (x: number, z: number, r: number) => boolean;
/** Townspeople with no hat, hood or backpack to show through a gown. */
const GRADUATES = ['professor', 'robotics', 'sophomore', 'coder', 'nurse', 'barista', 'scholar', 'jules'];
const grad = (gown: Gown): Partial<Visitor> => ({ worn: gown, colour: SLEEVES[gown], grownUp: true, from: GRADUATES });

/** The friends throwing their caps up together, in two rows, facing whoever's taking the picture. */
export function throwers(phone: boolean): Visitor[] {
  const across = phone ? 4 : 6, all: Visitor[] = [];
  for (let row = 0; row < 2; row++) for (let i = 0; i < across; i++) {
    const a = (i - (across - 1) / 2 + row * 0.5 - 0.25) * 1.15;
    all.push({ act: 'cheer', ...onLawn(-16.5 + a, 8.5 - row * 1.1), face: OUTWARD - a * 0.05, ...grad('capless') });
  }
  return all;
}

/** Everyone else at Beasley: the picture-taker, families round their graduates, and more strolling along below the steps. */
export function families(clear: Clear, phone: boolean): Visitor[] {
  const random = seededRandom(2027), all: Visitor[] = [{ act: 'snap', ...onLawn(-16.3, 15.5), face: OUTWARD + Math.PI, held: 'phone', grownUp: true }];
  for (const [along, out] of phone ? [[-24, 7.5], [5, 7], [-2.5, 17]] : [[-24, 7.5], [5, 7], [-2.5, 17], [-22, 19], [6, 13], [-11, 18.5], [13, 4.5], [-4, 6.5]]) {
    const at = onLawn(along, out), turn = random() * Math.PI * 2;
    if (!clear(at.x, at.z, 1.3)) continue;
    const gown: Gown = random() < 0.68 ? 'bachelor' : random() < 0.6 ? 'master' : 'doctor', size = 3 + Math.floor(random() * 2);
    // Round in a ring, the graduate with the flowers and someone with the balloons.
    for (let i = 0; i < size; i++) {
      const way = turn + (i / size) * Math.PI * 2, who: Visitor = { act: 'chat', x: at.x + Math.sin(way) * 0.8, z: at.z + Math.cos(way) * 0.8, face: way + Math.PI };
      all.push(i === 0 ? { ...who, ...grad(gown), held: 'flowers' } : i === 1 ? { ...who, held: 'balloons' } : i === 3 ? { ...who, young: true } : who);
    }
  }
  // Arm in arm along the walk at the foot of the steps, and up the front walk.
  const along = Math.atan2(STEPS.along.x, STEPS.along.z), walkers = phone ? 1 : 3;
  for (let i = 0; i < walkers; i++) for (const side of [-0.38, 0.38]) all.push({ act: 'stroll', ...onLawn(-15 + i * 3, 1 + side), face: along, far: 30, beat: i * 2.7, ...(side < 0 || i === 1 ? grad(i === 2 ? 'master' : 'bachelor') : {}) });
  if (!phone) for (const side of [-0.38, 0.38]) all.push({ act: 'stroll', ...onLawn(0.4 + side, 23), face: OUTWARD + Math.PI, far: 19, beat: 5, ...(side > 0 ? grad('doctor') : {}) });
  return all;
}

/** At the bronze cougar: a graduate and family having their picture taken, and the rest waiting their turn along the grass. */
export function atTheCougar(clear: Clear, phone: boolean): Visitor[] {
  const { x, z } = COUGAR, east = Math.PI / 2;
  const all: Visitor[] = [
    { act: 'cheer', x: x + 2.9, z, face: east, ...grad('bachelor') },
    { act: 'watch', x: x + 2.7, z: z - 0.85, face: east + 0.15 }, { act: 'watch', x: x + 2.7, z: z + 0.85, face: east - 0.15 },
    { act: 'snap', x: x + 8.2, z: z + 0.3, face: -east, held: 'phone', grownUp: true },
  ];
  for (let i = 0; i < (phone ? 2 : 5); i++) {
    const qx = x + 8.6 + 0.3 * Math.sin(i * 2), qz = z - 3.2 - i * 2.7;
    if (!clear(qx, qz, 1)) continue;
    const gown: Gown = i === 1 ? 'doctor' : i === 3 ? 'master' : 'bachelor';
    all.push({ act: 'chat', x: qx - 0.45, z: qz, face: 1.1, ...grad(gown), held: i % 2 ? 'flowers' : undefined }, { act: 'chat', x: qx + 0.5, z: qz + 0.1, face: -1.1, held: i === 2 ? 'balloons' : undefined });
    if (i % 2 === 0) all.push({ act: 'watch', x: qx + 0.1, z: qz - 0.85, face: 0, young: i === 2 });
  }
  return all;
}

/** How long between throws, and how long a cap's in the air (s). */
const THROW_EVERY = 8.5, IN_AIR = 2.1;
/** Where the `n`th cap is at time `t`, above the head it came off: how high, how far to the side and round, or null while it's on. */
export function capInAir(t: number, n: number): { up: number; aside: number; spin: number } | null {
  const late = ((n * 7) % 5) * 0.05, into = (t % THROW_EVERY) - late;
  if (into < 0 || into > IN_AIR) return null;
  const share = into / IN_AIR, high = 3.4 + ((n * 13) % 7) * 0.22;
  return { up: 4 * high * share * (1 - share), aside: 0.5 * Math.sin(share * Math.PI) * (((n * 5) % 3) - 1), spin: share * Math.PI * 2 * (1 + (n % 3)) };
}
