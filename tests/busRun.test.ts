import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { TransitData } from '../src/data';
import { BestRun, BusRun, busRouteFrom, lateWords, onBusRoute, pointOn, timeOfDay, timePoints, type BusMoves, type BusRoute, type RunEvent } from '../src/drive/busRun';
import { easeSteer, stepCar, type CarState } from '../src/drive/car';
import { flattenCar, CAR_MODELS } from '../src/drive/carModels';
import { BUS, CARS } from '../src/drive/cars';
import { takeWheels } from '../src/drive/wheels';

const transit = JSON.parse(readFileSync('public/data/transit.json', 'utf8')) as TransitData;
const campus = busRouteFrom(transit)!;

/** A straight street, 1000 m east, with a stop every 500 m and a minute between them. */
const straight: BusRoute = {
  id: 'test', name: 'Test', colour: '#ff0000', line: { p: [0, 0, 1000, 0], d: [0, 1000] },
  stops: [0, 500, 1000].map((at, i) => ({ name: `Stop ${i}`, x: at, z: 2, waitX: at, waitZ: 5, heading: Math.PI / 2, at, due: 36000 + i * 60 })),
};
const at = (x: number, more: Partial<BusMoves> = {}): BusMoves => ({ x, z: 2, heading: Math.PI / 2, speed: 10, slowing: 0, cornering: 0, knock: 0, ...more });
const going = () => { const run = new BusRun(straight, () => 0.5); run.started = true; return run; };

describe('the route from the timetable', () => {
  it('is the first Campus Route trip of the day: a loop with its real stops, start and end times', () => {
    expect(campus.stops).toHaveLength(11);
    expect(campus.stops[0].name).toBe(campus.stops[10].name);
    expect(timeOfDay(campus.stops[0].due)).toBe('7:10 am');
    expect(timeOfDay(campus.stops[10].due)).toBe('7:27 am');
    expect(new BusRun(campus, Math.random).most).toBe(100);
  });

  it('has each stop due after the one before, with people waiting at the kerb on the door side, clear of the bus', () => {
    campus.stops.forEach((stop, i) => {
      if (i > 0) expect(stop.due).toBeGreaterThan(campus.stops[i - 1].due);
      // Right of the way it's heading: (-cos, sin). The bus is 1.33 m to its side.
      const right = (stop.waitX - stop.x) * -Math.cos(stop.heading) + (stop.waitZ - stop.z) * Math.sin(stop.heading);
      expect(right).toBeGreaterThan(2);
      expect(right).toBeLessThan(4);
      expect(onBusRoute(campus, stop.x, stop.z)).toBe(true);
    });
    expect(onBusRoute(campus, campus.stops[0].x + 500, campus.stops[0].z + 5000)).toBe(false);
  });

  it("is missing, rather than broken, if the timetable hasn't got the route", () => {
    expect(busRouteFrom(transit, 'No Such Route')).toBeNull();
    expect(busRouteFrom({ ...transit, trips: [] })).toBeNull();
  });
});

describe('a bus trip', () => {
  it('waits, clock and all, until you pull away; then the clock runs at double speed', () => {
    const run = new BusRun(straight, () => 0.5);
    run.update(5, at(0));
    expect(run.clock).toBe(36000);
    run.started = true;
    run.update(5, at(10));
    expect(run.clock).toBe(36010);
  });

  it('opens the doors once you stop at the stop, holds the bus, then sends you to the next', () => {
    const run = going();
    expect(run.update(0.1, at(498))).toBeNull();
    const event = run.update(0.1, at(500, { speed: 0 }));
    expect(event).toMatchObject({ kind: 'arrived', points: 10 });
    expect(run.held).toBe(true);
    expect(run.aboard).toBeGreaterThanOrEqual(0);
    let closed: RunEvent | null = null;
    for (let i = 0; i < 100 && !closed; i++) closed = run.update(0.1, at(500, { speed: 0 }));
    expect(closed).toEqual({ kind: 'doors-closed' });
    expect(run.held).toBe(false);
    expect(run.target?.name).toBe('Stop 2');
  });

  it("doesn't count stopping short, or facing the wrong way", () => {
    const run = going();
    expect(run.update(0.1, at(485, { speed: 0 }))).toBeNull();
    expect(run.update(0.1, at(500, { speed: 0, heading: -Math.PI / 2 }))).toBeNull();
  });

  it('counts a stop you drive past as missed, with no points', () => {
    const run = going();
    let missed: RunEvent | null = null;
    for (let x = 0; x < 600 && !missed; x += 5) missed = run.update(0.1, at(x));
    expect(missed).toMatchObject({ kind: 'missed', stop: { name: 'Stop 1' } });
    expect(run.next).toBe(2);
    expect(run.score).toBe(0);
  });

  it('takes a point for each jolt, one at a time, and pays less for being late', () => {
    const run = going();
    expect(run.update(0.1, at(100, { slowing: 7 }))).toEqual({ kind: 'jolt', why: 'braking' });
    expect(run.update(0.1, at(101, { slowing: 7 }))).toBeNull();
    run.update(2, at(110));
    expect(run.update(0.1, at(118, { cornering: 5 }))).toBeNull();
    expect(run.update(0.2, at(120, { cornering: 5 }))).toEqual({ kind: 'jolt', why: 'corner' });
    expect(run.update(0.1, at(500, { speed: 0 }))).toMatchObject({ points: 8 });
    expect([timePoints(-90), timePoints(60), timePoints(61), timePoints(600)]).toEqual([5, 5, 3, 1]);
    expect([lateWords(-30), lateWords(180)]).toEqual(['on time', '3 min late']);
  });

  it('finds its way again after leaving the route and coming back further on', () => {
    const run = going();
    run.update(0.1, at(50));
    run.update(0.1, at(200, { z: 300 }));
    expect(run.progress).toBeCloseTo(50);
    run.update(0.1, at(420));
    expect(run.progress).toBeCloseTo(420);
  });

  it('finishes at the last stop, everyone off', () => {
    const run = going();
    run.update(0.1, at(500, { speed: 0 }));
    run.update(20, at(500, { speed: 0 }));
    expect(run.update(0.1, at(1000, { speed: 0 }))).toMatchObject({ kind: 'finished', score: 20 });
    expect(run.aboard).toBe(0);
    expect(run.target).toBeNull();
  });
});

