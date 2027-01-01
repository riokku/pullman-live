/**
 * The Bryan Hall clock, which strikes three now and then while you're fighting on the lawn below
 * it. Each stroke sends a ring of sound rolling out across the grass from the foot of the tower.
 * It bowls over whoever's feet are on the ground, you included: jump it, or be stood on something.
 * Only rules, no drawing (that's in clockPicture.ts).
 */
export const CLOCK = {
  /** Seconds of ticking first, how many strokes, how long between them, and between one lot and the next (at least and at most). */
  warns: 2.6, strokes: 3, every: 1.5, least: 15, most: 22,
  /** How fast a ring goes (m/s), how high it reaches, what it does to an enemy and to Old Palouse, and how far it sends them. */
  speed: 12, high: 0.5, damage: 1, boss: 5, knock: 10,
} as const;

export class Clock {
  state: 'waiting' | 'ticking' | 'striking' = 'waiting';
  /** Seconds since the ticking began, or since the first stroke. */
  t = 0;
  /** Seconds until it next starts ticking. */
  next: number;
  /** How far out from the tower each ring is (metres), oldest first. */
  rings: { r: number; was: number }[] = [];
  private struck = 0;

  /** The foot of the tower, how far off the first of the fight is from there, and the last. */
  constructor(readonly tower: { x: number; z: number }, readonly near: number, readonly far: number, private readonly random: () => number) { this.next = this.gap(0.5); }

  private gap(share = 1): number { return (CLOCK.least + (CLOCK.most - CLOCK.least) * this.random()) * share; }

  tick(): void { this.state = 'ticking'; this.t = 0; this.struck = 0; this.rings = []; }

  putBack(): void { this.state = 'waiting'; this.rings = []; this.next = this.gap(0.7); }

  /** Moves on, and says whether it's just struck. */
  step(dt: number): boolean {
    this.t += dt;
    if (this.state === 'ticking' && this.t >= CLOCK.warns) { this.state = 'striking'; this.t = 0; }
    if (this.state !== 'striking') return false;
    for (const ring of this.rings) { ring.was = ring.r; ring.r += CLOCK.speed * dt; }
    this.rings = this.rings.filter((ring) => ring.was < this.far);
    if (this.struck < CLOCK.strokes && this.t >= this.struck * CLOCK.every) {
      this.struck++;
      this.rings.push({ r: this.near, was: this.near });
      return true;
    }
    if (this.struck === CLOCK.strokes && !this.rings.length) { this.state = 'waiting'; this.next = this.gap(); }
    return false;
  }

  /** Whether a ring has just gone by a spot. */
  passes(x: number, z: number): boolean {
    const d = Math.hypot(x - this.tower.x, z - this.tower.z);
    return this.rings.some(({ r, was }) => was < d && d <= r);
  }
}
