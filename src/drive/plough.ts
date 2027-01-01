import type { Pull } from './loadStack';
import type { OnTheWay } from './queue';

/**
 * Ploughing the way to school (the snow day errand): the way is in ten stretches, and each one
 * counts if you ploughed most of it. The blade only clears the street while you keep to the line,
 * and under `FAST`: any quicker and the snow flies up over the sidewalks instead.
 */

/** How many stretches the way is in. */
export const STRETCHES = 10;
/** The blade works up to this speed (m/s, 30 mph)... */
export const FAST = 13.4;
/** ...and the driver's warned from this share of it. */
const WARNED = 0.9;
/** The line's ploughed while you're this near it (metres). */
const ON_LINE = 5;
/** A stretch counts with this much of it ploughed. */
export const ENOUGH = 0.6;

export class Plough {
  left = STRETCHES;
  /** Whether the blade's clearing snow just now. */
  working = false;
  /** How much of each stretch has been ploughed (metres). */
  private readonly done: number[] = new Array<number>(STRETCHES).fill(0);
  /** The furthest along the way you've been (metres), and how many stretches have been counted. */
  private reached = 0;
  private judged = 0;
  private speed = 0;

  get wobble(): number {
    const share = Math.abs(this.speed) / FAST;
    return share > WARNED ? Math.min(1, 0.71 + (share - WARNED) * 2) : 0;
  }

  /** Ploughs on to where you are now; says whether a stretch was left behind unploughed. */
  update(_dt: number, _pull: Pull, { progress, across, speed, length }: OnTheWay): boolean {
    this.speed = speed;
    this.working = speed > 0.5 && speed <= FAST && Math.abs(across) < ON_LINE;
    const each = length / STRETCHES;
    // (A leap further on is a shortcut: what it missed stays snowy.)
    if (this.working && progress > this.reached && progress - this.reached < 8) this.clear(this.reached, progress, each);
    this.reached = Math.max(this.reached, progress);
    if (this.judged >= STRETCHES - 1 || this.reached < (this.judged + 1) * each) return false;
    const missed = this.done[this.judged++] < each * ENOUGH;
    if (missed) this.left--;
    return missed;
  }

  private clear(from: number, to: number, each: number): void {
    for (let i = Math.floor(from / each); i < STRETCHES && i * each < to; i++) this.done[i] += Math.min(to, (i + 1) * each) - Math.max(from, i * each);
  }
}

/** When a snowy morning is: twenty past eight on a January day in Pullman (8 hours behind UTC), just after sunrise. */
export function snowyMorning(now: Date): Date { return new Date(Date.UTC(now.getUTCFullYear(), 0, 20, 16, 20)); }
