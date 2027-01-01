import { describe, expect, it } from 'vitest';
import { lagBehind, lookAfter, settled, swingAfter, trailing } from '../src/drive/chaseCamera';

/** Turns the car steadily (radians per second) for `seconds`, drawn `fps` times a second. */
function turnFor(turning: number, seconds: number, fps: number) {
  let swing = settled(0), look = settled(0);
  for (let i = 1; i <= Math.round(seconds * fps); i++) {
    swing = swingAfter(swing, (turning * i) / fps, 1 / fps);
    look = lookAfter(look, (turning * i) / fps, 1 / fps);
  }
  return { swing, look };
}

describe('the camera behind the car', () => {
  it('trails round the outside of a turn, looking further round than it stands', () => {
    // A street corner at about 25 mph.
    const { swing, look } = turnFor(0.8, 2, 60);
    expect(swing.behind).toBeGreaterThan(0.25);
    expect(swing.behind).toBeLessThan(0.45);
    expect(look.behind).toBeGreaterThan(0);
    expect(look.behind).toBeLessThan(swing.behind);
    // The other way is the mirror image.
    expect(turnFor(-0.8, 2, 60).swing.behind).toBeCloseTo(-swing.behind);
  });

  it('never gets left more than a quarter turn behind, even in a spin', () => {
    expect(turnFor(6, 1.5, 60).swing.behind).toBeLessThan(Math.PI / 2);
  });

  it('settles right behind again once the car goes straight, without swinging past', () => {
    let { swing } = turnFor(0.8, 2, 60);
    const heading = swing.angle;
    for (let i = 0; i < 60 * 3; i++) {
      const next = swingAfter(swing, heading, 1 / 60);
      expect(next.behind).toBeLessThanOrEqual(swing.behind);
      expect(next.behind).toBeGreaterThanOrEqual(0);
      swing = next;
    }
    expect(swing.behind).toBeLessThan(0.01);
  });

  it('moves the same on a slow phone as on a fast computer', () => {
    const smooth = turnFor(0.8, 1, 120), slow = turnFor(0.8, 1, 20);
    expect(slow.swing.behind).toBeCloseTo(smooth.swing.behind, 2);
    expect(slow.look.behind).toBeCloseTo(smooth.look.behind, 6);
    // Hanging back at speed, too: the gap after a second at 20 m/s, whatever the frame rate.
    const gap = (fps: number) => {
      let behind = 0;
      for (let i = 0; i < fps; i++) behind = lagBehind(behind, 20 / fps, 5, 1 / fps);
      return behind;
    };
    expect(gap(20)).toBeCloseTo(gap(144), 6);
  });

  it('takes the short way round when the heading passes a full turn, and stands still with no time passing', () => {
    const swing = swingAfter(settled(Math.PI - 0.05), -Math.PI + 0.05, 1 / 60);
    expect(Math.abs(swing.behind)).toBeLessThan(0.11);
    expect(Math.cos(trailing(swing) - Math.PI)).toBeGreaterThan(0.99);
    expect(swingAfter(swing, 2, 0)).toBe(swing);
  });
});
