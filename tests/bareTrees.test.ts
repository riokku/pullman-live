import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { bareCrowns, setBare } from '../src/bareTrees';
import { setSamples } from '../src/softCover';

describe('the haze of bare trees far away', () => {
  afterEach(() => {
    setBare(false);
    setSamples(0);
  });

  it('is blended softly in winter only, where the screen draws several samples a pixel', () => {
    setSamples(4);
    const crowns = new THREE.MeshLambertMaterial();
    bareCrowns(crowns);
    expect(crowns.alphaToCoverage).toBe(false);
    setBare(true);
    expect(crowns.alphaToCoverage).toBe(true);
    expect(crowns.transparent).toBe(false); // still drawn with the solid things, so nothing needs sorting
    // The picture's own opacity is left alone, or the page would show through the map.
    expect([crowns.blendSrc, crowns.blendDst, crowns.blendSrcAlpha, crowns.blendDstAlpha])
      .toEqual([THREE.OneFactor, THREE.ZeroFactor, THREE.ZeroFactor, THREE.OneFactor]);
    setBare(false);
    expect([crowns.alphaToCoverage, crowns.blending]).toEqual([false, THREE.NormalBlending]);
  });

  it('stays a stipple of whole pixels where it can\'t be blended', () => {
    setSamples(0);
    const crowns = new THREE.MeshLambertMaterial();
    bareCrowns(crowns);
    setBare(true);
    expect([crowns.alphaToCoverage, crowns.blending]).toEqual([false, THREE.NormalBlending]);
  });

  it('only rebuilds the shaders when winter comes or goes, not whenever the snow changes', () => {
    setSamples(4);
    const crowns = new THREE.MeshLambertMaterial();
    bareCrowns(crowns);
    setBare(true);
    const built = crowns.version;
    setBare(true, true);
    expect(crowns.version).toBe(built);
  });
});
