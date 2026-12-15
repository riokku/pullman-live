import { describe, expect, it } from 'vitest';
import { canBeBumped, dodged, dodgePose, GENTLE, sizeUp, TIME_TO_JUMP, WATCH_AHEAD, type Dodge, type Pose } from '../src/drive/dodge';

const pose = (): Pose => ({ ox: 0, oz: 0, up: 0, tip: 0, flip: 0, face: null, stamp: 0 });
/** A car at the origin heading south (+z) at `speed` m/s. */
const car = (speed: number) => ({ x: 0, z: 0, heading: 0, speed });

/** Runs a dodge through to the end, `dt` at a time, collecting its poses. */
function playOut(d: Dodge, dt = 1 / 30): Pose[] {
  const poses: Pose[] = [];
  while (!dodged(d)) {
    poses.push({ ...dodgePose(d, pose()) });
    d.age += dt;
  }
  poses.push({ ...dodgePose(d, pose()) });
  return poses;
}

describe('sizeUp', () => {
  it('ignores a car that is not coming at them', () => {
    expect(sizeUp(0, -5, car(10), 0.3)).toBeNull(); // behind it
    expect(sizeUp(4, 6, car(10), 0.3)).toBeNull(); // off to the side
    expect(sizeUp(0, WATCH_AHEAD + 2, car(10), 0.3)).toBeNull(); // too far ahead to notice yet
    expect(sizeUp(0, 6, car(1.5), 0.3)).toBeNull(); // creeping along, not near enough to nudge them
  });

  it('jumps clear, out to the side they are already on, when there is time', () => {
    const left = sizeUp(0.5, 9, car(10), 0.3)!;
    expect(left.kind).toBe('leap');
    // Heading south, the car's left is east (+x).
    expect(left.dx).toBeCloseTo(1);
    expect(left.dz).toBeCloseTo(0);
    const right = sizeUp(-0.5, 9, car(10), 0.3)!;
    expect(right.dx).toBeCloseTo(-1);
    // Right in the middle, luck picks the side.
    expect(sizeUp(0, 9, car(10), 0.2)!.dx).toBeCloseTo(1);
    expect(sizeUp(0, 9, car(10), 0.8)!.dx).toBeCloseTo(-1);
  });

  it('jumps far enough to be clear of the car', () => {
    for (const side of [0, 0.5, 1.2]) {
      const d = sizeUp(side, 9, car(10), 0.3)!;
      expect(Math.abs(side + d.dx * d.far)).toBeGreaterThan(1.7);
    }
  });

  it('cannot jump clear of a car coming too fast, and is bumped when it reaches them', () => {
    // At 25 m/s, 9 m away is well under TIME_TO_JUMP away.
    expect((9 - 2) / 25).toBeLessThan(TIME_TO_JUMP);
    expect(sizeUp(0.3, 9, car(25), 0.3)).toBeNull();
    const bump = sizeUp(0.3, 2, car(25), 0.3)!;
    expect(bump.kind).toBe('bump');
    // Thrown on along the way the car's going, and a little to the side.
    expect(bump.dz).toBeGreaterThan(0.8);
    expect(bump.far).toBeGreaterThan(3);
    // They face the car.
    expect(Math.cos(bump.face)).toBeLessThan(-0.8);
  });

  it('never bumps anyone at a crawl: they just step out of the way', () => {
    const d = sizeUp(0.3, 2, car(GENTLE - 1), 0.3)!;
    expect(d.kind).toBe('leap');
  });

  it('watches for a car reversing at them too', () => {
    const d = sizeUp(0.3, -8, car(-10), 0.3);
    expect(d?.kind).toBe('leap');
  });
});

