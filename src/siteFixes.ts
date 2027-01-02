import * as THREE from 'three';
import { band, type BulbOut, fill, inset, Pieces, snowy, wall } from './bulbOuts';
import type { FlatPoints, MapArea, MapData, MapRoad } from './data';
import { Sweep } from './extrude';
import { groundPatch } from './groundPatch';
import { distanceToSegment, SpatialGrid } from './lines';
import { PALETTE } from './palette';
import { insideRing } from './parkingLots';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { barkFinish } from './lotBeds';
import type { CampusGrounds } from './campusGrounds';

/**
 * Hand-traced fixes round the shops, for what OpenStreetMap leaves out: the paved forecourts,
 * lots and back lanes it doesn't map (the map's ground there is grass otherwise), the aisles
 * that give a lot its rows of spaces, the curbed islands in the lots and the curbs along their
 * edges. Each place has its own file in `src/sites/`, traced by eye over aerial photos (looked
 * at, never copied) and checked against the street-level notes. They're added to the map just
 * after it loads, so everything that reads the lots (the ground, the grass, the trees, the snow)
 * treats them like the mapped ones. See docs/decisions/0171-shop-surroundings.md.
 */
export interface SiteFix {
  /** The place, for people reading. */
  name: string;
  /** Paved ground the map leaves out, as outlines (x, z pairs): asphalt unless `m` says gravel (g) or concrete (c). No spaces are painted on a `yard`: a walk, or where trucks turn. */
  paved?: { p: FlatPoints; m?: 'g' | 'c'; yard?: true }[];
  /** The aerial photos show the paved ground bare: bushes the survey put on it (parked goods, most likely) are taken away. */
  bare?: boolean;
  /** Where the survey's "trees" are something else, such as a sign or a lamp in a yard (x, z): the photos show no tree there. */
  notTrees?: [number, number][];
  /** Surveyed trees (x, z) the photos show to be evergreens: the lidar flights can't always tell. */
  evergreens?: [number, number][];
  /** Surveyed trees (x, z) the photos show to be spruces. They're drawn as spruces wherever they stand, on every device. */
  spruces?: [number, number][];
  /** Surveyed trees (x, z) marked as evergreens that the photos show to be leafy. */
  leafy?: [number, number][];
  /** The middle lines of the lots' aisles, `w` metres wide: spaces are painted along both sides wherever they fit inside a lot. */
  aisles?: { p: FlatPoints; w: number }[];
  /** Outlines of lots whose drives are the same concrete as their spaces: the streets' asphalt isn't laid on the service roads there. */
  concreteDrives?: FlatPoints[];
  /** Raised islands in a lot, ringed by a curb, as outlines: grass on top unless `top` says bark mulch or concrete. A `street` one stands in a street's turning circle instead, its bark bare. */
  islands?: { p: FlatPoints; top?: 'grass' | 'bark' | 'concrete'; street?: true }[];
  /** Curbs along a lot's edge where it meets the grass, as lines. */
  curbs?: FlatPoints[];
  /** Outlines of parts built on since the map was drawn: the tree survey took their roofs for trees, so none grow there. */
  newRoofs?: FlatPoints[];
  /** Ends of streets (x, z, as mapped) that open into a round turning circle the map doesn't mark (see `turningCircles.ts`). */
  turns?: [number, number][];
  /** On campus: the paving of a mall, plaza or walk and what stands on it (see `campusGrounds.ts`). Its planted beds are `islands`. */
  campus?: CampusGrounds;
  /** Mapped paths moved to where people really walk, so nobody walks through a bed: `points` move (from x, z to x, z) `via` adds points between two that follow each other (their x, z, x, z), and `cuts` takes out the stretch between two such points, where no walk is really laid. */
  ways?: { points?: [number, number, number, number][]; via?: { between: [number, number, number, number]; p: FlatPoints }[]; cuts?: [number, number, number, number][] };
  /** A mapped gate moved to the lane it's really in (from x, z to x, z). */
  gates?: [number, number, number, number][];
  /** Where a bridge really ends, if the map has it end further along its street or path (from x, z to x, z): what leads onto it is drawn up to there. */
  bridgeEnds?: [number, number, number, number][];
  /** Where a footbridge goes into a building's upper floor: its end on the map (x, z) and how high the deck is above the ground there. The building's model holds it up. */
  bridgeRises?: [number, number, number][];
}

