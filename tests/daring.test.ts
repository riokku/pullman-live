import { describe, expect, it } from 'vitest';
import { Daring, type DaringEvent, type Doing, KEEP_UP, worth } from '../src/drive/daring';
import { FreeDriveTally } from '../src/drive/freeDrive';
import { Round } from '../src/drive/round';

const DT = 1 / 60;
/** You, driving along +z at 15 m/s. */
const cruising: Doing = { car: { x: 0, z: 0, heading: 0, speed: 15 }, flying: false, knock: 0, traffic: [] };
const kinds = (events: DaringEvent[]) => events.map((e) => (e.kind === 'feat' ? e.feat : e.kind));

/** Meets a car coming the other way at 10 m/s with `aside` metres between your middles, `knock`ed once past if asked. */
function meet(daring: Daring, aside: number, { speed = 15, theirs = -10, knock = 0, which = 1 } = {}): DaringEvent[] {
  const events: DaringEvent[] = [];
  for (let t = -1; t < 0.8; t += DT) {
    const mz = (theirs - speed) * t, near = Math.abs(t - 0.1) < DT / 2;
    events.push(...daring.update(DT, { ...cruising, car: { ...cruising.car, speed }, knock: near ? knock : 0, traffic: [{ x: aside, z: mz, r: 1, mx: aside, mz, car: which }] }));
  }
  return events;
}
function wait(daring: Daring, seconds: number, doing: Partial<Doing> = {}): DaringEvent[] {
  const events: DaringEvent[] = [];
  for (let t = 0; t < seconds; t += DT) events.push(...daring.update(DT, { ...cruising, ...doing }));
  return events;
}

describe('daring driving', () => {
  it('counts squeezing past a car, not passing one in its own lane', () => {
    expect(kinds(meet(new Daring(), 2.6))).toEqual(['close']);
    expect(kinds(meet(new Daring(), 4.4))).toEqual([]);
  });

  it('needs some speed, and not just keeping pace beside them', () => {
    expect(meet(new Daring(), 2.6, { speed: 6 })).toEqual([]);
    expect(meet(new Daring(), 2.6, { speed: 15, theirs: 12 })).toEqual([]);
  });

  it('doesn’t count if you hit them after all', () => {
    expect(meet(new Daring(), 2.6, { knock: 0.5 })).toEqual([]);
  });

  it('counts the same car only once in a while', () => {
    const daring = new Daring();
    meet(daring, 2.6);
    expect(meet(daring, 2.6)).toEqual([]);
    expect(kinds(meet(daring, 2.6, { which: 2 }))).toEqual(['close']);
  });

  it('counts a slide once it’s gone on, and again if it’s a long one', () => {
    const sliding = { car: { ...cruising.car, drift: 0.6 } };
    expect(kinds(wait(new Daring(), 0.4, sliding))).toEqual([]);
    expect(kinds(wait(new Daring(), 1.2, sliding))).toEqual(['drift']);
    expect(kinds(wait(new Daring(), 3, sliding))).toEqual(['drift', 'long drift']);
  });

  it('pays nothing for spinning on the spot', () => {
    const daring = new Daring(), sliding = { car: { ...cruising.car, drift: 0.6 } };
    wait(daring, 1, sliding);
    wait(daring, 0.2);
    expect(wait(daring, 2, sliding)).toEqual([]);
    wait(daring, 0.2);
    expect(kinds(wait(daring, 1, { car: { ...sliding.car, x: 80 } }))).toContain('drift');
  });

  it('banks a run after a breather, each move worth more than the last', () => {
    const daring = new Daring();
    daring.landed(); daring.landed(); daring.landed();
    expect(daring.timeLeft).toBe(1);
    expect(wait(daring, KEEP_UP - 0.2)).toEqual([]);
    expect(wait(daring, 0.5)).toEqual([{ kind: 'banked', chain: 3, points: 6 }]);
    expect(worth(1)).toBe(1);
    expect(worth(7) - worth(6)).toBe(worth(9) - worth(8));
  });

  it('loses the run in a crash', () => {
    const daring = new Daring();
    daring.landed(); daring.landed();
    expect(daring.update(DT, { ...cruising, knock: 0.6 })).toEqual([{ kind: 'spoilt', chain: 2 }]);
    expect(wait(daring, 6)).toEqual([]);
  });

  it('tips you with a passenger, and shows your best in free drive', () => {
    const round = new Round(), tally = new FreeDriveTally();
    round.tipped(6);
    expect(round.earned).toBe(6);
    round.over = true;
    round.tipped(6);
    expect(round.earned).toBe(6);
    tally.daring(4); tally.daring(2);
    expect(tally.words()).toContain('4 daring moves in a row');
  });
});
