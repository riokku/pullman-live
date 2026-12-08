import { describe, expect, it } from 'vitest';
import { sunDirection, sunPosition } from '../src/sun';

describe('sunPosition', () => {
  it('is high in the south at midsummer midday', () => {
    // 21 June 2026, 12:48 pm PDT (solar noon in Pullman).
    const { altitude, azimuth } = sunPosition(new Date('2026-06-21T19:48:00Z'));
    expect(altitude).toBeGreaterThan(65.5);
    expect(altitude).toBeLessThan(67.5);
    expect(Math.abs(azimuth - 180)).toBeLessThan(3);
  });

  it('is low in the south at midwinter midday', () => {
    const { altitude } = sunPosition(new Date('2026-12-21T19:44:00Z'));
    expect(altitude).toBeGreaterThan(19);
    expect(altitude).toBeLessThan(21);
  });

  it('rises in the east and sets in the west', () => {
    // 8 Dec 2026: sunrise about 7:25 am, sunset about 3:58 pm PST.
    expect(sunPosition(new Date('2026-12-08T15:15:00Z')).altitude).toBeLessThan(0);
    const morning = sunPosition(new Date('2026-12-08T15:45:00Z'));
    expect(morning.altitude).toBeGreaterThan(0);
    expect(morning.azimuth).toBeGreaterThan(100);
    expect(morning.azimuth).toBeLessThan(140);
    expect(sunPosition(new Date('2026-12-08T23:45:00Z')).altitude).toBeGreaterThan(0);
    expect(sunPosition(new Date('2026-12-09T00:15:00Z')).altitude).toBeLessThan(0);
  });

  it('points the light the right way on the map', () => {
    const east = sunDirection(0, 90);
    expect(east.x).toBeCloseTo(1);
    const south = sunDirection(0, 180);
    expect(south.z).toBeCloseTo(1);
  });
});
