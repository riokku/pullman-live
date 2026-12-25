import { describe, expect, it } from 'vitest';
import { buildBuildings, type HouseDoor } from '../src/buildings';
import type { MapBuilding, MapRoad } from '../src/data';
import { flightRailings, flightSteps, frontWalkPlaces, rayIntoStretch, stepGeometry, STEP_DEPTH } from '../src/frontWalks';
import { frontDoor } from '../src/houseKit';
import type { Terrain } from '../src/terrain';

/** A 10 m × 8 m house with its corners anticlockwise seen from above (as `footprint` gives them). */
const HOUSE: [number, number][] = [[0, 8], [10, 8], [10, 0], [0, 0]];

/** A door at the origin, facing south (+z), its sill 0.25 m up. */
const DOOR: HouseDoor = { x: 0, z: 0, nx: 0, nz: 1, floor: 0.25 };
/** A street running east-west 15 m south of the door: its curb's back is 15 − 4 − 0.25 = 10.75 m out. */
const STREET: MapRoad = { k: 'minor', w: 8, p: [-50, 15, 50, 15] };

describe('front doors', () => {
  it('are on the wall facing the street, a little before its middle, facing out', () => {
    const door = frontDoor(HOUSE, [5, 20]);
    expect(door).not.toBeNull();
    // The south wall (z = 8), facing south.
    expect(door!.z).toBeCloseTo(8);
    expect(door!.nx).toBeCloseTo(0);
    expect(door!.nz).toBeCloseTo(1);
    expect(door!.x).toBeGreaterThan(0.8);
    expect(door!.x).toBeLessThan(9.2);
  });

  it('turn to face the street on the other side', () => {
    const door = frontDoor(HOUSE, [5, -20]);
    expect(door!.z).toBeCloseTo(0);
    expect(door!.nz).toBeCloseTo(-1);
  });

  it('are left off sheds', () => {
    expect(frontDoor([[0, 5], [5, 5], [5, 0], [0, 0]], [2, 20])).toBeNull();
  });
});

describe('the houses', () => {
  const flat = { step: 8, heightAt: () => 10 } as unknown as Terrain;
  const outline = (x: number): number[] => [x, 0, x + 10, 0, x + 10, 8, x, 8, x, 0];

  it('tell where their front doors are, at their floor', () => {
    const { frontDoors } = buildBuildings([{ p: outline(0), h: 6, k: 'house' }], flat, [STREET]);
    expect(frontDoors).toHaveLength(1);
    expect(frontDoors[0].nz).toBeCloseTo(1);
    expect(frontDoors[0].floor).toBeCloseTo(10.25);
  });

  it('but not the apartment buildings or shops', () => {
    const { frontDoors } = buildBuildings([{ p: outline(0), h: 12, k: 'apartments' }, { p: outline(30), h: 6, k: 'retail' }], flat, [STREET]);
    expect(frontDoors).toHaveLength(0);
  });
});

describe('a ray into a stretch of street', () => {
  const stretch = { x0: -10, z0: 10, x1: 10, z1: 10, half: 3, owner: 0 };

  it('meets its band', () => {
    expect(rayIntoStretch(0, 0, 0, 1, stretch)).toBeCloseTo(7);
  });

  it('is zero when it starts on it, and never meets it going the other way or alongside', () => {
    expect(rayIntoStretch(0, 9, 0, 1, stretch)).toBe(0);
    expect(rayIntoStretch(0, 0, 0, -1, stretch)).toBe(Infinity);
    expect(rayIntoStretch(0, 0, 1, 0, stretch)).toBe(Infinity);
  });

  it('meets its round ends', () => {
    // Straight at the east end from further east.
    expect(rayIntoStretch(20, 10, -1, 0, stretch)).toBeCloseTo(7);
  });
});

