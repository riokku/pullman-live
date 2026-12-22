import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BUSH_COLOURS, bushSpots, evergreenShape, plantBushes, shrubShape } from '../src/bushes';
import { setBare } from '../src/bareTrees';
import { BUSH_FADE } from '../src/leafyCrowns';
import type { GroundPainter } from '../src/ground';
// @ts-expect-error: plain JavaScript build tool, no type declarations
import { bushSpacing, findBushes } from '../tools/bushes.mjs';

interface Found { x: number; z: number; height: number; radius: number; through: number }

/** A survey grid of flat ground (at 100 m), with things standing on it. */
function grid(cols = 40, rows = 40) {
  const cells = cols * rows;
  const g = {
    cols, rows, minX: 0, minZ: 0,
    ground: new Float32Array(cells).fill(100),
    top: new Float32Array(cells).fill(-Infinity),
    solid: new Uint8Array(cells),
    low: new Uint16Array(cells),
    lowMulti: new Uint16Array(cells),
    groundHits: new Uint16Array(cells).fill(8),
    canopy: new Float32Array(cells),
    road: (_x: number, _z: number) => false,
  };
  /** Fills squares x0..x1, z0..z1 with something `height` tall; `multi` of its 10 hits came back more than once. */
  const stand = (x0: number, z0: number, x1: number, z1: number, height: number, multi: number, groundHits = 8) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const at = z * cols + x;
      g.top[at] = 100 + height;
      g.low[at] = 10;
      g.lowMulti[at] = multi;
      g.groundHits[at] = groundHits;
    }
  };
  return { g, stand };
}

describe('findBushes', () => {
  it('finds a leafy shrub, as tall and about as wide as it is', () => {
    const { g, stand } = grid();
    stand(10, 10, 11, 11, 1.2, 6);
    const found: Found[] = findBushes(g);
    expect(found).toHaveLength(1);
    expect(found[0].height).toBeCloseTo(1.2);
    expect(found[0].x).toBeGreaterThanOrEqual(10);
    expect(found[0].x).toBeLessThanOrEqual(12);
    expect(found[0].radius).toBeCloseTo(Math.sqrt(4 / Math.PI));
  });

  it('leaves out cars and walls, which the laser bounces straight off', () => {
    const { g, stand } = grid();
    stand(10, 10, 13, 11, 1.5, 0);
    expect(findBushes(g)).toHaveLength(0);
  });

  it('leaves out fences and posts, a square wide', () => {
    const { g, stand } = grid();
    stand(5, 10, 30, 10, 1.8, 6);
    stand(20, 20, 20, 20, 2, 6);
    expect(findBushes(g)).toHaveLength(0);
  });

  it('leaves out grass, trees, buildings and anything on a street', () => {
    const { g, stand } = grid();
    stand(2, 2, 4, 4, 0.3, 6); // tall grass
    stand(10, 2, 13, 5, 8, 6); // a tree
    stand(20, 2, 23, 5, 1.5, 6);
    for (let z = 2; z <= 5; z++) for (let x = 20; x <= 23; x++) g.solid[z * 40 + x] = 1; // a building
    stand(30, 2, 33, 5, 1.5, 6);
    g.road = (x: number) => x >= 30 && x < 34;
    expect(findBushes(g)).toHaveLength(0);
  });

  it('turns a long hedge into a row of bushes about as far apart as they are big', () => {
    const { g, stand } = grid();
    stand(5, 10, 34, 11, 1.5, 6);
    const found: Found[] = findBushes(g);
    const spacing = bushSpacing(1.5);
    expect(found.length).toBeGreaterThanOrEqual(Math.floor(29 / (spacing + 1)));
    expect(found.length).toBeLessThanOrEqual(Math.ceil(30 / spacing) + 1);
    const xs = found.map((b) => b.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(spacing - 1);
  });

  it('says how much of the laser reached the ground under each bush', () => {
    const { g, stand } = grid();
    stand(5, 5, 6, 6, 1, 6, 0);
    stand(20, 20, 21, 21, 1, 6, 10);
    const [dense, open] = (findBushes(g) as Found[]).sort((a, b) => a.through - b.through);
    expect(dense.through).toBe(0);
    expect(open.through).toBeCloseTo(0.5);
  });
});

describe('bushSpots', () => {
  it('reads five numbers per bush and stands each on the ground', () => {
    const spots = bushSpots({ source: '', bushes: [1, 2, 1.5, 0.8, 0, 10, 20, 2.2, 1.4, 1] }, (x) => x * 10);
    expect(spots).toHaveLength(2);
    expect(spots[0]).toMatchObject({ x: 1, z: 2, y: 10, height: 1.5, radius: 0.8, evergreen: false });
    expect(spots[1]).toMatchObject({ x: 10, z: 20, y: 100, evergreen: true });
    expect(bushSpots({ source: '', bushes: [1, 2, 1.5, 0.8, 0] }, () => 0)[0].shade).toBe(spots[0].shade);
  });
});

describe('bush shapes', () => {
  it('stand on the ground, a unit tall and a unit out from the middle', () => {
    for (const shape of [shrubShape(), evergreenShape()]) {
      shape.computeBoundingBox();
      const box = shape.boundingBox!;
      expect(box.min.y).toBeCloseTo(0);
      expect(box.max.y).toBeCloseTo(1);
      expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)).toBeCloseTo(1);
    }
  });

  it('are light on top and dark underneath', () => {
    const shape = shrubShape();
    const p = shape.getAttribute('position'), c = shape.getAttribute('color');
    let highest = 0, lowest = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > p.getY(highest)) highest = i;
      if (p.getY(i) < p.getY(lowest)) lowest = i;
    }
    expect(c.getX(highest)).toBeGreaterThan(c.getX(lowest));
  });
});

