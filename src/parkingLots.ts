import * as THREE from 'three';
import type { FlatPoints, MapArea, MapData } from './data';
import { groundPatch } from './groundPatch';
import { distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { mottle, paintTrailConcrete, paintTrailGravel, seeded, stones } from './trails';

/**
 * The parking lots, laid over the ground as crisp patches of asphalt (or gravel or concrete, as
 * OpenStreetMap says), with white parking-space lines along both sides of every mapped parking
 * aisle, wherever a whole space fits inside the lot and clear of the streets and other aisles.
 * Before, each lot was a flat grey shape in the ground's picture, soft at the edges and unmarked.
 * See docs/decisions/0062-parking-lots.md.
 */

export type LotSurface = 'asphalt' | 'concrete' | 'gravel';

/** The surfaces, in the order of the lots' materials (one group of triangles each). */
export const LOT_SURFACES: readonly LotSurface[] = ['asphalt', 'concrete', 'gravel'];

export function lotSurface(area: MapArea): LotSurface {
  return area.m === 'g' ? 'gravel' : area.m === 'c' ? 'concrete' : 'asphalt';
}

/** How far above the ground the lots float, and the lines just above them (metres). */
const LOT_LIFT = 0.03;
const LINE_LIFT = 0.045;
/** A parking space: how wide (between line middles) and how long its lines run out from the aisle (metres). */
export const SPACE_WIDTH = 2.75;
export const SPACE_LENGTH = 5;
/** The painted lines' width (metres). */
const LINE_WIDTH = 0.11;
/** Spaces start this far past the edge of the aisle's strip (metres). */
const AISLE_GAP = 0.2;
/** No space nearer than this to a bend or the end of an aisle (metres), so rows don't cross at corners. */
const BEND_CLEAR = 2.5;
/** A space's line keeps at least this far from any street or aisle strip it doesn't start from (metres). */
const ROAD_CLEAR = 0.15;
/** Two space lines (from different aisles, where rows meet) keep at least this far apart, or the later one is dropped (metres). */
const LINE_GAP = 0.5;
/** The lot's painted surface repeats every this many metres. */
const TILE = 4;

/** One painted line, from the aisle's edge (x0, z0) out to its far end (x1, z1). */
export interface SpaceLine {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** Whether a point is inside a ring (even–odd rule). */
function insideRing(x: number, z: number, ring: FlatPoints): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1], xj = ring[j], zj = ring[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Whether two segments cross or come within `gap` of each other. */
export function segmentsNear(a: SpaceLine, b: SpaceLine, gap: number): boolean {
  if (
    Math.min(a.x0, a.x1) - gap > Math.max(b.x0, b.x1) || Math.min(b.x0, b.x1) - gap > Math.max(a.x0, a.x1) ||
    Math.min(a.z0, a.z1) - gap > Math.max(b.z0, b.z1) || Math.min(b.z0, b.z1) - gap > Math.max(a.z0, a.z1)
  ) return false;
  const side = (px: number, pz: number, l: SpaceLine) => (l.x1 - l.x0) * (pz - l.z0) - (l.z1 - l.z0) * (px - l.x0);
  const crossing = side(a.x0, a.z0, b) * side(a.x1, a.z1, b) < 0 && side(b.x0, b.z0, a) * side(b.x1, b.z1, a) < 0;
  return (
    crossing ||
    distanceToSegment(a.x0, a.z0, b.x0, b.z0, b.x1, b.z1) < gap ||
    distanceToSegment(a.x1, a.z1, b.x0, b.z0, b.x1, b.z1) < gap ||
    distanceToSegment(b.x0, b.z0, a.x0, a.z0, a.x1, a.z1) < gap ||
    distanceToSegment(b.x1, b.z1, a.x0, a.z0, a.x1, a.z1) < gap
  );
}

/**
 * The lines of the parking spaces: across both sides of every parking aisle, a space's width
 * apart, each running out a space's length from the aisle's edge. A line is kept only if it lies
 * inside a parking lot all the way and keeps clear of every street and aisle strip; where it
 * would be too long, a shorter one is tried, then none. `extraAisles` are aisles the map leaves
 * out, traced by hand (`siteFixes.ts`): spaces are painted along them, but no road is drawn.
 */
export function spaceLines(map: Pick<MapData, 'roads' | 'areas'> & Partial<Pick<MapData, 'buildings'>>, extraAisles: readonly { p: FlatPoints; w: number; a: 1 }[] = []): SpaceLine[] {
  const lots = new SpatialGrid<FlatPoints>(50);
  for (const area of map.areas) {
    if (area.k !== 'parking') continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < area.p.length; i += 2) {
      minX = Math.min(minX, area.p[i]); maxX = Math.max(maxX, area.p[i]);
      minZ = Math.min(minZ, area.p[i + 1]); maxZ = Math.max(maxZ, area.p[i + 1]);
    }
    lots.add(minX, minZ, maxX, maxZ, area.p);
  }
  const inLot = (x: number, z: number) => lots.at(x, z).some((ring) => insideRing(x, z, ring));
  // No space runs under a building (a lot traced round a shop takes in its footprint).
  const footprints = new SpatialGrid<FlatPoints>(50);
  for (const b of map.buildings ?? []) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) {
      minX = Math.min(minX, b.p[i]); maxX = Math.max(maxX, b.p[i]);
      minZ = Math.min(minZ, b.p[i + 1]); maxZ = Math.max(maxZ, b.p[i + 1]);
    }
    footprints.add(minX, minZ, maxX, maxZ, b.p);
  }
  const open = (x: number, z: number) => !footprints.at(x, z).some((ring) => insideRing(x, z, ring));
  const streets = map.roads.map((road, owner) => ({ p: road.p, half: road.w / 2, owner })).filter((_, i) => map.roads[i].k !== 'path');
  const grid = stretchGrid(streets, 25);
  const clear = (x: number, z: number) => grid.at(x, z).every((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) > s.half + ROAD_CLEAR);

  const lines: SpaceLine[] = [];
  const placed = new SpatialGrid<SpaceLine>(8);
  // Each placed line is filed over its own box widened by more than a line's length, so any line
  // that could come near a new one is found from the new line's starting point alone.
  const reach = SPACE_LENGTH + 1;
  const crosses = (l: SpaceLine) => placed.at(l.x0, l.z0).some((o) => segmentsNear(l, o, LINE_GAP));
  for (const road of [...map.roads, ...extraAisles]) {
    if (!road.a) continue;
    const p = road.p, n = p.length / 2;
    for (let i = 1; i < n; i++) {
      const ax = p[i * 2 - 2], az = p[i * 2 - 1], bx = p[i * 2], bz = p[i * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const usable = len - 2 * BEND_CLEAR;
      if (usable < 0) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      const count = Math.floor(usable / SPACE_WIDTH) + 1;
      const first = BEND_CLEAR + (usable - (count - 1) * SPACE_WIDTH) / 2;
      for (let k = 0; k < count; k++) {
        const t = first + k * SPACE_WIDTH;
        const cx = ax + ux * t, cz = az + uz * t;
        for (const side of [-1, 1]) {
          // Out from the aisle, square to it.
          const ox = -uz * side, oz = ux * side;
          const x0 = cx + ox * (road.w / 2 + AISLE_GAP), z0 = cz + oz * (road.w / 2 + AISLE_GAP);
          for (const length of [SPACE_LENGTH, SPACE_LENGTH * 0.8]) {
            const x1 = x0 + ox * length, z1 = z0 + oz * length;
            const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
            const line = { x0, z0, x1, z1 };
            if (inLot(x0, z0) && inLot(x1, z1) && inLot(xm, zm) && clear(xm, zm) && clear(x1, z1) && open(x0, z0) && open(xm, zm) && open(x1, z1) && !crosses(line)) {
              lines.push(line);
              placed.add(Math.min(x0, x1) - reach, Math.min(z0, z1) - reach, Math.max(x0, x1) + reach, Math.max(z0, z1) + reach, line);
              break;
            }
          }
        }
      }
    }
  }
  return lines;
}

