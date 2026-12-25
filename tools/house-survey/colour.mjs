// Step 5: reads each roof's colour from the aerial photo, on the side the sun lights.
import { load, median, save } from './shared.mjs';
import { Photo } from './photo.mjs';

export const bright = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;

/** How far a roof may stand off its outline in the photo, which was taken a little from one side (metres). */
const LEAN = 4;

/** The spots to look at: over the house's biggest roof, a metre in from its edges. */
function spots({ at, shift = [0, 0], dir = [1, 0], parts }) {
  const main = parts ? parts.filter((p) => p.seen).sort((a, b) => b.seen - a.seen)[0]?.rect : [-3.2, 3.2, -3.2, 3.2], found = [];
  if (!main) return found;
  for (let u = main[0] + 1; u <= main[1] - 1; u += 0.35) for (let w = main[2] + 1; w <= main[3] - 1; w += 0.35) {
    found.push([at[0] + shift[0] + u * dir[0] - w * dir[1], at[1] + shift[1] + u * dir[1] + w * dir[0]]);
  }
  return found;
}

/** Slides the spots about to where the photo is most even and least green, not far from the `usual` lean. */
function look(photo, roof, usual, pull) {
  let best = null;
  for (let sx = -LEAN; sx <= LEAN; sx += 0.5) for (let sz = -LEAN; sz <= LEAN; sz += 0.5) {
    const colours = roof.map(([x, z]) => photo.colour(x + sx, z + sz)), light = colours.map(bright), mean = light.reduce((a, b) => a + b, 0) / light.length;
    const spread = Math.sqrt(light.reduce((sum, v) => sum + (v - mean) ** 2, 0) / light.length);
    const green = colours.reduce((sum, [r, g, b]) => sum + Math.max(0, g - Math.max(r, b)), 0) / colours.length;
    // Unevenness counts by how bright it is, or an even patch of shade beside a pale roof would win.
    const cost = (spread * 130) / (mean + 20) + green * 2 + pull * Math.hypot(sx - usual[0], sz - usual[1]);
    if (!best || cost < best.cost) best = { cost, lean: [sx, sz], colours };
  }
  return best;
}

export async function readColours(hill) {
  const photo = new Photo(hill), roofs = load(hill, 'fit.json').map((f) => ({ i: f.i, at: f.at, spots: spots(f) })).filter((r) => r.spots.length);
  const reach = async ({ at: [x, z] }) => photo.ready(x - 22, z - 22, x + 22, z + 22);
  // Once over a sample, to find which way this photo leans; then over them all.
  const sample = [];
  for (const roof of roofs.filter((_, k) => k % Math.ceil(roofs.length / 150) === 0)) { await reach(roof); sample.push(look(photo, roof.spots, [0, 0], 0.3).lean); }
  const usual = [0, 1].map((k) => median(sample.map((lean) => lean[k])));
  console.log(`the photo leans by ${usual} m`);
  const found = {};
  for (const roof of roofs) {
    await reach(roof);
    const { colours } = look(photo, roof.spots, usual, 0.8);
    const lit = colours.sort((a, b) => bright(a) - bright(b)).slice(Math.floor(colours.length * 0.45), Math.ceil(colours.length * 0.9));
    found[roof.i] = [0, 1, 2].map((k) => median(lit.map((c) => c[k])));
  }
  save(hill, 'colours.json', found);
  console.log(`${Object.keys(found).length} colours`);
}
