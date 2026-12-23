import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { apartmentStoreys, isStorybookApartments } from '../src/buildings';
import type { MapBuilding } from '../src/data';
import { buildHouse, frontWall, planRoof, pointInRing, type HouseSite, type Point } from '../src/houseKit';
import { SWATCH_BASE, SWATCHES } from '../src/paintedSheet';
import { buildRailings } from '../src/railings';

/** A 40 × 14 m apartment building, anticlockwise seen from above (x east, z south). */
const BLOCK: Point[] = [[0, 0], [0, 14], [40, 14], [40, 0]];

function site(over: Partial<HouseSite> = {}): HouseSite {
  return {
    ring: BLOCK, plan: planRoof(BLOCK), base: -0.6, floor: 0.25, eaves: 0.25 + 3 * 2.9, seed: 11,
    wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: [20, 40], storeys: 3, ...over,
  };
}

/** The heights (rounded to 0.1 m) of the bottom edges of every glass pane. */
function glassSills(mesh: ReturnType<typeof buildHouse>): Set<number> {
  const glass = SWATCH_BASE + SWATCHES.indexOf('glass');
  const lows = new Set<number>();
  for (let t = 0; t < mesh.painted.length; t += 3) {
    if (mesh.painted[t] !== glass) continue;
    const ys = [0, 1, 2].map((k) => mesh.positions[(t + k) * 3 + 1]);
    lows.add(Math.round(Math.min(...ys) * 10) / 10);
  }
  return lows;
}

