import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import * as THREE from 'three';
import { ARM_REACH, buildStreetLightPoles, farStreetLightShape, lensShape, POLE_BEHIND_CURB, streetLightPlaces, streetLightShape, type StreetLight } from '../src/streetLightPoles';
import { CURB_WIDTH } from '../src/curbs';
import { FAR, TILE, TownTiles } from '../src/townTiles';

/** A 300 m minor street running east along z = 0, 8 m wide. */
const STREET: MapRoad = { k: 'minor', w: 8, p: [0, 0, 300, 0] };
/** How far behind the street's middle a pole stands. */
const POLE_OUT = STREET.w / 2 + CURB_WIDTH + POLE_BEHIND_CURB;

const place = (roads: MapRoad[] = [STREET], buildings: MapBuilding[] = [], trunks: { x: number; z: number }[] = []): StreetLight[] =>
  streetLightPlaces({ roads, buildings }, undefined, trunks);

describe('street light poles', () => {
  it('stand every 60 m along a minor street, on alternate sides, just behind the curb', () => {
    const lights = place();
    expect(lights.map((l) => Math.round(l.pole!.x))).toEqual([30, 90, 150, 210, 270]);
    expect(lights.map((l) => Math.sign(l.pole!.z))).toEqual([1, -1, 1, -1, 1]);
    for (const l of lights) expect(Math.abs(l.pole!.z)).toBeCloseTo(POLE_OUT);
  });

  it('hold their light out over the street, at the end of the arm', () => {
    for (const l of place()) {
      expect(Math.abs(l.z)).toBeCloseTo(POLE_OUT - ARM_REACH);
      expect(Math.abs(l.z)).toBeLessThan(Math.abs(l.pole!.z));
      // Turned to face the street: the arm (+z before turning) points back across it.
      expect(Math.sign(Math.cos(l.pole!.heading))).toBe(-Math.sign(l.pole!.z));
    }
  });

  it('come more often along a major street', () => {
    expect(place([{ ...STREET, k: 'major' }])).toHaveLength(8);
  });

  it('are left off a bridge, whose lights keep their glow over the railing', () => {
    const lights = place([{ ...STREET, b: 1 }]);
    expect(lights).toHaveLength(5);
    for (const l of lights) expect(l.pole).toBeNull();
  });

  it('move along, clear of a tree trunk or a crossing street', () => {
    const [moved] = place([STREET], [], [{ x: 30.2, z: POLE_OUT }]);
    expect(Math.abs(moved.pole!.x - 30)).toBeGreaterThanOrEqual(3);
    const crossing: MapRoad = { k: 'minor', w: 8, p: [30, -50, 30, 50] };
    const [first] = place([STREET, crossing]);
    expect(Math.abs(first.pole!.x - 30)).toBeGreaterThan(4 + CURB_WIDTH);
  });

  it("move along, off a house's front walk on their side of the street", () => {
    // A house door 12 m south of the street's middle at x = 30, its walk running north to the street.
    const door = { x: 30, z: 12, nx: 0, nz: -1 };
    const [first] = streetLightPlaces({ roads: [STREET], buildings: [] }, undefined, [], [door]);
    expect(Math.sign(first.pole!.z)).toBe(1);
    expect(Math.abs(first.pole!.x - 30)).toBeGreaterThanOrEqual(3);
    // A walk on the far side of the street doesn't move it.
    const across = { x: 30, z: -12, nx: 0, nz: 1 };
    const [plain] = streetLightPlaces({ roads: [STREET], buildings: [] });
    const [moved] = streetLightPlaces({ roads: [STREET], buildings: [] }, undefined, [], [], [{ x0: plain.x, z0: plain.z, x1: plain.x, z1: plain.z + 10, width: 3 }]);
    expect(Math.abs(moved.x - plain.x)).toBeGreaterThan(1.5);
    const [still] = streetLightPlaces({ roads: [STREET], buildings: [] }, undefined, [], [across]);
    expect(still.pole!.x).toBeCloseTo(30);
  });

  it('keep off the round end of a dead-end street, its curb and its sidewalk', () => {
    // The last light would stand at x = 270, inside a circle round the street's end drawn 32 m wide.
    const bulb = { x: 275, z: 0, r: 16, sidewalk: true };
    const lights = streetLightPlaces({ roads: [STREET], buildings: [] }, undefined, [], [], [], [bulb]);
    for (const l of lights) expect(Math.hypot(l.pole!.x - bulb.x, l.pole!.z - bulb.z)).toBeGreaterThan(bulb.r + CURB_WIDTH + POLE_BEHIND_CURB - 0.01);
    // A small one only moves the light along the street, back from it.
    const [, , , , last] = streetLightPlaces({ roads: [STREET], buildings: [] }, undefined, [], [], [], [{ x: 275, z: 0, r: 8, sidewalk: true }]);
    expect(last.pole!.x).toBeLessThan(270);
  });

  it('are left out where nothing near is clear', () => {
    // A long building right behind the curb on the south side (z > 0), where the first light goes.
    const wall: MapBuilding = { p: [10, 5, 60, 5, 60, 20, 10, 20, 10, 5], h: 6, k: 'retail' };
    const lights = place([STREET], [wall]);
    expect(lights.some((l) => l.pole && l.pole.x > 10 && l.pole.x < 60 && l.pole.z > 0)).toBe(false);
    expect(lights).toHaveLength(4);
  });

  it('are a light model, wooden or metal', () => {
    for (const kind of ['wood', 'metal'] as const) {
      const triangles = streetLightShape(kind).getAttribute('position').count / 3;
      expect(triangles).toBeLessThan(300);
    }
  });

  it('stand on metal poles where asked, and wooden ones elsewhere, every light keeping its lens', () => {
    const lights = place();
    const { group } = buildStreetLightPoles(lights, () => 0, (x) => (x > 100 ? 'metal' : 'wood'));
    const count = (name: string) => (group.getObjectByName(name) as THREE.InstancedMesh).count;
    expect(count('street-light-pole')).toBe(2);
    expect(count('street-light-metal-pole')).toBe(3);
    expect(count('street-light-lens')).toBe(5);
    // Wooden unless told otherwise.
    const plain = buildStreetLightPoles(lights, () => 0);
    expect((plain.group.getObjectByName('street-light-metal-pole') as THREE.InstancedMesh).count).toBe(0);
  });
});

