import * as THREE from 'three';
import type { CarKind } from './cars';

/**
 * The cars modelled in Blender so far (docs/decisions/0002-hand-modelled-landmarks.md has how
 * they're made). The others keep their stand-in shape from `carShapes.ts`.
 */
export const CAR_MODELS: Partial<Record<CarKind, string>> = {
  taxi: 'models/cars/taxi.glb',
};

const loading = new Map<CarKind, Promise<THREE.BufferGeometry | null>>();

/**
 * The car's Blender model as one geometry, ready for the car's white, vertex-coloured material,
 * or null if it has no model yet. Each car downloads once (with the model loader, the first time
 * anyone drives); every call gets its own copy, so swapping cars can dispose it freely.
 */
export async function loadCarModel(kind: CarKind): Promise<THREE.BufferGeometry | null> {
  const url = CAR_MODELS[kind];
  if (!url) return null;
  let model = loading.get(kind);
  if (!model) {
    model = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      ]);
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
      return flattenCar(gltf.scene);
    })();
    // A failed download can be tried again next time.
    model.catch(() => loading.delete(kind));
    loading.set(kind, model);
  }
  return (await model)?.clone() ?? null;
}

/**
 * Every triangle of a model in one geometry, each coloured by its material and lit flat
 * (one direction per triangle), like the stand-in shapes and the town.
 */
export function flattenCar(root: THREE.Object3D): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    const material = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
    const colour = material.color ?? new THREE.Color('#ffffff');
    const count = geometry.index ? geometry.index.count : position.count;
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(position, geometry.index ? geometry.index.getX(i) : i).applyMatrix4(object.matrixWorld);
      positions.push(v.x, v.y, v.z);
      colours.push(colour.r, colour.g, colour.b);
    }
  });
  const car = new THREE.BufferGeometry();
  car.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  car.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  car.computeVertexNormals();
  return car;
}
