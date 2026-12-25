import { clamp } from './poses';

/**
 * Where the fight is watched from: behind and above the hero, turned, tilted and brought closer as
 * the player likes. Nothing here draws. `yaw` is the way it looks along the ground, `down` how
 * steeply it looks down (radians), and `off` how far off it is (metres).
 */
export interface Spot { x: number; y: number; z: number }
/** How much of the way from one spot to another nothing's in the way (0 to 1). */
export type Sight = (from: Spot, to: Spot) => number;

export const REACH = { near: 3.6, far: 16, low: 0.07, high: 1.25 } as const;
/** The three distances one button steps through on a controller. */
const STEPS = [5, 9, 14] as const;
/** Backed up against a wall, it climbs until it has at least this much room (metres). */
const ROOM = 3.2;
/** It stops this far out from a wall, clear of the awnings, and never comes closer to the hero than this. */
const SHORT = 1.3, CLOSEST = 2.4;

export class FightCamera {
  yaw = 0; down = 0; off = 0;
  /** Where it really is, easing after what's asked for. */
  private shown = { yaw: 0, down: 0, off: 0 };
  private home = { yaw: 0, down: 0, off: 0 };

  /** Goes straight to a view, and comes back to its tilt and distance for `behind`. */
  reset(yaw: number, down: number, off: number): void {
    this.home = { yaw, down, off };
    this.shown = { yaw, down, off };
    Object.assign(this, this.home);
  }

  turn(round: number, down: number): void {
    this.yaw += round;
    this.down = clamp(this.down + down, REACH.low, REACH.high);
  }

  /** Further off for more than 1, closer for less. */
  zoom(times: number): void { this.off = clamp(this.off * times, REACH.near, REACH.far); }

  step(): void { this.off = STEPS.find((s) => s > this.off + 0.5) ?? STEPS[0]; }

  /** Round behind the hero, the short way. */
  behind(heading: number): void {
    this.yaw += Math.atan2(Math.sin(heading - this.yaw), Math.cos(heading - this.yaw));
    this.down = this.home.down;
  }

  /** The way it's looking now, for turning the player's pushes into directions on the street. */
  get facing(): number { return this.shown.yaw; }

  /** Moves on by `dt` seconds and gives its place, looking at `look`; `times` stands it further off for a crowd. */
  place(look: Spot, times: number, sight: Sight, dt: number): Spot {
    const s = this.shown, quick = 1 - Math.exp(-dt * 20), wanted = this.off * times;
    s.yaw += (this.yaw - s.yaw) * quick;
    let down = this.down, room = 0;
    for (; ; down += 0.1) {
      room = this.roomFor(look, down, wanted, sight);
      if (room >= Math.min(wanted, ROOM) || down >= REACH.high) break;
    }
    s.down += (down - s.down) * (down > this.down + 0.01 ? 1 - Math.exp(-dt * 9) : quick);
    // In at once when a wall's in the way, out again gently.
    const most = Math.max(CLOSEST, this.roomFor(look, s.down, wanted, sight));
    s.off = Math.min(most, s.off + (wanted - s.off) * (1 - Math.exp(-dt * 7)));
    return this.at(look, s.down, s.off);
  }

  private roomFor(look: Spot, down: number, off: number, sight: Sight): number {
    const spare = SHORT / Math.cos(down), clear = sight(look, this.at(look, down, off + spare));
    return clear >= 1 ? off : Math.max(0, clear * (off + spare) - spare);
  }

  private at(look: Spot, down: number, off: number): Spot {
    const flat = Math.cos(down) * off;
    return { x: look.x - Math.sin(this.shown.yaw) * flat, y: look.y + Math.sin(down) * off, z: look.z - Math.cos(this.shown.yaw) * flat };
  }
}
