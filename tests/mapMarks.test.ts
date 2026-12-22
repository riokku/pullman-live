import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { glowingEdges } from '../src/buildingGlow';
import type { TransitData } from '../src/data';
import { needsDarkLettering } from '../src/transit/mapMarks';

const transit = JSON.parse(readFileSync(new URL('../public/data/transit.json', import.meta.url), 'utf8')) as TransitData;

describe('arrival tags', () => {
  it('uses dark lettering only on the light route colours', () => {
    const dark = transit.routes.filter((r) => needsDarkLettering(r.color)).map((r) => r.name);
    expect(dark).toEqual(['Silver', 'Paradise', 'Lentil']);
  });
});

describe('the glow round a tapped building', () => {
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d).toNonIndexed().getAttribute('position').array as Float32Array;

  it('lights the twelve edges of a plain box, longest first, and not the seams across its flat walls', () => {
    const edges = glowingEdges(box(20, 6, 10));
    expect(edges.length / 6).toBe(12);
    const length = (i: number) => Math.hypot(edges[i * 6 + 3] - edges[i * 6], edges[i * 6 + 4] - edges[i * 6 + 1], edges[i * 6 + 5] - edges[i * 6 + 2]);
    expect(length(0)).toBeCloseTo(20);
    expect(length(11)).toBeCloseTo(6);
  });

  it('leaves out small details', () => {
    expect(glowingEdges(box(1, 1.5, 0.4))).toHaveLength(0);
  });

  it('lights a pilaster or a step once, not down both sides', () => {
    // A post 1 m square and 8 m tall: four upright edges side by side, and nothing else long enough.
    expect(glowingEdges(box(1, 8, 1))).toHaveLength(6);
  });

  it('never lights more than a phone can easily draw', () => {
    const many = Array.from({ length: 100 }, (_, i) => box(5, 5, 5).map((v, k) => (k % 3 === 0 ? v + i * 10 : v)));
    const all = new Float32Array(many.flatMap((b) => [...b]));
    expect(glowingEdges(all).length / 6).toBeLessThanOrEqual(260);
  });
});
