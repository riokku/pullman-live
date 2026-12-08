import { describe, expect, it } from 'vitest';
import { fahrenheit, readObservations, weatherLine, weatherSymbol } from '../src/weather';

const at = (minutesAgo: number) => new Date(Date.parse('2026-12-08T15:00:00Z') - minutesAgo * 60_000).toISOString();
const NOW = new Date('2026-12-08T15:00:00Z');
const obs = (minutesAgo: number, extra: Record<string, unknown>) => ({ properties: { timestamp: at(minutesAgo), ...extra } });

describe('reading weather observations', () => {
  it('reads light snow, with the temperature from an earlier reading when the newest has none', () => {
    const w = readObservations({ features: [
      obs(5, { textDescription: 'Light Snow', temperature: { value: null }, visibility: { value: 4000 },
        presentWeather: [{ intensity: 'light', weather: 'snow' }], cloudLayers: [{ amount: 'BKN' }] }),
      obs(65, { textDescription: 'Cloudy', temperature: { value: -2.2 } }),
    ] }, NOW)!;
    expect(w.precipitation).toBe('snow');
    expect(w.intensity).toBe(0.35);
    expect(w.temperatureC).toBe(-2.2);
    expect(w.cloudCover).toBeGreaterThanOrEqual(0.85);
    expect(w.fog).toBeGreaterThan(0.5);
    expect(weatherLine(w)).toBe('Light Snow · 28°F');
    expect(weatherSymbol(w, false)).toBe('❄');
  });

  it('reads an overcast dry day', () => {
    const w = readObservations({ features: [
      obs(10, { textDescription: 'Cloudy', temperature: { value: 3 }, visibility: { value: 16090 }, presentWeather: [], cloudLayers: [{ amount: 'OVC' }] }),
    ] }, NOW)!;
    expect(w).toMatchObject({ precipitation: null, cloudCover: 1, fog: 0, temperatureC: 3 });
    expect(weatherSymbol(w, true)).toBe('☁');
  });

  it('falls back on the description for rain, and spots fog', () => {
    const rain = readObservations({ features: [obs(10, { textDescription: 'Heavy Rain' })] }, NOW)!;
    expect(rain).toMatchObject({ precipitation: 'rain', intensity: 1 });
    const fog = readObservations({ features: [obs(10, { textDescription: 'Fog', visibility: { value: 400 } })] }, NOW)!;
    expect(fog.fog).toBe(1);
    expect(weatherSymbol(fog, false)).toBe('≋');
  });

  it('ignores readings that are hours old, or missing', () => {
    expect(readObservations({ features: [obs(4 * 60, { textDescription: 'Clear' })] }, NOW)).toBeNull();
    expect(readObservations({}, NOW)).toBeNull();
    expect(readObservations(null, NOW)).toBeNull();
  });

  it('converts to Fahrenheit', () => {
    expect(fahrenheit(0)).toBe(32);
    expect(fahrenheit(-40)).toBe(-40);
  });
});
