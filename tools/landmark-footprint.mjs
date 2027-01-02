// Prints a building's outline and centre, for modelling it as a landmark in Blender.
// Usage: node tools/landmark-footprint.mjs "Martin Stadium" [--json] [--grid <metres>] [--at <x>,<z>]
//        node tools/landmark-footprint.mjs --at <x>,<z> [--json] [--grid <metres>]
//   With no name, picks the building with no name nearest that map point (most of downtown has none).
//   --grid 5 prints only a 5 m height grid of the ground around it, for a ground guide in Blender.
//   --margin 45 makes that grid reach 45 m past the outline (5 m normally), for a sign or steps out in front.
//   --around makes it reach that far on every side, for sheds behind.
//   --at x,z picks, when several buildings share the name ("Building B"), the one nearest that
//   map point. Without it, a shared name lists each building's centre to choose from.
//   --outline x,z,x,z,… uses these corners (map x and z) in place of the map's, for a building src/buildingFixes.ts moves.
//
// The centre is the average of the outline's corners (leaving out the repeated closing point),
// the same rule used for Bryan Hall. Put it in src/landmarks.ts as x and z.
// The outline is printed in Blender coordinates: metres from the centre, +X = east, +Y = north
// (map z points south, so it is flipped).
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const json = args.includes('--json');
const name = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--grid' && args[i - 1] !== '--at' && args[i - 1] !== '--margin' && args[i - 1] !== '--outline');
const atIndex = args.indexOf('--at');
const at = atIndex >= 0 ? args[atIndex + 1].split(',').map(Number) : null;
const outlineIndex = args.indexOf('--outline');
if (!name && !at && outlineIndex < 0) {
  console.error('Usage: node tools/landmark-footprint.mjs "<building name>" [--json]');
  console.error('   or: node tools/landmark-footprint.mjs --at <x>,<z> [--json]   (a building with no name)');
  process.exit(1);
}

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8'));
const round = (v) => Math.round(v * 100) / 100;
const matches = map.buildings.filter((b) => (name ? b.n === name : b.n === undefined)).map(withCentre);
if (matches.length === 0) {
  console.error(`"${name}" isn't in the map data.`);
  process.exit(1);
}
if (matches.length > 1 && !at && outlineIndex < 0) {
  // src/landmarks.ts tells these apart by x and z, so any one of them can be modelled.
  console.error(`"${name}" is the name of ${matches.length} buildings. Pick one with --at <x>,<z>:`);
  for (const m of matches) console.error(`  --at ${m.x},${m.z}`);
  process.exit(1);
}
const { corners, x, z, building } = outlineIndex >= 0
  ? withCentre({ p: args[outlineIndex + 1].split(',').map(Number) })
  : at
  ? matches.reduce((best, m) => (Math.hypot(m.x - at[0], m.z - at[1]) < Math.hypot(best.x - at[0], best.z - at[1]) ? m : best))
  : matches[0];

/** A building's corners and centre: the average of its corners, leaving out the repeated closing point. */
function withCentre(building) {
  const corners = [];
  for (let i = 0; i < building.p.length; i += 2) corners.push([building.p[i], building.p[i + 1]]);
  const [first, last] = [corners[0], corners[corners.length - 1]];
  if (corners.length > 1 && first[0] === last[0] && first[1] === last[1]) corners.pop();
  const x = round(corners.reduce((s, c) => s + c[0], 0) / corners.length);
  const z = round(corners.reduce((s, c) => s + c[1], 0) / corners.length);
  return { building, corners, x, z };
}
if (at && Math.hypot(x - at[0], z - at[1]) > 10) console.error(`Note: the nearest match is centred ${Math.round(Math.hypot(x - at[0], z - at[1]))} m from --at.`);
const outline = corners.map(([cx, cz]) => [round(cx - x), round(z - cz)]);
const xs = outline.map((c) => c[0]);
const ys = outline.map((c) => c[1]);
const size = { eastWest: round(Math.max(...xs) - Math.min(...xs)), northSouth: round(Math.max(...ys) - Math.min(...ys)) };

