/**
 * Daring driving (decision 0322): squeezing past traffic, long slides and big jumps, one after
 * another, add up to a run. Keep it going and each is worth more; take a breather and the run is
 * banked; hit something and it's lost. Just the rules here; drive mode shows them.
 */
import type { PlayerCar, VehicleCircle } from './traffic';

export type Feat = 'close' | 'drift' | 'long drift' | 'air';
export const FEAT_WORDS: Record<Feat, string> = { close: 'Close call!', drift: 'Nice drift!', 'long drift': 'Long drift!', air: 'Big air!' };

/** Middles closer than this as you pass is a close call (m): about a metre between the two cars. Lanes put you 4.4 m apart. */
const CLOSE = 3.1;
/** ...at least this fast yourself, and passing at least this fast (m/s). */
const OWN_SPEED = 11, PASSING = 9;
/** A close call only counts if this long goes by without a bump (s), and the same car only once in a while. */
const SAFE_AFTER = 0.35, SAME_CAR = 8;
/** How far sideways a slide is (radians), how fast (m/s), and how long it lasts to count, and to count as a long one (s). */
const SIDEWAYS = 0.35, SLIDE_SPEED = 6, DRIFT_FOR = 0.6, LONG_DRIFT = 1.5;
/** The next slide has to be this far from the last (m): spinning on the spot earns nothing. */
const MOVE_ON = 60;
/** A run goes on while there's never longer than this between feats (s). */
export const KEEP_UP = 4;
/** Each feat in a run is worth one more than the last, up to this. */
const MOST_EACH = 3;
/** A knock harder than this (0 to 1) ends the run. */
const SPOILT_BY = 0.12;

export type DaringEvent = { kind: 'feat'; feat: Feat; chain: number } | { kind: 'banked'; chain: number; points: number } | { kind: 'spoilt'; chain: number };

/** What the car's doing this frame. */
export interface Doing { car: PlayerCar & { drift?: number }; flying: boolean; /** The hardest knock this frame (0 to 1). */ knock: number; traffic: readonly VehicleCircle[] }

/** What a run of `chain` feats is worth. */
export function worth(chain: number): number {
  let points = 0;
  for (let i = 1; i <= chain; i++) points += Math.min(i, MOST_EACH);
  return points;
}

export class Daring {
  /** How many feats in this run so far. */
  chain = 0;
  private sinceLast = Infinity;
  private sliding = 0;
  /** Where the last slide that counted began. */
  private slidAt: { x: number; z: number } | null = null;
  /** Which traffic cars are beside you, where they were along your car last frame. */
  private beside = new Map<number, number>();
  private shaved: { at: number }[] = [];
  private readonly lately = new Map<number, number>();
  private clock = 0;
  /** Whether this slide counted, so it can go on to be a long one. */
  private counting = false;

  /** You landed a big jump. */
  landed(): DaringEvent { return this.add('air'); }

  update(dt: number, { car, flying, knock, traffic }: Doing): DaringEvent[] {
    const events: DaringEvent[] = [];
    this.clock += dt;
    if (knock > SPOILT_BY) {
      this.shaved = [];
      this.sliding = 0;
      if (this.chain) events.push({ kind: 'spoilt', chain: this.chain });
      this.chain = 0;
      return events;
    }
    this.lookBeside(dt, car, traffic);
    while (this.shaved.length && this.clock - this.shaved[0].at >= SAFE_AFTER) { this.shaved.shift(); events.push(this.add('close')); }
    const before = this.sliding;
    this.sliding = !flying && Math.abs(car.drift ?? 0) > SIDEWAYS && car.speed > SLIDE_SPEED ? before + dt : 0;
    const movedOn = !this.slidAt || Math.hypot(car.x - this.slidAt.x, car.z - this.slidAt.z) > MOVE_ON;
    if (before < DRIFT_FOR && this.sliding >= DRIFT_FOR && movedOn) { this.slidAt = { x: car.x, z: car.z }; this.counting = true; events.push(this.add('drift')); }
    if (!this.sliding) this.counting = false;
    if (this.counting && before < LONG_DRIFT && this.sliding >= LONG_DRIFT) events.push(this.add('long drift'));
    // Time doesn't run out while you're in the air, mid-slide or waiting to see if that was a close call.
    if (!flying && !this.counting && !this.shaved.length) this.sinceLast += dt;
    if (this.chain && this.sinceLast > KEEP_UP) { events.push({ kind: 'banked', chain: this.chain, points: worth(this.chain) }); this.chain = 0; }
    return events;
  }

  /** How much of the time to the next feat is left (1 to 0). */
  get timeLeft(): number { return this.chain ? Math.max(0, 1 - this.sinceLast / KEEP_UP) : 0; }

  private add(feat: Feat): DaringEvent {
    this.chain++;
    this.sinceLast = 0;
    return { kind: 'feat', feat, chain: this.chain };
  }

  /** Notices a traffic car going by, close and quick. */
  private lookBeside(dt: number, car: PlayerCar, traffic: readonly VehicleCircle[]): void {
    const now = new Map<number, number>(), s = Math.sin(car.heading), c = Math.cos(car.heading);
    for (const { car: which, mx, mz } of traffic) {
      if (which === undefined || now.has(which)) continue;
      const dx = mx - car.x, dz = mz - car.z, along = dx * s + dz * c, aside = Math.abs(dx * c - dz * s);
      if (Math.abs(along) > 14) continue;
      now.set(which, along);
      const was = this.beside.get(which);
      // (Passing is the moment its middle goes by yours.)
      if (was === undefined || dt <= 0 || Math.sign(was) === Math.sign(along) || aside > CLOSE) continue;
      if (Math.abs(car.speed) < OWN_SPEED || Math.abs(along - was) / dt < PASSING || this.clock - (this.lately.get(which) ?? -Infinity) < SAME_CAR) continue;
      this.lately.set(which, this.clock);
      this.shaved.push({ at: this.clock });
    }
    this.beside = now;
  }
}
