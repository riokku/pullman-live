// Step 6: tidies the fitted roofs and writes the hill's file in roofs/, a line for each house: the middle of its corners
// (x z), its roof's colour from an aerial photo, its roofs, its dormers, and its chimneys. A roof is its kind, u0 u1 w0 w1,
// the height of its eaves and its rise; a chimney is u w and how far it stands out of the roof.
import { writeFileSync } from 'node:fs';
import { corrections } from './corrections.mjs';
import { ROOFS, load, mainDirection, middle, pointInRing, save, median } from './shared.mjs';

/** A roof part that fewer points than this fell on (to the square metre) is a guess from the parts beside it. */
const THIN = 1.2;
/** Lower than this over the ground isn't a roof but something standing in the yard (metres). */
const LOWEST = 2.2;
/** A small part standing this far over the main roof is a tree over a low one (metres, and square metres). */
const TREE = { over: 2.2, largest: 30 };

/** Lighter than this in the photo a roof really is white: a sheet of white felt or metal. Pale shingles in full sun come close (0–255). */
const WHITE = 242;

/** A photo's roof colour, warmed and evened a little for the storybook look. */
export function paint([r, g, b]) {
  const light = 0.3 * r + 0.59 * g + 0.11 * b;
  if (light > WHITE) return '#e6e1d6';
  const tone = 100 + Math.min(1, Math.max(0, (light - 75) / 110)) * 82 + Math.max(0, light - 185) * 0.35, strength = (0.8 * tone) / Math.max(light, 80);
  const warm = Math.max(-26, Math.min(20, (r - b + 2) * strength * 0.62 - 7)), green = g - (r + b) / 2 - 8;
  const tint = green > 4 ? (green - 4) * strength * 1.3 : green < -4 ? (green + 4) * strength : 0;
  const hex = (v) => Math.max(0, Math.min(255, Math.round(v / 8) * 8)).toString(16).padStart(2, '0');
  return `#${hex(tone + warm + 4)}${hex(tone + tint + 2 + warm * 0.05)}${hex(tone - warm - 4)}`;
}

/** Most dark roofs are plain grey, but some photos turn them blue. Red less blue, for the usual dark roof in a photo that doesn't. */
const PLAIN = -3;

/** Takes out any blue that a photo gives the usual roof of the same brightness (the 101 nearest to it). */
export function withoutBlueCast(colours) {
  const light = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b, order = Object.entries(colours).sort((a, b) => light(a[1]) - light(b[1]));
  return Object.fromEntries(order.map(([i, [r, g, b]], k) => {
    const from = Math.max(0, Math.min(k - 50, order.length - 101)), usual = median(order.slice(from, from + 101).map(([, c]) => c[0] - c[2]));
    const off = Math.max(0, PLAIN - usual) / 2;
    return [i, [r + off, g, b - off]];
  }));
}

/** A bent or curved outline's roofs are fitted to a square round it. Where they'd stick out by more than this share, the kit's shape is better. */
const STICKS_OUT = 1.2;

const size = ([u0, u1, w0, w1]) => ({ du: u1 - u0, dw: w1 - w0, least: Math.min(u1 - u0, w1 - w0), area: (u1 - u0) * (w1 - w0) });

/** The fitted parts with sensible heights: a guess for those trees hide, and none sunk in the ground. `how` says which. */
function sensible(parts) {
  const seen = parts.filter((p) => p.seen && p.cover >= THIN && p.kind), weight = (p) => p.seen * (p.eaves > 2 ? 1 : 0);
  const main = [...seen].sort((a, b) => weight(b) - weight(a))[0] ?? parts[0];
  return parts.map((p) => {
    const { du, dw, least, area } = size(p.rect);
    let { kind, eaves, rise } = p, how = 'measured';
    if (!kind || p.cover < THIN || (p.miss > 0.32 && p !== main)) {
      how = 'guessed';
      if (least < 3 || area < 16) { kind = 'flat'; eaves = 2.5; rise = 0; }
      else { kind = du >= dw ? 'gu' : 'gw'; rise = Math.min(3, least * 0.36); eaves = Math.min(Math.max(2.6, main.eaves), 3); }
    } else if (eaves + rise < LOWEST) {
      how = 'guessed';
      kind = kind[0] === 's' ? kind : 'flat';
      rise = kind === 'flat' ? 0 : Math.min(rise, 0.8);
      eaves = 2.3;
    } else if (p !== main && eaves + rise > main.eaves + main.rise + TREE.over && area < TREE.largest) {
      how = 'guessed';
      eaves = Math.min(2.8, Math.max(1.9, main.eaves));
      rise = Math.min(rise, 0.9);
    } else eaves = Math.min(Math.max(eaves, 1.9), 12);
    return { kind, rect: p.rect, eaves, rise, how };
  });
}

