import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { clipToTriangle, groundPatch } from '../src/groundPatch';
import { fieldFrame, fieldRectangle, homePlate, LAYER, SPORT_KINDS, sportsFieldGeometry, sportsFieldMaterial } from '../src/sportsFields';
import type { Terrain } from '../src/terrain';
// @ts-expect-error: plain JavaScript build tool, no type declarations
import { pitchKind } from '../tools/sportsFields.mjs';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

function compiled(material: THREE.Material): Shader {
  const lambert = THREE.ShaderLib.lambert;
  const shader = { uniforms: THREE.UniformsUtils.clone(lambert.uniforms), vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader } as Shader;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

/** Ground on a grid 2 m apart, folded along the same diagonals as the real ground's mesh. */
function ground(height: (x: number, z: number) => number): Terrain {
  const step = 2;
  return {
    step,
    minX: -100,
    minZ: -100,
    heightAt(x: number, z: number) {
      const fx = (x + 100) / step, fz = (z + 100) / step;
      const c = Math.floor(fx), r = Math.floor(fz), tx = fx - c, tz = fz - r;
      const h = (i: number, j: number) => height(-100 + i * step, -100 + j * step);
      if (tx + tz <= 1) return h(c, r) + (h(c + 1, r) - h(c, r)) * tx + (h(c, r + 1) - h(c, r)) * tz;
      return h(c + 1, r + 1) + (h(c, r + 1) - h(c + 1, r + 1)) * (1 - tx) + (h(c + 1, r) - h(c + 1, r + 1)) * (1 - tz);
    },
  } as unknown as Terrain;
}

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1, x0, z0];

describe('what kind of sports field a pitch is (from OpenStreetMap)', () => {
  it('goes by its sport', () => {
    expect(pitchKind({ leisure: 'pitch', sport: 'soccer' })).toBe('soccer');
    expect(pitchKind({ leisure: 'pitch', sport: 'american_football;soccer' })).toBe('football');
    expect(pitchKind({ leisure: 'pitch', sport: 'baseball' })).toBe('baseball');
    expect(pitchKind({ leisure: 'pitch', sport: 'tennis', surface: 'concrete' })).toBe('tennis');
    expect(pitchKind({ leisure: 'pitch', sport: 'pickleball' })).toBe('pickleball');
    expect(pitchKind({ leisure: 'pitch', sport: 'basketball' })).toBe('basketball');
    expect(pitchKind({ leisure: 'pitch', sport: 'beachvolleyball', surface: 'sand' })).toBe('volleyball');
    expect(pitchKind({ leisure: 'track', sport: 'athletics' })).toBe('track');
  });

  it('goes by its surface when the sport has no lines of its own', () => {
    expect(pitchKind({ leisure: 'pitch', sport: 'athletics', surface: 'sand' })).toBe('sand');
    expect(pitchKind({ leisure: 'pitch', sport: 'skateboard' })).toBe('court');
    expect(pitchKind({ leisure: 'pitch', sport: 'multi' })).toBe('grass');
    expect(pitchKind({ leisure: 'pitch' })).toBe('grass');
  });
});

describe('ground patches', () => {
  it('cuts an outline to a triangle', () => {
    const piece = clipToTriangle([[0, 0], [4, 0], [4, 4], [0, 4]], [[2, 2], [2, 10], [10, 2]]);
    // The square's corner inside the triangle: (2,2), (4,2), (4,4) and (2,4).
    expect(piece.length).toBe(4);
    for (const [x, z] of piece) {
      expect(x).toBeGreaterThanOrEqual(2);
      expect(z).toBeGreaterThanOrEqual(2);
      expect(x + z).toBeLessThanOrEqual(8 + 1e-9);
    }
  });

  it('covers the whole outline, facing up, lying exactly on the ground however it folds', () => {
    const terrain = ground((x, z) => 10 + Math.sin(x * 0.7) * 2 + Math.cos(z * 0.9) * 1.5);
    const patch = groundPatch(terrain, rectangle(-7.3, -3.1, 8.6, 5.9));
    let area = 0;
    for (let t = 0; t < patch.triangles.length; t += 3) {
      const [a, b, c] = [patch.triangles[t], patch.triangles[t + 1], patch.triangles[t + 2]];
      const up = (patch.zs[b] - patch.zs[a]) * (patch.xs[c] - patch.xs[a]) - (patch.xs[b] - patch.xs[a]) * (patch.zs[c] - patch.zs[a]);
      expect(up).toBeGreaterThanOrEqual(0);
      area += up / 2;
      // The middle of each piece is on the ground too, so no fold of it pokes through.
      const mx = (patch.xs[a] + patch.xs[b] + patch.xs[c]) / 3, mz = (patch.zs[a] + patch.zs[b] + patch.zs[c]) / 3;
      expect((patch.ys[a] + patch.ys[b] + patch.ys[c]) / 3).toBeCloseTo(terrain.heightAt(mx, mz), 6);
    }
    expect(area).toBeCloseTo(15.9 * 9, 6);
  });

  it('leaves no stray slivers across the inward corners of a shape', () => {
    const terrain = ground(() => 10);
    // A comb: a bar with thin slanted teeth, whose gaps cross the ground's triangles.
    const ring = [0, 0, 40, 0];
    for (let x = 40; x > 0; x -= 4) ring.push(x - 1.3, 21.7, x - 2.6, 20.9, x - 3.1, 1.2);
    ring.push(0, 0);
    let outline = 0;
    for (let i = 0; i < ring.length - 2; i += 2) outline += (ring[i] * ring[i + 3] - ring[i + 2] * ring[i + 1]) / 2;
    const patch = groundPatch(terrain, ring);
    let area = 0;
    for (let t = 0; t < patch.triangles.length; t += 3) {
      const [a, b, c] = [patch.triangles[t], patch.triangles[t + 1], patch.triangles[t + 2]];
      area += Math.abs((patch.zs[b] - patch.zs[a]) * (patch.xs[c] - patch.xs[a]) - (patch.xs[b] - patch.xs[a]) * (patch.zs[c] - patch.zs[a])) / 2;
    }
    expect(area).toBeCloseTo(Math.abs(outline), 1);
  });
});

