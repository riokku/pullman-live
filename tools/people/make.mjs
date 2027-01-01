// Sculpts the townspeople and writes them, light enough for the map, to public/models/people/people.glb:
//   node tools/people/make.mjs           sculpts everyone (about two minutes) and writes the file
//   node tools/people/make.mjs nan pip   sculpts only these again, and writes the file with everyone sculpted before
//   node tools/people/make.mjs --winter  the same for everyone dressed for the cold (see winter.mjs), to winter.glb
// Each person has three shapes: `close` to look at, `near` across the street and `far` for the map (see docs/decisions/0246).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { serialize, deserialize } from 'node:v8';
import { fileURLToPath } from 'node:url';
import { CAST } from './cast.mjs';
import { lighten } from './lighten.mjs';
import { writeGlb } from './glb.mjs';
import { WINTER_CAST } from './winter.mjs';

const args = process.argv.slice(2), winter = args[0] === '--winter', cast = winter ? WINTER_CAST : CAST;
if (winter) args.shift();
const cache = new URL(winter ? '../.cache/people-winter/' : '../.cache/people/', import.meta.url), out = new URL('../../public/models/people/', import.meta.url);
const names = Object.keys(cast), file = (n) => new URL(`${n}.bin`, cache);
mkdirSync(cache, { recursive: true });

if (args[0] === '--one') {
  const n = args[1], t = Date.now(), person = cast[n];
  const model = await person.sculpt().build();
  const shapes = await lighten(model, person);
  writeFileSync(file(n), serialize(shapes));
  console.log(n, Object.entries(shapes.shapes).map(([k, s]) => `${k} ${s.index.length / 3}`).join(', '), 'triangles,', `${((Date.now() - t) / 1000).toFixed(1)} s`);
} else {
  const asked = args, todo = (asked.length ? asked : names).slice();
  const one = async () => {
    for (let n; (n = todo.shift());) {
      await new Promise((done, fail) => spawn(process.execPath, [fileURLToPath(import.meta.url), ...(winter ? ['--winter'] : []), '--one', n], { stdio: 'inherit' }).on('exit', (code) => (code ? fail(new Error(n)) : done())));
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(7, availableParallelism() - 4)) }, one));
  mkdirSync(out, { recursive: true });
  const people = names.filter((n) => existsSync(file(n))).map((n) => ({ name: n, ...deserialize(readFileSync(file(n))) }));
  const glb = await writeGlb(people);
  writeFileSync(new URL(winter ? 'winter.glb' : 'people.glb', out), glb);
  console.log(people.length, 'people,', Math.round(glb.length / 1024), 'KB');
}
