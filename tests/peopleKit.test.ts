import { describe, expect, it } from 'vitest';
import { buildPeople, LIMB, PEOPLE_LOOKS, peopleSpecs, STRIDE } from '../src/peopleKit';

const looks = buildPeople();
const specs = peopleSpecs();

describe('storybook people', () => {
  it('makes the same 36 looks every time', () => {
    expect(looks).toHaveLength(PEOPLE_LOOKS);
    expect(PEOPLE_LOOKS).toBe(36);
    expect(peopleSpecs()).toEqual(specs);
  });

  it('stands each look on the ground, grown-ups about 1.5 to 1.8 m tall and every sixth a child', () => {
    looks.forEach((look, i) => {
      const box = look.boundingBox!;
      expect(box.min.y).toBeCloseTo(0, 2);
      if (i % 6 === 5) expect(box.max.y).toBeLessThan(1.3);
      else {
        expect(box.max.y).toBeGreaterThan(1.5);
        expect(box.max.y).toBeLessThan(1.9);
      }
    });
  });

  it('keeps each look to a small budget of triangles', () => {
    for (const look of looks) expect(look.getAttribute('position').count / 3).toBeLessThan(1200);
  });

  it('gives the crowd plenty of variety', () => {
    const outfits = new Set(specs.map((s) => [s.hairStyle, s.top, s.bottom, s.hat, s.topColour].join()));
    expect(outfits.size).toBe(PEOPLE_LOOKS);
    expect(new Set(specs.map((s) => s.hairStyle)).size).toBe(8);
    expect(new Set(specs.map((s) => s.top)).size).toBe(6);
    expect(new Set(specs.map((s) => s.bottom)).size).toBe(3);
    expect(new Set(specs.map((s) => s.hat)).size).toBe(3);
    expect(new Set(specs.map((s) => s.skin)).size).toBe(6);
    expect(new Set(specs.filter((s) => s.height < 0.8).map((s) => s.skin)).size).toBe(6);
    for (const extra of ['backpack', 'bag', 'scarf', 'glasses', 'beard'] as const) {
      expect(specs.some((s) => s.extras.includes(extra))).toBe(true);
    }
  });

  it('keeps every look in its own colours (none takes the walker colour)', () => {
    for (const look of looks) expect(Array.from(look.getAttribute('paint').array).every((p) => p === 0)).toBe(true);
  });

  it('hangs the legs from the hips and knees and the arms from the shoulders, scaled to the person', () => {
    looks.forEach((look, i) => {
      const height = specs[i].height;
      expect(look.userData.height).toBe(height);
      const limb = look.getAttribute('limb');
      const kinds = new Set<number>();
      for (let v = 0; v < limb.count; v++) {
        const w = limb.getW(v);
        const kind = Math.floor(w + 0.001);
        kinds.add(kind);
        if (kind === LIMB.leftThigh || kind === LIMB.rightThigh) expect(limb.getY(v)).toBeCloseTo(0.66 * height, 4);
        if (kind === LIMB.leftShin || kind === LIMB.rightShin) {
          expect(limb.getY(v)).toBeCloseTo(0.34 * height, 4);
          // The fraction is the knee-to-hip length, so the walk finds the hip above the knee.
          expect(w - kind).toBeCloseTo(0.32 * height, 4);
        }
        if (kind === LIMB.leftArm || kind === LIMB.rightArm) expect(limb.getY(v)).toBeCloseTo(1.17 * height, 4);
        // Left limbs on the left (+x, facing +z), right on the right.
        if (kind > 0) expect(Math.sign(limb.getX(v))).toBe(kind % 2 === 1 ? 1 : -1);
      }
      expect([...kinds].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    });
  });

  it('takes a grown-up stride of about 1.2 m (two steps)', () => {
    expect(STRIDE).toBeCloseTo(1.2);
  });
});
