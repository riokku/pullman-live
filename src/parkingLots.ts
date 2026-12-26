import * as THREE from 'three';
import type { FlatPoints, MapArea, MapData } from './data';
import { groundPatch } from './groundPatch';
import { distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { PALETTE } from './palette';
import { MARKS, NOISE, PLACE_GRAIN } from './roads';
import type { SlantedRow } from './parkingSlants';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { paintTrailConcrete, paintTrailGravel } from './trails';
import { shovelledSnow } from './winterPaving';

/**
 * The parking lots, laid over the ground as crisp patches of asphalt (or gravel or concrete, as
 * OpenStreetMap says), with white parking-space lines along both sides of every mapped parking
 * aisle, wherever a whole space fits inside the lot and clear of the streets and other aisles.
 * Before, each lot was a flat grey shape in the ground's picture, soft at the edges and unmarked.
 * See docs/decisions/0062-parking-lots.md, and 0200 for the painted asphalt and the curbs (`lotCurbs.ts`).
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
/** The lanes laid as part of a lot, between the two. */
const LANE_LIFT = 0.036;
/** A parking space: how wide (between line middles) and how long its lines run out from the aisle (metres). */
export const SPACE_WIDTH = 2.75;
export const SPACE_LENGTH = 5;
/** The longest a slanted space's lines are painted (metres). */
const SLANTED_LENGTH = 6.2;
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
/** How much of a space's length a parked car needs, with a little to spare (metres). */
const CAR_ROOM = 4.6;
/** Where a row backs onto a traced island, its spaces are moved out as far as this to meet the curb (metres). */
const ISLAND_REACH = 3;
/** A space belongs to a slanted row whose middle is within this of its own (metres): not to the row backing onto it. */
const ROW_REACH = 2.4;
/** The lot's painted surface repeats every this many metres. */
const TILE = 4;

/** One painted line, from the aisle's edge (x0, z0) out to its far end (x1, z1). */
export interface SpaceLine {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** For a slanted space: from here to where the next line along the lane starts (metres). */
  next?: { x: number; z: number };
}

/** Whether a point is inside a ring (even–odd rule). */
export function insideRing(x: number, z: number, ring: FlatPoints): boolean {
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
 * Whether a line runs between another aisle's, the same way and in among its spaces: two aisles
 * too close for a row each share one, as the second aisle's lines would only halve its spaces.
 */
function halves(l: SpaceLine, o: SpaceLine): boolean {
  const dx = l.x1 - l.x0, dz = l.z1 - l.z0, len = Math.hypot(dx, dz), ex = o.x1 - o.x0, ez = o.z1 - o.z0, other = Math.hypot(ex, ez);
  if (Math.abs(dx * ez - dz * ex) > 0.2 * len * other) return false;
  const mx = (o.x0 + o.x1 - l.x0 - l.x1) / 2, mz = (o.z0 + o.z1 - l.z0 - l.z1) / 2;
  const along = Math.abs(mx * dx + mz * dz) / len, aside = Math.abs(mx * dz - mz * dx) / len;
  return aside < SPACE_WIDTH * 0.8 && along < CAR_ROOM;
}

/**
 * The lines of the parking spaces: across both sides of every parking aisle, a space's width
 * apart, each running out a space's length from the aisle's edge. A line is kept only if it lies
 * inside a parking lot all the way and keeps clear of every street and aisle strip; where it
 * would be too long, a shorter one is tried, then none. `extraAisles` are aisles the map leaves
 * out, traced by hand (`siteFixes.ts`): spaces are painted along them, but no road is drawn. `islands` are the raised
 * islands' outlines: no line crosses one, a row beside one is moved out to end at its curb, and a
 * line or two left on their own past one's end aren't painted. Along the `slanted` rows the lines
 * run the way the aerial photos show instead of square to the aisle: further apart along it, so
 * each space stays as wide, and longer, so a car still fits.
 */
export function spaceLines(map: Pick<MapData, 'roads' | 'areas'> & Partial<Pick<MapData, 'buildings'>>, extraAisles: readonly { p: FlatPoints; w: number; a: 1 }[] = [], islands: readonly FlatPoints[] = [], slanted: readonly SlantedRow[] = []): SpaceLine[] {
  const lots = new SpatialGrid<FlatPoints>(50);
  for (const area of map.areas) {
    if (area.k !== 'parking' || area.yard) continue;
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
  const raised = new SpatialGrid<FlatPoints>(50);
  for (const ring of islands) {
    const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
    raised.add(Math.min(...xs) - 1, Math.min(...zs) - 1, Math.max(...xs) + 1, Math.max(...zs) + 1, ring);
  }
  const onIsland = (x: number, z: number) => raised.at(x, z).some((ring) => insideRing(x, z, ring));
  /** How far out from a point the first island is, up to `limit`, or undefined. */
  const toIsland = (x: number, z: number, ox: number, oz: number, limit: number) => {
    for (let d = 0; d <= limit; d += 0.1) if (onIsland(x + ox * d, z + oz * d)) return d;
    return undefined;
  };
  /** Whether an island lies beside a line, within a space and a half of it along the aisle. */
  const besideIsland = (l: SpaceLine, ux: number, uz: number) => [-1.5, -1, -0.5, 0.5, 1, 1.5].some((s) => [0, 0.5, 1].some((f) =>
    onIsland(l.x0 + (l.x1 - l.x0) * f + ux * s * SPACE_WIDTH, l.z0 + (l.z1 - l.z0) * f + uz * s * SPACE_WIDTH)));
  const streets = map.roads.map((road, owner) => ({ p: road.p, half: road.w / 2, owner })).filter((_, i) => map.roads[i].k !== 'path');
  const grid = stretchGrid(streets, 25);
  const clear = (x: number, z: number) => grid.at(x, z).every((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) > s.half + ROAD_CLEAR);

  const rows = new SpatialGrid<SlantedRow>(25);
  for (const s of slanted) {
    const [ax, az, bx, bz] = s.row, w = s.within ?? ROW_REACH;
    rows.add(Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w, s);
  }
  /** The slanted row a space belongs to, if any, from the middle of the space and the way out from its aisle: not one that runs past the end of this one. */
  const rowAt = (x: number, z: number, ox: number, oz: number) => rows.at(x, z).find((s) =>
    distanceToSegment(x, z, ...s.row) < (s.within ?? ROW_REACH) && Math.abs(s.line[0] * ox + s.line[1] * oz) > 0.55 * Math.hypot(...s.line));

  const lines: SpaceLine[] = [];
  const placed = new SpatialGrid<SpaceLine>(8);
  // Each placed line is filed over its own box widened by more than a line's length, so any line
  // that could come near a new one is found from the new line's starting point alone.
  const reach = SLANTED_LENGTH + 1;
  const crosses = (l: SpaceLine) => placed.at(l.x0, l.z0).some((o) => segmentsNear(l, o, LINE_GAP) || halves(l, o));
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
      const found: { line: SpaceLine; side: number; k: number }[] = [];
      const last = first + (count - 1) * SPACE_WIDTH + 0.01;
      for (const side of [-1, 1]) {
        // Out from the aisle, square to it.
        const ox = -uz * side, oz = ux * side;
        const near = road.w / 2 + AISLE_GAP;
        let before: SpaceLine | undefined;
        for (let k = 0, t = first, step = SPACE_WIDTH; t <= last; k++, t += step) {
          const cx = ax + ux * t, cz = az + uz * t;
          const row = rowAt(cx + ox * (near + SPACE_LENGTH / 2), cz + oz * (near + SPACE_LENGTH / 2), ox, oz);
          // The way the lines run out from the aisle, and how much of that is straight away from it (1 when square).
          let dx = ox, dz = oz, away = 1;
          if (row) {
            const size = Math.hypot(...row.line) * (row.line[0] * ox + row.line[1] * oz < 0 ? -1 : 1);
            dx = row.line[0] / size; dz = row.line[1] / size;
            away = dx * ox + dz * oz;
          }
          step = SPACE_WIDTH / away;
          const full = Math.min(SPACE_LENGTH / away, SLANTED_LENGTH);
          const curbAt = islands.length ? toIsland(cx + ox * near, cz + oz * near, dx, dz, full + ISLAND_REACH) : undefined;
          // An island too close for a car to fit in front of it takes the space away.
          if (curbAt !== undefined && curbAt < SPACE_LENGTH * 0.8) continue;
          const out = curbAt === undefined ? 0 : Math.max(0, curbAt - full);
          const x0 = cx + ox * near + dx * out, z0 = cz + oz * near + dz * out;
          for (const length of [Math.min(full, curbAt ?? full), full * 0.8]) {
            const x1 = x0 + dx * length, z1 = z0 + dz * length;
            const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
            const line: SpaceLine = { x0, z0, x1, z1, ...(row && { next: { x: ux * step, z: uz * step } }) };
            if (inLot(x0, z0) && inLot(x1, z1) && inLot(xm, zm) && clear(xm, zm) && clear(x1, z1) && open(x0, z0) && open(xm, zm) && open(x1, z1) && !crosses(line) && !(before && segmentsNear(line, before, LINE_GAP))) {
              found.push({ line, side, k });
              before = line;
              break;
            }
          }
        }
      }
      const at = new Map(found.map((f) => [f.side * (f.k + 1), f.line]));
      /** Whether a line is one of only one or two in a row, with an island beside them. */
      const leftOver = (side: number, k: number) => {
        let from = k + 1, to = k + 1;
        while (at.has(side * (from - 1))) from--;
        while (at.has(side * (to + 1))) to++;
        return to - from < 2 && [from, to].some((n) => besideIsland(at.get(side * n)!, ux, uz));
      };
      for (const { line, side, k } of found) {
        if (islands.length && leftOver(side, k)) continue;
        lines.push(line);
        placed.add(Math.min(line.x0, line.x1) - reach, Math.min(line.z0, line.z1) - reach, Math.max(line.x0, line.x1) + reach, Math.max(line.z0, line.z1) + reach, line);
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

/** All the lots as one surface on the ground, grouped by surface (in `LOT_SURFACES` order, then the `lanes` laid as part of them), with texture coordinates in `TILE`s of the world. */
export function lotGeometry(map: Pick<MapData, 'areas'>, terrain: Terrain, lanes: readonly FlatPoints[] = []): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const geometry = new THREE.BufferGeometry();
  const lots = map.areas.filter((a) => a.k === 'parking' && a.p.length >= 8);
  const layers = [...LOT_SURFACES.map((surface) => ({ outlines: lots.filter((lot) => lotSurface(lot) === surface).map((lot) => lot.p), lift: LOT_LIFT })), { outlines: lanes, lift: LANE_LIFT }];
  for (const [m, { outlines, lift }] of layers.entries()) {
    const groupStart = indices.length;
    for (const outline of outlines) {
      const patch = groundPatch(terrain, outline);
      const start = positions.length / 3;
      for (let v = 0; v < patch.xs.length; v++) {
        positions.push(patch.xs[v], patch.ys[v] + lift, patch.zs[v]);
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

/** The painted textures; asphalt's is worked out by place in town instead (`paintedLot`). */
const LOT_PAINTERS: Record<Exclude<LotSurface, 'asphalt'>, (ctx: CanvasRenderingContext2D, size: number) => void> = {
  concrete: paintTrailConcrete,
  gravel: paintTrailGravel,
};

/** Where each point is in town, for the lots' asphalt and lines. */
function placeInTown(shader: Parameters<THREE.Material['onBeforeCompile']>[0], declare: string): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vLot;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvLot = (modelMatrix * vec4(transformed, 1.0)).xz;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vLot;\n${declare}`);
}

/**
 * A lot's asphalt (decision 0200): the streets' own stones, cracks and lines of tar, over broad
 * warm and cool patches, with the odd soft oil mark where cars stand. It's laid by place in town,
 * so no pattern repeats.
 */
export function paintedLot(material: THREE.Material): void {
  patchShader(material, 'painted-lot', (shader) => {
    placeInTown(shader, NOISE + MARKS);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 c = diffuseColor.rgb;
  vec2 p = vLot;
  float px = length(fwidth(p));
  c *= mix(vec3(0.92, 0.94, 1.03), vec3(1.07, 1.03, 0.96), roadNoise(p * 0.035 + 13.0));
${PLACE_GRAIN}
  // Oil marks: soft uneven rounds in some of the squares of a wide grid.
  vec2 cell = floor(p / 3.1);
  float kind = roadHash(cell + 71.0);
  if (kind < 0.3) {
    vec2 middle = (cell + 0.3 + 0.4 * vec2(roadHash(cell + 5.0), roadHash(cell + 41.0))) * 3.1;
    float away = length(p - middle) + (roadNoise(p * 3.0) - 0.5) * 0.35;
    float size = 0.25 + kind * 1.4;
    c *= 1.0 - 0.2 * (1.0 - smoothstep(size * 0.3, size, away)) * (1.0 - smoothstep(0.2, 0.8, px));
  }
  diffuseColor.rgb = c;
}`);
  });
}

/** The space lines' paint, worn through to the asphalt here and there. */
function wornLines(material: THREE.Material): void {
  const asphalt = new THREE.Color(PALETTE.parking);
  patchShader(material, 'worn-lot-lines', (shader) => {
    placeInTown(shader, NOISE);
    shader.uniforms.uLotAsphalt = { value: asphalt };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uLotAsphalt;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float wear = roadNoise(vLot * 5.0) * 0.5 + roadNoise(vLot * 14.0) * 0.5;
  // Some parts of a lot were painted longer ago than others.
  float old = 0.35 + 0.65 * roadNoise(vLot * 0.06 + 23.0);
  float near = 1.0 - smoothstep(0.04, 0.2, length(fwidth(vLot)));
  diffuseColor.rgb = mix(diffuseColor.rgb, uLotAsphalt, max(0.18 * old, smoothstep(0.75 - 0.3 * old, 0.85 - 0.2 * old, wear) * 0.8 * near));
}`);
  });
}

/** How much of a ploughed lot stays under snow (0 to 1). */
const SNOW_LEFT = 0.72;
/** The lanes through it are driven barer. */
const LANE_SNOW_LEFT = 0.36;

function lotMaterial(surface: LotSurface, maxAnisotropy: number, snowLeft = SNOW_LEFT): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  if (surface === 'asphalt') material.color.set(PALETTE.parking);
  else {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    LOT_PAINTERS[surface](canvas.getContext('2d')!, 256);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = maxAnisotropy;
    material.map = texture;
  }
  // The latest change is painted first: the asphalt, then snow over it, then the brush strokes.
  paintedFinish(material);
  shovelledSnow(material, snowLeft);
  if (surface === 'asphalt') paintedLot(material);
  return material;
}

/** The lots' own asphalt, a hair over it so it doesn't flicker where the two overlap. */
function laneMaterial(maxAnisotropy: number): THREE.MeshLambertMaterial {
  const material = lotMaterial('asphalt', maxAnisotropy, LANE_SNOW_LEFT);
  material.polygonOffsetFactor = material.polygonOffsetUnits = -1.5;
  return material;
}

/** The parking lots, the `lanes` laid as part of them (`lanesOnLots.ts`) and their painted spaces (`spaceLines`), ready to add to the scene. */
export function buildParkingLots(map: Pick<MapData, 'roads' | 'areas'> & Partial<Pick<MapData, 'buildings'>>, terrain: Terrain, maxAnisotropy = 1, spaces: readonly SpaceLine[] = spaceLines(map), lanes: readonly FlatPoints[] = []): THREE.Group {
  return parkingLotMeshes({ lots: lotGeometry(map, terrain, lanes), lines: spaceLineGeometry(spaces, terrain) }, maxAnisotropy);
}

/** The same, from their shapes. */
export function parkingLotMeshes(shapes: { lots: THREE.BufferGeometry; lines: THREE.BufferGeometry }, maxAnisotropy: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'parking-lots';
  const lots = new THREE.Mesh(shapes.lots, [...LOT_SURFACES.map((s) => lotMaterial(s, maxAnisotropy)), laneMaterial(maxAnisotropy)]);
  lots.name = 'parking-lot-surfaces';
  const paint = new THREE.MeshLambertMaterial({ color: '#efece4', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  shovelledSnow(paint, SNOW_LEFT);
  wornLines(paint);
  const lines = new THREE.Mesh(shapes.lines, paint);
  lines.name = 'parking-space-lines';
  group.add(lots, lines);
  return group;
}