/** An aisle as the parking lots read it: a line, its width, and marked as an aisle. */
export interface SiteAisle {
  p: FlatPoints;
  w: number;
  a: 1;
}

const files = import.meta.glob<{ site: SiteFix }>('./sites/*.ts', { eager: true });

/** Every place's fixes, from `src/sites/`. */
export const SITE_FIXES: readonly SiteFix[] = Object.keys(files).sort().map((f) => files[f].site);

/** The campus's malls, plazas and walks. */
export function campusPlaces(fixes: readonly SiteFix[] = SITE_FIXES): CampusGrounds[] {
  return fixes.flatMap((f) => f.campus ?? []);
}

/** An outline closed back to its first point, as the map's areas are. */
function closed(p: FlatPoints): FlatPoints {
  const n = p.length;
  return p[0] === p[n - 2] && p[1] === p[n - 1] ? p.slice() : [...p, p[0], p[1]];
}

/** Takes the stretches a place's fixes name out of the mapped paths (drawn either way round). What's left on each side stays, as a path of its own. */
function cutWays(roads: MapRoad[], cuts: [number, number, number, number][]): void {
  const isCut = (x0: number, z0: number, x1: number, z1: number) => cuts.some(([ax, az, bx, bz]) =>
    (x0 === ax && z0 === az && x1 === bx && z1 === bz) || (x0 === bx && z0 === bz && x1 === ax && z1 === az));
  for (let r = roads.length - 1; r >= 0; r--) {
    const road = roads[r];
    if (road.k !== 'path') continue;
    const parts: number[][] = [[road.p[0], road.p[1]]];
    for (let i = 2; i + 1 < road.p.length; i += 2) {
      if (isCut(road.p[i - 2], road.p[i - 1], road.p[i], road.p[i + 1])) parts.push([]);
      parts[parts.length - 1].push(road.p[i], road.p[i + 1]);
    }
    if (parts.length > 1) roads.splice(r, 1, ...parts.filter((p) => p.length >= 4).map((p) => ({ ...road, p })));
  }
}

/** Moves the paths a place's fixes name: first the points added (between points as mapped), then the points moved. */
function moveWays(roads: MapRoad[], { points = [], via = [] }: NonNullable<SiteFix['ways']>): void {
  for (const road of roads) {
    if (road.k !== 'path') continue;
    for (const { between: [ax, az, bx, bz], p } of via) {
      for (let i = 0; i + 3 < road.p.length; i += 2) {
        const [x0, z0, x1, z1] = road.p.slice(i, i + 4);
        const back = x0 === bx && z0 === bz && x1 === ax && z1 === az;
        if (!back && !(x0 === ax && z0 === az && x1 === bx && z1 === bz)) continue;
        const added = back ? pairs(p).reverse().flat() : p;
        road.p = [...road.p.slice(0, i + 2), ...added, ...road.p.slice(i + 2)];
        break;
      }
    }
    for (const [x, z, toX, toZ] of points) for (let i = 0; i < road.p.length; i += 2) if (road.p[i] === x && road.p[i + 1] === z) [road.p[i], road.p[i + 1]] = [toX, toZ];
  }
}

/**
 * Cuts the bridges a place's fixes name short, at the spot on them nearest the new end. The rest of
 * each goes to the street (or path, for a footbridge) that led onto it, so that still meets it.
 */
