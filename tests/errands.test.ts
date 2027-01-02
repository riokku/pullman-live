import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { pointOn } from '../src/drive/busRun';
import { easeSteer, stepCar, type CarState } from '../src/drive/car';
import { carOf } from '../src/drive/cars';
import { furniturePile } from '../src/drive/furniture';
import { producePile } from '../src/drive/produce';
import { LoadStack } from '../src/drive/loadStack';
import { BestErrand, CHEESE_STANDS, ERRANDS, ErrandRun, FURNITURE, FURNITURE_STANDS, LOAD_POINTS, MOST_QUICK, PRODUCE, PRODUCE_STANDS, stars, wayThere, type Errand } from '../src/drive/errands';
import { RoadIndex } from '../src/drive/roads';

const DT = 1 / 60;
const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const STILL = { side: 0, along: 0, knock: 0 };

const [CHEESE, MOVE_IN] = ERRANDS, MARKET_DAY = ERRANDS.find((e) => e.id === 'market')!, TINS = CHEESE_STANDS.full;
const cheese = (left?: number) => new LoadStack(CHEESE_STANDS, left);

describe('the stack of cheese', () => {
  /** Pulls a fresh stack sideways for `seconds`, then lets it settle; says how many fell. */
  const pulled = (side: number, seconds: number) => {
    const stack = cheese();
    for (let t = 0; t < 6; t += DT) stack.update(DT, { side: t < seconds ? side : 0, along: 0, knock: 0 });
    return TINS - stack.left;
  };

  it('stands still, and shrugs off a quick nudge of the wheel', () => {
    expect(pulled(0, 6)).toBe(0);
    expect(pulled(8, 0.4)).toBe(0);
    expect(pulled(-8, 0.4)).toBe(0);
  });

  it('takes a gentle corner of any length, but not a long hard one', () => {
    expect(pulled(4.5, 5)).toBe(0);
    expect(pulled(8, 2)).toBeGreaterThan(0);
    expect(pulled(-8, 2)).toBe(pulled(8, 2));
  });

  it('leans away from the way it is pulled', () => {
    const stack = cheese();
    for (let t = 0; t < 1; t += DT) stack.update(DT, { side: 3, along: 0, knock: 0 });
    expect(stack.side.pos).toBeLessThan(-1);
  });

  it('is steadier the shorter it is', () => {
    expect(cheese(3).holds).toBeGreaterThan(cheese().holds);
  });

  it('stands up to full braking, but not to a hard knock', () => {
    const { braking } = carOf('pickup').handling;
    const stack = cheese();
    for (let t = 0; t < 2.2; t += DT) stack.update(DT, { side: 0, along: -braking, knock: 0 });
    expect(stack.left).toBe(TINS);
    const hit = cheese();
    hit.update(DT, { ...STILL, knock: 0.9 });
    for (let t = 0; t < 3; t += DT) hit.update(DT, STILL);
    expect(hit.left).toBeLessThan(TINS);
  });

  it('loses the same however many frames are drawn a second', () => {
    const lost = (fps: number) => {
      const stack = cheese();
      for (let i = 0; i < fps * 2.5; i++) stack.update(1 / fps, { side: 8, along: 0, knock: 0 });
      return stack.left;
    };
    expect(Math.abs(lost(30) - lost(120))).toBeLessThanOrEqual(1);
  });

  it('never goes below none', () => {
    const stack = cheese(1);
    for (let t = 0; t < 20; t += DT) stack.update(DT, { side: 12, along: 0, knock: 0.5 });
    expect(stack.left).toBe(0);
    expect(stack.wobble).toBe(0);
  });
});

describe('the furniture', () => {
  /** Pulls away flat out for `seconds` up a street this steep; says how much is left once it has settled. */
  const setOff = (slope: number, seconds: number) => {
    const { acceleration } = carOf(MOVE_IN.car).handling, stack = new LoadStack(FURNITURE_STANDS);
    for (let t = 0; t < 6; t += DT) stack.update(DT, { side: 0, along: (t < seconds ? acceleration : 0) + 9.8 * slope, knock: 0 });
    return stack.left;
  };

  it('rides up the steepest street on College Hill, but not flat out from a standstill, as you could on the level', () => {
    expect(setOff(0.17, 0)).toBe(FURNITURE.length);
    expect(setOff(0, 3)).toBe(FURNITURE.length);
    expect(setOff(0.12, 2)).toBeLessThan(FURNITURE.length);
  });

  it('comes off from the top: the houseplant first and the sofa last', () => {
    expect(MOVE_IN.lost(FURNITURE.length - 1)).toContain('houseplant');
    expect(MOVE_IN.lost(0)).toContain('sofa');
    expect(furniturePile().pieces).toHaveLength(FURNITURE.length);
  });
});

