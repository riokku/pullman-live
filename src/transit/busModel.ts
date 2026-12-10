import type * as THREE from 'three';
import { loadModelFile, splitByMaterial } from '../modelParts';

/** The bus modelled in Blender (`assets/buses/bus.blend`). */
export const BUS_MODEL_URL = 'models/buses/bus.glb';

/**
 * The bus, split in two: the livery (painted in each route's colour on the
 * map) and the rest (windows, wheels, lamps, white roof band), coloured as
 * modelled. Both face north (-z), like the map's buses.
 */
export interface BusShape {
  livery: THREE.BufferGeometry;
  rest: THREE.BufferGeometry;
}

/** Downloads the bus model (with the model loader, after the map shows). */
export async function loadBusModel(): Promise<BusShape> {
  return busShape(await loadModelFile(BUS_MODEL_URL));
}

/** The model as a `BusShape`: materials named `…_livery` are painted in the route's colour. */
export function busShape(root: THREE.Object3D): BusShape {
  const { painted, rest } = splitByMaterial(root, /_livery$/);
  // Modelled facing +z: turn it round to face north like the map's buses.
  painted.rotateY(Math.PI);
  rest.rotateY(Math.PI);
  return { livery: painted, rest };
}
