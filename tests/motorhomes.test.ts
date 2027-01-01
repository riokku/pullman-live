import { describe, expect, it } from 'vitest';
import { STADIUM, tailgateSpots } from '../src/gameDay';
import { CLEAR_OF_CANOPIES, clearOfMotorhomes, MOTORHOME, motorhomeSpots, MOTORHOMES_APART, SET_IN, UNDER_THE_AWNING } from '../src/motorhomes';

const WIDE = 2.7;
const row = (n: number) => Array.from({ length: n }, (_, i) => ({ x: STADIUM.x + i * WIDE, z: STADIUM.z + 150, inX: 0, inZ: 1, length: 5 }));
const inSpace = (i: number) => ({ x: STADIUM.x + i * WIDE, z: STADIUM.z + 150.2 });

describe('where motorhomes park', () => {
  it('needs three empty spaces side by side', () => {
    expect(motorhomeSpots(row(2), [], 5)).toEqual([]);
    expect(motorhomeSpots(row(3), [], 5).map((s) => s.x)).toEqual([STADIUM.x + WIDE]);
    expect(motorhomeSpots(row(3), [inSpace(2)], 5)).toEqual([]);
    // Across an aisle isn't side by side.
    const facing = row(3).map((s, i) => (i === 2 ? { ...s, inZ: -1 } : s));
    expect(motorhomeSpots(facing, [], 5)).toEqual([]);
  });

  it('never covers a parked car, and keeps them apart', () => {
    const cars = [5, 6, 13, 30, 31].map(inSpace), homes = motorhomeSpots(row(60), cars, 9);
    expect(homes.length).toBeGreaterThan(3);
    homes.forEach((h, i) => {
      for (const car of cars) expect(Math.abs(car.x - h.x)).toBeGreaterThan(MOTORHOME.long / 2 + 0.9);
      homes.slice(i + 1).forEach((o) => expect(Math.abs(o.x - h.x)).toBeGreaterThanOrEqual(MOTORHOMES_APART));
    });
  });

  it('leaves room between them and the canopies', () => {
    const homes = motorhomeSpots(row(60), [], 4), canopies = tailgateSpots(row(60).filter((s) => clearOfMotorhomes(s, homes)), [], 20);
    expect(canopies.length).toBeGreaterThan(3);
    for (const c of canopies) for (const h of homes) expect(Math.hypot(c.x - h.x, c.z - h.z)).toBeGreaterThan(CLEAR_OF_CANOPIES);
  });
});

describe('who’s under the awning', () => {
  it('stands clear of the motorhome and each other, under the awning', () => {
    const wall = SET_IN - MOTORHOME.wide / 2;
    UNDER_THE_AWNING.forEach((a, i) => {
      expect(a.z).toBeLessThan(wall - 0.5);
      expect(a.z).toBeGreaterThan(wall - MOTORHOME.awning);
      UNDER_THE_AWNING.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.7));
    });
  });
});