describe('the load for the market', () => {
  /** Brakes from 13 m/s to a stop, this hard (a share of the pickup's full braking); says how much is left. */
  const braked = (share: number) => {
    const slowing = carOf(MARKET_DAY.car).handling.braking * share, stack = new LoadStack(PRODUCE_STANDS);
    for (let t = 0; t < 6; t += DT) stack.update(DT, { side: 0, along: t < 13 / slowing ? -slowing : 0, knock: 0 });
    return stack.left;
  };

  it('rides through gentle braking, but stamping on the brake costs the eggs', () => {
    expect(braked(0.3)).toBe(PRODUCE.length);
    expect(braked(1)).toBeLessThan(PRODUCE.length);
    expect(braked(1)).toBeGreaterThan(0);
  });

  it('comes off from the top: the eggs first and the potatoes last', () => {
    expect(MARKET_DAY.lost(PRODUCE.length - 1)).toContain('the eggs');
    expect(MARKET_DAY.lost(0)).toContain('the potatoes');
    expect(producePile().pieces).toHaveLength(PRODUCE.length);
  });
});

describe('the errands', () => {
  const roads = new RoadIndex(map.roads);

  it('each go from one end to the other by street, the right way up one-way streets', () => {
    for (const errand of ERRANDS) {
      const way = wayThere(map.roads, errand)!;
      expect(way, errand.id).not.toBeNull();
      const length = way.d[way.d.length - 1], end = pointOn(way, length);
      expect(length, errand.id).toBeGreaterThan(400);
      expect(Math.hypot(way.p[0] - errand.from.x, way.p[1] - errand.from.z), errand.id).toBeLessThan(1);
      expect(Math.hypot(end.x - errand.to.x, end.z - errand.to.z), errand.id).toBeLessThan(1);
      for (let d = 0; d < length; d += 10) {
        const { x, z } = pointOn(way, d);
        expect(roads.onRoad(x, z), `${errand.id} at ${d} m`).toBe(true);
      }
    }
  });

  it('go round a one-way street rather than up it', () => {
    const square = (o?: 1 | -1) => [
      { k: 'minor' as const, w: 7, p: [0, 0, 100, 0], ...(o && { o }) },
      { k: 'minor' as const, w: 7, p: [0, 0, 0, 100, 100, 100, 100, 0] },
    ];
    const there = { from: { name: '', x: 0, z: 0 }, to: { name: '', x: 100, z: 0 } };
    const length = (o?: 1 | -1) => wayThere(square(o), there)!.d.at(-1);
    expect(length()).toBe(100);
    expect(length(1)).toBe(100);
    expect(length(-1)).toBe(300);
  });

  it('says so when there is no way there', () => {
    expect(wayThere([], ERRANDS[0])).toBeNull();
  });

  /** Drives an errand on the keys, at `fast` along the streets and `slow` round the corners (m/s). */
  const driven = (fast: number, slow: number, errand: Errand = CHEESE) => {
    const run = new ErrandRun(errand, wayThere(map.roads, errand)!), info = carOf(errand.car);
    run.started = true;
    let car: CarState = { ...run.start, speed: 0 }, steer = 0;
    const pressed: number[] = Array(10).fill(0);
    const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    for (let t = 0; t < 400 && !run.finished; t += DT) {
      const aim = pointOn(run.way, run.progress + 9 + car.speed * 0.3);
      const off = turn(car.heading - Math.atan2(aim.x - car.x, aim.z - car.z));
      pressed.push(Math.abs(off) > 0.06 ? Math.sign(off) : 0);
      steer = easeSteer(steer, pressed.shift()!, DT, car.speed, info.handling);
      const now = pointOn(run.way, run.progress).heading;
      let bend = 0;
      for (let ahead = 5; ahead < car.speed * 2.2 + 8; ahead += 4) bend = Math.max(bend, Math.abs(turn(pointOn(run.way, run.progress + ahead).heading - now)));
      const goal = run.toGo < 45 ? Math.max(0, run.toGo * 0.35 - 0.5) : bend > 0.45 ? slow : fast;
      const pedal = car.speed < goal ? 1 : car.speed > goal + 1.5 ? -0.5 : 0;
      const next = stepCar(car, { pedal, steer }, DT, true, info.handling);
      run.update(DT, next, { side: (turn(next.heading - car.heading) * next.speed) / DT, along: (next.speed - car.speed) / DT, knock: 0 });
      car = next;
    }
    return run;
  };

  it('reward a careful drive with cheese, and a reckless one with crumbs', () => {
    const careful = driven(8, 5), reckless = driven(22, 12);
    expect(careful.finished && reckless.finished).toBe(true);
    expect(careful.care.left).toBeGreaterThanOrEqual(8);
    expect(reckless.care.left).toBeLessThanOrEqual(2);
    expect(careful.score).toBeGreaterThan(reckless.score);
    expect(driven(8, 5, MOVE_IN).care.left).toBe(FURNITURE.length);
    expect(driven(8, 5, MARKET_DAY).care.left).toBeGreaterThanOrEqual(PRODUCE.length - 1);
    expect(driven(22, 12, MARKET_DAY).care.left).toBeLessThanOrEqual(3);
    // Without the hills (this drive is on the level), only the houseplant goes.
    expect(driven(22, 12, MOVE_IN).care.left).toBeLessThan(FURNITURE.length);
  });

  it('let a careful driver be quick too', () => {
    const careful = driven(11, 4, MARKET_DAY);
    expect(careful.time).toBeLessThan(MARKET_DAY.par);
    expect(careful.score).toBeGreaterThan(driven(16, 8, MARKET_DAY).score);
  });

  it('pay for a lively ride to the game, not a dull one', () => {
    const game = ERRANDS.find((e) => e.id === 'game')!, lively = driven(18, 8, game);
    expect(lively.time).toBeLessThan(game.par);
    expect(lively.care.left).toBeGreaterThanOrEqual(8);
    expect(driven(9, 5, game).care.left).toBeLessThanOrEqual(3);
  });

  it('pay for tins and for being quick, and wait for you to stop', () => {
    const run = new ErrandRun(ERRANDS[0], { p: [0, 0, 0, 300], d: [0, 300] });
    expect(run.update(1, { x: 0, z: 0, speed: 0 }, STILL)).toBeNull();
    expect(run.time).toBe(0);
    run.started = true;
    for (let z = 0; z <= 295; z += 5) run.update(0.5, { x: 0, z, speed: 10 }, STILL);
    expect(run.finished).toBe(false);
    expect(run.toGo).toBeLessThan(10);
    const event = run.update(0.5, { x: 0, z: 297, speed: 0 }, STILL);
    expect(event).toEqual({ kind: 'arrived', left: TINS, quick: MOST_QUICK, score: LOAD_POINTS + MOST_QUICK });
    expect(run.score).toBe(run.most);
    expect(run.lead).toBeNull();
  });

  it('pay nothing for bringing nothing quickly', () => {
    const run = new ErrandRun(ERRANDS[0], { p: [0, 0, 0, 300], d: [0, 300] });
    run.started = true;
    run.care.left = 0;
    expect(run.update(0.5, { x: 0, z: 299, speed: 0 }, STILL)).toEqual({ kind: 'arrived', left: 0, quick: 0, score: 0 });
  });

  it('find you again when you take a short cut', () => {
    const run = new ErrandRun(ERRANDS[0], { p: [0, 0, 200, 0, 200, 200, 0, 200], d: [0, 200, 400, 600] });
    run.started = true;
    run.update(DT, { x: 0, z: 100, speed: 9 }, STILL);
    expect(run.progress).toBeLessThan(1);
    run.update(DT, { x: 100, z: 198, speed: 9 }, STILL);
    expect(run.progress).toBeCloseTo(500, 0);
  });

  it('keep the best score in this browser, and only a better one', () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
    const best = new BestErrand(ERRANDS[0], storage);
    expect([best.best, best.record(0), best.record(80), best.record(60)]).toEqual([null, false, true, false]);
    expect(new BestErrand(ERRANDS[0], storage).best).toBe(80);
    kept.set([...kept.keys()][0], 'nonsense');
    expect(new BestErrand(ERRANDS[0], storage).best).toBeNull();
  });

  it('give one to three stars, and have something to say however much is left', () => {
    expect([0, 45, 90, 150].map((score) => stars(score, 150))).toEqual(['☆☆☆', '★☆☆', '★★☆', '★★★']);
    for (const { id, full, thanks, things, lost } of ERRANDS) {
      const said = Array.from({ length: full + 1 }, (_, left) => [thanks(left), things(left), left < full ? lost(left) : 'all aboard']);
      for (const words of said.flat()) expect(words, id).toMatch(/^(?!.*undefined).{5,}$/);
      expect(things(1), id).not.toMatch(/s$/);
    }
  });
});
