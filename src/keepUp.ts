/**
 * Smooth matters more than sharp. On a device that can't keep up, the picture's drawn with fewer
 * dots until it can, and with all of them again once there's time to spare (decision 0317). Rules
 * only: whoever uses it draws the picture at `share` of its full sharpness.
 */

/** Each step's share of the full sharpness, across and down. */
const STEPS = [1, 0.85, 0.72, 0.6];
/** Frames longer than this on average aren't smooth, and ones shorter than this have time to spare (seconds). */
const SLOW = 1 / 45, QUICK = 1 / 56;
/** How long it has to have been slow without a break before softening, so a hiccup isn't enough, and how long it must be quick before sharpening again (seconds). */
const STEADY = 2, SURE = 20;
/** All the way down has to be at least this much quicker to have been worth it: otherwise the dots weren't what was slow (a phone saving its battery draws 30 pictures a second however few they have). */
const WORTH_IT = 0.88;
/** Gaps longer than this are the tab having been away, and no one frame counts for more than this (seconds). */
const AWAY = 0.5, MOST = 0.1;

export class KeepUp {
  private step = 0;
  /** How long a frame's taking lately (seconds), and how long since anything changed. */
  private typical = 1 / 60;
  private since = 0;
  private slowFor = 0;
  /** How long frames took before the softening began. */
  private before = 0;
  /** Whether going all the way down has been judged worth it. */
  private worthIt = false;
  /** As sharp as it may go again: once sharpening has proved too much, it stays below that. */
  private sharpest = 0;
  private sharpened = false;
  private gaveUp = false;

  /** How much of the full sharpness to draw with. */
  get share(): number { return STEPS[this.step]; }

  /** Something else is about to be on the screen: its first `seconds` don't count, and softening may be worth another try. */
  rest(seconds = 2): void {
    this.typical = 1 / 60;
    this.since = -seconds;
    this.slowFor = 0;
    this.gaveUp = this.sharpened = this.worthIt = false;
    this.before = Infinity;
    this.sharpest = 0;
  }

  /** A frame has come `real` seconds after the last. Returns whether `share` has changed. */
  tick(real: number): boolean {
    if (real > AWAY) { this.since = Math.min(this.since, 0); return false; }
    this.since += real;
    if (this.since < 0) return false;
    // (By time rather than by frames, so slow devices are noticed as soon as quick ones.)
    this.typical += (Math.min(real, MOST) - this.typical) * (1 - Math.exp(-real / 0.6));
    this.slowFor = this.typical > SLOW ? this.slowFor + real : 0;
    if (this.gaveUp) return false;
    if (this.slowFor >= STEADY) return this.soften();
    if (this.typical < QUICK && this.step > this.sharpest && this.since > SURE) return this.to(this.step - 1, true);
    return false;
  }

  private soften(): boolean {
    // Sharpening is what made it slow: back to where it was smooth, for good.
    if (this.sharpened) this.sharpest = this.step + 1;
    if (this.step === 0) this.before = this.typical;
    if (this.step < STEPS.length - 1) return this.to(this.step + 1);
    if (this.worthIt ||= this.typical < this.before * WORTH_IT) return false;
    this.gaveUp = true;
    return this.to(0);
  }

  private to(step: number, sharpened = false): boolean {
    this.step = step;
    this.sharpened = sharpened;
    this.since = this.slowFor = 0;
    return true;
  }
}
