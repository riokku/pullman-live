import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOUD_GLSL, cloudDrift, cloudLook, newCloudLook, paintClouds, PaintedClouds, PICTURE, type SkyNow } from '../src/paintedClouds';

const BLUE = new THREE.Color('#9ccbea');
const look = (now: Partial<SkyNow>) => cloudLook({ altitude: 45, cloudiness: 0, haze: 0, sky: BLUE, ...now }, newCloudLook());
const brightness = (c: THREE.Color) => c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
const picture = paintClouds();

/** The share of the picture that is cloud at a threshold. */
function covered(threshold: number): number {
  let count = 0;
  for (let i = 0; i < picture.length; i += 4) if ((picture[i] / 255) * 2 - 1 > threshold) count++;
  return count / (picture.length / 4);
}

describe('painted clouds', () => {
  it('shows a few clouds when clear, more when partly cloudy and most when overcast', () => {
    const [clear, partly, mostly, overcast] = [0, 0.45, 0.75, 1].map((cloudiness) => covered(look({ cloudiness }).threshold));
    expect(clear).toBeGreaterThan(0.01);
    expect(clear).toBeLessThan(0.2);
    expect(partly).toBeGreaterThan(clear * 1.5);
    expect(mostly).toBeGreaterThan(partly);
    expect(overcast).toBeGreaterThan(0.5);
  });

  it('melts into the grey when overcast and disappears in thick fog', () => {
    const contrast = (l: ReturnType<typeof look>) => brightness(l.light) - brightness(l.shade);
    expect(contrast(look({ cloudiness: 1 }))).toBeLessThan(contrast(look({})) * 0.6);
    expect(look({ cloudiness: 1 }).opacity).toBeLessThan(look({}).opacity);
    expect(look({ haze: 0.85 }).opacity).toBe(0);
  });

  it('is cream over cool lilac by day and pink at dusk', () => {
    const day = look({}), dusk = look({ altitude: -2 });
    expect(day.light.r).toBeGreaterThan(day.light.b);
    expect(day.shade.b).toBeGreaterThan(day.shade.r);
    expect(dusk.light.r).toBeGreaterThan(dusk.light.g * 1.5);
  });

  it('stays dim at night, with no glow from the sun', () => {
    const night = look({ altitude: -30, sky: new THREE.Color('#0c1530') });
    expect(brightness(night.light)).toBeLessThan(0.05);
    expect(night.light.b).toBeGreaterThan(night.light.r);
    expect(night.sunGlow).toBe(0);
  });

  it('paints the same clouds for everyone', () => {
    expect(Buffer.compare(paintClouds(), picture)).toBe(0);
  });

  it('never cuts a cloud off at the top or bottom of the picture', () => {
    const { width, height } = PICTURE;
    for (const row of [0, height - 1]) {
      for (let x = 0; x < width; x++) expect(picture[(row * width + x) * 4]).toBe(0);
    }
  });

  it('joins up where the picture wraps round', () => {
    const { width, height } = PICTURE;
    let biggest = 0;
    for (let y = 0; y < height; y++) biggest = Math.max(biggest, Math.abs(picture[y * width * 4] - picture[(y * width + width - 1) * 4]));
    expect(biggest).toBeLessThan(40);
  });

  it('has no hard creases or straight-edged gaps: depth and light change gradually from spot to spot', () => {
    const { width, height } = PICTURE;
    const shows = (look({ cloudiness: 1 }).threshold * 0.5 + 0.5) * 255;
    let steepest = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 1; x < width; x++) {
        const i = (y * width + x) * 4;
        // Spots too far outside every cloud to show, even when overcast, don't matter.
        if (Math.min(picture[i], picture[i - 4]) < shows) continue;
        steepest = Math.max(steepest, Math.abs(picture[i] - picture[i - 4]), Math.abs(picture[i + 1] - picture[i - 3]));
      }
    }
    expect(steepest).toBeLessThan(32);
  });

  it('drifts very slowly, the small far clouds slowest', () => {
    const now = 1_800_000_000;
    const degrees = (layer: 'near' | 'far', repeats: number) => ((cloudDrift(now + 60, layer) - cloudDrift(now, layer) + 1) % 1) * (360 / repeats);
    expect(degrees('near', 2)).toBeLessThan(6);
    expect(degrees('far', 5)).toBeGreaterThan(0);
    expect(degrees('far', 5)).toBeLessThan(degrees('near', 2));
  });

  it('gives the sky shader every uniform it asks for', () => {
    const asked = [...CLOUD_GLSL.matchAll(/uniform \w+ (\w+);/g)].map((m) => m[1]).sort();
    expect(Object.keys(new PaintedClouds().uniforms).sort()).toEqual(asked);
  });
});