/** How wide a shape looks between two heights, on average from all round (metres). */
function averageWidth(shape: THREE.BufferGeometry, low: number, high: number): number {
  const at = shape.getAttribute('position');
  let total = 0;
  for (let turn = 0; turn < 180; turn++) {
    const a = (turn / 180) * Math.PI;
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < at.count; i++) {
      if (at.getY(i) < low || at.getY(i) > high) continue;
      const across = at.getX(i) * Math.cos(a) + at.getZ(i) * Math.sin(a);
      min = Math.min(min, across);
      max = Math.max(max, across);
    }
    total += max - min;
  }
  return total / 180;
}

/** The painted colours at one height of a shape. */
function coloursAt(shape: THREE.BufferGeometry, y: number): string[] {
  const at = shape.getAttribute('position'), colour = shape.getAttribute('color');
  const found = new Set<string>();
  for (let i = 0; i < at.count; i++) {
    if (Math.abs(at.getY(i) - y) < 1e-4) found.add([colour.getX(i), colour.getY(i), colour.getZ(i)].map((c) => c.toFixed(4)).join());
  }
  return [...found].sort();
}

describe('the street lights far off', () => {
  const KINDS = [['wood', 8.4], ['metal', 7.7]] as const;

  it('are a much simpler shape, about 36 triangles', () => {
    for (const [kind] of KINDS) expect(farStreetLightShape(kind).getAttribute('position').count / 3).toBeLessThanOrEqual(36);
  });

  it('are as tall as near by, and reach as far over the street', () => {
    for (const [kind] of KINDS) {
      const [near, far] = [streetLightShape(kind), farStreetLightShape(kind)].map((s) => {
        s.computeBoundingBox();
        return s.boundingBox!;
      });
      expect(far.min.y).toBeCloseTo(near.min.y, 3);
      expect(far.max.y).toBeCloseTo(near.max.y, 3);
      expect(far.max.z).toBeCloseTo(near.max.z, 2);
      expect(Math.abs(far.max.x - near.max.x)).toBeLessThan(0.03);
    }
  });

  it('are as wide on average as near by, and the same colours', () => {
    for (const [kind, top] of KINDS) {
      const near = streetLightShape(kind), far = farStreetLightShape(kind);
      // At the top, where the pole meets its cap, and at the wooden pole's foot (the metal one's is hidden in its fitting).
      expect(Math.abs(averageWidth(far, top - 0.01, top + 0.01) / averageWidth(near, top - 0.01, top + 0.01) - 1)).toBeLessThan(0.02);
      if (kind === 'wood') expect(averageWidth(far, -0.01, 0.01) / averageWidth(near, -0.01, 0.01)).toBeCloseTo(1, 2);
      for (const colour of coloursAt(far, top)) expect(coloursAt(near, top)).toContain(colour);
      for (const colour of coloursAt(far, 0)) expect(coloursAt(near, 0)).toContain(colour);
    }
  });

  it('cover the lens from above as the full head does', () => {
    const down = new THREE.Raycaster();
    const heads = [streetLightShape(), farStreetLightShape()].map((shape) => new THREE.Mesh(shape, new THREE.MeshBasicMaterial()));
    const covered = (head: THREE.Mesh, x: number, z: number) => {
      down.set(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
      return down.intersectObject(head).length > 0;
    };
    const lens = lensShape().getAttribute('position');
    for (let i = 0; i < lens.count; i++) {
      if (covered(heads[0], lens.getX(i), lens.getZ(i))) expect(covered(heads[1], lens.getX(i), lens.getZ(i))).toBe(true);
    }
  });
});

describe('the street lights in blocks', () => {
  /** Two streets, one far from the other, the second one's poles metal. */
  const streets: MapRoad[] = [{ ...STREET, p: [-700, 10, 700, 10] }, { ...STREET, p: [-300, 1500, 900, 1500] }];
  const lights = place(streets);
  const build = (camera = new THREE.Vector3(0, 50, 0)) => {
    const { group, pieces } = buildStreetLightPoles(lights, (x) => x / 100, (_, z) => (z > 1000 ? 'metal' : 'wood'));
    const tiles = new TownTiles();
    for (const { mesh, spots, far } of pieces) tiles.add(mesh, spots, far);
    tiles.update(camera);
    const blocks = (name: string) => tiles.group.children.filter((c) => c.name === `${name}-tile`) as THREE.InstancedMesh[];
    const whole = (name: string) => group.getObjectByName(name) as THREE.InstancedMesh;
    return { tiles, blocks, whole };
  };
  const placesOf = (meshes: THREE.InstancedMesh[]) => meshes.flatMap((mesh) => Array.from({ length: mesh.count }, (_, i) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i, m);
    return `${m.elements[12].toFixed(2)},${m.elements[14].toFixed(2)}`;
  })).sort();
  const expected = (keep: (z: number) => boolean) => lights.filter((l) => keep(l.pole!.z)).map((l) => `${l.pole!.x.toFixed(2)},${l.pole!.z.toFixed(2)}`).sort();

  it('draw every pole and lens once, none lost or doubled, and not the whole meshes as well', () => {
    const { blocks, whole } = build();
    expect(placesOf(blocks('street-light-pole'))).toEqual(expected((z) => z < 1000));
    expect(placesOf(blocks('street-light-metal-pole'))).toEqual(expected((z) => z > 1000));
    expect(placesOf(blocks('street-light-lens'))).toEqual(expected(() => true));
    for (const name of ['street-light-pole', 'street-light-metal-pole', 'street-light-lens']) {
      expect(whole(name).visible).toBe(false);
      const squares = blocks(name).map((b) => `${Math.floor(b.instanceMatrix.array[12] / TILE)},${Math.floor(b.instanceMatrix.array[14] / TILE)}`);
      expect(new Set(squares).size).toBe(squares.length);
    }
  });

  it('are simpler only in the blocks far off, and change back as the camera comes near; the lenses never change', () => {
    const { tiles, blocks, whole } = build();
    const wood = whole('street-light-pole').geometry, metal = whole('street-light-metal-pole').geometry, lens = whole('street-light-lens').geometry;
    expect(blocks('street-light-pole').some((b) => b.geometry === wood)).toBe(true);
    expect(blocks('street-light-metal-pole').every((b) => b.geometry !== metal)).toBe(true);
    tiles.update(new THREE.Vector3(0, 50, 1500));
    expect(blocks('street-light-pole').every((b) => b.geometry !== wood)).toBe(true);
    expect(blocks('street-light-metal-pole').some((b) => b.geometry === metal)).toBe(true);
    expect(blocks('street-light-lens').every((b) => b.geometry === lens)).toBe(true);
    // High over the town every pole is far off.
    tiles.update(new THREE.Vector3(0, FAR + 50, 0));
    expect(blocks('street-light-pole').every((b) => b.geometry !== wood)).toBe(true);
  });

  it('pass on a pole that is moved or knocked over, near and far', () => {
    for (const [camera, near] of [[new THREE.Vector3(-650, 50, 0), true], [new THREE.Vector3(0, 5000, 0), false]] as const) {
      const { tiles, blocks, whole } = build(camera);
      const mesh = whole('street-light-pole'), [first] = blocks('street-light-pole');
      expect(first.geometry === mesh.geometry).toBe(near);
      const before = first.instanceMatrix.version;
      const lying = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-650, 0, 12);
      mesh.setMatrixAt(0, lying);
      mesh.instanceMatrix.needsUpdate = true;
      tiles.update(camera);
      const drawn = new THREE.Matrix4();
      first.getMatrixAt(0, drawn);
      drawn.elements.forEach((v, i) => expect(v).toBeCloseTo(lying.elements[i], 4));
      expect(first.instanceMatrix.version).toBeGreaterThan(before);
    }
  });
});
