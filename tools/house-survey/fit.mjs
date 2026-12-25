// Step 4: fits roofs, dormers and chimneys to the lidar over each house.
//   node tools/house-survey/fit.mjs <hill> <part> <of>    does every <of>th house (run.mjs starts these)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { fitRoof, fitRoofs, shareUp } from './roofs.mjs';
import { bounds, cache, load, mainDirection, pointInRing, save } from './shared.mjs';

/** The lidar points, filed by the 4 m square they're in. */
class Points {
  constructor(hill) {
    const bytes = readFileSync(cache(hill, 'points.bin')), all = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4), count = all.length / 3;
    this.all = all;
    let west = Infinity, north = Infinity, east = -Infinity, south = -Infinity;
    for (let i = 0; i < all.length; i += 3) { west = Math.min(west, all[i]); east = Math.max(east, all[i]); north = Math.min(north, all[i + 1]); south = Math.max(south, all[i + 1]); }
    this.west = west; this.north = north;
    this.cols = Math.floor((east - west) / 4) + 1; this.rows = Math.floor((south - north) / 4) + 1;
    const cell = (i) => Math.floor((all[i * 3 + 1] - north) / 4) * this.cols + Math.floor((all[i * 3] - west) / 4);
    this.starts = new Uint32Array(this.cols * this.rows + 1);
    for (let i = 0; i < count; i++) this.starts[cell(i) + 1]++;
    for (let c = 1; c < this.starts.length; c++) this.starts[c] += this.starts[c - 1];
    const next = this.starts.slice();
    this.order = new Uint32Array(count);
    for (let i = 0; i < count; i++) this.order[next[cell(i)]++] = i;
  }

  within([x0, z0, x1, z1]) {
    const found = [], clamp = (v, most) => Math.max(0, Math.min(most, v)), { all } = this;
    const c0 = clamp(Math.floor((x0 - this.west) / 4), this.cols - 1), c1 = clamp(Math.floor((x1 - this.west) / 4), this.cols - 1);
    const r0 = clamp(Math.floor((z0 - this.north) / 4), this.rows - 1), r1 = clamp(Math.floor((z1 - this.north) / 4), this.rows - 1);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) for (let k = this.starts[r * this.cols + c]; k < this.starts[r * this.cols + c + 1]; k++) {
      const i = this.order[k] * 3;
      if (all[i] > x0 && all[i] < x1 && all[i + 1] > z0 && all[i + 1] < z1) found.push([all[i], all[i + 1], all[i + 2]]);
    }
    return found;
  }
}

/** Files points by the square of this size they're in. */
function filed(points, size) {
  const squares = new Map();
  for (const p of points) {
    const key = Math.floor(p[0] / size) * 100000 + Math.floor(p[1] / size), list = squares.get(key);
    if (list) list.push(p); else squares.set(key, [p]);
  }
  return squares;
}

/** How far some points are from the flat sheet that suits them best, and how steep it is. */
function sheet(points) {
  const count = points.length, mean = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / count);
  let xx = 0, xz = 0, zz = 0, xy = 0, zy = 0;
  for (const p of points) {
    const x = p[0] - mean[0], z = p[1] - mean[1], y = p[2] - mean[2];
    xx += x * x; xz += x * z; zz += z * z; xy += x * y; zy += z * y;
  }
  const whole = xx * zz - xz * xz;
  if (whole < 1e-3) return null;
  const a = (xy * zz - zy * xz) / whole, b = (zy * xx - xy * xz) / whole;
  return { steep: Math.hypot(a, b), miss: points.reduce((sum, p) => sum + Math.abs(p[2] - mean[2] - a * (p[0] - mean[0]) - b * (p[1] - mean[1])), 0) / count };
}

/** Only the points that lie flat with those round them, no steeper than 60 degrees: roofs, not branches. */
function onRoofs(points) {
  const size = 0.7, squares = filed(points, size);
  return points.filter((p) => {
    const i = Math.floor(p[0] / size), j = Math.floor(p[1] / size), near = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      for (const q of squares.get(a * 100000 + b) ?? []) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.75) near.push(q);
    }
    const flat = near.length < 7 ? null : sheet(near);
    return !!flat && flat.miss < 0.11 && flat.steep < 1.8;
  });
}

/** How far to slide an outline (up to 3 m each way) for the most roof under it. */
function slide(roof, ring) {
  const every = Math.ceil(roof.length / 500), some = roof.filter((_, i) => i % every === 0);
  let best = [0, 0], most = -Infinity;
  for (let a = -3; a <= 3; a += 0.5) for (let b = -3; b <= 3; b += 0.5) {
    const under = some.filter((p) => pointInRing([p[0] - a, p[1] - b], ring)).length - Math.hypot(a, b) * some.length * 0.012;
    if (under > most) { most = under; best = [a, b]; }
  }
  return best;
}

const within = ([u, w], [u0, u1, w0, w1], by = 0) => u > u0 - by && u < u1 + by && w > w0 - by && w < w1 + by;

/** The part of a rectangle that the ones before it don't cover, where they cover a whole end or side of it. */
function leftOver(rect, before) {
  const t = [...rect];
  for (const d of before) {
    for (const [p, q] of [[0, 2], [2, 0]]) {
      if (d[q] > t[q] + 0.1 || d[q + 1] < t[q + 1] - 0.1) continue;
      if (d[p] <= t[p] + 0.1 && d[p + 1] > t[p]) t[p] = Math.min(d[p + 1], t[p + 1]);
      else if (d[p + 1] >= t[p + 1] - 0.1 && d[p] < t[p + 1]) t[p + 1] = Math.max(d[p], t[p]);
    }
  }
  return t;
}

