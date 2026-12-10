import type * as THREE from 'three';
import { flattenCar } from './carModels';
import type { PropKind } from './smashables';

/**
 * The street things modelled in Blender (`assets/street/street_things.blend`), modelled life-size,
 * each standing on its base at the origin and facing +z, like the stand-ins in `scenery.ts`.
 */
export const PROP_MODELS: Record<PropKind, string> = {
  fence: 'models/street/fence.glb',
  mailbox: 'models/street/mailbox.glb',
  bin: 'models/street/bin.glb',
  sign: 'models/street/sign.glb',
  cone: 'models/street/cone.glb',
};

/**
 * Downloads the street things' models (with the model loader, the first time someone drives),
 * each as one geometry lit flat and coloured by its materials, ready for `Scenery.useModels`.
 */
export async function loadPropModels(): Promise<Record<PropKind, THREE.BufferGeometry>> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const kinds = Object.keys(PROP_MODELS) as PropKind[];
  // The same flattening as the cars: every triangle with its material's colour.
  const shapes = await Promise.all(kinds.map(async (kind) => flattenCar((await loader.loadAsync(PROP_MODELS[kind])).scene)));
  return Object.fromEntries(kinds.map((kind, i) => [kind, shapes[i]])) as Record<PropKind, THREE.BufferGeometry>;
}
