import { describe, expect, it } from 'vitest';
import { planGlide, projectOntoShape, type ShapeLine } from '../src/transit/track';

// Out along a street and back on the same street, 5 m to the side: 0→100 m east, then back west.
const outAndBack: ShapeLine = { p: [0, 0, 100, 0, 100, 5, 0, 5], d: [0, 100, 105, 205] };

describe('projectOntoShape', () => {
  it('finds the closest point and how far off the line it is', () => {
    expect(projectOntoShape(outAndBack, 40, -3)).toEqual({ distance: 40, offset: 3 });
  });

  it('prefers the pass just ahead of where the bus was', () => {
    // A point between the two passes: on its own it matches the way out...
    expect(projectOntoShape(outAndBack, 30, 2.4).distance).toBeCloseTo(30);
    // ...but a bus already on the way back stays on the way back.
    expect(projectOntoShape(outAndBack, 30, 2.4, 160).distance).toBeCloseTo(175);
  });

  it('reports buses far from their route (on a detour)', () => {
    expect(projectOntoShape(outAndBack, 50, 200).offset).toBeGreaterThan(150);
  });
});

describe('planGlide', () => {
  it('glides forward at a steady speed', () => {
    expect(planGlide(100, 180, 10)).toEqual({ jump: false, target: 180, speed: 8 });
  });

  it('holds still when a report is slightly behind', () => {
    expect(planGlide(100, 95, 10)).toEqual({ jump: false, target: 100, speed: 0 });
  });

  it('jumps when the bus is far from where it was', () => {
    expect(planGlide(100, 4000, 10).jump).toBe(true);
  });
});
