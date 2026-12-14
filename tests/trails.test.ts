import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { extendEnds, LOOSE, TILE, trailEdges, trailGeometry, trailsOf, TRAIL_SURFACES } from '../src/trails';
import type { Terrain } from '../src/terrain';
// @ts-expect-error: plain JavaScript build tool, no type declarations
import { trailSurface } from '../tools/trails.mjs';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** The shader three.js would build for a Lambert material, run through the material's patches. */
function compiled(material: THREE.Material): Shader {
  const lambert = THREE.ShaderLib.lambert;
  const shader = { uniforms: THREE.UniformsUtils.clone(lambert.uniforms), vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader } as Shader;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

const flat = { step: 2, heightAt: () => 100 } as unknown as Terrain;

describe('what a trail is made of (from OpenStreetMap)', () => {
  it('uses the surface tag when there is one', () => {
    expect(trailSurface({ highway: 'footway', surface: 'asphalt' })).toBe('a');
    expect(trailSurface({ highway: 'cycleway', surface: 'paved' })).toBe('a');
    expect(trailSurface({ highway: 'footway', surface: 'paving_stones' })).toBe('c');
    expect(trailSurface({ highway: 'path', surface: 'gravel' })).toBe('g');
    expect(trailSurface({ highway: 'footway', surface: 'unpaved' })).toBe('g');
    expect(trailSurface({ highway: 'path', surface: 'dirt' })).toBe('d');
    expect(trailSurface({ highway: 'footway', surface: 'grass' })).toBe('d');
  });

  it('goes by the kind of path when there is none (or one it does not know)', () => {
    expect(trailSurface({ highway: 'footway' })).toBe('c');
    expect(trailSurface({ highway: 'steps' })).toBe('c');
    expect(trailSurface({ highway: 'pedestrian' })).toBe('c');
    expect(trailSurface({ highway: 'cycleway' })).toBe('a');
    expect(trailSurface({ highway: 'track' })).toBe('g');
    expect(trailSurface({ highway: 'path' })).toBe('d');
    expect(trailSurface({ highway: 'path', surface: 'wood' })).toBe('d');
  });
});

describe('trails', () => {
  it('lays the paths, but not the sidewalks, footbridges or streets', () => {
    const roads: MapRoad[] = [
      { k: 'path', w: 2.5, p: [0, 0, 10, 0], s: 'a' },
      { k: 'path', w: 2, p: [0, 5, 10, 5], s: 'g' },
      { k: 'path', w: 2, p: [0, 9, 10, 9] },
      { k: 'path', w: 2, p: [0, 10, 10, 10], f: 1 },
      { k: 'path', w: 2, p: [0, 20, 10, 20], b: 1, s: 'c' },
      { k: 'minor', w: 7, p: [0, 30, 10, 30] },
    ];
    expect(trailsOf({ roads }).map((t) => [t.surface, t.w])).toEqual([['asphalt', 2.5], ['gravel', 2], ['concrete', 2]]);
  });

  it('carries each end on, so trails that meet join without a notch', () => {
    expect(extendEnds([0, 0, 10, 0, 10, 10], 1)).toEqual([-1, 0, 10, 0, 10, 11]);
    // The map's own line is left as it is.
    const line = [0, 0, 4, 0];
    extendEnds(line, 1);
    expect(line).toEqual([0, 0, 4, 0]);
  });

  it('groups the trails by surface and keeps the painting to scale, whatever the width', () => {
    const trails = [
      { p: [0, 0, 20, 0], w: 2, surface: 'dirt' as const },
      { p: [0, 10, 20, 10], w: 4, surface: 'asphalt' as const },
    ];
    const geometry = trailGeometry(trails, flat);
    expect(geometry.groups.map((g) => g.materialIndex)).toEqual([TRAIL_SURFACES.indexOf('asphalt'), TRAIL_SURFACES.indexOf('dirt')]);
    const uv = geometry.getAttribute('uv');
    const edge = geometry.getAttribute('trailEdge');
    const position = geometry.getAttribute('position');
    // The 4 m asphalt comes first: across it, the painting runs 4 m (two tiles), and its middle is half its width from each edge.
    let widest = 0, farthest = 0;
    for (let i = 0; i < uv.count; i++) {
      if (edge.getY(i) !== 2) continue;
      widest = Math.max(widest, uv.getX(i));
      farthest = Math.max(farthest, uv.getY(i));
      expect(Math.abs(edge.getX(i))).toBeLessThanOrEqual(2);
      // Just above the ground, under the streets.
      expect(position.getY(i)).toBeGreaterThan(100);
      expect(position.getY(i)).toBeLessThan(100.1);
    }
    expect(widest).toBeCloseTo(4 / TILE);
    // 20 m long, carried on 2 m past each end.
    expect(farthest).toBeCloseTo(24 / TILE);
  });

  it('gives paved trails a crisp rim and gravel and dirt ones a ragged edge', () => {
    expect(LOOSE).toEqual({ asphalt: false, concrete: false, gravel: true, dirt: true });
    const loose = new THREE.MeshLambertMaterial();
    trailEdges(loose, true);
    const shader = compiled(loose);
    expect(shader.uniforms.uTrailLoose.value).toBe(1);
    expect(shader.vertexShader).toContain('attribute vec2 trailEdge;');
    expect(shader.fragmentShader).toContain('if (edge < ragged) discard;');
    const paved = new THREE.MeshLambertMaterial();
    trailEdges(paved, false);
    expect(compiled(paved).uniforms.uTrailLoose.value).toBe(0);
  });
});