// The ground under the building, in metres above where the model will be seated
// (the lowest ground under the outline's corners, as src/landmarkModels.ts does).
const gridIndex = args.indexOf('--grid');
const marginIndex = args.indexOf('--margin');
const margin = marginIndex >= 0 ? Number(args[marginIndex + 1]) : 0;
const ground = await groundUnder(corners, x, z, gridIndex >= 0 ? Number(args[gridIndex + 1]) : 0);

if (gridIndex >= 0) {
  // A finer height grid in Blender coordinates, to build a guide of the ground in Blender.
  console.log(JSON.stringify(ground.fine));
} else if (json) {
  console.log(JSON.stringify({ name: name ?? null, centre: { x, z }, size, height: building.h, outline, ground }));
} else {
  console.log(name ?? '(no name)');
  console.log(`  centre (map):  x: ${x}, z: ${z}`);
  console.log(`  size:          ${size.eastWest} m east–west × ${size.northSouth} m north–south`);
  console.log(`  height (data): ${building.h ?? 'none'} m`);
  console.log(`  outline (Blender X east, Y north, metres from centre), ${outline.length} corners:`);
  for (const [cx, cy] of outline) console.log(`    ${cx}, ${cy}`);
  console.log(`  ground under the outline, metres above the seat (north at the top, west on the left):`);
  for (const row of ground.grid) console.log(`    ${row.map((h) => String(h).padStart(6)).join('')}`);
  console.log(`  corners range from 0 to ${ground.cornersHighest} m above the seat`);
}

/** Samples the lidar ground on a 7 × 7 grid over the outline's box (full 4 m detail, not the map's coarser mesh). */
async function groundUnder(points, cx, cz, fineStep) {
  const { decodeHeights, readGreyscalePng } = await import('../src/terrainCodec.ts');
  const info = JSON.parse(readFileSync(new URL('../public/data/terrain.json', import.meta.url), 'utf8'));
  const png = readFileSync(new URL('../public/data/terrain.png', import.meta.url));
  const heights = decodeHeights(await readGreyscalePng(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength)), info.cols);
  const at = (px, pz) => {
    const fx = Math.min(Math.max((px - info.minX) / info.spacing, 0), info.cols - 1.0001);
    const fz = Math.min(Math.max((pz - info.minZ) / info.spacing, 0), info.rows - 1.0001);
    const c = Math.floor(fx), r = Math.floor(fz), tx = fx - c, tz = fz - r;
    const h = (rr, cc) => heights[rr * info.cols + cc] / 100;
    return (h(r, c) * (1 - tx) + h(r, c + 1) * tx) * (1 - tz) + (h(r + 1, c) * (1 - tx) + h(r + 1, c + 1) * tx) * tz;
  };
  const seat = Math.min(...points.map(([px, pz]) => at(px, pz)));
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const grid = [];
  for (let i = 0; i < 7; i++) {
    const row = [];
    for (let j = 0; j < 7; j++) row.push(round(at(x0 + ((x1 - x0) * j) / 6, z0 + ((z1 - z0) * i) / 6) - seat));
    grid.push(row);
  }
  const cornersHighest = round(Math.max(...points.map(([px, pz]) => at(px, pz))) - seat);
  let fine;
  if (fineStep > 0) {
    // Rows run south to north (Blender +Y), columns west to east, starting at (x0, y0) from the centre.
    const edge = Math.max(fineStep, Math.ceil(margin / fineStep) * fineStep);
    const fx0 = Math.floor((x0 - cx) / fineStep) * fineStep - edge, fx1 = Math.ceil((x1 - cx) / fineStep) * fineStep + (args.includes('--around') ? edge : fineStep);
    const fy0 = Math.floor((cz - z1) / fineStep) * fineStep - edge, fy1 = Math.ceil((cz - z0) / fineStep) * fineStep + (args.includes('--around') ? edge : fineStep);
    const rows = [];
    for (let by = fy0; by <= fy1; by += fineStep) {
      const row = [];
      for (let bx = fx0; bx <= fx1; bx += fineStep) row.push(round(at(cx + bx, cz - by) - seat));
      rows.push(row);
    }
    fine = { step: fineStep, x0: fx0, y0: fy0, rows };
  }
  return { seatAboveLowestPoint: round(seat), centre: round(at(cx, cz) - seat), cornersHighest, grid, fine };
}
