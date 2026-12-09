import { describe, expect, it } from 'vitest';
import { engineNote } from '../src/drive/sound';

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
