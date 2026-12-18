import { describe, expect, it } from 'vitest';
import { blinkLit, lampSpots, nextSignal, NO_SIGNAL, standInLamps } from '../src/drive/headlights';
import { HONKED } from '../src/drive/chatter';

describe('turn signals, reversing lamps and the horn', () => {
  it('blinks the signal on the side you steer round a corner', () => {
    expect(nextSignal(NO_SIGNAL, 1, 8, false, 1 / 60).side).toBe(1);
    expect(nextSignal(NO_SIGNAL, -0.6, 8, false, 1 / 60).side).toBe(-1);
  });

  it('leaves the signals off for a nudge of the wheel, a fast swerve, a drift or standing still', () => {
    expect(nextSignal(NO_SIGNAL, 0.1, 8, false, 1 / 60)).toEqual(NO_SIGNAL);
    expect(nextSignal(NO_SIGNAL, 1, 30, false, 1 / 60)).toEqual(NO_SIGNAL);
    expect(nextSignal(NO_SIGNAL, 1, 8, true, 1 / 60)).toEqual(NO_SIGNAL);
    expect(nextSignal(NO_SIGNAL, 1, 0, false, 1 / 60)).toEqual(NO_SIGNAL);
  });

  it('keeps blinking for a moment after you straighten up, then stops', () => {
    let signal = nextSignal(NO_SIGNAL, 1, 8, false, 1 / 60);
    signal = nextSignal(signal, 0, 8, false, 0.3);
    expect(signal.side).toBe(1);
    signal = nextSignal(signal, 0, 8, false, 0.5);
    expect(signal).toEqual(NO_SIGNAL);
  });

  it('blinks on and off, lit about half the time', () => {
    let lit = 0, changes = 0, was = blinkLit(0);
    for (let t = 0; t < 10; t += 0.01) {
      const now = blinkLit(t);
      if (now) lit++;
      if (now !== was) changes++;
      was = now;
    }
    expect(lit / 1000).toBeGreaterThan(0.45);
    expect(lit / 1000).toBeLessThan(0.65);
    expect(changes).toBeGreaterThan(25);
    expect(changes).toBeLessThan(40);
  });

  it('puts the reversing lamps inside the tail lamps and the signals outside the corner lamps', () => {
    const lamps = standInLamps(2, 2);
    const spots = lampSpots(lamps);
    expect(spots).toHaveLength(10);
    const [fl, fr, bl, br, rl, rr, sfl, sbl, sfr, sbr] = spots;
    expect(fl[2]).toBeGreaterThan(0);
    expect(bl[2]).toBeLessThan(0);
    expect(Math.abs(rl[0])).toBeLessThan(Math.abs(bl[0]));
    expect(rl[2]).toBe(bl[2]);
    expect(rr[0]).toBeLessThan(0);
    // Left signals on the car's left (+x), right ones on its right, each just outside its lamp.
    expect(sfl[0]).toBeGreaterThan(fl[0]);
    expect(sbl[0]).toBeGreaterThan(bl[0]);
    expect(sfr[0]).toBeLessThan(fr[0]);
    expect(sbr[0]).toBeLessThan(br[0]);
    expect(sfl[2]).toBe(fl[2]);
    expect(sbr[2]).toBe(br[2]);
  });

  it('has plenty of different things for people to say when you honk at them', () => {
    expect(HONKED.length).toBeGreaterThanOrEqual(12);
    expect(new Set(HONKED).size).toBe(HONKED.length);
    for (const line of HONKED) expect(line.length).toBeLessThan(48);
  });
});