function moveBridgeEnds(roads: MapRoad[], ends: NonNullable<SiteFix['bridgeEnds']>): void {
  for (const [x, z, toX, toZ] of ends) {
    const startsHere = (p: FlatPoints) => p[0] === x && p[1] === z;
    const endsHere = (p: FlatPoints) => p[p.length - 2] === x && p[p.length - 1] === z;
    for (const bridge of roads.filter((r) => r.b === 1 && (startsHere(r.p) || endsHere(r.p)))) {
      const flip = startsHere(bridge.p);
      const line = flip ? backwards(bridge.p) : [...bridge.p];
      const cut = nearestStretch(line, toX, toZ) + 2;
      const rest = [toX, toZ, ...line.slice(cut)];
      const kept = [...line.slice(0, cut), toX, toZ];
      bridge.p = flip ? backwards(kept) : kept;
      const onward = roads.find((r) => r.b !== 1 && (r.k === 'path') === (bridge.k === 'path') && (startsHere(r.p) || endsHere(r.p)));
      if (onward) onward.p = startsHere(onward.p) ? [...rest.slice(0, -2), ...onward.p] : [...onward.p.slice(0, -2), ...backwards(rest)];
    }
  }
}

/** Lifts the bridges' ends a place's fixes name. */
function liftBridgeEnds(roads: MapRoad[], rises: NonNullable<SiteFix['bridgeRises']>): void {
  for (const [x, z, up] of rises) {
    for (const bridge of roads.filter((r) => r.b === 1)) {
      const { p, rise: [start, end] = [0, 0] } = bridge;
      if (p[0] === x && p[1] === z) bridge.rise = [up, end];
      if (p[p.length - 2] === x && p[p.length - 1] === z) bridge.rise = [start, up];
    }
  }
}

/** Where the stretch of a line nearest a spot starts (its index in the line's x, z pairs). */
function nearestStretch(line: FlatPoints, x: number, z: number): number {
  let best = 0, least = Infinity;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const d = distanceToSegment(x, z, line[i], line[i + 1], line[i + 2], line[i + 3]);
    if (d < least) { least = d; best = i; }
  }
  return best;
}

const backwards = (p: FlatPoints): number[] => {
  const out: number[] = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i], p[i + 1]);
  return out;
};

/** Adds the fixes' paved ground to the map's parking lots, so everything that reads them sees it. */
export function addSiteFixes(map: Pick<MapData, 'areas'> & Partial<Pick<MapData, 'roads' | 'turns' | 'roadBarriers'>>, fixes: readonly SiteFix[] = SITE_FIXES): void {
  for (const fix of fixes) {
    if (fix.ways?.cuts) cutWays(map.roads ?? [], fix.ways.cuts);
    if (fix.ways) moveWays(map.roads ?? [], fix.ways);
    for (const [x, z, toX, toZ] of fix.gates ?? []) for (const gate of map.roadBarriers ?? []) if (gate.x === x && gate.z === z) [gate.x, gate.z] = [toX, toZ];
    if (fix.bridgeEnds) moveBridgeEnds(map.roads ?? [], fix.bridgeEnds);
    if (fix.bridgeRises) liftBridgeEnds(map.roads ?? [], fix.bridgeRises);
    if (fix.turns) map.turns = [...(map.turns ?? []), ...fix.turns.flat()];
    for (const lot of fix.paved ?? []) {
      map.areas.push({ k: 'parking', t: 1, p: closed(lot.p), ...(lot.m && { m: lot.m }), ...(lot.yard && { yard: true }) } as MapArea);
    }
  }
}

/** The curbs and islands traced by hand, as lines, so nothing else puts a curb on top of them. */
export function siteCurbLines(fixes: readonly SiteFix[] = SITE_FIXES): FlatPoints[] {
  return fixes.flatMap((f) => [...(f.curbs ?? []), ...(f.islands ?? []).map((i) => closed(i.p))]);
}

/** The islands' outlines, closed, so the spaces beside them end at their curbs. */
export function siteIslands(fixes: readonly SiteFix[] = SITE_FIXES): FlatPoints[] {
  return fixes.flatMap((f) => (f.islands ?? []).map((i) => closed(i.p)));
}

/** Outlines filed by where they are, each reaching `margin` metres further: the town has far more trees and bushes than any one is near. */
function filed(rings: readonly FlatPoints[], margin: number): SpatialGrid<FlatPoints> {
  const grid = new SpatialGrid<FlatPoints>(20);
  for (const ring of rings) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i]);
      minZ = Math.min(minZ, ring[i + 1]); maxZ = Math.max(maxZ, ring[i + 1]);
    }
    grid.add(minX - margin, minZ - margin, maxX + margin, maxZ + margin, ring);
  }
  return grid;
}

