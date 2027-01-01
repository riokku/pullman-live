import { describe, expect, it } from 'vitest';
import { LANE, MOST_WAITING, PULLED_OVER, Queue, SMILES } from '../src/drive/queue';
import { seededRandom } from '../src/random';

const DT = 1 / 60;
const LONG = 5000;
const pull = { side: 0, along: 0, knock: 0 };

/** Drives a tractor along a straight road for `seconds`, `across` from its middle; carries on from where it was. */
function drive(road: { queue: Queue; at: number }, seconds: number, speed = 10, across = LANE, each?: () => void) {
  let honks = 0;
  for (let t = 0; t < seconds; t += DT) {
    road.at += speed * DT;
    if (road.queue.update(DT, pull, { progress: road.at, across, speed, length: LONG })) honks++;
    each?.();
  }
  return honks;
}
const road = (seed = 7) => ({ queue: new Queue(seededRandom(seed)), at: 100 });

describe('the line behind the tractor', () => {
  it('builds up, a few at most, and keeps its distance', () => {
    const r = road();
    let closest = Infinity;
    drive(r, 90, 10, LANE, () => {
      const spots = [r.at, ...r.queue.waiting.map((c) => c.at)];
      for (let i = 1; i < spots.length; i++) closest = Math.min(closest, spots[i - 1] - spots[i]);
    });
    expect(r.queue.waiting).toHaveLength(MOST_WAITING);
    expect(closest).toBeGreaterThan(5.5);
  });

  it('stops short when the tractor stops dead', () => {
    const r = road();
    drive(r, 40);
    drive(r, 6, 0);
    expect(r.at - r.queue.waiting[0].at).toBeGreaterThan(7);
    expect(r.queue.waiting[0].speed).toBeLessThan(0.3);
  });

  it('is patient at first, then honks, a smile at a time, down to none', () => {
    const r = road();
    expect(drive(r, 12)).toBe(0);
    expect(r.queue.left).toBe(SMILES);
    const honks = drive(r, 30);
    expect(honks).toBeGreaterThan(0);
    expect(r.queue.left).toBe(SMILES - honks);
    drive(r, 200);
    expect(r.queue.left).toBe(0);
    expect(r.queue.wobble).toBe(0);
  });

  it('loses patience sooner when the tractor is hardly moving', () => {
    const firstHonk = (speed: number) => {
      const r = road();
      drive(r, 12);
      let t = 0;
      while (r.queue.left === SMILES && t < 60) { drive(r, DT, speed); t += DT; }
      return t;
    };
    expect(firstHonk(1)).toBeLessThan(firstHonk(10));
  });

  it('goes by when you pull over, either side, and drives off', () => {
    for (const side of [1, -1]) {
      const r = road();
      drive(r, 22);
      const { length } = r.queue.waiting;
      expect(length).toBeGreaterThan(1);
      drive(r, length + 7, 1, side * (PULLED_OVER + 1));
      expect(r.queue.waved).toBeGreaterThanOrEqual(length);
      expect(r.queue.cars.some((c) => c.passing && c.at > r.at)).toBe(true);
      drive(r, 12, 10);
      expect(r.queue.cars.some((c) => c.passing && c.at > r.at + 110)).toBe(false);
    }
  });

  it('waits again if you pull back out in front of it', () => {
    const r = road();
    drive(r, 22);
    drive(r, 0.1, 10, PULLED_OVER + 1);
    expect(r.queue.waved).toBe(1);
    drive(r, 0.1);
    expect(r.queue.waved).toBe(0);
    expect(r.queue.cars.some((c) => c.passing)).toBe(false);
  });

  it('lets a driver who pulls over now and then keep every smile', () => {
    const r = road();
    for (let i = 0; i < 6; i++) {
      drive(r, 13);
      drive(r, 6, 1.5, PULLED_OVER + 1);
    }
    expect(r.queue.left).toBe(SMILES);
  });

  it('gets nobody new for the last stretch', () => {
    const queue = new Queue(seededRandom(1));
    for (let t = 0; t < 30; t += DT) queue.update(DT, pull, { progress: LONG - 20, across: LANE, speed: 0, length: LONG });
    expect(queue.cars).toHaveLength(0);
  });
});
