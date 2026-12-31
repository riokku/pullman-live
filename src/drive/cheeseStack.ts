import { limit, stepSpring, type Spring, type Swing } from './springs';

/**
 * A tall stack of cheese tins in the back of the pickup. It sways against the way the truck is
 * pulled; swing it too far and the top tin falls off. A shorter stack is steadier, so the first
 * tins are the easiest to lose. These are the rules; `cheeseLoad.ts` draws it.
 */

/** The stack sways so slowly that a quick nudge of the wheel, or a corner taken at a crawl, is over before it has swung far. */
const SWAY: Swing = { rate: 0.38, damping: 0.6 };
/** A full stack sheds a tin when it sways as far as this steady pull would lean it (m/s²)... */
const FULL_HOLDS = 7;
/** ...and each tin gone lets it take this much more. */
const HOLDS_MORE = 0.25;
/** The cab stops the stack tipping forwards, and it's wider that way: braking and pulling away count for this much. */
const ALONG_COUNTS = 0.5;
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

export class CheeseStack {
  /** How far it leans to the truck's left and forwards, as the steady pull that would lean it so (m/s²). */
  side: Spring = { pos: 0, vel: 0 };
  along: Spring = { pos: 0, vel: 0 };
  private steadyUntil = 0;
  private time = 0;

  constructor(public tins: number, private readonly full = tins) {}

  /** How far it can sway before the top tin goes. */
  get holds(): number {
    return FULL_HOLDS + (this.full - this.tins) * HOLDS_MORE;
  }

  /** How close it is to losing one: 0 upright, 1 going. */
  get wobble(): number {
    return this.tins === 0 ? 0 : Math.min(1, Math.hypot(this.side.pos, this.along.pos) / this.holds);
  }

  /** Moves it on `dt` seconds; says whether the top tin fell. */
  update(dt: number, { side, along, knock }: Pull): boolean {
    if (dt <= 0 || this.tins === 0) return false;
    this.time += dt;
    this.side = limit(stepSpring(this.side, -side, SWAY, dt), MOST_SWAY);
    this.along = limit(stepSpring(this.along, -along * ALONG_COUNTS, SWAY, dt), MOST_SWAY);
    if (knock > 0) this.side = { ...this.side, vel: this.side.vel + Math.sign(this.side.pos || 1) * knock * KNOCK_KICK };
    if (this.wobble < 1 || this.time < this.steadyUntil) return false;
    this.tins--;
    this.steadyUntil = this.time + NEXT_FALLS_AFTER;
    this.side = { pos: this.side.pos * KEPT_SWAY, vel: 0 };
    this.along = { pos: this.along.pos * KEPT_SWAY, vel: 0 };
    return true;
  }
}
