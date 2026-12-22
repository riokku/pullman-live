import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildHouse, frontWall, inStorybookStreets, planRoof, pointInRing, streetFinder, TILE_METRES, type HouseSite, type Point } from '../src/houseKit';
import { FOUNDATION_MARK } from '../src/foundations';
import { LIT_GLASS_BLUE, SWATCH_BASE, SWATCHES } from '../src/paintedSheet';

/** A 12 × 8 m house, anticlockwise seen from above (x east, z south). */
const BOX: Point[] = [[0, 0], [0, 8], [12, 8], [12, 0]];
/** An L: a 14 × 7 m main part with a 6 × 6 m wing at its east end. */
const ELL: Point[] = [[0, 0], [0, 7], [8, 7], [8, 13], [14, 13], [14, 0]];

function site(ring: Point[], over: Partial<HouseSite> = {}): HouseSite {
  return { ring, plan: planRoof(ring), base: -0.6, floor: 0.25, eaves: 3.4, seed: 7, wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: null, ...over };
}

describe('storybook house roofs', () => {
  it('gives a plain rectangle one gabled roof along its length', () => {
    const plan = planRoof(BOX);
    expect(plan.blocks).toHaveLength(1);
    const [block] = plan.blocks;
    expect(block.halfLength).toBeCloseTo(6);
    expect(block.halfWidth).toBeCloseTo(4);
    expect(Math.abs(block.along[0])).toBeCloseTo(1); // the ridge runs east-west, along the long walls
    expect(block.ends).toEqual(['gable', 'gable']);
    expect(plan.rise).toBeGreaterThan(2);
    expect(plan.rise).toBeLessThanOrEqual(3.4);
  });

  it('can hip every end instead', () => {
    expect(planRoof(BOX, true).blocks[0].ends).toEqual(['hip', 'hip']);
  });

  it('splits an L into two overlapping roofs that meet with a hip, not a gable wall poking out', () => {
    const plan = planRoof(ELL);
    expect(plan.blocks).toHaveLength(2);
    for (const block of plan.blocks) {
      expect(block.ends.filter((end) => end === 'gable')).toHaveLength(1);
      expect(block.ends.filter((end) => end === 'hip')).toHaveLength(1);
    }
  });

  it('gives an odd convex outline a pyramid roof, and an odd hollow one a flat roof', () => {
    const kite: Point[] = [[0, 0], [-3, 6], [4, 10], [9, 3]];
    expect(planRoof(kite)).toMatchObject({ blocks: [], pyramid: true });
    const dart: Point[] = [[0, 0], [5, 9], [10, 0], [5, 3]];
    expect(planRoof(dart.slice().reverse())).toMatchObject({ blocks: [], pyramid: false, rise: 0 });
  });
});

/** Whether a triangle at height `y` faces down over a spot. */
function coveredFromBelow(p: number[], x: number, z: number, y: number): boolean {
  for (let i = 0; i < p.length; i += 9) {
    if ([1, 4, 7].some((k) => Math.abs(p[i + k] - y) > 1e-6)) continue;
    // Seen from above, a triangle facing down turns the same way round the spot at every side.
    const turns = [0, 3, 6].map((k) => {
      const j = (k + 3) % 9;
      return (p[i + j] - p[i + k]) * (z - p[i + k + 2]) - (p[i + j + 2] - p[i + k + 2]) * (x - p[i + k]);
    });
    if (turns.every((turn) => turn >= -1e-6)) return true;
  }
  return false;
}

