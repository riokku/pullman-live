import * as THREE from 'three';
import { buildCar, buildTractor, DRIVE_CARS, DUST, glassPanes, seatsOf, TRACTOR_SEATS, type CarSpec, type Seats } from '../carKit';
import { buildDrivenBus } from '../transit/busModel';
import { carParts, type CarParts } from './carShapes';
import type { CarKind } from './cars';
import { LampFinder } from './headlights';

/** A car you can drive, built in code in the storybook style (`carKit.ts`, decision 0026). */
export interface CarModel {
  build: () => THREE.Group;
  /** Where damage shows on the model: its paint, the middle of each window and the bonnet top. */
  parts: CarParts;
  /** Where the driver and a passenger sit (see `riders.ts`); none in the bus, whose windows are solid. */
  seats?: Seats;
}

/** Where damage shows on a car built from `spec`: its windows follow the cabin's outline. */
function partsOf(spec: CarSpec): CarParts {
  const { front, back, left } = glassPanes(spec);
  return {
    paint: spec.paint,
    bodyMid: (0.3 + spec.belt) / 2,
    bonnet: [0, spec.belt, (spec.length / 2 + spec.cabin[0][0]) / 2],
    panes: [
      { side: 'front', ...front },
      { side: 'back', ...back },
      { side: 'left', ...left },
      { side: 'right', ...left, x: -left.x },
    ],
  };
}

/** Every car you can pick. Each shows its stand-in shape from `carShapes.ts` until its model is ready. */
export const CAR_MODELS: Record<CarKind, CarModel> = {
  bus: { build: () => buildDrivenBus(), parts: carParts('bus') },
  taxi: { build: () => buildCar(DRIVE_CARS.taxi), parts: partsOf(DRIVE_CARS.taxi), seats: seatsOf(DRIVE_CARS.taxi) },
  hatchback: { build: () => buildCar(DRIVE_CARS.hatchback), parts: partsOf(DRIVE_CARS.hatchback), seats: seatsOf(DRIVE_CARS.hatchback) },
  pickup: { build: () => buildCar(DRIVE_CARS.pickup), parts: partsOf(DRIVE_CARS.pickup), seats: seatsOf(DRIVE_CARS.pickup) },
  tractor: {
    build: buildTractor,
    seats: TRACTOR_SEATS,
    parts: {
      paint: '#c8372d',
      bodyMid: 1.0,
      bonnet: [0, 1.42, 0.95],
      // The cab sits between the back wheels, narrower than the stand-in's; a red panel covers the bottom of its front glass.
      panes: [
        { side: 'front', x: 0, y: 1.95, z: 0.0375, w: 1.0, h: 0.76 },
        { side: 'back', x: 0, y: 1.72, z: -1.4375, w: 1.0, h: 1.2 },
        { side: 'left', x: 0.5625, y: 1.72, z: -0.7, w: 1.3, h: 1.2 },
        { side: 'right', x: -0.5625, y: 1.72, z: -0.7, w: 1.3, h: 1.2 },
      ],
    },
  },
};

/** Model parts whose material name ends in one of these keep their shape when the car is knocked about. */
const RIGID = /_(tyre|hub)$/;
/** The model's front lamps and tail lamps, where their glow goes (see `headlights.ts`). */
const FRONT_LAMP = /_lamp$/;
const TAIL_LAMP = /_tail$/;
/** The glass, drawn see-through so the people inside show (see `glassFrom`). */
const GLASS = /_glass$/;

/** What a model that wears a painting carries at each corner (see `buildDrivenBus`), kept through to the car. */
export const PAINTING_PARTS = ['wrapAt', 'film', 'glow'] as const;

const built = new Map<CarKind, THREE.BufferGeometry>();

/**
 * The car's model as one geometry, ready for the car's white, vertex-coloured material. Each car
 * is built once, the first time anyone drives it; every call gets its own copy, so swapping cars
 * can dispose it freely.
 */
export async function loadCarModel(kind: CarKind): Promise<THREE.BufferGeometry | null> {
  let model = built.get(kind);
  if (!model) {
    model = flattenCar(CAR_MODELS[kind].build());
    model.userData.seats = CAR_MODELS[kind].seats;
    built.set(kind, model);
  }
  return Promise.resolve(model.clone());
}

/**
 * Every triangle of a model in one geometry, each coloured by its material (times its painted
 * light and a little road dust, where a part carries them in `light` and `dust` attributes), its
 * curves shading smoothly as the model's own normals do. Each corner gets a `give`
 * for denting (see `damage.ts`): 0 on the tyres and hubcaps, 1 everywhere else, and a `glass`:
 * 1 on the glass, which comes after everything else, 0 elsewhere. Where its
 * lamps are goes in `userData.lamps` (see `LampFinder`), when it has a pair at each end.
 */
export function flattenCar(root: THREE.Object3D): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const normals: number[] = [];
  const give: number[] = [];
  const glass: number[] = [];
  const worn = new Map(PAINTING_PARTS.map((name) => [name, [] as number[]]));
  const lamps = new LampFinder();
  const v = new THREE.Vector3();
  const upright = new THREE.Matrix3();
  const shown = new THREE.Color();
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => { if (object instanceof THREE.Mesh) meshes.push(object); });
  const nameOf = (mesh: THREE.Mesh) => ((Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material).name;
  meshes.sort((a, b) => Number(GLASS.test(nameOf(a))) - Number(GLASS.test(nameOf(b))));
  for (const object of meshes) {
    const geometry = object.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    const material = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
    const colour = material.color ?? new THREE.Color('#ffffff');
    const dents = RIGID.test(material.name) ? 0 : 1;
    const lamp = FRONT_LAMP.test(material.name) ? 'front' : TAIL_LAMP.test(material.name) ? 'back' : null;
    const see = GLASS.test(material.name) ? 1 : 0;
    const light = geometry.getAttribute('light'), dust = geometry.getAttribute('dust');
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    const normal = geometry.getAttribute('normal');
    upright.getNormalMatrix(object.matrixWorld);
    const count = geometry.index ? geometry.index.count : position.count;
    for (let i = 0; i < count; i++) {
      const at = geometry.index ? geometry.index.getX(i) : i;
      v.fromBufferAttribute(position, at).applyMatrix4(object.matrixWorld);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, at).applyMatrix3(upright).normalize();
      normals.push(v.x, v.y, v.z);
      v.fromArray(positions, positions.length - 3);
      shown.copy(colour);
      if (dust) shown.lerp(DUST, dust.getX(at));
      if (light) colours.push(shown.r * light.getX(at), shown.g * light.getY(at), shown.b * light.getZ(at));
      else colours.push(shown.r, shown.g, shown.b);
      give.push(dents);
      glass.push(see);
      for (const [name, values] of worn) {
        const part = geometry.getAttribute(name);
        if (part) for (let c = 0; c < part.itemSize; c++) values.push(part.getComponent(at, c));
      }
      if (lamp) lamps.add(lamp, v.x, v.y, v.z);
    }
  }
  const car = new THREE.BufferGeometry();
  car.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  car.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  car.setAttribute('give', new THREE.Float32BufferAttribute(give, 1));
  car.setAttribute('glass', new THREE.Float32BufferAttribute(glass, 1));
  car.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  for (const [name, values] of worn) if (values.length) car.setAttribute(name, new THREE.Float32BufferAttribute(values, name === 'film' ? 1 : 3));
  const spots = lamps.spots();
  if (spots) car.userData.lamps = spots;
  return car;
}