/** Drives the Campus Route following the arrow, never faster than `cruise`, slowing for corners and stops. */
function drive(cruise: number) {
  const run = new BusRun(campus, () => 0.5);
  const events: RunEvent[] = [];
  let car: CarState = { x: campus.stops[0].x, z: campus.stops[0].z, heading: campus.stops[0].heading, speed: 0 };
  let steer = 0;
  run.started = true;
  const dt = 1 / 30;
  for (let t = 0; t < 1500 && !run.finished; t += dt) {
    const aim = (ahead: number) => {
      const p = pointOn(campus.line, Math.min(run.progress + ahead, campus.line.d.at(-1)!));
      return { x: p.x - Math.cos(p.heading) * 2, z: p.z + Math.sin(p.heading) * 2, heading: p.heading };
    };
    const to = run.toGo < 9 ? run.target! : aim(9);
    const off = Math.atan2(to.x - car.x, to.z - car.z) - car.heading;
    const turn = Math.atan2(Math.sin(off), Math.cos(off));
    const bend = Math.max(...[8, 16, 24].map((d) => Math.abs(Math.sin((aim(d).heading - car.heading) / 2))));
    const want = Math.min(cruise, Math.max(4, cruise + 1 - bend * 14), 1.2 + Math.sqrt(2 * 2.5 * Math.max(0, run.toGo - 1)));
    const pedal = run.held ? 0 : run.toGo < 3 ? (car.speed > 0.3 ? -0.53 : 0) : car.speed > want + 0.5 ? -0.53 : car.speed < Math.max(2, want) ? 1 : 0;
    steer = easeSteer(steer, Math.max(-1, Math.min(1, -turn * 2.5)), dt, car.speed, BUS.handling);
    const next = stepCar(car, { pedal, steer }, dt, true, BUS.handling);
    if (run.held) next.speed = 0;
    const event = run.update(dt, {
      ...next, knock: 0, slowing: (car.speed - next.speed) / dt,
      cornering: Math.abs(Math.sin(next.heading - car.heading) * next.speed) / dt,
    });
    if (event) events.push(event);
    car = event?.kind === 'arrived' ? { ...next, speed: 0 } : next;
  }
  return { run, events };
}

describe('the Campus Route in the bus', () => {
  it('can be driven to every stop, on time and smoothly, at a steady 25 mph', () => {
    const { run, events } = drive(11.5);
    expect(run.finished).toBe(true);
    expect(events.filter((e) => e.kind === 'missed')).toEqual([]);
    expect(run.score).toBeGreaterThanOrEqual(90);
  });

  it('is late if you dawdle', () => {
    const { run } = drive(6);
    expect(run.finished).toBe(true);
    expect(run.score).toBeLessThan(90);
  });
});

describe('the best score', () => {
  it('is kept when beaten, and ignores nonsense in storage', () => {
    const data = new Map<string, string>([['pullman-live:drive-bus:test', 'lots']]);
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const best = new BestRun(straight, storage);
    expect(best.best).toBeNull();
    expect(best.record(0)).toBe(false);
    expect(best.record(70)).toBe(true);
    expect(best.record(60)).toBe(false);
    expect(new BestRun(straight, storage).best).toBe(70);
  });
});

describe('the bus you drive', () => {
  it("isn't one of the cars to pick, and has four wheels that turn and a pair of lamps at each end", () => {
    expect(CARS).not.toContain(BUS);
    const model = flattenCar(CAR_MODELS.bus.build());
    model.computeBoundingBox();
    const size = model.boundingBox!.getSize(new THREE.Vector3());
    expect(size.z).toBeGreaterThan(10);
    expect(size.z).toBeLessThan(11);
    expect(model.userData.lamps.front).toHaveLength(2);
    expect(model.userData.lamps.back[0][2]).toBeLessThan(0);
    const { wheels } = takeWheels(model);
    expect(wheels).toHaveLength(4);
    expect(wheels.filter((w) => w.front)).toHaveLength(2);
  });

  it('carries where the painting goes on its body and windows, the front of the picture at its front', () => {
    const { body } = takeWheels(flattenCar(CAR_MODELS.bus.build()));
    const at = body.getAttribute('position'), wrapAt = body.getAttribute('wrapAt'), film = body.getAttribute('film'), glow = body.getAttribute('glow');
    expect([wrapAt.count, film.count, glow.count]).toEqual([at.count, at.count, at.count]);
    let painted = 0, filmed = 0, lit = 0;
    for (let i = 0; i < at.count; i++) {
      expect(wrapAt.getZ(i)).toBeCloseTo(-at.getZ(i), 4);
      expect(wrapAt.getX(i)).toBeCloseTo(-at.getX(i), 4);
      if (film.getX(i) === 1) painted++; else if (film.getX(i) > 0) filmed++;
      if (glow.getX(i) > 0) lit++;
    }
    expect(Math.min(painted, filmed, lit)).toBeGreaterThan(50);
    // The cars have no painting to carry.
    expect(flattenCar(CAR_MODELS.taxi.build()).getAttribute('film')).toBeUndefined();
  });
});
