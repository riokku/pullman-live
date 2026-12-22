import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildHouse, planRoof, type HouseSite, type Point, type RGB } from '../src/houseKit';
import { boardShape, houseBoards, HouseTrimLayer, type HouseTrim } from '../src/houseTrim';

/** A 12 × 8 m house, anticlockwise seen from above (x east, z south), and an L-shaped one. */
const BOX: Point[] = [[0, 0], [0, 8], [12, 8], [12, 0]];
const ELL: Point[] = [[0, 0], [0, 7], [8, 7], [8, 13], [14, 13], [14, 0]];
const FLOOR = 0.25, EAVES = 2.85;

function trimOf(ring: Point[], over: Partial<HouseSite> = {}): HouseTrim {
  return buildHouse({ ring, plan: planRoof(ring), base: -0.6, floor: FLOOR, eaves: EAVES, seed: 3, wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: [6, 30], ...over }).trim!;
}

function boardsOf(house: HouseTrim): { m: THREE.Matrix4; colour: RGB }[] {
  const boards: { m: THREE.Matrix4; colour: RGB }[] = [];
  houseBoards(house, (n, colour) => boards.push({ m: new THREE.Matrix4().set(n[0], n[3], n[6], n[9], n[1], n[4], n[7], n[10], n[2], n[5], n[8], n[11], 0, 0, 0, 1), colour }));
  return boards;
}

const ground = () => 0;
const DETAIL = { reach: 50, boards: 2000 };

describe('the woodwork on a house', () => {
  it('frames every window and the front door', () => {
    const house = trimOf(BOX);
    expect(house.windows.length).toBeGreaterThan(4);
    expect(house.doors).toHaveLength(1);
    expect(house.doors[0].z).toBe(8); // on the south wall, facing the street
    expect(house.doors[0].nz).toBeCloseTo(1);
  });

  it('keeps the windows and the door under the overhanging eaves', () => {
    for (const ring of [BOX, ELL]) {
      const house = trimOf(ring), plan = planRoof(ring);
      const soffit = Math.min(...plan.blocks.map((b) => EAVES - (b.rise * 0.45) / b.halfWidth - 0.16));
      for (const o of [...house.windows, ...house.doors]) if (o.bottom < EAVES) expect(o.bottom + o.height).toBeLessThan(soffit - 0.1);
    }
  });

  it('puts corner boards on the outside corners only', () => {
    expect(trimOf(BOX).walls.map((w) => [w.starts, w.ends])).toEqual([[true, true], [true, true], [true, true], [true, true]]);
    expect(trimOf(ELL).walls.filter((w) => !w.starts)).toHaveLength(1); // the L's one inside corner
  });

  it('is made of boards that face outwards, close to the walls', () => {
    const boards = boardsOf(trimOf(BOX));
    expect(boards.length).toBeGreaterThan(50);
    expect(boards.length).toBeLessThan(200);
    const box = new THREE.Box3();
    for (const { m } of boards) {
      expect(m.determinant()).toBeGreaterThan(0); // not inside out
      for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [0, 1]) box.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(m));
    }
    expect(box.min.x).toBeGreaterThan(-1);
    expect(box.max.x).toBeLessThan(13);
    expect(box.min.z).toBeGreaterThan(-1);
    expect(box.max.z).toBeLessThan(9);
    expect(box.min.y).toBeGreaterThan(0);
  });

  it('gives a door a little roof only where there is bare wall above it', () => {
    expect(trimOf(BOX).doors[0].hood).toBe(false);
    expect(trimOf(BOX, { eaves: 5.9 }).doors[0].hood).toBe(true);
  });

  it('uses a board with no back, so nothing is drawn against the wall', () => {
    expect(boardShape().getAttribute('position').count / 3).toBe(10);
  });
});

describe('the woodwork round the camera', () => {
  it('is on the houses near the camera, and goes when it leaves', () => {
    const layer = new HouseTrimLayer([trimOf(BOX)], ground, DETAIL);
    layer.update(new THREE.Vector3(6, 2, 20));
    expect(layer.mesh.visible).toBe(true);
    expect(layer.mesh.count).toBe(boardsOf(trimOf(BOX)).length);
    layer.update(new THREE.Vector3(6, 2, 200));
    expect(layer.mesh.visible).toBe(false);
    layer.update(new THREE.Vector3(6, 80, 4)); // high above
    expect(layer.mesh.visible).toBe(false);
  });

  it('never draws more boards than it has room for', () => {
    const layer = new HouseTrimLayer([trimOf(BOX), trimOf(ELL)], ground, { reach: 50, boards: 70 });
    layer.update(new THREE.Vector3(6, 2, 20));
    expect(layer.mesh.count).toBe(70);
  });

  it('takes off the window a garage door stands over, and no other', () => {
    const house = trimOf(BOX), before = house.windows.length;
    const covered = house.windows.find((w) => w.nz > 0.99 && w.bottom < 2)!;
    const layer = new HouseTrimLayer([house], ground, DETAIL);
    layer.makeRoomFor([{ x: covered.x, z: 8, heading: 0, width: 2.5, bottom: 0, top: FLOOR + 2.32 }]);
    expect(house.windows).toHaveLength(before - 1);
    expect(house.windows).not.toContain(covered);
  });
});
