import { limit, stepSpring, type Spring, type Swing } from './springs';

/**
 * A tall stack in the back of the pickup: tins of cheese, or a student's furniture. It sways against
 * the way the truck is pulled; swing it too far and whatever's on top falls off. A shorter stack is
 * steadier, so the first things are the easiest to lose. These are the rules; `truckLoad.ts` draws it.
 */

/** The stack sways so slowly that a quick nudge of the wheel, or a corner taken at a crawl, is over before it has swung far. */
const SWAY: Swing = { rate: 0.38, damping: 0.6 };
/** A knock or a hard landing (0 to 1) sets it swinging this fast (m/s² per second). */
const KNOCK_KICK = 45;
/** Losing one steadies the rest: they keep this share of their sway, and hold on for at least this long (seconds). */
const KEPT_SWAY = 0.75;
const NEXT_FALLS_AFTER = 0.5;
/** It never swings further than this, whatever hits it. */
const MOST_SWAY = 14;

/** What the truck did this frame. */
export interface Pull {
  /** Which way it's being pulled round (m/s², + to its left) and forwards (+) or back (-). */
  side: number;
  along: number;
  /** The hardest knock (0 to 1). */
  knock: number;
}

/** How a kind of load stands. */
export interface Standing {
  /** How many things are in a full stack. */
  full: number;
  /** A full stack sheds the top one when it sways as far as this steady pull would lean it (m/s²)... */
  holds: number;
  /** ...and each one gone lets it take this much more. */
  holdsMore: number;
  /** How much braking, pulling away and steep hills count for, next to cornering. */
  alongCounts: number;
}

export class LoadStack {
  /** How far it leans to the truck's left and forwards, as the steady pull that would lean it so (m/s²). */
  side: Spring = { pos: 0, vel: 0 };
  along: Spring = { pos: 0, vel: 0 };
  private steadyUntil = 0;
  private time = 0;

  constructor(private readonly standing: Standing, public left = standing.full) {}

  /** How far it can sway before the top one goes. */
  get holds(): number {
    const { full, holds, holdsMore } = this.standing;
    return holds + (full - this.left) * holdsMore;
  }

  /** How close it is to losing one: 0 upright, 1 going. */
  get wobble(): number {
    return this.left === 0 ? 0 : Math.min(1, Math.hypot(this.side.pos, this.along.pos) / this.holds);
  }

  /** Moves it on `dt` seconds; says whether the top one fell. */
  update(dt: number, { side, along, knock }: Pull): boolean {
    if (dt <= 0 || this.left === 0) return false;
    this.time += dt;
    this.side = limit(stepSpring(this.side, -side, SWAY, dt), MOST_SWAY);
    this.along = limit(stepSpring(this.along, -along * this.standing.alongCounts, SWAY, dt), MOST_SWAY);
    if (knock > 0) this.side = { ...this.side, vel: this.side.vel + Math.sign(this.side.pos || 1) * knock * KNOCK_KICK };
    if (this.wobble < 1 || this.time < this.steadyUntil) return false;
    this.left--;
    this.steadyUntil = this.time + NEXT_FALLS_AFTER;
    this.side = { pos: this.side.pos * KEPT_SWAY, vel: 0 };
    this.along = { pos: this.along.pos * KEPT_SWAY, vel: 0 };
    return true;
  }
}