/** A mobile home by itself: narrow, long and low (metres, square metres). Its roof is all but flat in the lidar, 0.1 m higher along the middle; this much more shows. */
const MOBILE = { narrowest: 3, widest: 5.6, shortest: 9, longer: 1.9, eaves: 4, largest: 130, rise: 0.3 };

/** Gives a mobile home that was measured as flat its shallow curve, as a very low gable. */
export function bowed(parts) {
  const main = [...parts].sort((a, b) => size(b.rect).area - size(a.rect).area)[0], { du, dw, least } = size(main.rect), long = Math.max(du, dw);
  const mobile = main.kind === 'flat' && least >= MOBILE.narrowest && least < MOBILE.widest && long >= MOBILE.shortest && long > least * MOBILE.longer && main.eaves < MOBILE.eaves &&
    parts.reduce((sum, p) => sum + size(p.rect).area, 0) < MOBILE.largest;
  return mobile ? parts.map((p) => (p === main ? { ...p, kind: du > dw ? 'gu' : 'gw', eaves: p.eaves - 0.1, rise: MOBILE.rise } : p)) : parts;
}

/** Low flat roofs for bits of the outline that no part covers: bays and little entries. Their height is a guess. */
function uncovered(ring, parts) {
  const cell = 0.2, us = ring.map((p) => p[0]), ws = ring.map((p) => p[1]), open = new Set(), found = [];
  for (let i = Math.floor(Math.min(...us) / cell); i * cell < Math.max(...us); i++) for (let j = Math.floor(Math.min(...ws) / cell); j * cell < Math.max(...ws); j++) {
    const u = (i + 0.5) * cell, w = (j + 0.5) * cell;
    if (pointInRing([u, w], ring) && !parts.some(({ rect: [a, b, c, d] }) => u > a - 0.12 && u < b + 0.12 && w > c - 0.12 && w < d + 0.12)) open.add(`${i},${j}`);
  }
  for (const start of [...open]) {
    if (!open.delete(start)) continue;
    const todo = [start], cells = [];
    while (todo.length) {
      const [a, b] = todo.pop().split(',').map(Number);
      cells.push([a, b]);
      for (const next of [`${a + 1},${b}`, `${a - 1},${b}`, `${a},${b + 1}`, `${a},${b - 1}`]) if (open.delete(next)) todo.push(next);
    }
    const a = cells.map((c) => c[0]), b = cells.map((c) => c[1]);
    const rect = [Math.min(...a) * cell, (Math.max(...a) + 1) * cell, Math.min(...b) * cell, (Math.max(...b) + 1) * cell];
    if (cells.length * cell * cell >= 0.5 && size(rect).least >= 0.39) found.push({ kind: 'flat', rect: [rect[0] - 0.1, rect[1] + 0.1, rect[2] - 0.1, rect[3] + 0.1], eaves: 2.6, rise: 0, how: 'filled' });
  }
  return found;
}

/** The same roof with `u` and `w` changed about, a quarter turn round. */
function turned(kind) {
  const [shape, off] = kind.split('@'), to = { gu: 'gw', gw: 'gu', hip: 'hip', flat: 'flat', 'su+': 'sw+', 'su-': 'sw-', 'sw+': 'su-', 'sw-': 'su+' }[shape];
  return off ? `${to}@${shape === 'gu' ? -off : Number(off)}` : to;
}