/** The parts of a service road that aren't on a concrete lot whose drives are concrete too, found a metre at a time. */
export function offConcrete(line: FlatPoints, outlines: readonly FlatPoints[]): number[][] {
  const pieces: number[][] = [];
  let piece: number[] = [], cut = false;
  const finish = () => { if (piece.length >= 4) pieces.push(piece); piece = []; };
  for (let i = 0; i + 1 < line.length; i += 2) {
    const [x, z] = [line[i], line[i + 1]], [x0, z0] = i ? [line[i - 2], line[i - 1]] : [x, z];
    const steps = Math.max(1, Math.ceil(Math.hypot(x - x0, z - z0)));
    for (let s = i ? 1 : steps; s <= steps; s++) {
      const px = x0 + ((x - x0) * s) / steps, pz = z0 + ((z - z0) * s) / steps;
      if (outlines.some((ring) => insideRing(px, pz, ring))) { finish(); cut = true; }
      else piece.push(px, pz);
    }
  }
  finish();
  return cut ? pieces : [Array.from(line)];
}

/** How far from the traced point a false tree may lie (metres). */
const FALSE_TREE_REACH = 1.5;

/** Takes away the surveyed "trees" the photos show to be something else. Changes the list (five numbers a tree, x and z first). */
export function dropFalseTrees(trees: number[], fixes: readonly SiteFix[] = SITE_FIXES): void {
  const wrong = fixes.flatMap((f) => f.notTrees ?? []);
  for (let t = trees.length - 5; t >= 0; t -= 5) {
    if (wrong.some(([x, z]) => Math.hypot(trees[t] - x, trees[t + 1] - z) < FALSE_TREE_REACH)) trees.splice(t, 5);
  }
}

/** Marks the surveyed trees the photos show to be leafy after all (0), evergreens (1) or spruces (2). Changes the list (five numbers a tree: x and z first, evergreen last). */
export function markEvergreens(trees: number[], fixes: readonly SiteFix[] = SITE_FIXES): void {
  for (const [mark, spots] of [[0, fixes.flatMap((f) => f.leafy ?? [])], [1, fixes.flatMap((f) => f.evergreens ?? [])], [2, fixes.flatMap((f) => f.spruces ?? [])]] as const) {
    for (let t = 0; t + 4 < trees.length; t += 5) {
      if (spots.some(([x, z]) => Math.hypot(trees[t] - x, trees[t + 1] - z) < FALSE_TREE_REACH)) trees[t + 4] = mark;
    }
  }
}

/** A tree this near an island (metres) belongs on it: the survey marks a crown's top, which can lean out over the spaces. */
export const TREE_REACH = 3.5;
/** A tree moved onto an island stands this far inside its curb (metres), or on a narrow one its middle. */
const TREE_INSET = 0.9;

/**
 * Moves the surveyed trees that would stand among the cars onto the planted island beside them,
 * straight across its nearest edge. Changes the list (five numbers a tree, x and z first).
 */
export function treesOntoIslands(trees: number[], map: Pick<MapData, 'areas'>, fixes: readonly SiteFix[] = SITE_FIXES): number {
  const lots = map.areas.filter((a) => a.k === 'parking');
  const all = siteIslands(fixes);
  const planted = filed(fixes.flatMap((f) => (f.islands ?? []).filter((i) => i.top !== 'concrete').map((i) => closed(i.p))), TREE_REACH);
  let moved = 0;
  for (let t = 0; t + 4 < trees.length; t += 5) {
    const x = trees[t], z = trees[t + 1];
    let near = TREE_REACH, to: [number, number] | undefined;
    for (const ring of planted.at(x, z)) {
      for (let i = 2; i < ring.length; i += 2) {
        const ax = ring[i - 2], az = ring[i - 1], bx = ring[i], bz = ring[i + 1];
        const away = distanceToSegment(x, z, ax, az, bx, bz);
        if (away >= near || away === 0) continue;
        const along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
        const ex = ax + (bx - ax) * along, ez = az + (bz - az) * along;
        const step = [TREE_INSET, TREE_INSET / 2].find((s) => insideRing(ex + ((ex - x) / away) * s, ez + ((ez - z) / away) * s, ring));
        if (step === undefined) continue;
        near = away;
        to = [ex + ((ex - x) / away) * step, ez + ((ez - z) / away) * step];
      }
    }
    if (!to || all.some((ring) => insideRing(x, z, ring)) || !lots.some((lot) => insideRing(x, z, lot.p))) continue;
    [trees[t], trees[t + 1]] = to;
    moved++;
  }
  return moved;
}

