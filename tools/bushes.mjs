// Finds bushes and hedges in the lidar grid that tools/fetch-trees.mjs builds
// (decision 0023).
//
// A bush is something between half a metre and three metres tall that the
// laser partly passed through: a pulse that meets leaves often comes back
// more than once (from the outer leaves, the twigs inside, then the ground),
// while a car, a roof or a wall stops it in one go. Squares like that, in
// patches at least two metres across (a fence or a single post is a thin
// line), and not on a street, are bushes. Each local high point in a patch
// is one bush, spaced about as far apart as bushes that size grow; each
// square goes to its nearest bush, which makes the bush as wide as its share
// of the patch. A long hedge becomes a row of bushes.

/** Shorter than this (m) is grass, a kerb or a parked bike. */
export const MIN_BUSH = 0.5;
/** This tall (m) and taller is a tree, found by fetch-trees itself. */
export const MAX_BUSH = 3;
/** At least this share of a square's low hits came back more than once: leaves, not metal or glass. */
const MIN_MULTI = 0.3;
/** Of a square's eight neighbours, at least this many must be leafy too (a fence or a post has two or fewer). */
const MIN_NEIGHBOURS = 3;
/** Squares this close to a tree's crown (m) are its lowest branches, not a bush. */
const TREE_CLEARANCE = 2;
/** A square goes to a bush at most this far away (m). */
const REACH = 3;

/** How far apart bushes this tall stand (m): small shrubs close together, big ones further. */
export function bushSpacing(height) {
  return Math.min(2.6, Math.max(1.2, 0.9 + height * 0.6));
}

/**
 * @param {object} grid the survey grid, a square metre per cell:
 *   cols, rows; minX, minZ (the first cell's corner, m);
 *   ground and top (Float32Array, the lowest ground hit and the highest other hit, m);
 *   solid (Uint8Array, buildings and water);
 *   low and lowMulti (Uint16Array, hits from MIN_BUSH/2 to MAX_BUSH up, and how many came back more than once);
 *   groundHits (Uint16Array);
 *   canopy (Float32Array, how tall the trees are, 0 where there are none);
 *   road(x, z) (true on a street).
 * @returns {{x: number, z: number, height: number, radius: number, through: number}[]}
 *   `through` is the share of the laser that reached the ground under the bush.
 */
export function findBushes(grid) {
  const { cols, rows, minX, minZ, ground, top, solid, low, lowMulti, groundHits, canopy, road } = grid;
  const cells = cols * rows;
  const heightAt = (at) => top[at] - ground[at];

  const nearTree = (r, c) => {
    for (let dr = -TREE_CLEARANCE; dr <= TREE_CLEARANCE; dr++) for (let dc = -TREE_CLEARANCE; dc <= TREE_CLEARANCE; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < rows && cc < cols && canopy[rr * cols + cc] > 0) return true;
    }
    return false;
  };
  const leafy = new Uint8Array(cells);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const at = r * cols + c;
    if (solid[at] || top[at] === -Infinity) continue;
    const h = heightAt(at);
    if (!(h >= MIN_BUSH && h < MAX_BUSH)) continue;
    if (low[at] < 2 || lowMulti[at] < low[at] * MIN_MULTI) continue;
    if (road(minX + c + 0.5, minZ + r + 0.5) || nearTree(r, c)) continue;
    leafy[at] = 1;
  }
  // Fences, posts and single specks out: a bush fills the squares around it.
  const bush = [];
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const at = r * cols + c;
    if (!leafy[at]) continue;
    let around = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && leafy[at + dr * cols + dc]) around++;
    if (around >= MIN_NEIGHBOURS) bush.push(at);
  }

  // Tallest first, each a bush unless one already stands close enough (ties go to the first square).
  bush.sort((a, b) => heightAt(b) - heightAt(a) || a - b);
  const centreAt = new Map(); // cell -> bush index
  const found = [];
  for (const at of bush) {
    const r = Math.floor(at / cols), c = at % cols, h = heightAt(at);
    const spacing = bushSpacing(h), R = Math.ceil(spacing);
    let free = true;
    for (let dr = -R; dr <= R && free; dr++) for (let dc = -R; dc <= R; dc++) {
      if (dr * dr + dc * dc < spacing * spacing && centreAt.has(at + dr * cols + dc)) { free = false; break; }
    }
    if (!free) continue;
    centreAt.set(at, found.length);
    found.push({ r, c, height: h, area: 0, low: 0, ground: 0 });
  }

  // Each square to its nearest bush: how much of the patch is that bush's.
  const R = Math.ceil(REACH);
  for (const at of bush) {
    let best = -1, bestD = REACH * REACH + 1;
    for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) {
      const d = dr * dr + dc * dc;
      if (d >= bestD) continue;
      const i = centreAt.get(at + dr * cols + dc);
      if (i !== undefined) { best = i; bestD = d; }
    }
    if (best < 0) continue;
    const b = found[best];
    b.area++;
    b.low += low[at];
    b.ground += groundHits[at];
  }
  return found.map((b) => ({
    x: minX + b.c + 0.5,
    z: minZ + b.r + 0.5,
    height: b.height,
    // Shrubs grow about as wide as they are tall, at least.
    radius: Math.min(2.5, Math.max(0.5, b.height * 0.4, Math.sqrt(b.area / Math.PI))),
    through: b.ground / Math.max(1, b.ground + b.low),
  }));
}
