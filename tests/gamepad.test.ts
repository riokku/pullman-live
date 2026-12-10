import { describe, expect, it } from 'vitest';
import { DEAD_ZONE, PadReader, stick, type PadLike } from '../src/drive/gamepad';

/** A pretend controller with the standard layout (what browsers give Xbox and PlayStation controllers). */
function pad(press: Record<number, number> = {}, axes: number[] = [0, 0, 0, 0], mapping = 'standard'): PadLike {
  return {
    mapping, connected: true, axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (press[i] ?? 0) > 0.5, value: press[i] ?? 0 })),
  };
}

const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, MENU = 9, RIGHT_STICK = 11, LEFT = 14, RIGHT = 15;

describe('reading a controller', () => {
  it('finds nothing without a controller', () => {
    const reader = new PadReader();
    expect(reader.read(null)).toBeNull();
    expect(reader.read([])).toBeNull();
    expect(reader.read([null, null])).toBeNull();
  });

  it('skips controllers without the standard layout, and disconnected ones', () => {
    const reader = new PadReader();
    expect(reader.read([pad({ [RT]: 1 }, undefined, '')])).toBeNull();
    expect(reader.read([{ ...pad({ [RT]: 1 }), connected: false }])).toBeNull();
    expect(reader.read([null, pad({ [RT]: 1 })])?.index).toBe(1);
  });

  it('steers with the left stick, gently or hard, ignoring a little drift at rest', () => {
    const reader = new PadReader();
    expect(reader.read([pad({}, [DEAD_ZONE * 0.9, 0])])!.steer).toBe(0);
    expect(reader.read([pad({}, [0.5, 0])])!.steer).toBeCloseTo((0.5 - DEAD_ZONE) / (1 - DEAD_ZONE));
    expect(reader.read([pad({}, [-1, 0])])!.steer).toBe(-1);
  });

  it('steers fully with the D-pad, which wins over the stick', () => {
    const reader = new PadReader();
    expect(reader.read([pad({ [LEFT]: 1 }, [0.4, 0])])!.steer).toBe(-1);
    expect(reader.read([pad({ [RIGHT]: 1 })])!.steer).toBe(1);
  });

  it('goes with the right trigger (as far as it is pulled) or A / ✕, and brakes with the left trigger or X / □', () => {
    const reader = new PadReader();
    expect(reader.read([pad({ [RT]: 0.6 })])!.pedal).toBeCloseTo(0.6);
    expect(reader.read([pad({ [A]: 1 })])!.pedal).toBe(1);
    expect(reader.read([pad({ [LT]: 1 })])!.pedal).toBe(-1);
    expect(reader.read([pad({ [X]: 1 })])!.pedal).toBe(-1);
    expect(reader.read([pad({ [RT]: 1, [LT]: 1 })])!.pedal).toBe(0);
    expect(reader.read([pad({ [RT]: 0.02 })])!.pedal).toBe(0);
  });

  it('drifts with B / ○ or the right bumper', () => {
    const reader = new PadReader();
    expect(reader.read([pad({ [B]: 1 })])!.drift).toBe(true);
    expect(reader.read([pad({ [RB]: 1 })])!.drift).toBe(true);
    expect(reader.read([pad()])!.drift).toBe(false);
  });

  it('reports each one-off button once, the moment it goes down', () => {
    const reader = new PadReader();
    expect(reader.read([pad({ [MENU]: 1 })])!.actions).toEqual(['start']);
    expect(reader.read([pad({ [MENU]: 1 })])!.actions).toEqual([]);
    expect(reader.read([pad()])!.actions).toEqual([]);
    expect(reader.read([pad({ [MENU]: 1 })])!.actions).toEqual(['start']);
    expect(reader.read([pad({ [VIEW]: 1, [Y]: 1, [LB]: 1, [RIGHT_STICK]: 1 })])!.actions.sort()).toEqual(['freeDrive', 'nextCar', 'sound', 'stop']);
  });
});

describe('stick dead zone', () => {
  it('is zero in the middle and still reaches full at the edge', () => {
    expect(stick(0.1)).toBe(0);
    expect(stick(-1)).toBe(-1);
    expect(stick(1.2)).toBe(1);
  });
});
