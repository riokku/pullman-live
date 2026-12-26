import type { MapBuilding } from './data';
import type { LandmarkFiles } from './landmarkModels';
import { landmarkBuildings, LANDMARKS } from './landmarks';
import { versioned } from './modelVersions';

/** Downloads the landmarks' model files. Start it early: they can arrive while the rest of the town is built. */
export function loadLandmarkFiles(buildings: MapBuilding[]): Promise<LandmarkFiles> {
  const replaced = landmarkBuildings(buildings);
  return Promise.all(LANDMARKS.map(async ({ model }, i) => {
    if (replaced[i] < 0) return null;
    const answer = await fetch(versioned(model));
    if (!answer.ok) throw new Error(`${model}: ${answer.status}`);
    return answer.arrayBuffer();
  }));
}