describe('storybook houses', () => {
  it('is whole triangles, every corner painted with a tile of the shared sheet or as its masonry base', () => {
    const house = buildHouse(site(ELL));
    const corners = house.positions.length / 3;
    expect(house.positions.length % 9).toBe(0);
    expect(house.colours).toHaveLength(corners * 3);
    expect(house.painted).toHaveLength(corners);
    expect(house.paintedUv).toHaveLength(corners * 2);
    for (const mark of house.painted) {
      if (mark >= FOUNDATION_MARK && mark < FOUNDATION_MARK + 3) continue;
      expect(mark).toBeGreaterThanOrEqual(SWATCH_BASE);
      expect(mark).toBeLessThan(SWATCH_BASE + SWATCHES.length);
    }
    expect(house.paintedUv.every(Number.isFinite)).toBe(true);
  });

  it('uses siding walls, shingle roofs and glass windows, some lit at night and some dark', () => {
    const house = buildHouse(site(BOX));
    const used = new Set(house.painted.map((mark) => SWATCHES[mark - SWATCH_BASE]));
    for (const tile of ['siding', 'shingle', 'glass', 'trim'] as const) expect(used.has(tile)).toBe(true);
    const glass = SWATCH_BASE + SWATCHES.indexOf('glass');
    const blues = new Set<boolean>();
    for (let i = 0; i < house.painted.length; i++) if (house.painted[i] === glass) blues.add(house.colours[i * 3 + 2] >= LIT_GLASS_BLUE);
    expect(blues).toEqual(new Set([true, false]));
  });

  it('stays inside its outline, its eaves and its chimney, and is the same on every visit', () => {
    const house = buildHouse(site(BOX));
    for (let i = 0; i < house.positions.length; i += 3) {
      const [x, y, z] = house.positions.slice(i, i + 3);
      expect(x).toBeGreaterThan(-1);
      expect(x).toBeLessThan(13);
      expect(z).toBeGreaterThan(-1);
      expect(z).toBeLessThan(9);
      expect(y).toBeGreaterThanOrEqual(-0.6);
      expect(y).toBeLessThan(3.4 + 3.4 + 1.5);
    }
    expect(buildHouse(site(BOX))).toEqual(house);
  });

  it('closes the underside of a gable that stands out from a wall that is not quite square', () => {
    const skewed: Point[] = [[0, 0], [0.12, 8], [12, 8], [12.1, 0]];
    const plan = planRoof(skewed), house = buildHouse(site(skewed, { plan }));
    const [block] = plan.blocks;
    let gaps = 0;
    for (const side of [-1, 1]) for (let t = -0.95; t < 1; t += 0.1) {
      // Just behind the gable's foot: outside the real wall here and there, and always closed from below.
      const l = side * (block.halfLength - 0.005);
      const x = block.centre[0] + block.along[0] * l + block.across[0] * block.halfWidth * t;
      const z = block.centre[1] + block.along[1] * l + block.across[1] * block.halfWidth * t;
      if (!pointInRing([x, z], skewed)) gaps++;
      expect(coveredFromBelow(house.positions, x, z, 3.4)).toBe(true);
    }
    expect(gaps).toBeGreaterThan(5);
  });

  it('keeps a modest triangle budget', () => {
    expect(buildHouse(site(BOX)).positions.length / 9).toBeLessThan(200);
    expect(buildHouse(site(ELL)).positions.length / 9).toBeLessThan(260);
  });

  it('puts the front door on the wall facing the street', () => {
    // BOX's walls: 0 faces west, 1 south, 2 east, 3 north.
    expect(frontWall(BOX, [6, 30])).toBe(1);
    expect(frontWall(BOX, [6, -30])).toBe(3);
    expect(frontWall(BOX, [-30, 4])).toBe(0);
    const door = SWATCH_BASE + SWATCHES.indexOf('wood');
    const south = buildHouse(site(BOX, { street: [6, 30], seed: 3 }));
    // The door is the wooden panel standing on the floor (shutters, also wood, start higher up).
    const doorZ: number[] = [];
    for (let v = 0; v < south.painted.length; v++) {
      if (south.painted[v] === door && south.positions[v * 3 + 1] < 0.3) doorZ.push(south.positions[v * 3 + 2]);
    }
    expect(doorZ.length).toBeGreaterThan(0);
    expect(Math.min(...doorZ)).toBeGreaterThan(8); // on the south wall, a little out from it
  });

  it('finds the nearest street point within reach', () => {
    const near = streetFinder([[0, 0, 100, 0]]);
    const found = near([40, 12]);
    expect(found?.[1]).toBe(0);
    expect(Math.abs((found?.[0] ?? 0) - 40)).toBeLessThan(2);
    expect(near([40, 200])).toBeNull();
  });
});

