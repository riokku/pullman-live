import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import {
  bagStationShape,
  backlessBenchShape,
  dogParkAndBenchCircles,
  dogRun,
  dogRuns,
  GATE_WIDTH,
  gateShape,
  inDogPark,
  parkBenchSpots,
  RUN_FENCE_HEIGHT,
} from '../src/dogParksAndBenches';

type Road = MapData['roads'][number];
const path = (p: number[]): Road => ({ k: 'path', w: 2, p }) as Road;
// A 20 × 10 m run, with a path along its south side 5 m away.
const run = [0, 0, 20, 0, 20, 10, 0, 10, 0, 0];
const southPath = path([-30, 15, 50, 15]);

describe('dog parks', () => {
  it('fences a run all the way round but for a gate on the side nearest a path', () => {
    const laid = dogRun(run, [southPath]);
    expect(laid).not.toBeNull();
    const { fence, gate } = laid!;
    expect(fence.k).toBe('chain');
    expect(fence.h).toBe(RUN_FENCE_HEIGHT);
    // The gate is on the south side (z = 10), clear of the corners.
    expect(gate.z).toBeCloseTo(10, 5);
    expect(gate.x).toBeGreaterThan(GATE_WIDTH / 2);
    expect(gate.x).toBeLessThan(20 - GATE_WIDTH / 2);
    // The fence starts and ends either side of the gate, the gate's width apart, and turns every corner.
    const p = fence.p;
    const [sx, sz, ex, ez] = [p[0], p[1], p[p.length - 2], p[p.length - 1]];
    expect(Math.hypot(sx - ex, sz - ez)).toBeCloseTo(GATE_WIDTH, 5);
    expect(sz).toBeCloseTo(10, 5);
    expect(ez).toBeCloseTo(10, 5);
    expect(p.length / 2).toBe(6);
    // Its length is the outline's, less the gate.
    let length = 0;
    for (let i = 0; i + 3 < p.length; i += 2) length += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
    expect(length).toBeCloseTo(60 - GATE_WIDTH, 5);
  });

  it('puts the bag station inside the run, by the gate', () => {
    const { station, gate } = dogRun(run, [southPath])!;
    expect(inDogPark(station.x, station.z, [run])).toBe(true);
    expect(Math.hypot(station.x - gate.x, station.z - gate.z)).toBeLessThan(2);
  });

  it('moves the gate when the path is on another side', () => {
    const { gate } = dogRun(run, [path([-5, -20, -5, 30])])!;
    expect(gate.x).toBeCloseTo(0, 5);
  });

  it('lays out every mapped run and tells inside from out', () => {
    expect(dogRuns({ roads: [southPath], dogParks: [run, run.map((v) => v + 100)] })).toHaveLength(2);
    expect(dogRuns({ roads: [] })).toHaveLength(0);
    expect(inDogPark(10, 5, [run])).toBe(true);
    expect(inDogPark(10, 12, [run])).toBe(false);
  });
});

describe('park benches', () => {
  it('turns a bench to face the nearest path, and keeps whether it has a back', () => {
    const map = { roads: [southPath], buildings: [], benches: [{ x: 5, z: 5 }, { x: 8, z: 5, n: 1 as const }] };
    const [withBack, backless] = parkBenchSpots(map);
    // Facing +z, towards the path at z = 15.
    expect(Math.sin(withBack.heading)).toBeCloseTo(0, 5);
    expect(Math.cos(withBack.heading)).toBeCloseTo(1, 5);
    expect(withBack.back).toBe(true);
    expect(backless.back).toBe(false);
  });

  it('gives the car a pair of circles along each bench, across the way it faces', () => {
    const [bench] = parkBenchSpots({ roads: [southPath], buildings: [], benches: [{ x: 5, z: 5 }] });
    const circles = dogParkAndBenchCircles([bench], []);
    expect(circles).toHaveLength(2);
    // Facing the path (+z), the bench runs along x.
    expect(circles[0].z).toBeCloseTo(5, 5);
    expect(Math.abs(circles[0].x - circles[1].x)).toBeCloseTo(0.9, 5);
  });
});

describe('dog park and bench models', () => {
  const size = (g: ReturnType<typeof gateShape>) => {
    g.computeBoundingBox();
    return g.boundingBox!;
  };

  it('keeps a backless bench low and the gate as wide as its gap', () => {
    expect(size(backlessBenchShape()).max.y).toBeLessThan(0.5);
    const gate = size(gateShape());
    expect(gate.max.x - gate.min.x).toBeCloseTo(GATE_WIDTH + 0.09, 2);
    expect(gate.max.y).toBeGreaterThan(RUN_FENCE_HEIGHT);
  });

  it('stands the bag station on the ground, about chest high', () => {
    const station = size(bagStationShape());
    expect(station.min.y).toBeGreaterThanOrEqual(-0.11);
    expect(station.max.y).toBeGreaterThan(1.3);
    expect(station.max.y).toBeLessThan(1.6);
  });
});
