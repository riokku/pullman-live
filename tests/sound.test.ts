import { describe, expect, it } from 'vitest';
import { carOf, CARS, type CarKind } from '../src/drive/cars';
import { engineNote, ENGINES, planeNote, windLoudness } from '../src/drive/sound';

describe('drive engine sound', () => {
  it('hums quietly at a standstill and gets louder and higher as you speed up', () => {
    const idle = engineNote(0, 0);
    const cruising = engineNote(12, 0);
    const flatOut = engineNote(24.5, 1);
    expect(idle.volume).toBeGreaterThan(0);
    expect(cruising.pitch).toBeGreaterThan(idle.pitch);
    expect(flatOut.pitch).toBeGreaterThan(cruising.pitch);
    expect(flatOut.volume).toBeGreaterThan(cruising.volume);
    expect(flatOut.volume).toBeLessThanOrEqual(1);
  });

  it('revs a little with the pedal down, and sounds the same going backwards', () => {
    expect(engineNote(5, 1).pitch).toBeGreaterThan(engineNote(5, 0).pitch);
    expect(engineNote(-5, 0)).toEqual(engineNote(5, 0));
  });

  it('stays in a gentle range at any speed', () => {
    for (let speed = 0; speed <= 40; speed += 0.5) {
      const { pitch, volume } = engineNote(speed, 1);
      expect(pitch).toBeGreaterThanOrEqual(40);
      expect(pitch).toBeLessThanOrEqual(140);
      expect(volume).toBeLessThanOrEqual(1);
    }
  });
});

describe("each car's engine", () => {
  const note = (kind: CarKind, pace: number, pedal = 1) => {
    const top = carOf(kind).handling.topSpeed;
    return engineNote(pace * top, pedal, ENGINES[kind], top);
  };

  it('keeps the taxi sounding exactly like the original car', () => {
    for (const speed of [0, 6, 12, 20, 24.5]) expect(engineNote(speed, 1, ENGINES.taxi, 24.5)).toEqual(engineNote(speed, 1));
  });

  it('gives the tractor the lowest note and the hatchback the highest', () => {
    for (const pace of [0, 0.5, 1]) {
      expect(note('tractor', pace).pitch).toBeLessThan(note('pickup', pace).pitch);
      expect(note('pickup', pace).pitch).toBeLessThan(note('taxi', pace).pitch);
      expect(note('taxi', pace).pitch).toBeLessThan(note('hatchback', pace).pitch);
    }
  });

  it('revs each car up to its own top speed, so the tractor sounds flat out at 25 mph', () => {
    for (const c of CARS) {
      expect(note(c.kind, 1).pitch).toBeGreaterThan(note(c.kind, 0.3).pitch);
      expect(note(c.kind, 1).volume).toBeGreaterThan(note(c.kind, 0).volume);
    }
    expect(note('tractor', 1).volume).toBeGreaterThan(note('taxi', 0.5).volume);
  });

  it('putt-putts the tractor, burbles the pickup and keeps the others smooth', () => {
    expect(ENGINES.tractor.chug).toBeGreaterThan(ENGINES.pickup.chug);
    expect(ENGINES.pickup.chug).toBeGreaterThan(0);
    expect(ENGINES.taxi.chug).toBe(0);
    expect(ENGINES.hatchback.chug).toBe(0);
    // A few putts a second when idling, quicker when revving.
    expect(note('tractor', 0, 0).chugRate).toBeGreaterThan(5);
    expect(note('tractor', 0, 0).chugRate).toBeLessThan(10);
    expect(note('tractor', 1).chugRate).toBeGreaterThan(note('tractor', 0, 0).chugRate);
  });

  it('stays in a gentle range for every car at any speed', () => {
    for (const c of CARS) {
      for (let speed = 0; speed <= 40; speed += 0.5) {
        const { pitch, volume } = engineNote(speed, 1, ENGINES[c.kind], c.handling.topSpeed);
        expect(pitch).toBeGreaterThanOrEqual(25);
        expect(pitch).toBeLessThanOrEqual(170);
        expect(volume).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('wind', () => {
  it('is silent when slow, and rises with speed whatever the car', () => {
    expect(windLoudness(0)).toBe(0);
    expect(windLoudness(5)).toBeLessThan(0.05);
    expect(windLoudness(20)).toBeGreaterThan(windLoudness(10));
    expect(windLoudness(27)).toBe(1);
    expect(windLoudness(40)).toBe(1);
    expect(windLoudness(-20)).toBe(windLoudness(20));
  });
});

describe('the crop duster going over', () => {
  it('is louder the nearer it is, and silent out of earshot', () => {
    expect(planeNote(60, 0).volume).toBeGreaterThan(planeNote(250, 0).volume);
    expect(planeNote(0, 0).volume).toBe(1);
    expect(planeNote(5000, 0).volume).toBe(0);
  });

  it('drops in pitch as it passes, and never jumps wildly when you do', () => {
    expect(planeNote(100, 38).pitch).toBeGreaterThan(planeNote(100, 0).pitch);
    expect(planeNote(100, -38).pitch).toBeLessThan(planeNote(100, 0).pitch);
    expect(planeNote(100, 9000).pitch).toBeLessThan(120);
  });
});
