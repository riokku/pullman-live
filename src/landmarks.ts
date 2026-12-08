import type { MapBuilding } from './data';

export interface Landmark {
  /** Must match the building's name in the map data (`n`). */
  name: string;
  /** glTF model in `public/`, made in Blender: 1 unit = 1 m, origin at ground level at the footprint centre. */
  model: string;
  /** Where the model's origin goes, in map meters. */
  x: number;
  z: number;
  /** Turn, clockwise seen from above. */
  rotationDegrees: number;
}

/** Buildings drawn from a hand-made model instead of a generated block. Sources are in `assets/landmarks/`. */
export const LANDMARKS: Landmark[] = [
  { name: 'Bryan Hall', model: 'models/landmarks/bryan_hall.glb', x: 905.88, z: -32.56, rotationDegrees: 0 },
  { name: 'French Administration Building', model: 'models/landmarks/french_administration_building.glb', x: 1426.9, z: 73.55, rotationDegrees: 0 },
];

const LANDMARK_NAMES = new Set(LANDMARKS.map((l) => l.name));

export function isLandmark(building: MapBuilding): boolean {
  return building.n !== undefined && LANDMARK_NAMES.has(building.n);
}
