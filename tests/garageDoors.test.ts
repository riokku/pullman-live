import { describe, expect, it } from 'vitest';
import type { HouseDoor } from '../src/buildings';
import type { Driveway } from '../src/driveways';
import { FROM_CORNER, FROM_FRONT_DOOR, GARAGE_DOOR_TOP, GARAGE_DOOR_WIDTH, WIDEST_GARAGE_DOOR, garageDoorPlaces, garageDoorShape, garageSpan } from '../src/garageDoors';
import { houseSlots } from '../src/houseKit';

/** A one-storey house wall's windows and front door, as buildHouse spaces them: middles along the wall. */
function wallOf(length: number): { windows: number[]; door: number } {
  const { slots, door } = houseSlots(length);
  const middles = Array.from({ length: slots }, (_, k) => ((k + 0.5) * length) / slots);
  return { windows: middles.filter((t, k) => k !== door && t >= 0.8 && length - t >= 0.8), door: middles[door] };
}

describe('where a garage door goes along the front wall', () => {
  it('is centred on the driveway on a long, plain stretch of wall', () => {
    // A 12 m wall: windows at 2 and 10 m, the front door at 6 m. A driveway at 10.2 m.
    const span = garageSpan(12, 10.2);
    expect(span).not.toBeNull();
    const [from, to] = span!;
    expect(to - from).toBeGreaterThanOrEqual(GARAGE_DOOR_WIDTH);
    expect((from + to) / 2).toBeCloseTo(10.2, 0);
  });

  it('covers the whole of any window it would cut through, and is no wider than a real garage door', () => {
    for (let length = 7; length <= 26; length += 0.1) {
      const span = garageSpan(length, length - 1.8);
      if (!span) continue;
      const [from, to] = span;
      expect(to - from).toBeLessThanOrEqual(WIDEST_GARAGE_DOOR + 1e-9);
      for (const t of wallOf(length).windows) {
        const left = t - 0.62, right = t + 0.62;   // the window's frame
        const overlaps = right > from && left < to;
        if (overlaps) expect(left >= from && right <= to, `window at ${t.toFixed(2)} on a ${length.toFixed(1)} m wall`).toBe(true);
      }
    }
  });

  it('keeps clear of the front door and the corners', () => {
    for (let length = 7; length <= 26; length += 0.1) {
      for (let at = 1; at < length - 1; at += 0.25) {
        const span = garageSpan(length, at);
        if (!span) continue;
        const [from, to] = span;
        const door = wallOf(length).door;
        expect(to <= door - 0.62 - FROM_FRONT_DOOR || from >= door + 0.62 + FROM_FRONT_DOOR).toBe(true);
        expect(from).toBeGreaterThanOrEqual(FROM_CORNER);
        expect(to).toBeLessThanOrEqual(length - FROM_CORNER);
      }
    }
  });

  it('leaves the wall as it is where there is no room', () => {
    // On a 7 m wall the front door is near the left end: a driveway there finds no room.
    expect(garageSpan(7, 1.75)).toBeNull();
    // Nor right at a corner.
    expect(garageSpan(12, 11.6)).toBeNull();
  });
});

describe('the garage doors on the map', () => {
  // A house's front wall from (0, 0) to (12, 0); the ring runs anticlockwise, so the outside is +z.
  const wall = [0, 0, 12, 0] as const;
  const frontDoor: HouseDoor = { x: 6, z: 0, nx: 0, nz: 1, floor: 100.25 };
  const garageWay: Driveway = { x0: 10.2, z0: 0.5, x1: 10.2, z1: 9, garageWall: wall };
  const flat = () => 100;

  it('puts one on the wall a driveway runs up to, facing the driveway', () => {
    const [door, ...rest] = garageDoorPlaces([garageWay], [frontDoor], flat);
    expect(rest).toEqual([]);
    expect(door.x).toBeCloseTo(10.2, 0);
    expect(door.z).toBe(0);
    // Its face (+z in its own shape) turned to look out of the wall, at the driveway.
    expect(Math.sin(door.heading)).toBeCloseTo(0);
    expect(Math.cos(door.heading)).toBeCloseTo(1);
    expect(door.bottom).toBeLessThan(100);
    expect(door.top).toBeCloseTo(frontDoor.floor + GARAGE_DOOR_TOP);
  });

  it('only where the driveway runs up to the wall, and only on a one-storey house with its front door on that wall', () => {
    const beside: Driveway = { x0: 14, z0: -5, x1: 14, z1: 9 };
    expect(garageDoorPlaces([beside], [frontDoor], flat)).toEqual([]);
    expect(garageDoorPlaces([garageWay], [], flat)).toEqual([]);
    expect(garageDoorPlaces([garageWay], [{ ...frontDoor, z: -8 }], flat)).toEqual([]);
  });

  it('leaves a wall alone where the ground falls away too far below it', () => {
    expect(garageDoorPlaces([garageWay], [frontDoor], () => 97)).toEqual([]);
  });

  it('is a light shape', () => {
    const shape = garageDoorShape();
    expect(shape.getAttribute('position').count / 3).toBeLessThan(200);
    shape.computeBoundingBox();
    expect(shape.boundingBox!.min.y).toBeCloseTo(0);
    expect(shape.boundingBox!.min.z).toBeCloseTo(0);
  });
});
