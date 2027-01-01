import type { Walls } from './fight';
import { type Foe, stout } from './foes';

/** The Cook's pot lid, thrown flat. It hops from foe to foe, `hits` at most and each only once, no further than `hop` at a time, then comes home. */
export const LID = { speed: 20, home: 25, reach: 11, hop: 7.5, hits: 6, damage: 1, knock: 6.5, r: 0.4, releases: 0.13, end: 0.38, recharge: 2.6 } as const;
/** It turns for home after this long without touching anyone (seconds), and is back in hand this close (metres). */
const LOST = 0.5, CAUGHT = 0.8;

export type LidEvent = { kind: 'ricochet'; x: number; z: number; count: number } | { kind: 'caught' };

export class Lid {
  state: 'held' | 'out' | 'home' = 'held';
  x = 0;
  z = 0;
  /** How high (metres): it climbs to meet one that floats. */
  y = 0;
  vx = 0;
  vz = 0;
  /** Seconds until it can be thrown again, once it's back. */
  recharging = 0;
  private struck = new Set<number>();
  private target: Foe | null = null;
  private since = 0;

  /** From 0, just thrown, to 1, ready again. */
  get ready(): number { return this.state === 'held' ? 1 - this.recharging / LID.recharge : 0; }

  throw(x: number, z: number, heading: number, target: Foe | null): void {
    Object.assign(this, { state: 'out', x, z, vx: Math.sin(heading) * LID.speed, vz: Math.cos(heading) * LID.speed, y: 0, target, since: 0 });
    this.struck.clear();
  }

  putBack(): void { this.state = 'held'; this.recharging = 0; this.target = null; }

  /** Flies on for a moment. `strike` is called for everyone it meets, with the way it was going. */
  step(dt: number, hero: { x: number; z: number }, foes: readonly Foe[], walls: Walls, strike: (foe: Foe, nx: number, nz: number) => void): LidEvent[] {
    if (this.state === 'held') { this.recharging = Math.max(0, this.recharging - dt); return []; }
    const events: LidEvent[] = [];
    this.since += dt;
    if (this.target && !hittable(this.target)) this.target = this.next(foes);
    if (this.state === 'out' && this.since > LOST) this.turnHome();
    const to = this.state === 'home' ? hero : this.target;
    if (to) {
      const dx = to.x - this.x, dz = to.z - this.z, far = Math.hypot(dx, dz) || 0.001, speed = this.state === 'home' ? LID.home : LID.speed, ease = 1 - Math.exp(-dt * 22);
      this.vx += ((dx / far) * speed - this.vx) * ease;
      this.vz += ((dz / far) * speed - this.vz) * ease;
      if (this.state === 'home' && far < CAUGHT + LID.home * dt) { this.state = 'held'; this.recharging = LID.recharge; return [{ kind: 'caught' }]; }
    }
    this.y += ((this.target && this.state === 'out' ? this.target.y : 0) - this.y) * (1 - Math.exp(-dt * 12));
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const wall = this.state === 'out' ? walls(this.x, this.z, LID.r) : null;
    if (wall) {
      // Off the wall with a clang, and on to whoever's left.
      const into = this.vx * wall.nx + this.vz * wall.nz;
      this.x += wall.dx; this.z += wall.dz;
      if (into < 0) { this.vx -= 2 * into * wall.nx; this.vz -= 2 * into * wall.nz; }
      events.push({ kind: 'ricochet', x: this.x, z: this.z, count: this.struck.size });
      this.target = null;
      this.turnHome();
    }
    for (const foe of foes) {
      if (this.struck.has(foe.id) || !hittable(foe) || Math.hypot(foe.x - this.x, foe.z - this.z) > LID.r + 0.6 + stout(foe.kind) || this.struck.size >= LID.hits) continue;
      this.struck.add(foe.id);
      const speed = Math.hypot(this.vx, this.vz) || 1;
      strike(foe, this.vx / speed, this.vz / speed);
      events.push({ kind: 'ricochet', x: this.x, z: this.z, count: this.struck.size });
      if (this.state === 'home') continue;
      this.since = 0;
      this.target = this.next(foes);
      if (!this.target) this.turnHome();
      break;
    }
    return events;
  }

  private turnHome(): void { this.state = 'home'; }

  /** The nearest one it hasn't hit yet. */
  private next(foes: readonly Foe[]): Foe | null {
    if (this.struck.size >= LID.hits) return null;
    let best: Foe | null = null, least: number = LID.hop;
    for (const foe of foes) {
      const far = Math.hypot(foe.x - this.x, foe.z - this.z);
      if (far < least && hittable(foe) && !this.struck.has(foe.id)) { least = far; best = foe; }
    }
    return best;
  }
}

const hittable = (f: Foe) => f.hearts > 0 && f.act !== 'arrive' && f.act !== 'flung';
