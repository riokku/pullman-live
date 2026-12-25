import { describe, expect, it } from 'vitest';
import { FightCamera, REACH, type Sight } from '../src/invasion/fightCamera';

const HERO = { x: 10, y: 1, z: 20 }, OPEN: Sight = () => 1;
const away = (at: { x: number; y: number; z: number }) => Math.hypot(at.x - HERO.x, at.y - HERO.y, at.z - HERO.z);
function camera(): FightCamera { const c = new FightCamera(); c.reset(0, 0.4, 9); return c; }

describe("the fight's camera", () => {
  it('stands behind the hero, looking the way it faces', () => {
    const at = camera().place(HERO, 1, OPEN, Infinity);
    expect(at.x).toBeCloseTo(HERO.x);
    expect(at.z).toBeLessThan(HERO.z - 7);
    expect(at.y).toBeGreaterThan(HERO.y + 3);
    expect(away(at)).toBeCloseTo(9);
  });

  it('turns all the way round, but never under the street or right overhead, nor out of reach', () => {
    const c = camera();
    c.turn(Math.PI, 0);
    expect(c.place(HERO, 1, OPEN, Infinity).z).toBeGreaterThan(HERO.z + 7);
    c.turn(20, -5);
    expect(c.down).toBe(REACH.low);
    c.turn(0, 9);
    expect(c.down).toBe(REACH.high);
    for (let i = 0; i < 40; i++) c.zoom(0.8);
    expect(c.off).toBe(REACH.near);
    for (let i = 0; i < 40; i++) c.zoom(1.3);
    expect(c.off).toBe(REACH.far);
  });

  it('steps through near, middling and far, and round again', () => {
    const c = camera(), steps = Array.from({ length: 4 }, () => { c.step(); return c.off; });
    expect(steps[0]).toBeGreaterThan(9);
    expect(steps[1]).toBeLessThan(steps[2]);
    expect(steps[3]).toBe(steps[0]);
  });

  it('swings behind the hero the short way round', () => {
    const c = camera();
    c.turn(3, 0.3);
    c.behind(-3);
    expect(c.yaw).toBeCloseTo(2 * Math.PI - 3);
    expect(c.down).toBeCloseTo(0.4);
  });

  it('comes in front of a wall behind it, and climbs when there is hardly any room', () => {
    // A wall 60 m high, this far behind the hero.
    const wall = (gap: number): Sight => (from, to) => { const back = from.z - to.z; return back <= gap ? 1 : gap / back; };
    const near = camera().place(HERO, 1, wall(5), Infinity);
    expect(HERO.z - near.z).toBeLessThan(5);
    expect(away(near)).toBeGreaterThan(3);
    const backedUp = camera().place(HERO, 1, wall(1.2), Infinity);
    expect(HERO.z - backedUp.z).toBeLessThan(1.21);
    expect(backedUp.y - HERO.y).toBeGreaterThan(2);
  });
});
