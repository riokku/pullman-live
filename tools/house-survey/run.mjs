// Measures a hill's houses and writes their roofs (see README.md):
//   node tools/house-survey/run.mjs military-hill            every step, about 20 minutes
//   node tools/house-survey/run.mjs military-hill write pack only these steps again
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readColours } from './colour.mjs';
import { listHouses } from './houses.mjs';
import { readLidar } from './lidar.mjs';
import { writePacked } from './pack.mjs';
import { readPhoto } from './photo.mjs';
import { HILLS, load, save } from './shared.mjs';
import { writeRoofs } from './write.mjs';

/** The fitting is slow, so it's shared between this many programs. */
const WORKERS = 2;

async function fit(hill) {
  await Promise.all(Array.from({ length: WORKERS }, (_, k) => new Promise((done, fail) => {
    spawn(process.execPath, [fileURLToPath(new URL('fit.mjs', import.meta.url)), hill, k, WORKERS], { stdio: 'inherit' }).on('exit', (code) => (code ? fail(new Error('fitting stopped')) : done()));
  })));
  const all = Array.from({ length: WORKERS }, (_, k) => load(hill, `fit-${k}.json`)).flat();
  save(hill, 'fit.json', all);
  console.log(`${all.filter((f) => f.parts).length} of ${all.length} houses fitted`);
}

const STEPS = { houses: listHouses, lidar: readLidar, photo: readPhoto, fit, colour: readColours, write: writeRoofs, pack: writePacked };
const [, , hill, ...asked] = process.argv;
if (!HILLS[hill] || asked.some((step) => !STEPS[step])) {
  console.error(`Which hill? ${Object.keys(HILLS).join(', ')}\nThen, if not all, which steps? ${Object.keys(STEPS).join(', ')}`);
  process.exit(1);
}
for (const step of asked.length ? asked : Object.keys(STEPS)) {
  const start = Date.now();
  console.log(`— ${step}`);
  await STEPS[step](hill);
  console.log(`  ${((Date.now() - start) / 1000).toFixed(0)} s`);
}
