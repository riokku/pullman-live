import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RibbonBuilder } from '../src/ribbons';
import { paintedAsphalt } from '../src/roads';
import { SNOW_UNIFORM, Seasons, WINTER_UNIFORM } from '../src/seasons';
import type { Terrain } from '../src/terrain';
import { shovelledSnow } from '../src/winterPaving';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/** The shader three.js would build for a Lambert material, run through the material's patches. */
function compiled(material: THREE.Material): Shader {
  const lambert = THREE.ShaderLib.lambert;
  const shader = { uniforms: THREE.UniformsUtils.clone(lambert.uniforms), vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader } as Shader;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

describe('streets in winter', () => {
  it('know when it is winter, snow or not', () => {
    const seasons = new Seasons([], new THREE.MeshLambertMaterial(), new THREE.MeshLambertMaterial());
    seasons.apply('winter', false);
    expect(WINTER_UNIFORM.value).toBe(1);
    expect(SNOW_UNIFORM.value).toBe(0);
    seasons.apply('summer', false);
    expect(WINTER_UNIFORM.value).toBe(0);
  });

  it('are salted all winter and ploughed when it snows, with tyre tracks and banks of snow', () => {
    const material = new THREE.MeshLambertMaterial();
    paintedAsphalt(material);
    const shader = compiled(material);
    expect(shader.uniforms.uRoadWinter).toBe(WINTER_UNIFORM);
    expect(shader.uniforms.uRoadSnow).toBe(SNOW_UNIFORM);
    expect(shader.fragmentShader).toContain('float salt =');
    expect(shader.fragmentShader).toContain('float grit =');
    expect(shader.fragmentShader).toContain('float tyres =');
    expect(shader.fragmentShader).toContain('float ploughed =');
    // Tracks and banks fade out near a street's ends, where streets meet and their strips overlap.
    expect(shader.vertexShader).toContain('vRoadEnd = roadEnd;');
    expect(shader.fragmentShader).toContain('float away = smoothstep(5.0, 14.0, vRoadEnd);');
  });
});

describe('snow on the sidewalks', () => {
  it('lies in patches, shovelled clear in stretches, not one flat white', () => {
    const material = new THREE.MeshLambertMaterial();
    shovelledSnow(material, 0.4);
    const shader = compiled(material);
    expect(shader.uniforms.uPaveSnow).toBe(SNOW_UNIFORM);
    expect(shader.vertexShader).toContain('vPaveWorld = (modelMatrix');
    // 0.4 of it covered: snow where the patches rise above 0.6.
    expect(shader.fragmentShader).toContain('smoothstep(0.60 - 0.12, 0.60 + 0.12, lie)');
  });
});

describe('where streets meet', () => {
  it('each point of a street knows how far it is from the nearer end', () => {
    const flat = { heightAt: () => 10, step: 4 } as unknown as Terrain;
    const builder = new RibbonBuilder(flat);
    builder.add([0, 0, 40, 0], 8, new THREE.Color(), 0.3);
    const mesh = builder.build(new THREE.MeshBasicMaterial());
    const along = mesh.geometry.getAttribute('roadCoord'), ends = mesh.geometry.getAttribute('roadEnd');
    expect(ends.count).toBe(along.count);
    for (let i = 0; i < ends.count; i++) expect(ends.getX(i)).toBeCloseTo(Math.min(along.getX(i), 40 - along.getX(i)), 4);
    expect(Math.max(...Array.from(ends.array))).toBeCloseTo(20, 4);
  });
});
