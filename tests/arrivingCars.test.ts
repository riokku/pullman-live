import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AmbientLife } from '../src/ambient';
import type { MapData } from '../src/data';
import type { Terrain } from '../src/terrain';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const flat = { heightAt: () => 0, step: 8 } as unknown as Terrain;

vi.stubGlobal('innerHeight', 720);

describe('cars arriving when the view moves', () => {
  it('never appear inside another car', () => {
    const life = new AmbientLife(map, flat, false);
    const seen = new Set<number>();
    let arrived = 0, onTop = 0;
    for (let frame = 0; frame < 60; frame++) {
      life.update(1 / 30, 17, new THREE.Vector3(60, 0, 170), 30, 0);
      const s = life.carSpots;
      for (let o = 0; o < s.length; o += 5) {
        if (s[o + 4] === 0 || seen.has(o)) continue;
        seen.add(o);
        if (frame === 0) continue;
        arrived++;
        for (let p = 0; p < s.length; p += 5) if (p !== o && s[p + 4] > 0 && Math.hypot(s[p] - s[o], s[p + 2] - s[o + 2]) < 4) onTop++;
      }
    }
    expect(arrived).toBeGreaterThan(50);
    expect(onTop).toBe(0);
  });
});
