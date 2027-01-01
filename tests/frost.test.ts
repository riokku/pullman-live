import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FROST, frostFor, frostOn } from '../src/frost';

describe('frost', () => {
  it('starts at freezing and thickens as it gets colder', () => {
    const at = (temperatureC: number | null) => frostFor({ temperatureC, precipitation: null });
    expect(at(8)).toBe(0);
    expect(at(0)).toBeCloseTo(0);
    expect(at(-2)).toBeGreaterThan(at(-1));
    expect(at(-5)).toBe(1);
    expect(at(-20)).toBe(1);
  });

  it("doesn't come in the rain, or when nobody knows how cold it is", () => {
    expect(frostFor({ temperatureC: -5, precipitation: 'rain' })).toBe(0);
    expect(frostFor({ temperatureC: null, precipitation: null })).toBe(0);
  });

  it('settles on a material, sharing how much there is', () => {
    const material = new THREE.MeshLambertMaterial();
    frostOn(material, 0.6, true);
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    material.onBeforeCompile(shader as never, null as never);
    expect(shader.uniforms.uFrost).toBe(FROST);
    expect(shader.vertexShader).toContain('vFrostWorld = (modelMatrix * frostAt).xyz;');
    expect(shader.fragmentShader).toContain('min(cover, 1.0) * 0.60 * uFrost * lies');
  });
});
