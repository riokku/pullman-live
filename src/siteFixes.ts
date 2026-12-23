import * as THREE from 'three';
import { band, type BulbOut, fill, inset, Pieces, snowy, wall } from './bulbOuts';
import type { FlatPoints, MapArea, MapData } from './data';
import { Sweep } from './extrude';
import { PALETTE } from './palette';
import { paintedFinish } from './storybook';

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
  /** Paved ground the map leaves out, as outlines (x, z pairs): asphalt unless `m` says gravel (g) or concrete (c). */
  paved?: { p: FlatPoints; m?: 'g' | 'c' }[];
  /** The middle lines of the lots' aisles, `w` metres wide: spaces are painted along both sides wherever they fit inside a lot. */
  aisles?: { p: FlatPoints; w: number }[];
  /** Raised islands in a lot, ringed by a curb, as outlines: grass on top unless `top` says bark mulch or concrete. */
  islands?: { p: FlatPoints; top?: 'grass' | 'bark' | 'concrete' }[];
  /** Curbs along a lot's edge where it meets the grass, as lines. */
  curbs?: FlatPoints[];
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

/** An outline closed back to its first point, as the map's areas are. */
function closed(p: FlatPoints): FlatPoints {
  const n = p.length;
  return p[0] === p[n - 2] && p[1] === p[n - 1] ? p.slice() : [...p, p[0], p[1]];
}

/** Adds the fixes' paved ground to the map's parking lots, so everything that reads them sees it. */
export function addSiteFixes(map: Pick<MapData, 'areas'>, fixes: readonly SiteFix[] = SITE_FIXES): void {
  for (const fix of fixes) {
    for (const lot of fix.paved ?? []) {
      map.areas.push({ k: 'parking', t: 1, p: closed(lot.p), ...(lot.m && { m: lot.m }) } as MapArea);
    }
  }
}

/** The curbs and islands traced by hand, as lines, so nothing else puts a curb on top of them. */
export function siteCurbLines(fixes: readonly SiteFix[] = SITE_FIXES): FlatPoints[] {
  return fixes.flatMap((f) => [...(f.curbs ?? []), ...(f.islands ?? []).map((i) => closed(i.p))]);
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
/** An island's top sits a little under its curb. */
const TOP_DROP = 0.03;
const TOPS = { grass: '#8fbd63', bark: '#6b4a33', concrete: '#d9d3c8' } as const;
/** The map's own frame, for the shared bulb-out pieces: along is x, out is z. */
const MAP_FRAME: BulbOut = { x: 0, z: 0, ax: 1, az: 0, ox: 0, oz: 1 };

function pairs(p: FlatPoints): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < p.length; i += 2) out.push([p[i], p[i + 1]]);
  return out;
}

/** Islands (a curb round a raised top) and the curbs along the lots' edges. */
export function buildSiteFixes(groundAt: (x: number, z: number) => number, fixes: readonly SiteFix[] = SITE_FIXES): THREE.Group {
  const group = new THREE.Group();
  group.name = 'site-fixes';
  const pieces = new Pieces(groundAt);
  const curb = new THREE.Color(PALETTE.curb);
  const lift = LOT_LIFT, top = LOT_LIFT + ISLAND_CURB_HEIGHT;
  for (const fix of fixes) {
    for (const island of fix.islands ?? []) {
      const ring = pairs(closed(island.p));
      const middle = ring.slice(0, -1).reduce<[number, number]>((m, [x, z]) => [m[0] + x / (ring.length - 1), m[1] + z / (ring.length - 1)], [0, 0]);
      const inner = inset(ring, ISLAND_CURB_WIDTH, true);
      wall(pieces, MAP_FRAME, ring, lift - 0.05, top, curb, middle);
      band(pieces, MAP_FRAME, ring, inner, top, curb);
      fill(pieces, MAP_FRAME, inner.slice(0, -1), top - TOP_DROP, new THREE.Color(TOPS[island.top ?? 'grass']));
    }
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  paintedFinish(material);
  snowy(material, 'site-island-snow', 0.6);
  const islands = new THREE.Mesh(pieces.geometry(), material);
  islands.name = 'site-islands';
  group.add(islands);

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
          [lx, groundAt(lx, lz) + lift - 0.05, lz],
          [lx, groundAt(lx, lz) + top, lz],
          [rx, groundAt(rx, rz) + top, rz],
          [rx, groundAt(rx, rz) + lift - 0.05, rz],
        ]);
      }
      sweep.add(sections, true);
    }
  }
  const curbs = sweep.build(new THREE.MeshLambertMaterial({ color: PALETTE.curb, flatShading: true, side: THREE.DoubleSide }), 'site-curbs');
  group.add(curbs);
  return group;
}
