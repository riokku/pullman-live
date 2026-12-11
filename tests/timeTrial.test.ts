import { describe, expect, it } from 'vitest';
import { stepCar, type CarState } from '../src/drive/car';
import { TAXI } from '../src/drive/cars';
import {
  along, BestLap, COUNTDOWN, courseFrom, crosses, DOWNTOWN, DOWNTOWN_PATH, gapWords, lapKeyFor, lapWords, readLap, TimeTrial,
  type Gate, type Point,
} from '../src/drive/timeTrial';

/** A square loop, 100 m a side, driven anticlockwise from the origin. */
const SQUARE: Point[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
const square = courseFrom('square', 'Square', SQUARE, 4);

function memory(): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

/** Drives a run along the loop's line at `speed`, 60 frames a second, and returns what happened. */
function lap(trial: TimeTrial, path: readonly Point[], speed: number) {
  const events = [];
  let d = 23; // where the car waits
  let { x, z } = along(path, d);
  for (let frame = 0; frame < 60 * 600 && !trial.finished; frame++) {
    if (trial.running) d += speed / 60;
    const next = along(path, d);
    const event = trial.update(1 / 60, x, z, next.x, next.z);
    if (event) events.push(event);
    ({ x, z } = next);
  }
  return events;
}

describe('a gate', () => {
  const gate: Gate = { x: 0, z: 0, dx: 1, dz: 0, half: 5 };

  it('counts driving through it forwards, within its width', () => {
    expect(crosses(gate, -1, 2, 1, 2)).toBe(true);
    expect(crosses(gate, -0.5, -4.9, 0.5, -4.9)).toBe(true);
  });

  it("doesn't count going round its end, backing through it, or stopping short", () => {
    expect(crosses(gate, -1, 6, 1, 6)).toBe(false);
    expect(crosses(gate, 1, 0, -1, 0)).toBe(false);
    expect(crosses(gate, -2, 0, -1, 0)).toBe(false);
  });
});

describe('a course', () => {
  it('puts the gates evenly round, the last at the start line, each facing the way round', () => {
    expect(square.length).toBe(400);
    expect(square.gates).toHaveLength(4);
    const finish = square.gates[3];
    expect(finish.x).toBeCloseTo(20);
    expect(finish.z).toBeCloseTo(0);
    expect(finish.dx).toBeCloseTo(1);
    // The first gate is on the second side, a quarter of the way round, facing along it.
    expect(square.gates[0].x).toBeCloseTo(100);
    expect(square.gates[0].z).toBeCloseTo(20);
    expect(square.gates[0].dz).toBeCloseTo(1);
  });

  it('starts the car just past the start line, facing the way round', () => {
    expect(square.start.x).toBeCloseTo(23);
    expect(square.start.z).toBeCloseTo(0);
    // Facing +x: the car moves by (sin heading, cos heading).
    expect(Math.sin(square.start.heading)).toBeCloseTo(1);
  });

  it('goes round downtown for about 830 m, through 8 gates on its streets', () => {
    expect(DOWNTOWN.length).toBeGreaterThan(780);
    expect(DOWNTOWN.length).toBeLessThan(880);
    expect(DOWNTOWN.gates).toHaveLength(8);
    // Every gate sits on the loop's line.
    for (const gate of DOWNTOWN.gates) {
      const closest = Math.min(...Array.from({ length: 900 }, (_, i) => {
        const p = along(DOWNTOWN_PATH, i);
        return Math.hypot(p.x - gate.x, p.z - gate.z);
      }));
      expect(closest).toBeLessThan(1.5);
    }
    // The car starts on Main Street, east of Grand Avenue, facing east.
    expect(DOWNTOWN.start.x).toBeGreaterThan(-360);
    expect(DOWNTOWN.start.x).toBeLessThan(-330);
    expect(Math.sin(DOWNTOWN.start.heading)).toBeGreaterThan(0.95);
  });
});

describe('a timed run', () => {
  it('counts down 3-2-1, then goes, with the clock still until then', () => {
    const trial = new TimeTrial(square);
    const events = [];
    for (let t = 0; t < COUNTDOWN + 0.05; t += 1 / 60) {
      const event = trial.update(1 / 60, 23, 0, 23, 0);
      if (event) events.push(event);
    }
    expect(events).toEqual([{ kind: 'count', left: 2 }, { kind: 'count', left: 1 }, { kind: 'go' }]);
    expect(trial.running).toBe(true);
    expect(trial.time).toBeLessThan(0.1);
  });

  it('passes each gate in turn and stops the clock at the finish', () => {
    const trial = new TimeTrial(square);
    const events = lap(trial, SQUARE, 20);
    const gates = events.filter((e) => e.kind === 'gate');
    expect(gates.map((e) => e.kind === 'gate' && e.index)).toEqual([0, 1, 2]);
    const finish = events.at(-1);
    expect(finish?.kind).toBe('finish');
    // 400 m at 20 m/s, less the 3 m it starts past the line.
    expect(trial.time).toBeCloseTo(397 / 20, 1);
    expect(trial.splits).toHaveLength(4);
    expect(trial.target).toBeNull();
  });

  it('needs the gates in order: crossing the finish early does nothing', () => {
    const trial = new TimeTrial(square);
    trial.countdown = 0;
    // Back up behind the start line and drive through it again, before any other gate.
    expect(trial.update(1 / 60, 15, 0, 25, 0)).toBeNull();
    expect(trial.next).toBe(0);
  });

  it('times the downtown loop at about 55 s for a car averaging 15 m/s', () => {
    const trial = new TimeTrial(DOWNTOWN);
    lap(trial, DOWNTOWN_PATH, 15);
    expect(trial.finished).toBe(true);
    expect(trial.time).toBeGreaterThan(50);
    expect(trial.time).toBeLessThan(60);
  });

  it('can be driven by the taxi following the loop', () => {
    // A crude driver: steer towards a point 15 m further along the line, holding 12 m/s.
    let car: CarState = { x: DOWNTOWN.start.x, z: DOWNTOWN.start.z, heading: DOWNTOWN.start.heading, speed: 0 };
    const trial = new TimeTrial(DOWNTOWN);
    let d = 23;
    for (let frame = 0; frame < 60 * 180 && !trial.finished; frame++) {
      while (Math.hypot(along(DOWNTOWN_PATH, d).x - car.x, along(DOWNTOWN_PATH, d).z - car.z) < 15) d += 1;
      const aim = along(DOWNTOWN_PATH, d);
      const want = Math.atan2(aim.x - car.x, aim.z - car.z);
      const off = Math.atan2(Math.sin(car.heading - want), Math.cos(car.heading - want));
      const steer = Math.max(-1, Math.min(1, off * 3));
      const pedal = trial.running ? (car.speed < 12 ? 1 : 0) : 0;
      const next = stepCar(car, { pedal, steer }, 1 / 60, true, TAXI.handling);
      trial.update(1 / 60, car.x, car.z, next.x, next.z);
      car = trial.running || trial.finished ? next : car;
    }
    expect(trial.finished).toBe(true);
    expect(trial.splits).toHaveLength(8);
  });
});

describe('best laps', () => {
  it('keeps each car its own best for each course, only when quicker', () => {
    const store = memory();
    const best = new BestLap(square, 'taxi', store);
    expect(best.time).toBeNull();
    expect(best.gap(0, 5)).toBeNull();
    expect(best.record([5, 10, 15, 20])).toBe(true);
    expect(best.record([5, 10, 15, 21])).toBe(false);
    expect(best.time).toBe(20);
    // Ahead at the second gate by a second.
    expect(best.gap(1, 9)).toBeCloseTo(-1);
    // Read back, and kept apart from the hatchback's.
    expect(new BestLap(square, 'taxi', store).time).toBe(20);
    expect(new BestLap(square, 'hatchback', store).time).toBeNull();
    expect([...store.data.keys()]).toEqual([lapKeyFor(square, 'taxi')]);
  });

  it('ignores a saved lap that doesn\'t fit the course', () => {
    expect(readLap('{"splits":[5,10,15,20]}', 4)).toEqual({ splits: [5, 10, 15, 20] });
    expect(readLap('{"splits":[5,10,15]}', 4)).toBeNull();
    expect(readLap('{"splits":[5,4,15,20]}', 4)).toBeNull();
    expect(readLap('nonsense', 4)).toBeNull();
    expect(readLap(null, 4)).toBeNull();
  });

  it('shows times in minutes, seconds and tenths, and gaps with a sign', () => {
    expect(lapWords(52.34)).toBe('0:52.3');
    expect(lapWords(61.06)).toBe('1:01.0');
    expect(gapWords(-1.23)).toBe('−1.2 s');
    expect(gapWords(0.81)).toBe('+0.8 s');
  });
});
