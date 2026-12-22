import * as THREE from 'three';

/**
 * See-through things drawn without sorting (decisions 0189 and 0193): the picture has several samples
 * to a pixel, to smooth its edges, and a material can cover just some of them by its alpha. Good for
 * thousands of overlapping hazes, railings and the like.
 */
let samplesToAPixel = 0;

/** Tells how many samples a pixel of this picture has. Call before making the town's materials. */
export function setSamples(samples: number): void {
  samplesToAPixel = samples;
}

/** Whether alpha can pick samples. If not, a material should leave out whole pixels itself (the shader then has OPAQUE defined). */
export function canCoverSoftly(): boolean {
  return samplesToAPixel >= 4;
}

/** Lets a material's alpha choose how many samples it covers, or makes it solid again. */
export function coverSoftly(material: THREE.Material, soft: boolean): void {
  if (material.alphaToCoverage === soft) return;
  material.alphaToCoverage = soft;
  // The covered samples take the material's colour, and the picture stays opaque itself.
  material.blending = soft ? THREE.CustomBlending : THREE.NormalBlending;
  material.blendSrc = THREE.OneFactor;
  material.blendDst = THREE.ZeroFactor;
  material.blendSrcAlpha = THREE.ZeroFactor;
  material.blendDstAlpha = THREE.OneFactor;
  material.needsUpdate = true;
}