describe('front walks', () => {
  const place = (opts: { trees?: { x: number; z: number }[]; bushes?: { x: number; z: number; radius: number }[]; buildings?: MapBuilding[]; roads?: MapRoad[] } = {}) =>
    frontWalkPlaces([DOOR], opts.buildings ?? [], opts.roads ?? [STREET], opts.trees ?? [], opts.bushes ?? []);

  it('run from the step straight out to the curb', () => {
    const [walk] = place();
    expect(walk.out).toBeCloseTo(10.8, 1);
  });

  it('are left off where no street is near enough ahead, keeping the step', () => {
    const [walk] = place({ roads: [{ k: 'minor', w: 8, p: [-50, 40, 50, 40] }] });
    expect(walk.out).toBe(0);
    const [behind] = place({ roads: [{ k: 'minor', w: 8, p: [-50, -15, 50, -15] }] });
    expect(behind.out).toBe(0);
  });

  it('are left off where a tree, a bush or a building is in the way, keeping the step', () => {
    expect(place({ trees: [{ x: 0.3, z: 6 }] })[0].out).toBe(0);
    expect(place({ bushes: [{ x: -0.4, z: 4, radius: 1 }] })[0].out).toBe(0);
    expect(place({ buildings: [{ p: [-3, 7, 3, 7, 3, 4, -3, 4, -3, 7], h: 3, k: 'garage' }] })[0].out).toBe(0);
    // A tree well off to the side is fine.
    expect(place({ trees: [{ x: 3, z: 6 }] })[0].out).toBeGreaterThan(10);
  });

  it('stop where they meet a driveway, running just onto it', () => {
    // A driveway crossing the walk's line 6 m out (3 m wide, so its near edge is 4.5 m out).
    const across = { x0: -5, z0: 6, x1: 5, z1: 6 };
    const [walk] = frontWalkPlaces([DOOR], [], [STREET], [], [], [across]);
    expect(walk.out).toBeGreaterThan(4.5);
    expect(walk.out).toBeLessThan(5);
    // One off to the side doesn't touch it.
    const [clear] = frontWalkPlaces([DOOR], [], [STREET], [], [], [{ x0: 3, z0: 0, x1: 3, z1: 15 }]);
    expect(clear.out).toBeCloseTo(10.8, 1);
  });

  it('are left off where a driveway passes right by the step, keeping the step', () => {
    const [walk] = frontWalkPlaces([DOOR], [], [STREET], [], [], [{ x0: -5, z0: 2.6, x1: 5, z1: 2.6 }]);
    expect(walk.out).toBe(0);
  });

  it('lose their step too where a tree stands on it', () => {
    expect(place({ trees: [{ x: 0.2, z: STEP_DEPTH / 2 }] })).toHaveLength(0);
  });
});

describe('front steps', () => {
  const triangles = (floor: number) => stepGeometry([{ ...DOOR, floor, out: 0 }], () => 0).getAttribute('position').count / 3;

  it('are one block up to a low sill, and two where the door stands high', () => {
    expect(triangles(0.25)).toBe(8);
    expect(triangles(0.9)).toBe(16);
  });

  it('reach up to the sill', () => {
    const positions = stepGeometry([{ ...DOOR, floor: 0.25, out: 0 }], () => 0).getAttribute('position');
    let top = -Infinity;
    for (let i = 0; i < positions.count; i++) top = Math.max(top, positions.getY(i));
    expect(top).toBeCloseTo(0.24);
  });
});

describe('flights of steps', () => {
  const high = { ...DOOR, floor: 2, out: 10 };

  it('go from a high door down to its walk, one step at a time', () => {
    const steps = flightSteps(high, () => 0);
    expect(2 - steps * 0.18).toBeGreaterThan(0);
    expect(2 - steps * 0.18).toBeLessThan(0.2);
  });

  it('are longer where the ground falls away', () => {
    const out = (x: number, z: number) => (x - DOOR.x) * DOOR.nx + (z - DOOR.z) * DOOR.nz;
    expect(flightSteps(high, (x, z) => -0.2 * out(x, z))).toBeGreaterThan(flightSteps(high, () => 0));
  });

  it('are left out for a low door, without a walk, and where the walk is too short', () => {
    expect(flightSteps({ ...high, floor: 0.5 }, () => 0)).toBe(0);
    expect(flightSteps({ ...high, out: 0 }, () => 0)).toBe(0);
    expect(flightSteps({ ...high, out: 3 }, () => 0)).toBe(0);
  });

  it('go down to the grass where the ground in front is clear but there is no walk', () => {
    expect(flightSteps({ ...high, out: 0, room: 7 }, () => 0)).toBe(flightSteps(high, () => 0));
    expect(flightSteps({ ...high, out: 0, room: 2 }, () => 0)).toBe(0);
  });

  it('have railings on both sides, of the landing and the steps, once they are tall', () => {
    expect(flightRailings([high], () => 0)).toHaveLength(4);
    expect(flightRailings([{ ...high, floor: 0.8 }], () => 0)).toHaveLength(0);
  });

  it('have handrails that face outward', () => {
    const shape = stepGeometry([high], () => 0), p = shape.getAttribute('position'), n = shape.getAttribute('normal');
    let highest = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > p.getY(highest)) highest = i;
    expect(p.getY(highest)).toBeCloseTo(1.99 + 0.95 + 0.03);
    expect(Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getY(i) > 2.9 && n.getY(i) < -0.1)).toHaveLength(0);
  });
});
