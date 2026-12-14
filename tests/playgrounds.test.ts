import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapBuilding, MapRoad } from '../src/data';
import {
  APART, CLEAR_OF_EDGE, CLEAR_OF_TRUNKS, MIXES, NEIGHBOURS, ROOM, buildPlaygrounds, climberShape, inPlayground, playgroundMixes,
  playgroundPieces, playgroundTest, riderShape, seesawShape, surveyGroups, swingsShape, towerShape,
} from '../src/playgrounds';
import { inside } from '../src/gatherings';
import { distanceToSegment } from '../src/lines';
import { streetTreePlaces } from '../src/streetTrees';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));
const map = read('map.json') as { roads: MapRoad[]; buildings: MapBuilding[]; playgrounds: number[][] };
const surveyed = (n: number[]) => Array.from({ length: Math.floor(n.length / 5) }, (_, i) => ({ x: n[i * 5], z: n[i * 5 + 1], radius: n[i * 5 + 3] }));
const trunks = [...surveyed(read('trees.json').trees), ...streetTreePlaces(map.roads)];
const bushes = surveyed(read('bushes.json').bushes);
const pieces = playgroundPieces(map.playgrounds, trunks, bushes, map.roads, map.buildings);
const playgroundOf = (x: number, z: number) => map.playgrounds.find((p) => inside(x, z, p))!;

function toOutline(x: number, z: number, p: readonly number[]): number {
  let best = Infinity;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) best = Math.min(best, distanceToSegment(x, z, p[j], p[j + 1], p[i], p[i + 1]));
  return best;
}

/** How far a shape reaches out from its middle, across the ground. */
function reach(shape: THREE.BufferGeometry): number {
  const position = shape.getAttribute('position');
  let most = 0;
  for (let i = 0; i < position.count; i++) most = Math.max(most, Math.hypot(position.getX(i), position.getZ(i)));
  return most;
}

describe('playgrounds in the map data', () => {
  it('lists the playgrounds OpenStreetMap outlines', () => {
    expect(map.playgrounds.length).toBeGreaterThanOrEqual(25);
    for (const p of map.playgrounds) {
      expect(p.length).toBeGreaterThanOrEqual(8);
      // Closed: the last point is the first.
      expect([p[p.length - 2], p[p.length - 1]]).toEqual([p[0], p[1]]);
    }
  });
});

describe("the survey's points as equipment", () => {
  it('gathers points close together into one group, biggest first, and finds which run long', () => {
    const groups = surveyGroups([
      { x: 0, z: 0 }, { x: 0, z: 3 }, { x: 0, z: 6 }, { x: 0, z: 9 },
      { x: 20, z: 0 }, { x: 21, z: 1 },
    ]);
    expect(groups.map((g) => g.count)).toEqual([4, 2]);
    expect(groups[0].x).toBeCloseTo(0);
    expect(groups[0].z).toBeCloseTo(4.5);
    expect(groups[0].long).toBe(true);
    // Its heading turns a piece's x along the line (north-south here).
    expect(Math.abs(Math.cos(groups[0].heading))).toBeLessThan(0.01);
    expect(groups[1].long).toBe(false);
  });

  it('can tell quickly whether a point is in a playground', () => {
    const quick = playgroundTest(map.playgrounds);
    for (let i = 0; i < 2000; i++) {
      const x = -1500 + ((i * 37) % 3000), z = -2400 + ((i * 53) % 4400);
      expect(quick(x, z)).toBe(inPlayground(x, z, map.playgrounds));
    }
    for (const p of pieces) expect(quick(p.x, p.z)).toBe(true);
  });
});

