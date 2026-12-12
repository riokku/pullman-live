import { describe, expect, it } from 'vitest';
import { ATLAS_MAX_HEIGHT, ATLAS_WIDTH, atlasUv, stackBands } from '../src/paintedAtlas';

describe('the painted atlas', () => {
  it('stacks pictures one under the other, each as wide as the atlas', () => {
    const { height, bands } = stackBands([{ width: 1024, height: 1024 }, { width: 512, height: 256 }]);
    expect(height).toBe(1024 + 512);
    expect(bands[0]).toEqual({ top: 0, height: 1024 / 1536 });
    expect(bands[1]).toEqual({ top: 1024 / 1536, height: 512 / 1536 });
  });

  it('shrinks every band to fit when the pictures would be too tall for a phone', () => {
    const { height, bands } = stackBands(new Array(6).fill({ width: ATLAS_WIDTH, height: ATLAS_WIDTH }));
    expect(height).toBeLessThanOrEqual(ATLAS_MAX_HEIGHT);
    expect(bands.every((b) => b.height > 0)).toBe(true);
    expect(bands[5].top + bands[5].height).toBeCloseTo(1);
  });

  it("moves a model's own picture position into its band", () => {
    const band = { top: 0.25, height: 0.5 };
    expect(atlasUv(0.3, 0, band)).toEqual([0.3, 0.25]);
    expect(atlasUv(0.3, 1, band)).toEqual([0.3, 0.75]);
  });
});
