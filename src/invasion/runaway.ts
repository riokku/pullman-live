/**
 * Something big that comes right through now and then, bowling over everyone in its way, you
 * included: a hay wagon that's got loose on Monroe Street, and a combine harvester on Harvest Hill.
 * A horn and a mark on the ground say where, in good time to step aside. Only rules, no drawing
 * (that's in runawayPicture.ts).
 */
export type RunawayKind = 'wagon' | 'combine';
/** Half its length and width, how high it is, how fast it goes, how long the warning is, how long between one and the next (seconds, at least and at most), and what it does to an enemy. */
export const RUNAWAYS = {
  wagon: { long: 1.95, wide: 1.05, top: 1.7, speed: 13, warns: 2, least: 13, most: 20, damage: 3, knock: 15 },
  combine: { long: 2.6, wide: 2.4, top: 3, speed: 6.5, warns: 2.6, least: 16, most: 24, damage: 9, knock: 13 },
} as const;
/** How far outside the ends it starts and stops (metres). */
export const RUN_UP = 9;

export class Runaway {
  state: 'waiting' | 'warning' | 'crossing' = 'waiting';
  /** Seconds since the warning began, or since it set off. */
  t = 0;
  /** Seconds until the next warning. */
  next: number;
  x = 0; z = 0; heading = 0;
  /** Where it comes in, and how far it has to go (metres). */
  from = { x: 0, z: 0 };
  length = 0;
  /** How far it's come. */
  gone = 0;
  /** Whoever it's already met this time. */
  readonly met = new Set<unknown>();

  constructor(readonly kind: RunawayKind, private readonly random: () => number) { this.next = this.gap(0.5); }

  get is(): (typeof RUNAWAYS)[RunawayKind] { return RUNAWAYS[this.kind]; }
  private gap(share = 1): number { const { least, most } = this.is; return (least + (most - least) * this.random()) * share; }

  warn(from: { x: number; z: number }, heading: number, length: number): void {
    this.state = 'warning';
    this.t = this.gone = 0;
    this.from = from; this.heading = heading; this.length = length;
    this.x = from.x; this.z = from.z;
    this.met.clear();
  }

  putBack(): void { this.state = 'waiting'; this.t = this.gone = 0; this.next = this.gap(0.7); }

  step(dt: number): void {
    this.t += dt;
    if (this.state === 'warning' && this.t >= this.is.warns) { this.state = 'crossing'; this.t = 0; }
    if (this.state !== 'crossing') return;
    this.gone += this.is.speed * dt;
    this.x = this.from.x + Math.sin(this.heading) * this.gone; this.z = this.from.z + Math.cos(this.heading) * this.gone;
    if (this.gone >= this.length) { this.state = 'waiting'; this.next = this.gap(); }
  }

  /** How far ahead of its middle a spot is, and how far to its side. */
  beside(x: number, z: number): { ahead: number; aside: number } {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), dx = x - this.x, dz = z - this.z;
    return { ahead: dx * s + dz * c, aside: dx * c - dz * s };
  }
  touches(x: number, z: number, r: number): boolean { const { ahead, aside } = this.beside(x, z); return Math.abs(ahead) < this.is.long + r && Math.abs(aside) < this.is.wide + r; }
}
