import type * as THREE from 'three';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

/**
 * Adds a change to a built-in material's shader. Several features (seasons,
 * night windows, shadows) can each add their own to the same material.
 */
export function patchShader(material: THREE.Material, name: string, patch: (shader: Shader) => void): void {
  const previous = material.onBeforeCompile.bind(material);
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    patch(shader);
  };
  material.customProgramCacheKey = () => `${previousKey()}+${name}`;
  material.needsUpdate = true;
}
