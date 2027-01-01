/**
 * A giant cheese wheel, stood on its edge. Bonk it, or knock someone into it, and off it rolls,
 * bowling over everyone in its way: faster downhill, and back again if it's sent up. It never hurts you.
 */
export const WHEEL = { r: 0.72, push: 10, heavy: 13.5, fastest: 18, damage: 2, knock: 13, /** How hard a slope pulls it (m/s² for each metre down per metre along). */ pull: 20, drag: 0.22, stops: 1.1, longest: 6, again: 7 } as const;

export class Wheel {
  state: 'waiting' | 'rolling' | 'gone' = 'waiting';
  x: number; z: number;
  vx = 0; vz = 0;
  /** Seconds since it set off, or since it broke up. */
  t = 0;
  /** How far it's rolled (metres), and the way it faces, for turning it. */
  rolled = 0;
  heading: number;
  /** Whoever it's already bowled over. */
  readonly met = new Set<number>();

  constructor(readonly home: { x: number; z: number }, readonly faces: number) { this.x = home.x; this.z = home.z; this.heading = faces; }

  send(nx: number, nz: number, speed: number): void {
    this.state = 'rolling';
    this.t = 0;
    this.met.clear();
    this.vx = nx * speed; this.vz = nz * speed;
    this.heading = Math.atan2(nx, nz);
  }

  break(): void { this.state = 'gone'; this.t = 0; this.vx = this.vz = 0; }
  putBack(): void { this.state = 'waiting'; this.t = this.vx = this.vz = this.rolled = 0; this.x = this.home.x; this.z = this.home.z; this.heading = this.faces; }

  /** Rolls on, `downX`, `downZ` being the way down and how steep. Returns false once it's run out of puff. */
  roll(dt: number, downX: number, downZ: number): boolean {
    const drag = Math.exp(-dt * WHEEL.drag), was = Math.hypot(this.vx, this.vz);
    this.t += dt;
    this.vx = (this.vx + downX * WHEEL.pull * dt) * drag; this.vz = (this.vz + downZ * WHEEL.pull * dt) * drag;
    const speed = Math.hypot(this.vx, this.vz);
    if (speed > WHEEL.fastest) { this.vx *= WHEEL.fastest / speed; this.vz *= WHEEL.fastest / speed; }
    // On its way back down, it can catch the same ones again.
    if (was >= WHEEL.stops * 1.5 && speed < WHEEL.stops * 1.5) this.met.clear();
    if (speed > 0.6) this.heading = Math.atan2(this.vx, this.vz);
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.rolled += speed * dt;
    return this.t < WHEEL.longest && (speed > WHEEL.stops || Math.hypot(downX, downZ) > 0.06);
  }
}
