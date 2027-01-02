import type { MapBuilding } from './data';
import type { LandmarkFiles } from './landmarkModels';
import { landmarkBuildings, LANDMARKS } from './landmarks';
import { versioned } from './modelVersions';

/** How many models are asked for at once. Browsers refuse some of them when hundreds are. */
export const AT_ONCE = 40;
/** How long to wait before asking again for a model that didn't arrive (milliseconds). */
const WAITS = [500, 1500];
/** After losing this many, the connection is gone: stop asking, so the town isn't kept waiting. */
const GIVE_UP_AFTER = 20;

/**
 * Downloads the landmarks' model files. Start it early: they can arrive while the rest of the town
 * is built. One that can't be had is null, so only that building is missing.
 */
export async function loadLandmarkFiles(buildings: MapBuilding[], waits: readonly number[] = WAITS): Promise<LandmarkFiles> {
  const replaced = landmarkBuildings(buildings);
  const files: LandmarkFiles = LANDMARKS.map(() => null);
  const wanted = LANDMARKS.flatMap(({ model }, i) => (replaced[i] < 0 ? [] : [{ model, i }]));
  const lost: string[] = [];
  let next = 0;
  const fetchInTurn = async () => {
    while (next < wanted.length && lost.length < GIVE_UP_AFTER) {
      const { model, i } = wanted[next++];
      try {
        files[i] = await download(versioned(model), waits);
      } catch (err) {
        lost.push(`${model} (${String(err)})`);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, fetchInTurn));
  if (lost.length) console.error(`${files.filter((file, i) => !file && replaced[i] >= 0).length} landmarks could not load:`, lost.join(', '));
  return files;
}

/** Downloads a file, asking again after each of the waits if it doesn't arrive. */
async function download(url: string, waits: readonly number[]): Promise<ArrayBuffer> {
  for (let tries = 0; ; tries++) {
    try {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(`${answer.status}`);
      return await answer.arrayBuffer();
    } catch (err) {
      if (tries >= waits.length) throw err;
      await new Promise((done) => setTimeout(done, waits[tries]));
    }
  }
}
