import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { paintedAsphalt } from '../src/roads';

function fragmentOf(material: THREE.Material): string {
  const { uniforms, vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
  const shader = { uniforms: THREE.UniformsUtils.clone(uniforms), vertexShader, fragmentShader } as Parameters<THREE.Material['onBeforeCompile']>[0];
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader.fragmentShader;
}

describe('what a street is made of', () => {
  const material = new THREE.MeshLambertMaterial();
  paintedAsphalt(material);
  const fragment = fragmentOf(material);
  const grain = fragment.slice(fragment.indexOf('float dabs ='), fragment.indexOf('if (uRoadWinter > 0.5'));

  it('is laid by place in town, so cracks and stones run unbroken through junctions', () => {
    expect(grain).toContain('float tar =');
    expect(grain).toContain('float crack =');
    expect(grain).toContain('roadStones(');
    // The strip's own number and its distance along would make a seam where strips overlap.
    expect(grain).not.toContain('vRoad.z');
    expect(grain).not.toMatch(/\balong\b/);
  });

  it('is painted before the winter, so salt and slush lie on top of it', () => {
    expect(fragment.indexOf('float tar =')).toBeGreaterThan(0);
    expect(fragment.indexOf('float tar =')).toBeLessThan(fragment.indexOf('float salt ='));
    expect(fragment.indexOf('float tar =')).toBeLessThan(fragment.indexOf('float tyres ='));
  });
});
