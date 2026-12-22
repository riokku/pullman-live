import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { canCoverSoftly, coverSoftly, setSamples } from '../src/softCover';

describe('soft see-through cover', () => {
  afterEach(() => setSamples(0));

  it('needs at least four samples a pixel', () => {
    expect(canCoverSoftly()).toBe(false);
    setSamples(2);
    expect(canCoverSoftly()).toBe(false);
    setSamples(4);
    expect(canCoverSoftly()).toBe(true);
  });

  it('leaves the picture itself opaque, and nothing to sort', () => {
    const material = new THREE.MeshLambertMaterial();
    coverSoftly(material, true);
    expect([material.alphaToCoverage, material.transparent, material.blending]).toEqual([true, false, THREE.CustomBlending]);
    expect([material.blendSrc, material.blendDst, material.blendSrcAlpha, material.blendDstAlpha])
      .toEqual([THREE.OneFactor, THREE.ZeroFactor, THREE.ZeroFactor, THREE.OneFactor]);
    coverSoftly(material, false);
    expect([material.alphaToCoverage, material.blending]).toEqual([false, THREE.NormalBlending]);
  });

  it('only rebuilds the shader when something changes', () => {
    const material = new THREE.MeshLambertMaterial();
    const built = material.version;
    coverSoftly(material, false);
    expect(material.version).toBe(built);
  });
});