describe('sports fields', () => {
  it('finds which way a field lies, along its long side', () => {
    const turned = [] as number[];
    const a = Math.PI / 6, c = Math.cos(a), s = Math.sin(a);
    for (const [u, v] of [[-50, -30], [50, -30], [50, 30], [-50, 30], [-50, -30]]) turned.push(100 + u * c - v * s, 40 + u * s + v * c);
    const frame = fieldRectangle(turned);
    expect(frame.x).toBeCloseTo(100);
    expect(frame.z).toBeCloseTo(40);
    expect(frame.length).toBeCloseTo(100);
    expect(frame.width).toBeCloseTo(60);
    expect(Math.abs(frame.dx * c + frame.dz * s)).toBeCloseTo(1);
  });

  it("finds home plate at the corner a baseball field fans out from, looking out to centre field", () => {
    // A wedge from home at (0, 0), its foul lines out along x and z, its fence an arc 80 m away.
    const ring = [0, 0];
    for (let k = 0; k <= 8; k++) ring.push(80 * Math.cos((k / 8) * (Math.PI / 2)), 80 * Math.sin((k / 8) * (Math.PI / 2)));
    ring.push(0, 0);
    const home = homePlate(ring)!;
    expect(home.x).toBe(0);
    expect(home.z).toBe(0);
    expect(home.dx).toBeCloseTo(Math.SQRT1_2);
    expect(home.dz).toBeCloseTo(Math.SQRT1_2);
    expect(home.reach).toBeCloseTo(80);
    expect(fieldFrame(ring, 'baseball').kind).toBe('baseball');
    // A round field has no such corner, so it's drawn as plain grass.
    const round: number[] = [];
    for (let k = 0; k <= 8; k++) round.push(40 * Math.cos((k / 8) * Math.PI * 2), 40 * Math.sin((k / 8) * Math.PI * 2));
    expect(homePlate(round)).toBeNull();
    expect(fieldFrame(round, 'baseball').kind).toBe('grass');
  });

  it("gives each point where it is on its field, and the field's size and kind", () => {
    const terrain = ground(() => 5);
    const geometry = sportsFieldGeometry({ areas: [{ k: 'pitch', s: 'tennis', p: rectangle(-12, -5.5, 12, 5.5) }, { k: 'park', p: rectangle(-40, -40, 40, 40) }] }, terrain);
    const coord = geometry.getAttribute('fieldCoord'), info = geometry.getAttribute('fieldInfo'), position = geometry.getAttribute('position');
    expect(coord.count).toBeGreaterThan(0);
    for (let i = 0; i < coord.count; i++) {
      expect(Math.abs(coord.getX(i))).toBeLessThanOrEqual(12 + 1e-4);
      expect(Math.abs(coord.getY(i))).toBeLessThanOrEqual(5.5 + 1e-4);
      expect(info.getX(i)).toBeCloseTo(24);
      expect(info.getY(i)).toBeCloseTo(11);
      expect(info.getZ(i)).toBe(SPORT_KINDS.indexOf('tennis'));
      expect(position.getY(i)).toBeGreaterThan(5);
      expect(position.getY(i)).toBeLessThan(5.1);
    }
  });

  it('lays courts over fields, fields over tracks, and pickleball over tennis', () => {
    expect(LAYER.track).toBeLessThan(LAYER.football);
    expect(LAYER.football).toBeLessThan(LAYER.tennis);
    expect(LAYER.tennis).toBeLessThan(LAYER.pickleball);
  });

  it('paints the fields in the shader, with the seasons on the grass and snow over everything', () => {
    const season = { uTint: { value: new THREE.Vector3(1, 0.9, 0.8) }, uGrey: { value: 0.3 } };
    const shader = compiled(sportsFieldMaterial(season));
    expect(shader.vertexShader).toContain('attribute vec3 fieldInfo;');
    expect(shader.fragmentShader).toContain('vec3 fieldPaint(vec2 p, vec3 info, out float grass)');
    expect(shader.fragmentShader).toContain('mix(c * uTint');
    expect(shader.uniforms.uTint).toBe(season.uTint);
    expect(shader.uniforms.uGrey).toBe(season.uGrey);
    expect(shader.uniforms.uFieldSnow).toBeDefined();
  });
});
