import { mph } from './car';

/** Jumps shorter than this (seconds in the air) don't count as a jump. */
export const COUNTS_AS_JUMP = 0.25;

/**
 * Free drive (Chris's pick): no clock and no passengers, just cruising and
 * smashing around town. This keeps a little running tally to show while you
 * do it (things smashed, your best jump and your top speed). It's just for
 * fun: never saved, and it starts again each time you switch to free drive.
 */
export class FreeDriveTally {
  smashed = 0;
  /** Seconds in the air on your longest jump. */
  bestAir = 0;
  /** The fastest you've gone (m/s). */
  topSpeed = 0;

  /** Your most close calls, slides and jumps in a row. */
  bestChain = 0;

  /** You brought off a run of `chain` daring things. */
  daring(chain: number): void { this.bestChain = Math.max(this.bestChain, chain); }

  /** You smashed through something (a fence, a small tree, a mailbox...). */
  smash(): void {
    this.smashed++;
  }

  /** You landed a jump after `airtime` seconds in the air. */
  jump(airtime: number): void {
    if (airtime >= COUNTS_AS_JUMP) this.bestAir = Math.max(this.bestAir, airtime);
  }

  /** How fast you're going now (m/s; reversing counts the same). */
  speed(speed: number): void {
    this.topSpeed = Math.max(this.topSpeed, Math.abs(speed));
  }

  /** The line shown in the drive panel. */
  words(): string {
    const parts: string[] = [];
    if (this.smashed) parts.push(`💥 ${this.smashed} smashed`);
    if (this.bestAir) parts.push(`🛫 best jump ${this.bestAir.toFixed(1)} s`);
    if (this.bestChain > 1) parts.push(`⚡ ${this.bestChain} daring moves in a row`);
    const top = mph(this.topSpeed);
    if (top >= 5) parts.push(`🏁 top speed ${top} mph`);
    return parts.length ? `🌳 Free drive · ${parts.join(' · ')}` : '🌳 Free drive: no clock, no passengers. Cruise around town, smash things and look for golden lentils';
  }
}
