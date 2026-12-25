// Step 7: for looking over the finished roofs. Lists the houses that look wrong, and draws sheets of every house from
// above (the aerial photo on the left, our roofs on the right) into the cache.
//   node tools/house-survey/check.mjs <hill>              every house
//   node tools/house-survey/check.mjs <hill> x,z x,z …    only the houses nearest these spots, bigger
import { shareUp } from './roofs.mjs';
import { Photo } from './photo.mjs';
import { HILLS, load, mainDirection, makeCache, middle, sharp } from './shared.mjs';

const read = (text) => { const [kind, ...n] = text.split(' '), [u0, u1, w0, w1, eaves, rise] = n.map(Number); return { kind, rect: [u0, u1, w0, w1], eaves, rise, share: shareUp(kind, [u0, u1, w0, w1]), text }; };

/** What our roofs look like from above, lit from the south-east as in the photo. */
function drawing(line, house, half, size) {
  const roofs = [...line.roofs, ...line.dormers].map(read), [a, b] = mainDirection(house.ring), [mx, mz] = middle(house.ring), [cx, cz] = house.at;
  const top = (x, z) => {
    const u = (x - mx) * a + (z - mz) * b, w = -(x - mx) * b + (z - mz) * a;
    let y = -1;
    for (const { rect: [u0, u1, w0, w1], eaves, rise, share } of roofs) if (u > u0 && u < u1 && w > w0 && w < w1) y = Math.max(y, eaves + rise * share(u, w));
    return y;
  };
  const colour = [1, 3, 5].map((k) => parseInt((line.roof || '#888888').slice(k, k + 2), 16)), out = Buffer.alloc(size * size * 3, 60), step = (half * 2) / size;
  for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    const x = cx - half + (col + 0.5) * step, z = cz - half + (row + 0.5) * step, y = top(x, z);
    if (y < 0) continue;
    const slope = (other) => (other < 0 ? 0 : Math.max(-1.5, Math.min(1.5, (y - other) / 0.2)));
    // Darker where it falls away from the sun, and at the foot of a taller part.
    const light = 0.85 - 0.28 * slope(top(x + 0.2, z)) * -1 - 0.4 * slope(top(x, z + 0.2)) * -1;
    out.set(colour.map((c) => Math.max(0, Math.min(255, c * light))), (row * size + col) * 3);
  }
  for (const text of line.chimneys) {
    const [u, w] = text.split(' ').map(Number), col = Math.round((mx + u * a - w * b - cx + half) / step), row = Math.round((mz + u * b + w * a - cz + half) / step);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (row + i >= 0 && row + i < size && col + j >= 0 && col + j < size) out.set([200, 60, 40], ((row + i) * size + col + j) * 3);
  }
  return out;
}

async function sheet(name, pairs, cols, size, photo) {
  const wide = cols * (size * 2 + 4), tall = Math.ceil(pairs.length / cols) * (size + 4), layers = [];
  for (const [k, { line, house }] of pairs.entries()) {
    const half = Math.max(11, Math.min(20, Math.max(...house.ring.map(([x, z]) => Math.hypot(x - house.at[0], z - house.at[1]))) + 2)), left = (k % cols) * (size * 2 + 4), top = Math.floor(k / cols) * (size + 4);
    const raw = { width: size, height: size, channels: 3 }, scale = size / (half * 2);
    const points = house.ring.map(([x, z]) => `${left + (x - house.at[0] + half) * scale},${top + (z - house.at[1] + half) * scale}`).join(' ');
    layers.push({ input: await photo.square(...house.at, half, size), raw, left, top }, { input: drawing(line, house, half, size), raw, left: left + size, top });
    layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${tall}"><polygon points="${points}" fill="none" stroke="#ff0" stroke-width=".7"/><text x="${left + size + 2}" y="${top + 11}" font-size="11" fill="#fff" font-family="sans-serif">${house.i}</text></svg>`), left: 0, top: 0 });
  }
  const pictures = layers.filter((l) => l.raw), lines = layers.filter((l) => !l.raw).map((l) => l.input.toString().replace(/^<svg[^>]*>|<\/svg>$/g, '')).join('');
  const overlay = { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${tall}">${lines}</svg>`), left: 0, top: 0 };
  await sharp({ create: { width: wide, height: tall, channels: 3, background: '#000' } }).composite([...pictures, overlay]).jpeg({ quality: 88 }).toFile(new URL(makeCache(hill, name)).pathname.replace(/^\/(\w:)/, '$1').replaceAll('%20', ' '));
}

/** What may be wrong with a house, in a few words. */
function doubts(line, fit) {
  const parts = line.roofs.map(read), found = [];
  if (!parts.length) return fit.parts ? ['round or bent outline: only its colour is used'] : ['not seen in the lidar'];
  const area = ({ rect: [a, b, c, d] }) => (b - a) * (d - c), top = (p) => p.eaves + p.rise, main = [...parts].sort((a, b) => area(b) - area(a))[0];
  for (const p of parts) if (p !== main && top(p) > top(main) + 2.2 && area(p) < 30) found.push(`tower: ${p.text} (main ${main.text})`);
  if (Math.max(...parts.map(top)) > 11) found.push('very tall');
  const seen = fit.parts.filter((p) => p.seen), points = seen.reduce((s, p) => s + p.seen, 0), miss = seen.reduce((s, p) => s + p.miss * p.seen, 0) / points;
  if (miss > 0.28) found.push(`fits badly: ${miss.toFixed(2)} m off`);
  if (Math.hypot(...fit.shift) > 2.9) found.push(`outline ${Math.hypot(...fit.shift).toFixed(1)} m out`);
  if (line.how.filter((h) => h === 'guessed').length * 2 > line.how.length) found.push('mostly guessed');
  return found;
}

const [, , hill, ...spots] = process.argv;
if (!HILLS[hill]) { console.error(`Which hill? ${Object.keys(HILLS).join(', ')}`); process.exit(1); }
const houses = new Map(load(hill, 'houses.json').map((h) => [h.i, h])), fits = new Map(load(hill, 'fit.json').map((f) => [f.i, f]));
const all = load(hill, 'lines.json').map((line) => ({ line, house: houses.get(line.i), fit: fits.get(line.i) })), photo = new Photo(hill);
if (spots.length) {
  const chosen = spots.map((spot) => { const [x, z] = spot.split(',').map(Number), away = ({ house }) => Math.hypot(house.at[0] - x, house.at[1] - z); return all.reduce((a, b) => (away(b) < away(a) ? b : a)); });
  for (const { line } of chosen) console.log(line.i, line.at.join(' '), line.roof, line.roofs.join(', '), '| dormers', line.dormers.join(', '), '| chimneys', line.chimneys.join(', '));
  await sheet('look.jpg', chosen, Math.min(3, chosen.length), 256, photo);
} else {
  for (const { line, fit } of all) { const why = doubts(line, fit); if (why.length) console.log(line.i, line.at.join(' '), why.join('; ')); }
  // West to east in strips, so neighbours are together.
  const PER = 72, order = [...all].sort((a, b) => Math.floor(a.house.at[1] / 120) - Math.floor(b.house.at[1] / 120) || a.house.at[0] - b.house.at[0]);
  for (let k = 0; k < order.length; k += PER) await sheet(`sheet-${String(k / PER).padStart(2, '0')}.jpg`, order.slice(k, k + PER), 6, 128, photo);
}