/** One house's line, in the frame src/surveyedHouse.ts uses: along its longest wall, from the middle of its corners. */
function line(house, fit, colour) {
  const { ring } = house, spot = middle(ring), one = (v) => Number(v.toFixed(1));
  const start = { i: house.i, at: spot.map(one), roof: colour ? paint(colour) : '' };
  if (!fit.parts || house.pyramid) return { ...start, roofs: [], dormers: [], chimneys: [], how: [] };
  const reach = fit.parts.reduce((sum, p) => sum + size(p.rect).area, 0);
  if (!house.blocks.length && reach > house.area * STICKS_OUT) return { ...start, roofs: [], dormers: [], chimneys: [], how: [] };
  const { dir, at } = fit, main = mainDirection(ring);
  const parts = bowed(sensible(fit.parts));
  parts.push(...uncovered(ring.map(([x, z]) => [(x - at[0]) * dir[0] + (z - at[1]) * dir[1], -(x - at[0]) * dir[1] + (z - at[1]) * dir[0]]), parts));

  const crest = Math.max(...parts.map((p) => p.eaves + p.rise));
  const dormers = fit.dormers.filter((d) => d.eaves + d.rise < crest + 0.7 && d.eaves + d.rise > 3 && d.eaves > 1.5 && d.miss < 0.16 && size(d.rect).area >= 1.8)
    .map((d) => ({ ...d, rise: d.kind[0] === 'g' ? Math.min(d.rise, (1.1 * (d.kind[1] === 'u' ? size(d.rect).dw : size(d.rect).du)) / 2) : d.rise }));
  const inside = ({ u, w }, [u0, u1, w0, w1], by) => u > u0 + by && u < u1 - by && w > w0 + by && w < w1 - by;
  const chimneys = fit.chimneys.filter((c) => c.count >= 4 && c.up >= 0.6 && c.up < 2.3 && fit.parts.some((p) => p.seen && inside(c, p.rect, 0.2)) && !fit.dormers.some((d) => inside(c, d.rect, -0.3)))
    .sort((a, b) => b.count * b.up - a.count * a.up).slice(0, 2);

  const turn = Math.abs(main[0] * dir[0] + main[1] * dir[1]) < 0.7, dx = at[0] - spot[0], dz = at[1] - spot[1];
  const off = [dx * main[0] + dz * main[1], -dx * main[1] + dz * main[0]];
  const place = ([u0, u1, w0, w1]) => (turn ? [off[0] - w1, off[0] - w0, off[1] + u0, off[1] + u1] : [off[0] + u0, off[0] + u1, off[1] + w0, off[1] + w1]);
  const text = ({ kind, rect, eaves, rise }) => [turn ? turned(kind) : kind, ...place(rect).map(one), one(eaves), one(rise)].join(' ');
  return {
    ...start, roofs: parts.map(text), dormers: dormers.map(text), how: parts.map((p) => p.how),
    chimneys: chimneys.map(({ u, w, up }) => [...(turn ? [off[0] - w, off[1] + u] : [off[0] + u, off[1] + w]), up].map(one).join(' ')),
  };
}

export function writeRoofs(hill) {
  const fits = new Map(load(hill, 'fit.json').map((f) => [f.i, f])), colours = withoutBlueCast(load(hill, 'colours.json'));
  const lines = corrections(hill, load(hill, 'houses.json').map((house) => line(house, fits.get(house.i), colours[house.i])));
  save(hill, 'lines.json', lines);
  const text = [...lines].sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1])
    .map((l) => [l.at.join(' '), l.roof, l.roofs.join(','), l.dormers.join(','), l.chimneys.join(',')].join('|'));
  writeFileSync(new URL(`${hill}.txt`, ROOFS), `${text.join('\n')}\n`);
  const count = (what) => lines.reduce((sum, l) => sum + l[what].length, 0), kind = (k) => lines.reduce((sum, l) => sum + l.how.filter((h) => h === k).length, 0);
  console.log(`${lines.length} houses (${lines.filter((l) => !l.roofs.length).length} with only a colour), ${count('roofs')} roofs (${kind('guessed')} guessed, ${kind('filled')} filled in), ${count('dormers')} dormers, ${count('chimneys')} chimneys`);
}