describe('storybook apartment buildings', () => {
  it('counts floors from the height in the map data', () => {
    expect(apartmentStoreys(11)).toBe(3); // most of Pullman's apartment buildings
    expect(apartmentStoreys(7.8)).toBe(2);
    expect(apartmentStoreys(14.6)).toBe(4);
    expect(apartmentStoreys(3)).toBe(2);
    expect(apartmentStoreys(40)).toBe(6);
  });

  it('is only for buildings tagged as apartments, below tower height and without a shop pin', () => {
    const building = (k: string, h = 11): MapBuilding => ({ p: [0, 0, 0, 14, 40, 14, 40, 0], h, k });
    expect(isStorybookApartments(building('apartments'))).toBe(true);
    expect(isStorybookApartments(building('dormitory'))).toBe(false);
    expect(isStorybookApartments(building('hotel'))).toBe(false);
    expect(isStorybookApartments(building('apartments', 30))).toBe(false);
    expect(isStorybookApartments(building('apartments'), true)).toBe(false);
  });

  it('has a row of windows on every floor', () => {
    const sills = glassSills(buildHouse(site()));
    for (const floor of [0, 1, 2]) expect(sills.has(Math.round((0.25 + floor * 2.9 + 0.8) * 10) / 10)).toBe(true);
  });

  it('has several entry doors along a long front wall facing the street', () => {
    const door = SWATCH_BASE + SWATCHES.indexOf('wood');
    const mesh = buildHouse(site());
    const doorX: number[] = [];
    for (let v = 0; v < mesh.painted.length; v++) {
      if (mesh.painted[v] === door && mesh.positions[v * 3 + 1] < 0.3) {
        expect(mesh.positions[v * 3 + 2]).toBeGreaterThan(14); // on the south wall, facing the street
        doorX.push(mesh.positions[v * 3]);
      }
    }
    // Doors are about a metre wide, so corners more than 3 m apart belong to different doors.
    const sorted = doorX.sort((a, b) => a - b);
    const doors = 1 + sorted.filter((x, i) => i > 0 && x - sorted[i - 1] > 3).length;
    expect(doors).toBeGreaterThanOrEqual(2); // a 40 m front: an entry every 16 metres or so
  });

  it('climbs to its upper floors by stairs that turn back halfway up each storey', () => {
    const { railings } = buildHouse(site());
    const flights = railings!.map(({ from, to }) => [from, to].sort((a, b) => a[1] - b[1])).filter(([low, high]) => high[1] - low[1] > 0.5);
    expect(flights).toHaveLength(4); // two flights a storey, for two storeys
    for (let k = 0; k < 4; k += 2) {
      const [[lowA, highA], [lowB, highB]] = [flights[k], flights[k + 1]];
      // The second starts at the landing where the first ends, and goes back the other way, beside it.
      expect(lowB[1]).toBeCloseTo(highA[1], 5);
      expect(lowB[0]).toBeCloseTo(highA[0], 5);
      expect(highB[0]).toBeCloseTo(lowA[0], 5);
      expect(Math.abs(lowB[2] - lowA[2])).toBeGreaterThan(0.9);
    }
    // They stay at one end, and end at the top floor.
    const along = flights.flat().map(([x]) => x);
    expect(Math.max(...along) - Math.min(...along)).toBeLessThan(3);
    expect(flights[3][1][1]).toBeCloseTo(0.25 + 2 * 2.9, 5);
  });

  it('reaches the ground with its stairs where that falls away', () => {
    const { railings } = buildHouse(site({ base: -4, groundAt: () => -2 }));
    expect(Math.min(...railings!.flatMap(({ from, to }) => [from[1], to[1]]))).toBeCloseTo(-2, 5);
  });

  it('keeps a sensible triangle budget and is the same on every visit', () => {
    const mesh = buildHouse(site());
    expect(mesh.positions.length / 9).toBeLessThan(1000); // about 960, walkways, stairs and balconies included
    expect(buildHouse(site())).toEqual(mesh);
  });

  /** Every corner painted with the deck (wood) tile, as [x, y, z]; doors are wood too, but stand right against the wall. */
  function deckCorners(mesh: ReturnType<typeof buildHouse>): [number, number, number][] {
    const wood = SWATCH_BASE + SWATCHES.indexOf('wood');
    const corners: [number, number, number][] = [];
    for (let v = 0; v < mesh.painted.length; v++) {
      if (mesh.painted[v] === wood) corners.push([mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]]);
    }
    return corners;
  }

  it('has walkways along the upper floors of the street side, and outside stairs up to them', () => {
    const mesh = buildHouse(site());
    const front = deckCorners(mesh).filter(([, , z]) => z > 14.5); // out from the south wall, facing the street
    const levels = new Set(front.map(([, y]) => Math.round(y * 10) / 10));
    for (const floor of [1, 2]) expect(levels.has(Math.round((0.25 + floor * 2.9) * 10) / 10)).toBe(true);
    expect(front.some(([, , z]) => z > 14 + 1.5 + 0.5)).toBe(true); // the stairs, just beyond the walkways
    expect(front.every(([, y]) => y < 0.25 + 2 * 2.9 + 0.01)).toBe(true); // nothing above the top floor's walkway
  });

  it('has a front door onto the walkway on every floor', () => {
    const door = SWATCH_BASE + SWATCHES.indexOf('wood');
    const mesh = buildHouse(site());
    const doorFloors = new Set<number>();
    for (let v = 0; v < mesh.painted.length; v++) {
      const [x, y, z] = [mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]];
      if (mesh.painted[v] === door && z > 14 && z < 14.1 && x > 1 && x < 39) doorFloors.add(Math.round((y - 0.25) / 2.9));
    }
    expect([0, 1, 2].every((floor) => doorFloors.has(floor))).toBe(true);
  });

  it('has balconies on the upper floors of the back wall, none on the ground floor', () => {
    const back = deckCorners(buildHouse(site())).filter(([, , z]) => z < -0.5); // out from the north wall
    expect(back.length).toBeGreaterThan(0);
    expect(back.every(([, y]) => y > 0.25 + 2.9 - 0.3)).toBe(true);
  });

  it('keeps walkways, stairs and balconies outside an L-shaped building', () => {
    // An L: the street side runs west from a wing that stands out 16 m towards the street.
    const ell: Point[] = [[0, 0], [0, 14], [30, 14], [30, 30], [44, 30], [44, 0]];
    const mesh = buildHouse(site({ ring: ell, plan: planRoof(ell), street: [15, 60] }));
    expect(frontWall(ell, [15, 60])).toBe(1); // the walkways go along the west part's street side
    const walkway = deckCorners(mesh).filter(([x, , z]) => z > 14.5 && z < 14 + 1.5 + 0.01 && x < 29);
    expect(walkway.length).toBeGreaterThan(0);
    // No deck, stair or balcony piece stands inside the building: the centre of every wood triangle is outside.
    const wood = SWATCH_BASE + SWATCHES.indexOf('wood');
    for (let t = 0; t < mesh.painted.length; t += 3) {
      if (mesh.painted[t] !== wood) continue;
      const cx = (mesh.positions[t * 3] + mesh.positions[t * 3 + 3] + mesh.positions[t * 3 + 6]) / 3;
      const cz = (mesh.positions[t * 3 + 2] + mesh.positions[t * 3 + 5] + mesh.positions[t * 3 + 8]) / 3;
      expect(pointInRing([cx, cz], ell)).toBe(false);
    }
  });

  it('keeps walkways off a wall too short for the stairs', () => {
    const small: Point[] = [[0, 0], [0, 8], [9, 8], [9, 0]];
    const mesh = buildHouse(site({ ring: small, plan: planRoof(small), street: [4, 40] }));
    expect(deckCorners(mesh).filter(([, , z]) => z > 8.5)).toHaveLength(0);
  });

  it('builds an ordinary house exactly as before when it has one floor', () => {
    expect(buildHouse(site({ storeys: 1 }))).toEqual(buildHouse(site({ storeys: undefined })));
  });

  it('has railings along its walkways and stairs and round its balconies, handed over to be drawn on their own', () => {
    const { railings } = buildHouse(site());
    const front = railings!.filter((r) => r.from[2] > 14.5), back = railings!.filter((r) => r.from[2] < 0.01);
    // On each of the two upper floors: the walkway's either side of the stairs, and the front and end of the
    // stairs' landing there and of the one halfway up. The top landing's other end is closed off too.
    expect(front.filter((r) => r.from[1] === r.to[1])).toHaveLength(2 * 6 + 1);
    const flights = front.filter((r) => r.to[1] > r.from[1]);
    expect(flights.map((r) => r.to[1] - r.from[1])).toEqual(Array(4).fill(expect.closeTo(1.45)));
    expect(back.length % 3).toBe(0); // a front and two sides to each balcony
    expect(back.length).toBeGreaterThan(5);
  });

  it('has real steps for its stairs, for when the camera is near', () => {
    const steps = buildHouse(site()).trim!.boards!;
    expect(steps.length).toBeGreaterThan(25);
    const tops = steps.map((s) => s.from[1]);
    expect(Math.max(...tops)).toBeCloseTo(0.25 + 2 * 2.9);
    for (const s of steps) expect(s.tall).toBeLessThan(0.25);
  });

  it('has stairs down from a ground-floor walkway where the ground drops away', () => {
    const mesh = buildHouse(site({ base: -3.6, groundAt: (_x, z) => (z > 14 ? -3 : 0) }));
    const level = (y: number) => mesh.railings!.filter((r) => r.from[2] > 14.5 && r.from[1] === r.to[1] && Math.abs(r.from[1] - y) < 0.01);
    for (const y of [0.25, 3.15]) expect(level(y)).toHaveLength(4);
    expect(level(6.05)).toHaveLength(5);
    expect(Math.min(...mesh.railings!.map((r) => r.from[1]))).toBeCloseTo(-3); // the first flight starts on the ground
    // On nearly level ground there's no such walkway, but the stairs still start on the ground.
    const lows = buildHouse(site({ groundAt: () => -0.2 })).railings!.map((r) => Math.min(r.from[1], r.to[1])).sort((a, b) => a - b);
    expect(lows[0]).toBeCloseTo(-0.2);
    expect(lows[1]).toBeGreaterThan(1);
  });

  it('draws the railings a square of the town at a time, and lets taps through', () => {
    const { railings } = buildHouse(site());
    const far = railings!.map((r) => ({ ...r, from: [r.from[0] + 1000, r.from[1], r.from[2]] as typeof r.from, to: [r.to[0] + 1000, r.to[1], r.to[2]] as typeof r.to }));
    const near = buildRailings(railings!), both = buildRailings([...railings!, ...far]);
    expect(both.children.length).toBe(near.children.length * 2);
    const corners = near.children.reduce((sum, m) => sum + (m as THREE.Mesh).geometry.getAttribute('position').count, 0);
    expect(corners).toBe(railings!.length * 4);
    const ray = new THREE.Raycaster(new THREE.Vector3(20, 3.5, 40), new THREE.Vector3(0, 0, -1));
    expect(ray.intersectObject(near)).toEqual([]);
  });
});