describe('plantBushes', () => {
  const ground = { shadowAt: () => {} } as unknown as GroundPainter;
  const spots = bushSpots({ source: '', bushes: [0, 0, 1, 1, 0, 5, 5, 2, 1.5, 1, 9, 9, 1, 0.6, 0] }, () => 3);

  it('draws leafy and evergreen bushes, each as big as measured', () => {
    const { kinds } = plantBushes(spots, ground, 100);
    expect(kinds.map((k) => k.crowns.count)).toEqual([2, 1]);
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    kinds[1].crowns.getMatrixAt(0, m);
    m.decompose(p, q, s);
    expect([p.x, p.y, p.z]).toEqual([5, 3, 5]);
    expect(s.y).toBeCloseTo(2);
    expect(s.x).toBeCloseTo(1.5);
    expect(kinds[0].colours).toBe(BUSH_COLOURS);
  });

  it('keeps no more than a device can draw', () => {
    const { kinds } = plantBushes(spots, ground, 2);
    expect(kinds.reduce((n, k) => n + k.crowns.count, 0)).toBe(2);
  });

  it('swaps the leafy bushes for bare stems in winter, and leaves the evergreens be', () => {
    const { kinds } = plantBushes(spots, ground, 100);
    const [leafy, evergreen] = kinds.map((k) => k.crowns.geometry);
    setBare(true);
    expect(kinds[0].crowns.geometry).not.toBe(leafy);
    expect(kinds[0].crowns.geometry.getAttribute('bareHaze')).toBeDefined();
    expect(kinds[1].crowns.geometry).toBe(evergreen);
    setBare(false);
    expect(kinds[0].crowns.geometry).toBe(leafy);
  });

  it('have a far simpler shape a long way off, only the haze in winter', () => {
    const [leafy, evergreen] = plantBushes(spots, ground, 100).kinds;
    const corners = (g: THREE.BufferGeometry) => g.getAttribute('position').count;
    const summer = leafy.far!();
    expect(corners(summer) * 4).toBeLessThanOrEqual(corners(shrubShape()));
    summer.computeBoundingBox();
    expect(summer.boundingBox!.max.y).toBeCloseTo(0.86, 1); // drawn in under its leaves, and filled out by the shader far off
    setBare(true);
    const winter = leafy.far!();
    expect([...winter.getAttribute('bareHaze').array].every((h) => h === 1)).toBe(true);
    // Everything the crowns' shader reads.
    for (const name of ['normal', 'color', 'spray', 'sprayOut']) expect(winter.getAttribute(name).count).toBe(corners(winter));
    setBare(false);
    expect(leafy.far!()).toBe(summer);
    expect(evergreen.far).toBeUndefined();
  });
});

describe('leaves on the bushes', () => {
  const ground = { shadowAt: () => {} } as unknown as GroundPainter;
  const spots = bushSpots({ source: '', bushes: [0, 0, 1, 1, 0, 5, 5, 2, 1.5, 1, 900, 0, 1, 0.6, 0] }, () => 3);
  const leaves = (planted: ReturnType<typeof plantBushes>) => planted.foliage.group.children as THREE.InstancedMesh[];

  it('are only on the bushes near the camera, each in its bush\'s own place and colour', () => {
    const planted = plantBushes(spots, ground, 100);
    planted.foliage.update(new THREE.Vector3(0, 10, 0));
    const [leafy, evergreen] = leaves(planted);
    expect([leafy.count, evergreen.count]).toEqual([1, 1]);
    planted.foliage.update(new THREE.Vector3(900, 10, 0));
    expect([leafy.count, evergreen.count]).toEqual([1, 0]);
    const at = new THREE.Matrix4(), bush = new THREE.Matrix4();
    leafy.getMatrixAt(0, at);
    planted.kinds[0].crowns.getMatrixAt(1, bush);
    expect(at.elements).toEqual(bush.elements);
    planted.foliage.update(new THREE.Vector3(0, BUSH_FADE.gone * 2, 0));
    expect([leafy.count, evergreen.count]).toEqual([0, 0]);
  });

  it('change colour with the seasons, and drop in winter', () => {
    const planted = plantBushes(spots, ground, 100);
    const camera = new THREE.Vector3(0, 10, 0), [leafy, evergreen] = leaves(planted);
    planted.foliage.update(camera);
    const red = new THREE.Color(1, 0, 0), now = new THREE.Color();
    planted.kinds[0].crowns.setColorAt(0, red);
    planted.kinds[0].crowns.instanceColor!.needsUpdate = true;
    planted.foliage.update(camera);
    leafy.getColorAt(0, now);
    expect(now.getHex()).toBe(red.getHex());
    setBare(true);
    planted.foliage.update(camera);
    expect([leafy.count, evergreen.count]).toEqual([0, 1]);
    setBare(false);
    planted.foliage.update(camera);
    expect(leafy.count).toBe(1);
  });

  it('are fewer on phones, and leave the bush itself as cheap as it was', () => {
    const corners = (g: THREE.BufferGeometry) => g.getAttribute('position').count;
    const full = plantBushes(spots, ground, 100, 1), phone = plantBushes(spots, ground, 100, 0.5);
    expect(corners(leaves(phone)[0].geometry)).toBeLessThan(corners(leaves(full)[0].geometry));
    expect(corners(full.kinds[0].crowns.geometry)).toBe(corners(shrubShape()));
  });
});