/** Clumps of points standing at least `least` over the roofs found, on a half-metre grid. */
function standingOver(points, topAt, least) {
  const cells = new Map();
  for (const p of points) {
    const top = topAt(p[0], p[1]), up = p[2] - top;
    if (top === -Infinity || up < least) continue;
    const key = `${Math.floor(p[0] * 2)},${Math.floor(p[1] * 2)}`, cell = cells.get(key) ?? { count: 0, up: 0 };
    cells.set(key, { count: cell.count + 1, up: Math.max(cell.up, up) });
  }
  const seen = new Set(), clumps = [];
  for (const start of cells.keys()) {
    if (seen.has(start)) continue;
    const todo = [start], keys = [];
    seen.add(start);
    while (todo.length) {
      const key = todo.pop(), [a, b] = key.split(',').map(Number);
      keys.push([a, b, cells.get(key)]);
      for (const next of [`${a + 1},${b}`, `${a - 1},${b}`, `${a},${b + 1}`, `${a},${b - 1}`]) if (cells.has(next) && !seen.has(next)) { seen.add(next); todo.push(next); }
    }
    const us = keys.map((k) => k[0] / 2), ws = keys.map((k) => k[1] / 2);
    clumps.push({ rect: [Math.min(...us), Math.max(...us) + 0.5, Math.min(...ws), Math.max(...ws) + 0.5], up: Math.max(...keys.map((k) => k[2].up)), count: keys.reduce((s, k) => s + k[2].count, 0), cells: keys.length });
  }
  return clumps;
}

const round = (v) => Number(v.toFixed(2));

/** One house's roofs, dormers and chimneys, `eaves` counted from the highest ground under it. */
export function fitHouse(house, points) {
  const { ring, at: [cx, cz], low, high, blocks, area } = house, dir = blocks[0]?.along ?? mainDirection(ring);
  const all = points.within(bounds([ring], 5)).filter((p) => p[2] > low + 1.8), roof = onRoofs(all).filter((p) => p[2] > low + 2);
  // Hidden by trees, or gone.
  if (roof.filter((p) => pointInRing(p, ring)).length < area * 1.5) return { i: house.i, at: house.at };
  const shift = slide(roof, ring), turn = (x, z) => [(x - cx) * dir[0] + (z - cz) * dir[1], -(x - cx) * dir[1] + (z - cz) * dir[0]];
  const own = (list) => list.map((p) => [p[0] - shift[0], p[1] - shift[1], p[2]]).filter((p) => pointInRing(p, ring)).map(([x, z, y]) => [...turn(x, z), y]);
  const roofHits = own(roof), hits = own(all);

  let rects = blocks.map(({ centre, along, halfLength, halfWidth }) => {
    const [u, w] = turn(...centre), straight = Math.abs(along[0] * dir[0] + along[1] * dir[1]) > 0.7, a = straight ? halfLength : halfWidth, b = straight ? halfWidth : halfLength;
    return [u - a, u + a, w - b, w + b];
  });
  if (!rects.length) { const [u0, w0, u1, w1] = bounds([ring.map((p) => turn(...p))]); rects = [[u0, u1, w0, w1]]; }

  const parts = [], done = [];
  for (const rect of rects) {
    const rest = leftOver(rect, done);
    if (rest[1] - rest[0] > 1 && rest[3] - rest[2] > 1) {
      const found = fitRoofs(roofHits.filter((p) => within(p, rest) && !done.some((d) => within(p, d))), rest, parts.length ? 1 : 3);
      parts.push(...(found.length ? found : [{ kind: null, rect: rest, eaves: 0, rise: 0, miss: 9, seen: 0, cover: 0 }]));
    }
    done.push(rect);
  }

  const shapes = parts.filter((p) => p.kind).map((p) => ({ ...p, share: shareUp(p.kind, p.rect) }));
  const topAt = (u, w) => shapes.reduce((top, p) => (within([u, w], p.rect, 0.05) ? Math.max(top, p.eaves + p.rise * p.share(u, w)) : top), -Infinity);
  const dormers = standingOver(roofHits, topAt, 0.3).flatMap(({ rect, cells, count }) => {
    const du = rect[1] - rect[0], dw = rect[3] - rect[2], middle = [(rect[0] + rect[1]) / 2, (rect[2] + rect[3]) / 2];
    if (cells < 6 || count / cells < 1.5 || du < 1.2 || dw < 1.2 || cells * 0.25 < 0.5 * du * dw || !shapes.some((p) => within(middle, p.rect))) return [];
    const found = fitRoof(roofHits.filter((p) => within(p, rect) && p[2] > topAt(p[0], p[1]) + 0.25), rect);
    return found && found.miss <= 0.16 ? [found] : [];
  });
  const chimneys = standingOver(hits, topAt, 0.5)
    .filter(({ rect, cells, count, up }) => cells <= 7 && count >= 3 && up < 3 && rect[1] - rect[0] <= 2 && rect[3] - rect[2] <= 2)
    .map(({ rect, up, count }) => ({ u: round((rect[0] + rect[1]) / 2), w: round((rect[2] + rect[3]) / 2), up: round(up), count }));
  const tidy = ({ kind, rect, eaves, rise, miss, seen, cover }) => ({ kind, rect: rect.map(round), eaves: round(eaves - high), rise: round(rise), miss: round(miss), seen, cover: round(cover) });
  return { i: house.i, at: house.at, dir, shift, parts: parts.map(tidy), dormers: dormers.map(tidy), chimneys };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , hill, part, of] = process.argv, points = new Points(hill);
  save(hill, `fit-${part}.json`, load(hill, 'houses.json').filter((_, i) => i % of === Number(part)).map((house) => fitHouse(house, points)));
}
