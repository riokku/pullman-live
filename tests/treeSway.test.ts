import { describe, expect, it } from 'vitest';
import { readObservations } from '../src/weather';
import { swayStrength, windToward } from '../src/treeSway';

const NOW = new Date('2026-12-08T15:00:00Z');
const obs = (minutesAgo: number, extra: Record<string, unknown>) => ({
  properties: { timestamp: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(), ...extra },
});

describe('Pullman wind for the trees', () => {
  it('reads the wind speed and direction, with the speed from an earlier reading when the newest has none', () => {
    const w = readObservations({ features: [
      obs(5, { textDescription: 'Clear', windSpeed: { value: null }, windDirection: { value: 240 } }),
      obs(65, { textDescription: 'Clear', windSpeed: { value: 27.7 }, windDirection: { value: 230 } }),
    ] }, NOW)!;
    expect(w.windKmh).toBeCloseTo(27.7);
    expect(w.windFromDeg).toBe(240);
  });

  it('reads calm as no wind and no direction', () => {
    const w = readObservations({ features: [obs(5, { textDescription: 'Clear', windSpeed: { value: 0 }, windDirection: { value: 0 } })] }, NOW)!;
    expect(w).toMatchObject({ windKmh: 0, windFromDeg: null });
    const missing = readObservations({ features: [obs(5, { textDescription: 'Clear' })] }, NOW)!;
    expect(missing).toMatchObject({ windKmh: 0, windFromDeg: null });
  });

  it('blows the trees the way the wind goes', () => {
    // From the north: towards the south, which is +z on the map.
    const [nx, nz] = windToward(0);
    expect(nx).toBeCloseTo(0);
    expect(nz).toBeCloseTo(1);
    // From the west: towards the east, +x.
    const [wx, wz] = windToward(270);
    expect(wx).toBeCloseTo(1);
    expect(wz).toBeCloseTo(0);
    // Unknown: Pullman's usual south-westerly, blowing north-east.
    const [ux, uz] = windToward(null);
    expect(ux).toBeGreaterThan(0);
    expect(uz).toBeLessThan(0);
  });

  it('sways more in stronger wind, with a faint breeze when calm and a limit in a gale', () => {
    expect(swayStrength(0)).toBeGreaterThan(0);
    expect(swayStrength(20)).toBeGreaterThan(swayStrength(8));
    expect(swayStrength(200)).toBe(swayStrength(80));
  });
});
