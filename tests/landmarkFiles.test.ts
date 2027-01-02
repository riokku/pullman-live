import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../src/data';
import { AT_ONCE, loadLandmarkFiles } from '../src/landmarkFiles';
import { landmarkBuildings, LANDMARKS } from '../src/landmarks';

const { buildings } = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const replaced = landmarkBuildings(buildings);
const standing = LANDMARKS.filter((_, i) => replaced[i] >= 0);
const NO_WAITS = [0, 0];
const file = () => new Response(new Uint8Array([1, 2, 3]));

describe('downloading the landmarks', () => {
  const asked = vi.fn<(url: string) => Promise<Response>>();
  beforeEach(() => { vi.stubGlobal('fetch', asked); vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); asked.mockReset(); });

  it('gets every model, a few at a time', async () => {
    let now = 0, most = 0;
    asked.mockImplementation(async () => {
      most = Math.max(most, ++now);
      await new Promise((done) => setTimeout(done, 1));
      now--;
      return file();
    });
    const files = await loadLandmarkFiles(buildings, NO_WAITS);
    expect(files.filter(Boolean)).toHaveLength(standing.length);
    expect(most).toBe(AT_ONCE);
  });

  it('asks again for a model that did not arrive', async () => {
    const seen = new Set<string>();
    asked.mockImplementation(async (url) => {
      if (seen.has(url)) return file();
      seen.add(url);
      throw new TypeError('Failed to fetch');
    });
    expect((await loadLandmarkFiles(buildings, NO_WAITS)).filter(Boolean)).toHaveLength(standing.length);
  });

  it('leaves out only the one it cannot get', async () => {
    const missing = standing[5].model;
    asked.mockImplementation(async (url) => (url.startsWith(missing) ? new Response(null, { status: 404 }) : file()));
    const files = await loadLandmarkFiles(buildings, NO_WAITS);
    expect(files.filter(Boolean)).toHaveLength(standing.length - 1);
    expect(files[LANDMARKS.findIndex(({ model }) => model === missing)]).toBeNull();
  });

  it('stops asking when nothing arrives', async () => {
    asked.mockRejectedValue(new TypeError('Failed to fetch'));
    expect((await loadLandmarkFiles(buildings, NO_WAITS)).filter(Boolean)).toHaveLength(0);
    expect(asked.mock.calls.length).toBeLessThanOrEqual(2 * AT_ONCE * 3);
  });
});