describe('dodgePose', () => {
  it('hops out, stamps, then walks back to the path, smoothly and without leaving the ground for long', () => {
    const poses = playOut(sizeUp(0.4, 9, car(10), 0.3)!);
    expect(poses.some((p) => p.up > 0.3)).toBe(true);
    expect(poses.some((p) => p.stamp > 0)).toBe(true);
    expect(poses.every((p) => p.tip === 0)).toBe(true);
    for (let k = 1; k < poses.length; k++) {
      expect(Math.hypot(poses[k].ox - poses[k - 1].ox, poses[k].oz - poses[k - 1].oz)).toBeLessThan(0.35);
    }
    const end = poses[poses.length - 1];
    expect(Math.hypot(end.ox, end.oz)).toBeCloseTo(0);
  });

  it('after a bump, tips over flat, lies a moment, gets up, stamps and walks back', () => {
    const poses = playOut(sizeUp(0.3, 2, car(20), 0.3)!);
    const flat = poses.filter((p) => p.tip > 1.5);
    expect(flat.length).toBeGreaterThan(20); // lying there for most of a second
    expect(poses.some((p) => p.stamp > 0 && p.tip === 0)).toBe(true);
    for (let k = 1; k < poses.length; k++) {
      expect(Math.abs(poses[k].tip - poses[k - 1].tip)).toBeLessThan(0.3);
    }
    const end = poses[poses.length - 1];
    expect(end.tip).toBe(0);
    expect(Math.hypot(end.ox, end.oz)).toBeCloseTo(0);
  });

  it('throws them higher and further the faster the car is going, a big cartoon bump', () => {
    const slow = sizeUp(0.3, 2, car(8), 0.3)!, fast = sizeUp(0.3, 2, car(25), 0.3)!;
    expect(fast.far).toBeGreaterThan(slow.far);
    expect(fast.high!).toBeGreaterThan(slow.high!);
    const highest = (d: Dodge) => Math.max(...playOut(d).map((p) => p.up));
    expect(highest(fast)).toBeGreaterThan(3);
    expect(highest(slow)).toBeGreaterThan(1.5);
    expect(fast.far).toBeGreaterThan(10);
    expect(fast.far).toBeLessThanOrEqual(14);
  });

  it('turns a full backflip in the air, smoothly, and lands without one', () => {
    const poses = playOut(sizeUp(0.3, 2, car(20), 0.3)!);
    expect(Math.max(...poses.map((p) => p.flip))).toBeGreaterThan(6);
    for (let k = 1; k < poses.length; k++) {
      // Compared as angles: a whole turn more or less looks the same.
      const step = poses[k].tip + poses[k].flip - poses[k - 1].tip - poses[k - 1].flip;
      expect(Math.abs(Math.atan2(Math.sin(step), Math.cos(step)))).toBeLessThan(0.45);
    }
    // Once on the ground, no more flipping (a whole turn looks the same as none).
    expect(poses.filter((p) => p.up === 0).every((p) => p.flip === 0)).toBe(true);
  });

  it('bounces as they land, then gets up dizzy before stamping', () => {
    const poses = playOut(sizeUp(0.3, 2, car(20), 0.3)!);
    const lying = poses.filter((p) => p.tip > 1.5);
    expect(lying.some((p) => p.up > 0.2)).toBe(true);
    const upright = poses.filter((p) => p.tip === 0 && p.stamp === 0 && p.face !== null);
    const faces = upright.map((p) => p.face!);
    expect(Math.max(...faces) - Math.min(...faces)).toBeGreaterThan(0.5);
  });

  it('starts a bump from wherever they had got to', () => {
    const d = { ...sizeUp(0.3, 2, car(20), 0.3)!, bx: 2, bz: 0 };
    const start = dodgePose(d, pose());
    expect(start.ox).toBeCloseTo(2);
    expect(start.oz).toBeCloseTo(0);
  });

  it('can be bumped again only once they have landed', () => {
    const leap = sizeUp(0.4, 9, car(10), 0.3)!;
    expect(canBeBumped(leap)).toBe(false);
    leap.age = 1;
    expect(canBeBumped(leap)).toBe(true);
  });
});