/** Takes away the "trees" the survey found on roofs newer than the map. Changes the list (five numbers a tree, x and z first). */
export function treesOffNewRoofs(trees: number[], fixes: readonly SiteFix[] = SITE_FIXES): void {
  const roofs = fixes.flatMap((f) => (f.newRoofs ?? []).map(closed));
  for (let t = trees.length - 5; t >= 0; t -= 5) {
    if (roofs.some((ring) => insideRing(trees[t], trees[t + 1], ring))) trees.splice(t, 5);
  }
}

/** A test for whether a point is on a planted island: its trees are kept however small, as the photos show them. */
export function plantedIslands(fixes: readonly SiteFix[] = SITE_FIXES): (x: number, z: number) => boolean {
  const planted = filed(fixes.flatMap((f) => (f.islands ?? []).filter((i) => i.top !== 'concrete').map((i) => i.p)), 0);
  return (x, z) => planted.at(x, z).some((ring) => insideRing(x, z, ring));
}

/**
 * Moves the surveyed bushes in the traced lots onto the islands beside them, and takes away those
 * left out on the asphalt, which the aerial photos show bare (the survey most likely saw a parked
 * car). Changes the list (five numbers a bush, x and z first).
 */
export function bushesOffSpaces(bushes: number[], map: Pick<MapData, 'areas'>, fixes: readonly SiteFix[] = SITE_FIXES): void {
  treesOntoIslands(bushes, map, fixes);
  const islands = siteIslands(fixes);
  const bare = filed(fixes.filter((f) => f.bare).flatMap((f) => [...(f.paved ?? []), ...(f.islands ?? []).filter((i) => i.top === 'concrete')].map((o) => o.p)), 0);
  const lots = filed(map.areas.filter((a) => a.k === 'parking' && islands.some((ring) => insideRing(ring[0], ring[1], a.p))).map((a) => a.p), 0);
  for (let b = bushes.length - 5; b >= 0; b -= 5) {
    const x = bushes[b], z = bushes[b + 1];
    const onSpaces = lots.at(x, z).some((lot) => insideRing(x, z, lot)) && !islands.some((ring) => insideRing(x, z, ring));
    if (onSpaces || bare.at(x, z).some((ring) => insideRing(x, z, ring))) bushes.splice(b, 5);
  }
}

/** The fixes' aisles, for the parking lots to paint spaces along. */
export function siteAisles(fixes: readonly SiteFix[] = SITE_FIXES): SiteAisle[] {
  return fixes.flatMap((f) => (f.aisles ?? []).map((a) => ({ p: a.p, w: a.w, a: 1 as const })));
}

/** A curb stands this high above the lot and is this wide on top (metres), like the streets' curbs. */
export const ISLAND_CURB_HEIGHT = 0.15;
export const ISLAND_CURB_WIDTH = 0.2;
/** The lots float this far over the ground (as `parkingLots.ts` lays them), so the curbs start there. */
const LOT_LIFT = 0.03;
/** A street's turning circle floats this far over it (as `roads.ts` lays it). */
const STREET_LIFT = 0.3;
/** An island's top sits a little under its curb. */
const TOP_DROP = 0.03;
const TOPS = { grass: PALETTE.grass, bark: '#6d5445', concrete: '#d9d3c8' } as const;
/**
 * The lots and their lines are nudged towards the camera (see parkingLots.ts), by more the further off they are:
 * without a bigger nudge here, they cover the islands in a wide view.
 */
