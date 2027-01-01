import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DORMANT, FLOWERS, paintGrass } from '../src/paintedGrass';
import { Seasons } from '../src/seasons';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** The shader three.js would build for a Lambert material, run through the material's patches. */
function compiled(material: THREE.Material): Shader {
  const lambert = THREE.ShaderLib.lambert;
  const shader = { uniforms: THREE.UniformsUtils.clone(lambert.uniforms), vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader } as Shader;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

describe('painted grass', () => {
  it("paints the ground's shader, with the world position it needs", () => {
    const material = new THREE.MeshLambertMaterial();
    paintGrass(material);
    const shader = compiled(material);
    expect(shader.vertexShader).toContain('vGrassWorld = (modelMatrix');
    expect(shader.fragmentShader).toContain('float grass = clamp((c.g - max(c.r, c.b)) * 7.0, 0.0, 1.0);');
    expect(shader.fragmentShader).toContain('grassDab(');
    expect(shader.uniforms.uGrassFlowers.value).toBe(1);
  });

  it('shows the flowers the season asks for', () => {
    const material = new THREE.MeshLambertMaterial();
    const setFlowers = paintGrass(material);
    setFlowers(0.5);
    expect(compiled(material).uniforms.uGrassFlowers.value).toBe(0.5);
    expect(FLOWERS.spring).toBeGreaterThan(FLOWERS.summer);
    expect(FLOWERS.summer).toBeGreaterThan(0);
    expect(FLOWERS.fall).toBe(0);
    expect(FLOWERS.winter).toBe(0);
  });

  it("is painted before the seasons' colours, so they go over the top", () => {
    const material = new THREE.MeshLambertMaterial();
    new Seasons([], material, new THREE.MeshLambertMaterial());
    paintGrass(material);
    const fragment = compiled(material).fragmentShader;
    expect(fragment.indexOf('grassDab(p')).toBeGreaterThan(-1);
    expect(fragment.indexOf('grassDab(p')).toBeLessThan(fragment.indexOf('c * uTint'));
  });

  it('goes dormant, straw and olive, only in winter', () => {
    const material = new THREE.MeshLambertMaterial();
    const setGrass = paintGrass(material);
    expect(compiled(material).uniforms.uGrassDormant.value).toBe(0);
    setGrass(0, DORMANT.winter);
    const shader = compiled(material);
    expect(shader.uniforms.uGrassDormant.value).toBe(1);
    expect(shader.fragmentShader).toContain('g = mix(g, dormant, uGrassDormant);');
    expect(DORMANT).toEqual({ spring: 0, summer: 0, fall: 0, winter: 1 });
  });
});

describe('snow on the ground', () => {
  it('lies in drifts with blue hollows and sparkles, not one flat white', () => {
    const material = new THREE.MeshLambertMaterial();
    new Seasons([], material, new THREE.MeshLambertMaterial());
    const shader = compiled(material);
    expect(shader.vertexShader).toContain('vSnowWorld = (modelMatrix');
    expect(shader.fragmentShader).toContain('float drift = snowNoise(');
    expect(shader.fragmentShader).toContain('float walked = ');
    // A local called `dot` would hide the function of that name from the lines after it.
    expect(shader.fragmentShader).not.toMatch(/float dot\b/);
    expect(shader.fragmentShader).toContain('float glint =');
    expect(shader.fragmentShader).toContain('if (uSnow > 0.5)');
  });
});
