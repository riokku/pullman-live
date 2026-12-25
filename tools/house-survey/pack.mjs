// Step 7: puts every hill's roofs (roofs/*.txt) into the one file the browser loads, public/data/house-roofs.json.
//   node tools/house-survey/pack.mjs
// The same facts are kept together, all the eaves, then all the rises, and so on: that makes it a fifth smaller to
// download than the lines are. src/houseSurvey.ts reads it (`MeasuredRoofs` there says what each list is).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOFS = new URL('roofs/', import.meta.url), PACKED = new URL('../../public/data/house-roofs.json', import.meta.url);

const tenths = (text) => text.split(' ').map((n) => Math.round(Number(n) * 10));
const listed = (text) => (text ? text.split(',') : []);

export function packRoofs(lines) {
  const kinds = [], packed = { kinds, x: [], z: [], colour: [], roofs: [], dormers: [], chimneys: [], kind: [], u: [], length: [], w: [], width: [], eaves: [], rise: [], chimney: [] };
  let lastX = 0, lastZ = 0;
  for (const line of lines) {
    const [at, colour, roofs, dormers, chimneys] = line.split('|'), [x, z] = at.split(' ').map((n) => Math.round(Number(n)));
    packed.x.push(x - lastX);
    packed.z.push(z - lastZ);
    [lastX, lastZ] = [x, z];
    packed.colour.push(colour.slice(1));
    packed.roofs.push(listed(roofs).length);
    packed.dormers.push(listed(dormers).length);
    packed.chimneys.push(listed(chimneys).length);
    for (const part of [...listed(roofs), ...listed(dormers)]) {
      const space = part.indexOf(' '), kind = part.slice(0, space), [u0, u1, w0, w1, eaves, rise] = tenths(part.slice(space + 1));
      if (!kinds.includes(kind)) kinds.push(kind);
      packed.kind.push(kinds.indexOf(kind));
      packed.u.push(u0);
      packed.length.push(u1 - u0);
      packed.w.push(w0);
      packed.width.push(w1 - w0);
      packed.eaves.push(eaves);
      packed.rise.push(rise);
    }
    for (const chimney of listed(chimneys)) packed.chimney.push(...tenths(chimney));
  }
  return { ...packed, colour: packed.colour.join(' ') };
}

/** Every hill's lines, by the hill's name. */
export const linesByHill = () => Object.fromEntries(readdirSync(ROOFS).sort().map((file) => [file.replace('.txt', ''), readFileSync(new URL(file, ROOFS), 'utf8').trim().split(/\r?\n/)]));

export function writePacked() {
  const lines = Object.values(linesByHill()).flat(), text = JSON.stringify(packRoofs(lines));
  writeFileSync(PACKED, text);
  console.log(`${lines.length} houses packed, ${Math.round(text.length / 1024)} KB`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writePacked();
