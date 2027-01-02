/**
 * The great vat of lentil chili in the middle of the lawn at Reaney Park. Anyone sent into it is in
 * the soup for good. Now and then it boils over: it rumbles while marks show where the dollops will
 * come down, then throws them one after another, and each leaves a slippery puddle for a while.
 * Only rules, no drawing (that's in vatPicture.ts).
 */
export const VAT = {
  /** How big round it is and how high (metres). */
  r: 1.5, high: 1.25,
  /** Whoever's sent in splashes everyone this near off their feet. */
  slop: 3.4,
  /** Seconds of rumbling first, how many dollops, how long between them, how long each is in the air, and between one lot and the next (at least and at most). */
  warns: 2, dollops: 6, every: 0.22, flies: 0.95, least: 13, most: 19,
  /** How wide a dollop comes down, what it does to an enemy and to Old Palouse, and how long its puddle stays. */
  wide: 1.6, damage: 1, boss: 4, lasts: 4,
} as const;

/** One on its way, or down already. */
export interface Dollop { x: number; z: number; /** When it leaves the vat, in seconds since the rumbling began. */ leaves: number; landed: boolean }

export class Vat {
  state: 'waiting' | 'rumbling' | 'boiling' = 'waiting';
  /** Seconds since the rumbling began. */
  t = 0;
  /** Seconds until it next starts. */
  next: number;
  dollops: Dollop[] = [];

  constructor(readonly x: number, readonly z: number, private readonly random: () => number) { this.next = this.gap(0.5); }

  private gap(share = 1): number { return (VAT.least + (VAT.most - VAT.least) * this.random()) * share; }

  /** Starts rumbling, with a mark at each of these spots. */
  rumble(spots: readonly { x: number; z: number }[]): void {
    this.state = 'rumbling'; this.t = 0;
    this.dollops = spots.map(({ x, z }, i) => ({ x, z, leaves: VAT.warns + i * VAT.every, landed: false }));
  }

  putBack(): void { this.state = 'waiting'; this.dollops = []; this.next = this.gap(0.7); }

  /** Moves on, and returns those that have just come down. */
  step(dt: number): Dollop[] {
    this.t += dt;
    if (this.state === 'rumbling' && this.t >= VAT.warns) this.state = 'boiling';
    const down = this.dollops.filter((d) => !d.landed && this.flown(d) >= 1);
    for (const d of down) d.landed = true;
    if (this.dollops.every((d) => (this.puddle(d) ?? 0) > VAT.lasts)) { this.state = 'waiting'; this.dollops = []; this.next = this.gap(); }
    return down;
  }

  /** How far through the air it is: below 0 if it hasn't left, 1 or more once it's down. */
  flown(d: Dollop): number { return (this.t - d.leaves) / VAT.flies; }

  /** How long its puddle has been there, if it has one. */
  puddle(d: Dollop): number | null { return d.landed ? this.t - d.leaves - VAT.flies : null; }

  /** Whether a spot's in a puddle. */
  wet(x: number, z: number): boolean { return this.dollops.some((d) => { const t = this.puddle(d); return t !== null && t < VAT.lasts && Math.hypot(x - d.x, z - d.z) < VAT.wide; }); }

  /** Keeps a circle out of it: null if they don't touch. */
  push(x: number, z: number, r: number): { dx: number; dz: number; nx: number; nz: number; on: 'vat' } | null {
    const dx = x - this.x, dz = z - this.z, far = Math.hypot(dx, dz), deep = r + VAT.r - far;
    if (deep <= 0) return null;
    const nx = far ? dx / far : 1, nz = far ? dz / far : 0;
    return { dx: nx * deep, dz: nz * deep, nx, nz, on: 'vat' };
  }
}
