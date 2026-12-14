import { describe, expect, it } from 'vitest';
import { blinker, CORNER_REACH, pullingAway, roundCorner, slowingFor, turnAngle, turnReach, turnSpeed, type OnTurn } from '../src/corners';

const at = (): OnTurn => ({ x: 0, z: 0, heading: 0 });

// Heading south (+z) from (0, -50) to a corner at (0, 0), then turning onto a street going west (-x) or east (+x).
type Corner = readonly [number, number, number, number, number, number];
const WEST: Corner = [0, -50, 0, 0, -50, 0];
const EAST: Corner = [0, -50, 0, 0, 50, 0];

describe('turnAngle', () => {
  it('is positive turning right and negative turning left, as a driver sees it', () => {
    // Facing south, west is on the right.
    expect(turnAngle(...WEST)).toBeCloseTo(Math.PI / 2);
    expect(turnAngle(...EAST)).toBeCloseTo(-Math.PI / 2);
    expect(turnAngle(0, -50, 0, 0, 0, 50)).toBeCloseTo(0);
  });
});

describe('roundCorner', () => {
  it('starts and ends in the lanes, on the right-hand side, facing along each street', () => {
    const right = 2.2;
    const start = roundCorner(...WEST, right, 0, at());
    // Heading south, the right-hand side is west: x = -2.2, CORNER_REACH before the corner.
    expect(start.x).toBeCloseTo(-right);
    expect(start.z).toBeCloseTo(-CORNER_REACH);
    expect(start.heading).toBeCloseTo(0);
    const end = roundCorner(...WEST, right, 1, at());
    // Heading west, the right-hand side is north: z = -2.2.
    expect(end.x).toBeCloseTo(-CORNER_REACH);
    expect(end.z).toBeCloseTo(-right);
    expect(Math.abs(end.heading)).toBeCloseTo(Math.PI / 2);
  });

  it('moves smoothly, with no jumps, all the way round', () => {
    for (const corner of [WEST, EAST]) {
      let was = roundCorner(...corner, 2.2, 0, at());
      for (let k = 1; k <= 100; k++) {
        const now = roundCorner(...corner, 2.2, k / 100, at());
        expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeLessThan(0.4);
        was = { ...now };
      }
    }
  });

  it('turns right on a tighter curve than it turns left, keeping to its side of the road', () => {
    const rightTurn = roundCorner(...WEST, 2.2, 0.5, at());
    const leftTurn = roundCorner(...EAST, 2.2, 0.5, at());
    expect(Math.hypot(rightTurn.x, rightTurn.z)).toBeGreaterThan(1);
    expect(rightTurn.x).toBeLessThan(0);
    expect(rightTurn.z).toBeLessThan(0);
    // Turning left it crosses the other lane through the middle of the junction, not cutting the corner.
    expect(Math.hypot(leftTurn.x, leftTurn.z)).toBeLessThan(0.5);
  });

  it('spreads a turn over no more than half of either stretch, so the turns at each end never overlap', () => {
    expect(turnReach(0, -6, 0, 0, -50, 0)).toBeCloseTo(3);
    expect(turnReach(0, -50, 0, 0, -4, 0)).toBeCloseTo(2);
    expect(turnReach(...WEST)).toBe(CORNER_REACH);
  });

  it('swings round and back at a dead end, without leaping', () => {
    const back = [0, -50, 0, 0, 0, -50] as const;
    let was = roundCorner(...back, 2.2, 0, at());
    for (let k = 1; k <= 100; k++) {
      const now = roundCorner(...back, 2.2, k / 100, at());
      expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeLessThan(0.4);
      was = { ...now };
    }
    // It ends up in the lane going back, on the other side.
    expect(was.x).toBeCloseTo(2.2);
  });
});

describe('slowing for corners', () => {
  it('takes a square corner slowly and a gentle bend at speed', () => {
    const square = turnSpeed(Math.PI / 2, CORNER_REACH);
    expect(square).toBeGreaterThan(3);
    expect(square).toBeLessThan(6);
    expect(turnSpeed(0.1, CORNER_REACH)).toBeGreaterThan(13);
    expect(turnSpeed(0, CORNER_REACH)).toBe(Infinity);
  });

  it('brakes gently before the turn and pulls away after it', () => {
    expect(slowingFor(0, 4)).toBeCloseTo(4);
    expect(slowingFor(-3, 4)).toBeCloseTo(4);
    expect(slowingFor(30, 4)).toBeGreaterThan(11);
    expect(pullingAway(0, 4)).toBeCloseTo(4);
    expect(pullingAway(40, 4)).toBeGreaterThan(11);
    // It allows more and more speed the further from the turn, smoothly.
    expect(slowingFor(10, 4)).toBeGreaterThan(slowingFor(5, 4));
  });
});

describe('blinker', () => {
  it('blinks the signal on the side it turns to, and none going straight on', () => {
    const lit = (angle: number) => [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].map((t) => blinker(angle, t));
    expect(lit(Math.PI / 2)).toContain(-1);
    expect(lit(Math.PI / 2)).toContain(0);
    expect(lit(Math.PI / 2)).not.toContain(1);
    expect(lit(-Math.PI / 2)).toContain(1);
    expect(lit(0.1).every((side) => side === 0)).toBe(true);
  });
});