describe('play equipment', () => {
  it('gives every playground something, and most a tower and swings', () => {
    for (const p of map.playgrounds) expect(pieces.some((q) => inside(q.x, q.z, p))).toBe(true);
    expect(pieces.filter((q) => q.kind === 'tower').length).toBeGreaterThanOrEqual(20);
    expect(pieces.filter((q) => q.kind === 'swings').length).toBeGreaterThanOrEqual(15);
  });

  it('mixes in climbing frames, see-saws and spring riders', () => {
    for (const kind of ['climber', 'seesaw', 'rider'] as const) expect(pieces.filter((q) => q.kind === kind).length, kind).toBeGreaterThanOrEqual(8);
  });

  it("gives playgrounds near each other different mixes, where there's another to give", () => {
    const mixes = playgroundMixes(map.playgrounds);
    // Each playground's middle: the middle of the box around it.
    const middles = map.playgrounds.map((p) => {
      const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1);
      return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    });
    let compared = 0;
    mixes.forEach((mix, a) => {
      expect(MIXES[mix.length - 1].map((m) => m.join())).toContain(mix.join());
      for (let b = 0; b < a; b++) {
        if (Math.hypot(middles[a][0] - middles[b][0], middles[a][1] - middles[b][1]) >= NEIGHBOURS || mixes[b].join() !== mix.join()) continue;
        // The same as an earlier neighbour only once every mix of its size was already nearby.
        const nearby = new Set(mixes.slice(0, a).filter((_, c) => Math.hypot(middles[a][0] - middles[c][0], middles[a][1] - middles[c][1]) < NEIGHBOURS).map((m) => m.join()));
        expect(MIXES[mix.length - 1].every((m) => nearby.has(m.join())), `playground ${a}`).toBe(true);
      }
      compared++;
    });
    expect(compared).toBe(map.playgrounds.length);
  });

  it('stands inside its playground, clear of the edge', () => {
    for (const q of pieces) {
      const p = playgroundOf(q.x, q.z);
      expect(p).toBeDefined();
      expect(toOutline(q.x, q.z, p)).toBeGreaterThanOrEqual(ROOM[q.kind] + CLEAR_OF_EDGE - 1e-9);
    }
  });

  it('keeps clear of tree trunks, paths, buildings and the other pieces', () => {
    const near = (q: { x: number; z: number }, x: number, z: number) => Math.abs(x - q.x) < 40 && Math.abs(z - q.z) < 40;
    const crowded: string[] = [];
    for (const q of pieces) {
      const room = ROOM[q.kind];
      for (const t of trunks) {
        if (near(q, t.x, t.z) && Math.hypot(t.x - q.x, t.z - q.z) < room + CLEAR_OF_TRUNKS - 1e-9) crowded.push(`${q.kind} at ${q.x}, ${q.z}: a tree`);
      }
      for (const r of map.roads) {
        for (let i = 0; i + 3 < r.p.length; i += 2) {
          if (!near(q, r.p[i], r.p[i + 1]) && !near(q, r.p[i + 2], r.p[i + 3])) continue;
          if (distanceToSegment(q.x, q.z, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]) < r.w / 2 + room - 1e-6) crowded.push(`${q.kind} at ${q.x}, ${q.z}: a ${r.k}`);
        }
      }
      for (const b of map.buildings) if (near(q, b.p[0], b.p[1]) && inside(q.x, q.z, b.p)) crowded.push(`${q.kind} at ${q.x}, ${q.z}: a building`);
      for (const o of pieces) {
        if (o !== q && Math.hypot(o.x - q.x, o.z - q.z) < ROOM[o.kind] + room + APART - 1e-9) crowded.push(`${q.kind} at ${q.x}, ${q.z}: a ${o.kind}`);
      }
    }
    expect(crowded).toEqual([]);
  });

  it("at Mary's Park, puts the swings along the long timber frame the survey found, and the tower by the slide", () => {
    // In the aerial photo: a long timber swing frame running north-south near (1128, 1866), and a red slide near (1152, 1880).
    const swings = pieces.find((q) => q.kind === 'swings' && Math.hypot(q.x - 1128, q.z - 1866) < 3);
    expect(swings).toBeDefined();
    // Its beam (the piece's x) runs within 30° of north-south.
    expect(Math.abs(Math.cos(swings!.heading))).toBeLessThan(0.5);
    expect(pieces.some((q) => q.kind === 'tower' && Math.hypot(q.x - 1152, q.z - 1880) < 4)).toBe(true);
  });
});

describe('equipment shapes', () => {
  it('fit in the room each piece keeps', () => {
    expect(reach(towerShape())).toBeLessThanOrEqual(ROOM.tower);
    expect(reach(swingsShape())).toBeLessThanOrEqual(ROOM.swings);
    expect(reach(riderShape('#d94b3a'))).toBeLessThanOrEqual(ROOM.rider);
    expect(reach(climberShape())).toBeLessThanOrEqual(ROOM.climber);
    expect(reach(seesawShape())).toBeLessThanOrEqual(ROOM.seesaw);
  });

  it('are built as one group, with the timber edging', () => {
    const group = buildPlaygrounds(pieces, map.playgrounds, () => 0);
    const counts = Object.fromEntries(group.children.map((c) => [c.name, (c as THREE.InstancedMesh).count]));
    expect(counts['play-towers']).toBe(pieces.filter((q) => q.kind === 'tower').length);
    expect(counts['swing-sets']).toBe(pieces.filter((q) => q.kind === 'swings').length);
    expect(counts['climbing-frames']).toBe(pieces.filter((q) => q.kind === 'climber').length);
    expect(counts['see-saws']).toBe(pieces.filter((q) => q.kind === 'seesaw').length);
    expect(counts['playground-edging']).toBeGreaterThan(map.playgrounds.length * 4);
  });
});
