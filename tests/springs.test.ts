import { describe, expect, it } from 'vitest';
import { AT_REST, BOB, curbCrossings, JELLY, kick, limit, MOST_SQUASH, ROCK, squashFromKnock, squashScale, stepSpring, type Spring } from '../src/drive/springs';

/** Runs a spring for `seconds`, in 60 frames a second, returning every frame's position. */
function run(spring: Spring, target: number, seconds: number, swing = BOB): number[] {
  const out: number[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    spring = stepSpring(spring, target, swing, 1 / 60);
    out.push(spring.pos);
  }
  return out;
}

describe('car body springs', () => {
  it('settles where it is pulled to', () => {
    for (const swing of [BOB, ROCK, JELLY]) {
      const path = run(AT_REST, 0.1, 4, swing);
      expect(path[path.length - 1]).toBeCloseTo(0.1, 3);
    }
  });

  it('swings past and back before settling: the wobble', () => {
    const path = run(kick(AT_REST, -1), 0, 3);
    expect(Math.min(...path)).toBeLessThan(0);
    expect(Math.max(...path)).toBeGreaterThan(0);
    expect(Math.abs(path[path.length - 1])).toBeLessThan(0.005);
  });

  it('stays steady through a slow frame', () => {
    const after = stepSpring(kick(AT_REST, 2), 0, JELLY, 0.5);
    expect(Number.isFinite(after.pos)).toBe(true);
    expect(Math.abs(after.pos)).toBeLessThan(0.2);
  });

  it('does nothing in a frame of no time', () => {
    const spring = { pos: 0.1, vel: 0.3 };
    expect(stepSpring(spring, 0, BOB, 0)).toBe(spring);
  });

  it('stops at its end', () => {
    expect(limit({ pos: 0.5, vel: 3 }, 0.2)).toEqual({ pos: 0.2, vel: 0 });
    expect(limit({ pos: -0.5, vel: -3 }, 0.2)).toEqual({ pos: -0.2, vel: 0 });
    const inside = { pos: 0.1, vel: 1 };
    expect(limit(inside, 0.2)).toBe(inside);
  });
});

describe('cartoon squash', () => {
  it('flattens one way and bulges out the other two', () => {
    const s = squashScale({ side: 0, tall: 0.2, long: 0 });
    expect(s.y).toBeCloseTo(0.8);
    expect(s.x).toBeCloseTo(1.1);
    expect(s.z).toBeCloseTo(1.1);
  });

  it('is as built with no squash', () => {
    expect(squashScale({ side: 0, tall: 0, long: 0 })).toEqual({ x: 1, y: 1, z: 1 });
  });

  it('never squashes past its limit', () => {
    expect(squashScale({ side: 0, tall: 0, long: 5 }).z).toBeCloseTo(1 - MOST_SQUASH);
  });

  it('squashes nose to tail for a hit on the nose, side to side for a hit on the side', () => {
    // The car faces +z (heading 0).
    const nose = squashFromKnock(0, -1, 0, 0.5);
    expect(nose.long).toBeCloseTo(0.5);
    expect(nose.side).toBeCloseTo(0);
    const side = squashFromKnock(1, 0, 0, 0.5);
    expect(side.side).toBeCloseTo(0.5);
    expect(side.long).toBeCloseTo(0);
    // Facing east (+x), a knock from the east is on the nose.
    const east = squashFromKnock(-1, 0, Math.PI / 2, 0.4);
    expect(east.long).toBeCloseTo(0.4);
  });
});

describe('curb hops', () => {
  it('hops each end of the car as its wheels cross the road edge', () => {
    expect(curbCrossings({ front: true, back: true }, { front: false, back: true })).toEqual({ front: true, back: false });
    expect(curbCrossings({ front: false, back: true }, { front: false, back: false })).toEqual({ front: false, back: true });
    expect(curbCrossings({ front: true, back: true }, { front: true, back: true })).toEqual({ front: false, back: false });
  });
});
