import type * as THREE from 'three';
import { loadModelFile, splitByMaterial } from '../modelParts';

/** The bus stop sign and shelter modelled in Blender (`assets/stops/stops.blend`). */
export const STOP_MODELS_URL = 'models/stops/stops.glb';

/**
 * The stop sign in two parts, its panel (painted by the map: blue, or amber
 * when a service alert names the stop) and the rest (pole and the white bus
 * on the panel), and the shelter. All face south (+z).
 */
export interface StopShapes {
  panel: THREE.BufferGeometry;
  sign: THREE.BufferGeometry;
  shelter: THREE.BufferGeometry;
}

/** Downloads the stop models (with the model loader, after the map shows). */
export async function loadStopModels(): Promise<StopShapes> {
  return stopShapes(await loadModelFile(STOP_MODELS_URL));
}

export function stopShapes(root: THREE.Object3D): StopShapes {
  const sign = root.getObjectByName('sign');
  const shelter = root.getObjectByName('shelter');
  if (!sign || !shelter) throw new Error('The stop model file has no sign or shelter');
  const { painted, rest } = splitByMaterial(sign, /^stop_sign_panel$/);
  return { panel: painted, sign: rest, shelter: splitByMaterial(shelter, /^$/).rest };
}
