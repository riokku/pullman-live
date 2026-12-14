import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { BRICK_BAND, SIDEWALK_SPAN, STRIPE_EVERY, sidewalkGeometry, sidewalkStretches } from '../src/downtownSidewalks';
import { MAIN, mainAt, streetTreePlaces } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const stretches = sidewalkStretches(map.roads, map.buildings);
const points = stretches.flat();
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');

/** How far a point is from a road's middle line. */
function fromLine(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)));
  }
  return best;
}

describe("downtown Main's sidewalks", () => {
  it('run along both sides of Main from Grand to Spring', () => {
    const north = points.filter((p) => p.curb[1] < mainAt(main, p.curb[0])!.z).length;
    // Most of the 380 m on each side is paved (the crossing streets cut it).
    expect(north).toBeGreaterThan(250);
    expect(points.length - north).toBeGreaterThan(200);
    for (const p of points) {
      expect(p.curb[0]).toBeGreaterThanOrEqual(SIDEWALK_SPAN.fromX - 1);
      expect(p.curb[0]).toBeLessThanOrEqual(SIDEWALK_SPAN.toX + 1);
    }
  });

  it('start at the curb and reach the shopfronts', () => {
    for (const p of points) {
      expect(Math.min(...main.map((r) => fromLine(r.p, p.curb[0], p.curb[1]) - r.w / 2))).toBeLessThan(0.3);
      expect(p.width).toBeGreaterThan(BRICK_BAND + 1);
      expect(p.width).toBeLessThan(10);
    }
  });

  it('stop at the crossing streets', () => {
    // Only the streets that come near downtown Main (checking all of town is slow).
    const near = (r: MapRoad) => r.p.some((v, i) => i % 2 === 0 && v > SIDEWALK_SPAN.fromX - 50 && v < SIDEWALK_SPAN.toX + 50 && Math.abs(r.p[i + 1] - mainAt(main, Math.max(SIDEWALK_SPAN.fromX, Math.min(SIDEWALK_SPAN.toX, v)))!.z) < 60);
    const crossing = map.roads.filter((r) => r.n !== MAIN && (r.k === 'major' || r.k === 'minor') && near(r));
    expect(crossing.length).toBeGreaterThan(3);
    for (const p of points) {
      for (const t of [0, 0.5, 1]) {
        const x = p.curb[0] + (p.outer[0] - p.curb[0]) * t, z = p.curb[1] + (p.outer[1] - p.curb[1]) * t;
        for (const r of crossing) {
          const off = fromLine(r.p, x, z);
          if (off < r.w / 2) expect(off, `at x ${x.toFixed(1)} on ${r.n ?? 'an unnamed street'}`).toBeGreaterThanOrEqual(r.w / 2);
        }
      }
    }
  });

  it('take in the street trees', () => {
    for (const tree of streetTreePlaces(map.roads)) {
      const nearest = points.reduce((a, b) => (Math.hypot(b.curb[0] - tree.x, b.curb[1] - tree.z) < Math.hypot(a.curb[0] - tree.x, a.curb[1] - tree.z) ? b : a));
      const out = Math.hypot(nearest.curb[0] - tree.x, nearest.curb[1] - tree.z);
      expect(out, `tree at x ${tree.x.toFixed(1)}`).toBeLessThan(nearest.width);
    }
  });

  it('measure along each stretch from its start', () => {
    for (const s of stretches) {
      expect(s[0].along).toBe(0);
      for (let i = 1; i < s.length; i++) expect(s[i].along).toBeGreaterThan(s[i - 1].along);
    }
  });
});

describe("the sidewalks' surface", () => {
  const geometry = sidewalkGeometry(stretches, () => 100);

  it('faces up on both sides of the street', () => {
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < normal.count; i++) expect(normal.getY(i)).toBeGreaterThan(0.99);
  });

  it('lies just over the ground', () => {
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      expect(position.getY(i)).toBeGreaterThan(100);
      expect(position.getY(i)).toBeLessThan(100.05);
    }
  });

  it('starts the paving pattern at the curb, at its real size', () => {
    const uv = geometry.getAttribute('uv');
    const first = stretches[0][0];
    expect(uv.getY(0)).toBe(0);
    expect(uv.getY(4)).toBeCloseTo(first.width / STRIPE_EVERY);
  });
});
