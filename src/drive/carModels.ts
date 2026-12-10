import * as THREE from 'three';
import type { CarParts } from './carShapes';
import type { CarKind } from './cars';
import { LampFinder } from './headlights';

/** A car modelled in Blender. */
export interface CarModel {
  url: string;
  /** Where damage shows on the model: its paint, the middle of each window and the bonnet top. */
  parts: CarParts;
}

/**
 * The cars modelled in Blender so far (docs/decisions/0002-hand-modelled-landmarks.md has how
 * they're made). Each shows its stand-in shape from `carShapes.ts` until its model has loaded.
 */
export const CAR_MODELS: Partial<Record<CarKind, CarModel>> = {
  taxi: {
    url: 'models/cars/taxi.glb',
    parts: {
      paint: '#f2b632',
      bodyMid: 0.7,
      bonnet: [0, 1, 1.75],
      // The windscreen and rear window are raked, so their middles sit further in than the stand-in's box.
      panes: [
        { side: 'front', x: 0, y: 1.41, z: 0.62, w: 1.5, h: 0.45 },
        { side: 'back', x: 0, y: 1.41, z: -1.19, w: 1.5, h: 0.42 },
        { side: 'left', x: 0.86, y: 1.42, z: -0.2, w: 1.9, h: 0.5 },
        { side: 'right', x: -0.86, y: 1.42, z: -0.2, w: 1.9, h: 0.5 },
      ],
    },
  },
  hatchback: {
    url: 'models/cars/hatchback.glb',
    parts: {
      paint: '#2a9d8f',
      bodyMid: 0.64,
      bonnet: [0, 0.92, 1.3],
      panes: [
        { side: 'front', x: 0, y: 1.35, z: 0.43, w: 1.3, h: 0.55 },
        { side: 'back', x: 0, y: 1.37, z: -1.58, w: 1.28, h: 0.58 },
        { side: 'left', x: 0.8, y: 1.35, z: -0.45, w: 2.0, h: 0.58 },
        { side: 'right', x: -0.8, y: 1.35, z: -0.45, w: 2.0, h: 0.58 },
      ],
    },
  },
  pickup: {
    url: 'models/cars/pickup.glb',
    parts: {
      paint: '#b8402f',
      bodyMid: 0.8,
      bonnet: [0, 1.38, 2.2],
      panes: [
        { side: 'front', x: 0, y: 1.74, z: 1.36, w: 1.66, h: 0.55 },
        { side: 'back', x: 0, y: 1.75, z: -0.23, w: 1.3, h: 0.5 },
        { side: 'left', x: 1.0, y: 1.74, z: 0.65, w: 1.5, h: 0.58 },
        { side: 'right', x: -1.0, y: 1.74, z: 0.65, w: 1.5, h: 0.58 },
      ],
    },
  },
  tractor: {
    url: 'models/cars/tractor.glb',
    parts: {
      paint: '#c8372d',
      bodyMid: 1.0,
      bonnet: [0, 1.42, 0.9],
      // The cab sits between the rear wheels, narrower than the stand-in's; a red panel covers the bottom of its front glass.
      panes: [
        { side: 'front', x: 0, y: 1.89, z: -0.03, w: 1.0, h: 0.85 },
        { side: 'back', x: 0, y: 1.67, z: -1.35, w: 1.0, h: 1.3 },
        { side: 'left', x: 0.54, y: 1.67, z: -0.7, w: 1.2, h: 1.3 },
        { side: 'right', x: -0.54, y: 1.67, z: -0.7, w: 1.2, h: 1.3 },
      ],
    },
  },
};

/** Model parts whose material name ends in one of these keep their shape when the car is knocked about. */
const RIGID = /_(tyre|hub)$/;
/** The model's front lamps and tail lamps, where their glow goes (see `headlights.ts`). */
const FRONT_LAMP = /_lamp$/;
const TAIL_LAMP = /_tail$/;

const loading = new Map<CarKind, Promise<THREE.BufferGeometry | null>>();

/**
 * The car's Blender model as one geometry, ready for the car's white, vertex-coloured material,
 * or null if it has no model yet. Each car downloads once (with the model loader, the first time
 * anyone drives); every call gets its own copy, so swapping cars can dispose it freely.
 */
export async function loadCarModel(kind: CarKind): Promise<THREE.BufferGeometry | null> {
  const url = CAR_MODELS[kind]?.url;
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
 * (one direction per triangle), like the stand-in shapes and the town. Each corner gets a `give`
 * for denting (see `damage.ts`): 0 on the tyres and hubcaps, 1 everywhere else. Where its
 * lamps are goes in `userData.lamps` (see `LampFinder`), when it has a pair at each end.
 */
export function flattenCar(root: THREE.Object3D): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const give: number[] = [];
  const lamps = new LampFinder();
  const v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    const material = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
    const colour = material.color ?? new THREE.Color('#ffffff');
    const dents = RIGID.test(material.name) ? 0 : 1;
    const lamp = FRONT_LAMP.test(material.name) ? 'front' : TAIL_LAMP.test(material.name) ? 'back' : null;
    const count = geometry.index ? geometry.index.count : position.count;
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(position, geometry.index ? geometry.index.getX(i) : i).applyMatrix4(object.matrixWorld);
      positions.push(v.x, v.y, v.z);
      colours.push(colour.r, colour.g, colour.b);
      give.push(dents);
      if (lamp) lamps.add(lamp, v.x, v.y, v.z);
    }
  });
  const car = new THREE.BufferGeometry();
  car.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  car.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  car.setAttribute('give', new THREE.Float32BufferAttribute(give, 1));
  car.computeVertexNormals();
  const spots = lamps.spots();
  if (spots) car.userData.lamps = spots;
  return car;
}