const NUDGE = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 } as const;
/** The map's own frame, for the shared bulb-out pieces: along is x, out is z. */
const MAP_FRAME: BulbOut = { x: 0, z: 0, ax: 1, az: 0, ox: 0, oz: 1 };

function pairs(p: FlatPoints): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < p.length; i += 2) out.push([p[i], p[i + 1]]);
  return out;
}

/** An outline with a point at least every few metres, so a long island's curb follows the slope. */
function stepped(p: FlatPoints, every = 2.5): FlatPoints {
  const out: FlatPoints = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const steps = Math.max(1, Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / every));
    for (let s = 0; s < steps; s++) out.push(p[i] + ((p[i + 2] - p[i]) * s) / steps, p[i + 1] + ((p[i + 3] - p[i + 1]) * s) / steps);
  }
  return [...out, p[p.length - 2], p[p.length - 1]];
}

/** An outline with a point wherever it crosses a fold of the ground's mesh, so its curb bends just where the top inside it does. */
export function folded(p: FlatPoints, terrain: Pick<Terrain, 'minX' | 'minZ' | 'step'>): FlatPoints {
  const out: FlatPoints = [];
  const { minX, minZ, step } = terrain;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = p.slice(i, i + 4);
    const long = Math.hypot(bx - ax, bz - az);
    // The grid's lines both ways, and the slanting one across each square (see Terrain.heightAt).
    const u0 = (ax - minX) / step, v0 = (az - minZ) / step, u1 = (bx - minX) / step, v1 = (bz - minZ) / step;
    const at = [0];
    for (const [from, to] of [[u0, u1], [v0, v1], [u0 + v0, u1 + v1]]) {
      for (let line = Math.ceil(Math.min(from, to)); line <= Math.max(from, to); line++) if (from !== to) at.push((line - from) / (to - from));
    }
    let last = -Infinity;
    for (const t of at.sort((a, b) => a - b)) {
      // Points closer than this make no difference, and would leave no direction for the curb.
      if ((t - last) * long < 0.05 || (t > 0 && (1 - t) * long < 0.05)) continue;
      out.push(ax + (bx - ax) * t, az + (bz - az) * t);
      last = t;
    }
  }
  return [...out, p[p.length - 2], p[p.length - 1]];
}

/**
 * A paint for the islands' lawns that matches the ground's own grass: the same patches and strokes, the
 * same seasons, snow and shadows. The ground's picture shows asphalt under a lot, so the lawn keeps a
 * plain grass colour instead. Make it once the ground is painted but before the lamps shine on it:
 * they light every material in the scene, and would light this one twice.
 */
export function lawnPaint(ground: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: PALETTE.grass, map: ground.map, side: THREE.DoubleSide, ...NUDGE });
  material.onBeforeCompile = ground.onBeforeCompile;
  material.customProgramCacheKey = ground.customProgramCacheKey;
  patchShader(material, 'site-lawn', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = diffuse;');
  });
  return material;
}

/** What the ground's paint reads from a surface: where each point is on the ground's picture, facing up, and how deep in a hollow. */
function asGround(geometry: THREE.BufferGeometry, { minX, maxX, minZ, maxZ }: Terrain): void {
  const at = geometry.getAttribute('position'), normals = geometry.getAttribute('normal');
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i++) {
    uv[i * 2] = (at.getX(i) - minX) / (maxX - minX);
    uv[i * 2 + 1] = 1 - (at.getZ(i) - minZ) / (maxZ - minZ);
    // A lawn faces up, whichever way round its triangles were cut.
    if (normals.getY(i) < 0) normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i));
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // An island is on neither a crest nor a dip.
  geometry.setAttribute('aHollow', new THREE.BufferAttribute(new Float32Array(at.count), 1));
}

/**
 * Islands (a curb round a raised top) and the curbs along the lots' edges. With the terrain, the islands'
 * tops follow every fold of it; with `lawn`, their grass is painted like the ground's.
 */
