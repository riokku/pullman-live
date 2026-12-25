import { describe, expect, it } from 'vitest';
import { warmRoof } from '../src/warmRoof';

const parts = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const light = (c: string) => { const [r, g, b] = parts(c); return 0.299 * r + 0.587 * g + 0.114 * b; };

describe('warming a measured roof colour', () => {
  it('turns grey a little golden and keeps it as light as it was', () => {
    for (const grey of ['#5a5a5a', '#808488', '#c8c8c8']) {
      const [r, g, b] = parts(warmRoof(grey));
      expect(r).toBeGreaterThan(g);
      expect(g).toBeGreaterThan(b);
      expect(Math.abs(light(warmRoof(grey)) - light(grey))).toBeLessThan(2);
    }
  });

  it('leaves a roof with a strong colour of its own alone', () => {
    for (const own of ['#4c6a40', '#a0503c', '#3c5a8c']) expect(warmRoof(own)).toBe(own);
  });

  it('keeps darker roofs darker than lighter ones, and black and white in range', () => {
    expect(light(warmRoof('#606468'))).toBeLessThan(light(warmRoof('#70747a')));
    for (const end of ['#000000', '#ffffff']) expect(warmRoof(end)).toMatch(/^#[0-9a-f]{6}$/);
  });
});
