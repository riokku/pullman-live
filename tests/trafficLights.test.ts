import { readFileSync } from 'node:fs';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import {
  ARM_HEIGHT,
  CYCLE,
  TIMING,
  approaches,
  armShape,
  clearGround,
  headShape,
  lensShape,
  lightAt,
  poleShape,
  signalPoles,
} from '../src/trafficLights';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as {
  roads: MapRoad[];
  buildings: MapBuilding[];
  signals: number[];
};
const poles = signalPoles(map);

/** A plain crossroads: one street east–west, one north–south, both 10 m wide, meeting at the origin. */
const cross: MapRoad[] = [
  { p: [-60, 0, 0, 0, 60, 0], w: 10, k: 'major', n: 'Main' },
  { p: [0, -60, 0, 60], w: 10, k: 'major', n: 'Grand' },
];

describe('the ways into a signalled junction', () => {
  it('finds four ways at a crossroads, whether the signal sits on a corner of the street or partway along it', () => {
    const ways = approaches(0, 0, cross);
    expect(ways).toHaveLength(4);
    const dirs = ways.map((w) => `${Math.round(w.dx)},${Math.round(w.dz)}`).sort();
    expect(dirs).toEqual(['-1,0', '0,-1', '0,1', '1,0']);
  });

  it('counts a street that ends at the junction once', () => {
    const tee: MapRoad[] = [cross[0], { p: [0, 0, 0, 60], w: 8, k: 'minor' }];
    expect(approaches(0, 0, tee)).toHaveLength(3);
  });

  it('ignores footpaths', () => {
    const withPath: MapRoad[] = [...cross, { p: [-30, -30, 30, 30], w: 2, k: 'path' }];
    expect(approaches(0, 0, withPath)).toHaveLength(4);
  });
});

describe('the signal poles', () => {
  const crossPoles = signalPoles({ roads: cross, signals: [0, 0] });

  it('stands one pole per way in, on the far side of the junction and behind the curb', () => {
    expect(crossPoles).toHaveLength(4);
    for (const pole of crossPoles) {
      // Clear of both streets' edges (5 m from each middle line) and past the junction.
      expect(Math.abs(pole.x)).toBeGreaterThan(5.5);
      expect(Math.abs(pole.z)).toBeGreaterThan(5.5);
    }
  });

  it('reaches each arm back over the lanes of the traffic it faces, to the middle of them', () => {
    for (const pole of crossPoles) {
      const endX = pole.x + Math.sin(pole.heading) * pole.reach;
      const endZ = pole.z + Math.cos(pole.heading) * pole.reach;
      // The head hangs over one street, a quarter of its width from the middle line (on the incoming side).
      const overEastWest = Math.abs(Math.abs(endZ) - 2.5) < 0.01;
      const overNorthSouth = Math.abs(Math.abs(endX) - 2.5) < 0.01;
      expect(overEastWest || overNorthSouth).toBe(true);
    }
  });

  it('takes turns: the ways along one street in one group, the ways across it in the other', () => {
    const groups = crossPoles.map((p) => p.group).sort();
    expect(groups).toEqual([0, 0, 1, 1]);
  });

  it('puts poles at all 25 signalled junctions in Pullman, at least three at each', () => {
    expect(map.signals.length / 2).toBe(25);
    for (let j = 0; j < 25; j++) expect(poles.filter((p) => p.junction === j).length).toBeGreaterThanOrEqual(3);
  });

  it('keeps every real pole out of the streets and out of buildings', () => {
    for (const pole of poles) {
      const isClear = clearGround(map.signals[pole.junction * 2], map.signals[pole.junction * 2 + 1], map);
      expect(isClear(pole.x, pole.z)).toBe(true);
    }
  });

  it('never stands two poles on top of each other', () => {
    for (let i = 0; i < poles.length; i++) {
      for (let j = i + 1; j < poles.length; j++) expect(Math.hypot(poles[i].x - poles[j].x, poles[i].z - poles[j].z)).toBeGreaterThan(3.9);
    }
  });

  it('reaches no arm absurdly short or long', () => {
    for (const pole of poles) {
      expect(pole.reach).toBeGreaterThan(2);
      expect(pole.reach).toBeLessThan(14);
    }
  });
});

describe('the light cycle', () => {
  it('shows green, then amber, then red for each turn', () => {
    expect(lightAt(0, 0)).toBe('green');
    expect(lightAt(0, TIMING.green + 1)).toBe('amber');
    expect(lightAt(0, TIMING.green + TIMING.amber + 1)).toBe('red');
  });

  it('never shows green to both turns at once, and leaves an all-red pause between them', () => {
    for (let t = 0; t < CYCLE; t += 0.25) {
      expect(lightAt(0, t) !== 'red' && lightAt(1, t) !== 'red').toBe(false);
    }
    const pause = TIMING.green + TIMING.amber + 0.5;
    expect([lightAt(0, pause), lightAt(1, pause)]).toEqual(['red', 'red']);
  });

  it('repeats every cycle, for any time at all', () => {
    for (const t of [3, 21, 25.5, 40]) {
      expect(lightAt(1, t + CYCLE * 7)).toBe(lightAt(1, t));
      expect(lightAt(0, t - CYCLE * 3)).toBe(lightAt(0, t));
    }
  });
});

describe('the shapes', () => {
  const top = (g: THREE.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!);

  it('stands the pole on the ground, tall enough for the arm', () => {
    const b = top(poleShape());
    expect(b.min.y).toBeCloseTo(0, 5);
    expect(b.max.y).toBeGreaterThan(ARM_HEIGHT);
  });

  it('runs the arm one metre out along +z at arm height', () => {
    const b = top(armShape());
    expect(b.min.z).toBeCloseTo(0, 5);
    expect(b.max.z).toBeCloseTo(1, 5);
    expect((b.min.y + b.max.y) / 2).toBeCloseTo(ARM_HEIGHT, 1);
  });

  it('hangs the head under the arm with its lenses on the front, red on top and green at the bottom', () => {
    const head = top(headShape());
    // Its clamp tucks into the arm (0.06 m thick at most), no higher.
    expect(head.max.y).toBeLessThanOrEqual(ARM_HEIGHT + 0.06);
    const red = top(lensShape('red')), amber = top(lensShape('amber')), green = top(lensShape('green'));
    expect(red.min.x).toBeGreaterThan(0);
    expect(red.max.y).toBeGreaterThan(amber.max.y);
    expect(amber.max.y).toBeGreaterThan(green.max.y);
    expect(green.min.y).toBeGreaterThan(head.min.y);
  });
});
