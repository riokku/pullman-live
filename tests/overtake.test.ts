import { describe, expect, it } from 'vitest';
import {
  ALONGSIDE, BACK_IN_AHEAD, SQUEEZE_AFTER, HURRIED_SPEED, LANE_CHANGE, meetHeadOn, passOffset, passSpeed, passTakes, sidewaysTurn, startPass, stepPass, wantsToPass, type Pass,
} from '../src/drive/overtake';

describe('hurried drivers passing slower cars', () => {
  it('drive quicker than the rest of the traffic (16 to 29 mph)', () => {
    expect(HURRIED_SPEED[0]).toBeGreaterThan(13);
    expect(HURRIED_SPEED[1]).toBeLessThan(17);
  });

  it('pass only a much slower car close in front, with a clear straight ahead', () => {
    const plenty = 1000;
    expect(wantsToPass(15, 9, 10, plenty, plenty)).toBe(true);
    // Hardly faster.
    expect(wantsToPass(15, 14, 10, plenty, plenty)).toBe(false);
    // Too close to pull out, or too far back to bother yet.
    expect(wantsToPass(15, 9, 3, plenty, plenty)).toBe(false);
    expect(wantsToPass(15, 9, 40, plenty, plenty)).toBe(false);
    const { road, seconds } = passTakes(15, 9, 10);
    // A corner or bend before it's done.
    expect(wantsToPass(15, 9, 10, road - 1, plenty)).toBe(false);
    expect(wantsToPass(15, 9, 10, road + 1, plenty)).toBe(true);
    // Oncoming traffic: room for the pass and for a car coming the other way meanwhile.
    expect(wantsToPass(15, 9, 10, plenty, road + 13 * seconds - 1)).toBe(false);
    expect(wantsToPass(15, 9, 10, plenty, road + 13 * seconds + 1)).toBe(true);
  });

  it('take a few seconds and a good stretch of road to pass', () => {
    const { seconds, road } = passTakes(15, 9, 10);
    expect(seconds).toBeGreaterThan(3);
    expect(seconds).toBeLessThan(6);
    expect(road).toBeGreaterThan(50);
    expect(road).toBeLessThan(90);
  });

  /** A hurried car at 15 m/s passing one at 9 m/s, from 10 m behind: where it is across the road over time. */
  const drive = (blockAt = Infinity) => {
    let pass: Pass | null = startPass(3), ahead = 10, t = 0;
    const across: number[] = [], phases: string[] = [];
    while (pass && t < 20) {
      pass = stepPass(pass, { ahead, blocked: t >= blockAt, laneFree: Math.abs(ahead) > ALONGSIDE, still: false }, 1 / 60);
      t += 1 / 60;
      ahead -= (15 - 9) / 60;
      if (pass) { across.push(passOffset(pass, 4.4)); if (phases.at(-1) !== pass.phase) phases.push(pass.phase); }
    }
    return { pass, t, ahead, across, phases };
  };

  it('pull out, go by and pull back in once well ahead', () => {
    const { pass, t, ahead, across, phases } = drive();
    expect(pass).toBeNull();
    expect(phases).toEqual(['out', 'by', 'in']);
    expect(Math.min(...across)).toBeCloseTo(-4.4);
    // Back in only once well past, and smoothly.
    expect(ahead).toBeLessThan(-BACK_IN_AHEAD);
    for (let k = 1; k < across.length; k++) expect(Math.abs(across[k] - across[k - 1])).toBeLessThan(0.1);
    expect(t).toBeCloseTo(passTakes(15, 9, 10).seconds, 0);
  });

  it('give up and pull back in when something comes the other way', () => {
    // Half way out: straight back in from there.
    const early = drive(LANE_CHANGE / 2);
    expect(early.pass).toBeNull();
    expect(Math.min(...early.across)).toBeGreaterThan(-4.4 * 0.6);
    expect(early.phases).toEqual(['out', 'in']);
  });

  it("don't pull back in on top of a car in the lane", () => {
    let pass: Pass | null = { other: 3, phase: 'in', t: 0, stuck: 0 };
    for (let k = 0; k < 600; k++) pass = stepPass(pass!, { ahead: 1, blocked: false, laneFree: false, still: false }, 1 / 60);
    expect(pass).not.toBeNull();
    expect(passOffset(pass!, 4.4)).toBeCloseTo(-4.4);
    // Well past the car it passed, but another just ahead in the lane: it keeps going by.
    const by = stepPass({ other: 3, phase: 'by', t: 2, stuck: 0 }, { ahead: -20, blocked: false, laneFree: false, still: false }, 1 / 60);
    expect(by!.phase).toBe('by');
  });

  it('squeeze back in after sitting stuck out there a while, so traffic never jams for good', () => {
    let pass: Pass | null = { other: 3, phase: 'in', t: 0, stuck: 0 };
    const stuck = { ahead: 1, blocked: true, laneFree: false, still: true };
    for (let k = 0; k < (SQUEEZE_AFTER - 0.5) * 60; k++) pass = stepPass(pass!, stuck, 1 / 60);
    expect(passOffset(pass!, 4.4)).toBeCloseTo(-4.4);
    for (let k = 0; k < (1 + LANE_CHANGE) * 60 && pass; k++) pass = stepPass(pass, stuck, 1 / 60);
    expect(pass).toBeNull();
  });

  it("don't pass a car that is queueing", () => {
    expect(wantsToPass(15, 2, 10, 1000, 1000)).toBe(false);
  });

  it("brake to drop back behind the car alongside when something is coming and it can't get in", () => {
    const waiting: Pass = { other: 3, phase: 'in', t: 0, stuck: 0 };
    expect(passSpeed(waiting, true, false, 9, 15)).toBeLessThan(9);
    // Nothing coming, or room to get in: no need.
    expect(passSpeed(waiting, false, false, 9, 15)).toBe(15);
    expect(passSpeed(waiting, true, true, 9, 15)).toBe(15);
    expect(passSpeed({ other: 3, phase: 'by', t: 0, stuck: 0 }, true, false, 9, 15)).toBe(15);
  });

  it('brake for a car coming straight at them in their path, and not for ordinary oncoming traffic', () => {
    const me = { x: 0, z: 0, heading: 0 };
    // Coming at it head-on, 30 m off: slowing; 8 m off: stopped.
    expect(meetHeadOn(me, { x: 0, z: 30, heading: Math.PI })).toBeLessThan(0.5);
    expect(meetHeadOn(me, { x: 0, z: 30, heading: Math.PI })).toBeGreaterThan(0);
    expect(meetHeadOn(me, { x: 0.5, z: 8, heading: Math.PI })).toBe(0);
    // In the other lane, behind, going the same way, or far off: no need.
    expect(meetHeadOn(me, { x: -4.4, z: 20, heading: Math.PI })).toBe(1);
    expect(meetHeadOn(me, { x: 0, z: -20, heading: Math.PI })).toBe(1);
    expect(meetHeadOn(me, { x: 0, z: 20, heading: 0 })).toBe(1);
    expect(meetHeadOn(me, { x: 0, z: 100, heading: Math.PI })).toBe(1);
  });

  it('turn gently as they move across', () => {
    expect(sidewaysTurn(-3, 15)).toBeGreaterThan(0);
    expect(Math.abs(sidewaysTurn(-4, 15))).toBeLessThan(0.3);
  });
});