export function buildSiteFixes(groundAt: (x: number, z: number) => number, fixes: readonly SiteFix[] = SITE_FIXES, terrain?: Terrain, lawn?: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  group.name = 'site-fixes';
  const pieces = new Pieces(groundAt), lawns = new Pieces(groundAt), beds = new Pieces(groundAt);
  const curb = new THREE.Color(PALETTE.curb);
  const lotTop = LOT_LIFT + ISLAND_CURB_HEIGHT;
  for (const fix of fixes) {
    for (const island of fix.islands ?? []) {
      const lift = island.street ? STREET_LIFT : LOT_LIFT, top = lift + ISLAND_CURB_HEIGHT;
      const ring = pairs(terrain ? folded(closed(island.p), terrain) : stepped(closed(island.p)));
      const middle = ring.slice(0, -1).reduce<[number, number]>((m, [x, z]) => [m[0] + x / (ring.length - 1), m[1] + z / (ring.length - 1)], [0, 0]);
      const inner = inset(ring, ISLAND_CURB_WIDTH, true);
      wall(pieces, MAP_FRAME, ring, lift - 0.05, top, curb, middle);
      band(pieces, MAP_FRAME, ring, inner, top, curb);
      const kind = island.top ?? 'grass', colour = new THREE.Color(TOPS[kind]);
      const tops = { grass: lawns, bark: beds, concrete: pieces }[kind];
      if (!terrain) {
        fill(tops, MAP_FRAME, inner.slice(0, -1), top - TOP_DROP, colour);
        continue;
      }
      // Cut into triangles first: laid on the ground whole, a shape with inward corners can leave stray slivers.
      const outline = inner.slice(0, -1).map(([x, z]) => new THREE.Vector2(x, z));
      for (const piece of THREE.ShapeUtils.triangulateShape(outline, [])) {
        const patch = groundPatch(terrain, piece.flatMap((i) => [outline[i].x, outline[i].y]));
        const corner = (i: number) => [patch.xs[i], patch.ys[i] + top - TOP_DROP, patch.zs[i]];
        for (let i = 0; i < patch.triangles.length; i += 3) {
          tops.triangle(corner(patch.triangles[i]), corner(patch.triangles[i + 1]), corner(patch.triangles[i + 2]), colour);
        }
      }
    }
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...NUDGE });
  paintedFinish(material);
  snowy(material, 'site-island-snow', 0.92);
  const bark = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...NUDGE });
  snowy(bark, 'site-island-snow', 0.92);
  barkFinish(bark);
  for (const [name, part, finish] of [['site-islands', pieces, material], ['site-beds', beds, bark], ['site-lawns', lawns, lawn ?? material]] as const) {
    const geometry = part.geometry();
    if (!geometry.getAttribute('position').count) continue;
    if (name === 'site-lawns' && terrain) asGround(geometry, terrain);
    const mesh = new THREE.Mesh(geometry, finish);
    mesh.name = name;
    group.add(mesh);
  }

  // The curbs along the lots' edges: a low block centred on each line.
  const sweep = new Sweep();
  const half = ISLAND_CURB_WIDTH / 2;
  for (const fix of fixes) {
    for (const line of fix.curbs ?? []) {
      const pts = pairs(line);
      const sections: number[][][] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i];
        const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
        const len = Math.hypot(bx - ax, bz - az) || 1;
        const nx = -(bz - az) / len, nz = (bx - ax) / len;
        const lx = x + nx * half, lz = z + nz * half, rx = x - nx * half, rz = z - nz * half;
        sections.push([
          [lx, groundAt(lx, lz) + LOT_LIFT - 0.05, lz],
          [lx, groundAt(lx, lz) + lotTop, lz],
          [rx, groundAt(rx, rz) + lotTop, rz],
          [rx, groundAt(rx, rz) + LOT_LIFT - 0.05, rz],
        ]);
      }
      sweep.add(sections, true);
    }
  }
  const curbs = sweep.build(new THREE.MeshLambertMaterial({ color: PALETTE.curb, flatShading: true, side: THREE.DoubleSide }), 'site-curbs');
  group.add(curbs);
  return group;
}
