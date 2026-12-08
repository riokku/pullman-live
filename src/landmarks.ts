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
  { name: 'Compton Union Building', model: 'models/landmarks/compton_union_building.glb', x: 1126.26, z: -15.67, rotationDegrees: 0 },
];

const LANDMARK_NAMES = new Set(LANDMARKS.map((l) => l.name));

export function isLandmark(building: MapBuilding): boolean {
  return building.n !== undefined && LANDMARK_NAMES.has(building.n);
}