describe('the storybook neighbourhoods', () => {
  it('covers Pioneer Hill and not downtown or the campus', () => {
    const around = ([x, z]: Point): Point[] => [[x - 5, z - 5], [x - 5, z + 5], [x + 5, z + 5], [x + 5, z - 5]];
    expect(inStorybookStreets(around([-30, 390]))).toBe(true); // by SE Pioneer Way
    expect(inStorybookStreets(around([-185, 120]))).toBe(false); // downtown, north of Main
    expect(inStorybookStreets(around([1000, 0]))).toBe(false); // the campus core
  });

  it('covers College Hill and its Greek houses, but not the campus or downtown', () => {
    const around = ([x, z]: Point): Point[] => [[x - 5, z - 5], [x - 5, z + 5], [x + 5, z + 5], [x + 5, z - 5]];
    expect(inStorybookStreets(around([300, -300]))).toBe(true); // by NE Opal Street
    expect(inStorybookStreets(around([740, -450]))).toBe(true); // Greek houses on NE C Street
    expect(inStorybookStreets(around([900, -100]))).toBe(false); // the campus
    expect(inStorybookStreets(around([-150, 60]))).toBe(false); // downtown, north of Main
  });

  it('covers Sunnyside Hill, across Grand Avenue', () => {
    const around = ([x, z]: Point): Point[] => [[x - 5, z - 5], [x - 5, z + 5], [x + 5, z + 5], [x + 5, z - 5]];
    expect(inStorybookStreets(around([-800, 600]))).toBe(true); // by SW Center Street
    expect(inStorybookStreets(around([-1300, 1000]))).toBe(true); // the newer streets further west
    expect(inStorybookStreets(around([-450, -40]))).toBe(false); // the west end of downtown, on Davis Way
    expect(inStorybookStreets(around([-2600, 1200]))).toBe(false); // the fields west of town
  });

  it('covers Military Hill, north of Davis Way and west of Grand', () => {
    const around = ([x, z]: Point): Point[] => [[x - 5, z - 5], [x - 5, z + 5], [x + 5, z + 5], [x + 5, z - 5]];
    expect(inStorybookStreets(around([-700, -1000]))).toBe(true); // by NW Darrow Street
    expect(inStorybookStreets(around([0, -2000]))).toBe(true); // by NW Lamont Street, up north
    expect(inStorybookStreets(around([700, -1600]))).toBe(false); // across Grand, on Terre View Drive
    expect(inStorybookStreets(around([-1000, -2900]))).toBe(false); // the fields north of town
  });

  it('covers West Pullman, either side of Davis Way and Old Wawawai Road', () => {
    const around = ([x, z]: Point): Point[] => [[x - 5, z - 5], [x - 5, z + 5], [x + 5, z + 5], [x + 5, z - 5]];
    expect(inStorybookStreets(around([-2000, -150]))).toBe(true); // by NW Parkwood Boulevard
    expect(inStorybookStreets(around([-900, -10]))).toBe(true); // by NW Olsen Street, south of Davis Way
    expect(inStorybookStreets(around([-2550, 300]))).toBe(true); // SW Barclay Ridge Drive
    expect(inStorybookStreets(around([-2600, 1300]))).toBe(false); // the fields south-west of town
  });

  it('covers the houses north of College Hill, but not the apartments, offices or shops beside them', () => {
    const around = ([x, z]: Point): Point[] => [[x - 5, z - 5], [x - 5, z + 5], [x + 5, z + 5], [x + 5, z - 5]];
    expect(inStorybookStreets(around([1300, -800]))).toBe(true); // by NE Upper Drive
    expect(inStorybookStreets(around([1550, -1950]))).toBe(true); // by NE Skyview Drive
    expect(inStorybookStreets(around([867, -1123]))).toBe(false); // an apartment complex off Valley Road
    expect(inStorybookStreets(around([612, -2115]))).toBe(false); // an office by the SEL campus
    expect(inStorybookStreets(around([500, -980]))).toBe(false); // by the shops along Grand
  });

  it('covers the homes beyond Bishop Boulevard, but not the shops or apartments along it', () => {
    const around = ([x, z]: Point): Point[] => [[x - 5, z - 5], [x - 5, z + 5], [x + 5, z + 5], [x + 5, z - 5]];
    expect(inStorybookStreets(around([1180, 2050]))).toBe(true); // on SE Johnson Road
    expect(inStorybookStreets(around([1060, 1500]))).toBe(true); // by SE Bleasner Drive
    expect(inStorybookStreets(around([-260, 2028]))).toBe(false); // the shops south of Bishop, by Walmart
    expect(inStorybookStreets(around([834, 2371]))).toBe(false); // the Riverview Apartments
    expect(inStorybookStreets(around([1200, 1200]))).toBe(false); // WSU's Chinook Village
  });
});

describe('tile sizes', () => {
  it('match the sizes the sheet painter paints', () => {
    const script = readFileSync(new URL('../docs/painting/painted_sheet.py', import.meta.url), 'utf8');
    const listed = new Map([...script.matchAll(/\('(\w+)', ([\d.]+), ([\d.]+)\)/g)].map((m) => [m[1], [Number(m[2]), Number(m[3])]]));
    for (const [tile, size] of Object.entries(TILE_METRES)) expect(listed.get(tile)).toEqual(size);
  });
});
