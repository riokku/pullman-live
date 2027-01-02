import type { Pull } from './loadStack';
import type { OnTheWay } from './queue';

/**
 * A taxi full of fans on the way to the game (the game day errand). They want noise, speed and
 * corners: drive dully and they go quiet, which costs a cheer. Bump into something and that costs one
 * too. These are the rules; drive mode sounds the horn and shows what they say.
 */

/** The cheers you set off with. */
export const CHEERS = 10;
/** How lively they are runs from 0 to 1. They set off at this, and come back to it after going quiet. */
const LIVELY = 0.75;
/** They go quiet by themselves, at this much a second. */
const FADES = 0.1;
/** Cornering harder than this (m/s²) gets them whooping: a proper corner, evened out over this long (seconds), not a nudge of the wheel... */
const WHEE = 5;
const EVENED = 0.5;
const WHEE_GAIN = 0.45;
/** ...and speed slows the fading: from nothing at the first of these (m/s) to the most at the second. It never stops it. */
const SPEEDS = [6, 18] as const;
const FAST_GAIN = 0.09;
/** A honk is worth this much, but not again until it's fresh (seconds). */
const HONK_GAIN = 0.3;
const HONK_FRESH = 5;
/** A knock harder than this (0 to 1) spoils the mood, at most once in this long (seconds). */
const KNOCK = 0.2;
const KNOCK_EVERY = 1.5;
/** You have to slow down to stop at the stadium: they don't mind, this near (metres). */
const NEARLY_THERE = 90;

const ON_HONKS = ['Go Cougs!', 'Louder! They can\'t hear us in Seattle!', 'Honk if you love lentils!', 'Again! Again!', 'The whole hill heard that one!'];
const ON_CORNERS = ['Wooo!', 'Left! No, right! No, WOOO!', 'My hat! Never mind, keep going!', 'Best taxi in the Palouse!'];
const ON_KNOCKS = ['Ow! My nachos!', 'Hey, save the tackling for the field!', 'Was that a bump or a building?'];

export class Spirit {
  left = CHEERS;
  /** How lively they are now: at 0 they go quiet. */
  lively = LIVELY;
  /** How hard they're being pulled sideways, evened out; and seconds since the last honk, corner they whooped at, and knock. */
  private cornering = 0;
  private honked = HONK_FRESH;
  private whooped = 9;
  private knocked = KNOCK_EVERY;
  private line: string | null = 'Kickoff\'s soon! Make some noise!';
  private readonly said = { honk: 0, corner: 0, knock: 0 };

  get wobble(): number {
    return Math.min(1, Math.max(0, 1 - this.lively));
  }

  /** You honked: says whether it livened them up. */
  honk(): boolean {
    if (this.honked < HONK_FRESH) return false;
    this.honked = 0;
    this.lively = Math.min(1, this.lively + HONK_GAIN);
    this.line = ON_HONKS[this.said.honk++ % ON_HONKS.length];
    return true;
  }

  /** Moves them on `dt` seconds; says whether that cost a cheer. */
  update(dt: number, { side, knock }: Pull, { progress, speed, length }: OnTheWay): boolean {
    this.honked += dt;
    this.whooped += dt;
    this.knocked += dt;
    if (knock > KNOCK && this.knocked >= KNOCK_EVERY) {
      this.knocked = 0;
      this.line = ON_KNOCKS[this.said.knock++ % ON_KNOCKS.length];
      return this.lose();
    }
    this.cornering += (side - this.cornering) * Math.min(1, dt / EVENED);
    const whee = Math.abs(this.cornering) > WHEE;
    if (whee && this.whooped > 8) {
      this.whooped = 0;
      this.line = ON_CORNERS[this.said.corner++ % ON_CORNERS.length];
    }
    const fades = length - progress < NEARLY_THERE ? 0 : FADES;
    this.lively = Math.min(1, this.lively + dt * ((whee ? WHEE_GAIN : 0) + FAST_GAIN * Math.min(1, Math.max(0, (Math.abs(speed) - SPEEDS[0]) / (SPEEDS[1] - SPEEDS[0]))) - fades));
    if (this.lively > 0) return false;
    this.lively = LIVELY;
    return this.lose();
  }

  private lose(): boolean {
    if (this.left === 0) return false;
    this.left--;
    return true;
  }

  /** Something new for them to shout, if there is anything. */
  remark(): string | null {
    const { line } = this;
    this.line = null;
    return line;
  }
}