/** The space lines as thin strips over the ground, each following it in a few steps. */
export function spaceLineGeometry(lines: readonly SpaceLine[], terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], indices: number[] = [];
  const steps = 3;
  for (const line of lines) {
    const dx = line.x1 - line.x0, dz = line.z1 - line.z0;
    const len = Math.hypot(dx, dz);
    const wx = (-dz / len) * (LINE_WIDTH / 2), wz = (dx / len) * (LINE_WIDTH / 2);
    const start = positions.length / 3;
    for (let s = 0; s <= steps; s++) {
      const x = line.x0 + (dx * s) / steps, z = line.z0 + (dz * s) / steps;
      for (const side of [-1, 1]) {
        const px = x + wx * side, pz = z + wz * side;
        positions.push(px, terrain.heightAt(px, pz) + LINE_LIFT, pz);
      }
    }
    for (let s = 0; s < steps; s++) {
      const a = start + s * 2;
      // Facing up: (left, right, next left), (right, next right, next left).
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** All the lots as one surface on the ground, grouped by surface (in `LOT_SURFACES` order), with texture coordinates in `TILE`s of the world. */
export function lotGeometry(map: Pick<MapData, 'areas'>, terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const geometry = new THREE.BufferGeometry();
  const lots = map.areas.filter((a) => a.k === 'parking' && a.p.length >= 8);
  for (const [m, surface] of LOT_SURFACES.entries()) {
    const groupStart = indices.length;
    for (const lot of lots) {
      if (lotSurface(lot) !== surface) continue;
      const patch = groundPatch(terrain, lot.p);
      const start = positions.length / 3;
      for (let v = 0; v < patch.xs.length; v++) {
        positions.push(patch.xs[v], patch.ys[v] + LOT_LIFT, patch.zs[v]);
        uvs.push(patch.xs[v] / TILE, patch.zs[v] / TILE);
      }
      for (const t of patch.triangles) indices.push(start + t);
    }
    if (indices.length > groupStart) geometry.addGroup(groupStart, indices.length - groupStart, m);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A parking lot's asphalt: darker than the trails', with grit, a soft mottle and the odd oil stain where cars stand. */
export function paintLotAsphalt(ctx: CanvasRenderingContext2D, size: number): void {
  const rand = seeded(61);
  ctx.fillStyle = '#64605c';
  ctx.fillRect(0, 0, size, size);
  mottle(ctx, size, rand, 30, 'rgba(255,252,248,0.022)', 'rgba(25,24,24,0.028)');
  stones(ctx, size, rand, 900, ['rgba(220,216,210,0.22)', 'rgba(40,40,42,0.22)'], 0.0025);
  mottle(ctx, size, rand, 2, 'rgba(30,28,26,0.05)', 'rgba(30,28,26,0.04)');
}

const LOT_PAINTERS: Record<LotSurface, (ctx: CanvasRenderingContext2D, size: number) => void> = {
  asphalt: paintLotAsphalt,
  concrete: paintTrailConcrete,
  gravel: paintTrailGravel,
};

/** Snow settling on a material in winter (`amount` of the way to white). */
function snowOn(material: THREE.MeshLambertMaterial, name: string, amount: number): void {
  patchShader(material, name, (shader) => {
    shader.uniforms.uLotSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLotSnow;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uLotSnow * ${amount.toFixed(2)});`);
  });
}

function lotMaterial(surface: LotSurface, maxAnisotropy: number): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  LOT_PAINTERS[surface](canvas.getContext('2d')!, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const material = new THREE.MeshLambertMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  paintedFinish(material);
  snowOn(material, 'lot-snow', 0.75);
  return material;
}

/** The parking lots and their painted spaces, ready to add to the scene. */
export function buildParkingLots(map: Pick<MapData, 'roads' | 'areas'> & Partial<Pick<MapData, 'buildings'>>, terrain: Terrain, maxAnisotropy = 1, extraAisles: readonly { p: FlatPoints; w: number; a: 1 }[] = []): THREE.Group {
  const group = new THREE.Group();
  group.name = 'parking-lots';
  const lots = new THREE.Mesh(lotGeometry(map, terrain), LOT_SURFACES.map((s) => lotMaterial(s, maxAnisotropy)));
  lots.name = 'parking-lot-surfaces';
  const paint = new THREE.MeshLambertMaterial({ color: '#efece4', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  snowOn(paint, 'lot-line-snow', 0.9);
  const lines = new THREE.Mesh(spaceLineGeometry(spaceLines(map, extraAisles), terrain), paint);
  lines.name = 'parking-space-lines';
  group.add(lots, lines);
  return group;
}
