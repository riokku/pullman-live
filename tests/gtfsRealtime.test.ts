import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeVehiclePositions } from '../src/transit/gtfsRealtime';

describe('decodeVehiclePositions', () => {
  // A real response from Pullman Transit's feed (two buses, 7 Dec 2026, 8:37 pm).
  const sample = new Uint8Array(readFileSync(new URL('./vehiclepositions-sample.pb', import.meta.url)));

  it('reads every bus with its trip, position and label', () => {
    const buses = decodeVehiclePositions(sample);
    expect(buses).toHaveLength(2);
    expect(buses[0]).toMatchObject({ vehicleId: '3478', label: '315', tripId: 'APTB-T39', timestamp: 1796704661 });
    expect(buses[0].lat).toBeCloseTo(46.74636, 4);
    expect(buses[0].lon).toBeCloseTo(-117.14542, 4);
    expect(buses[0].bearing).toBeCloseTo(176.73, 1);
    expect(buses[1]).toMatchObject({ vehicleId: '10024', tripId: 'CB-T38' });
  });

  it('returns no buses for an empty feed', () => {
    expect(decodeVehiclePositions(new Uint8Array())).toEqual([]);
  });
});
