// Step 1: lists the hill's houses, as the map builds them: outline, ground heights and the kit's own roof plan.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { HILLS, ROOT, save } from './shared.mjs';

export async function listHouses(hill) {
  // Vite reads the map's own TypeScript, so the rules for what a house is are never written twice.
  const vite = await createServer({ root: fileURLToPath(ROOT), configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true }, appType: 'custom' });
  try {
    const [buildings, kit, marks, sheds, ground, codec] = await Promise.all(
      ['buildings', 'houseKit', 'landmarks', 'outbuildingKit', 'terrain', 'terrainCodec'].map((name) => vite.ssrLoadModule(`/src/${name}.ts`)));
    const data = (name) => readFileSync(new URL(`public/data/${name}`, ROOT));
    const map = JSON.parse(data('map.json')), info = JSON.parse(data('terrain.json')), png = data('terrain.png');
    const heights = codec.decodeHeights(await codec.readGreyscalePng(png.buffer.slice(png.byteOffset, png.byteOffset + png.length)), info.cols);
    const terrain = new ground.Terrain(info, heights, 1);
    const pins = buildings.placesInside(map.buildings, map.places), landmarks = new Set(marks.landmarkBuildings(map.buildings));
    const area = kit[HILLS[hill].outline], houses = [];
    map.buildings.forEach((b, i) => {
      const ring = buildings.footprint(b.p);
      if (ring.length < 3 || !kit.pointInRing(kit.centroid(ring), area)) return;
      if (!buildings.isStorybookHouse(b, ring) || landmarks.has(i) || pins.has(i) || sheds.outbuildingKind(b.k, ring, false, b.n)) return;
      const under = ring.map(([x, z]) => terrain.heightAt(x, z)), plan = kit.planRoof(ring);
      houses.push({ i, at: kit.centroid(ring), ring, area: Math.abs(kit.signedArea(ring)), low: Math.min(...under), high: Math.max(...under), pyramid: plan.pyramid, blocks: plan.blocks });
    });
    save(hill, 'houses.json', houses);
    console.log(`${houses.length} houses`);
  } finally {
    await vite.close();
  }
}
