import * as THREE from 'three';
import { CURB_WIDTH, type StreetSides } from './curbs';
import type { MapData } from './data';
import { directionAt, distanceToSegment, offsetLine, stretchGrid } from './lines';
import { BEHIND_CURB_WIDTH, inDowntown } from './neighbourhoodSidewalks';
import { castSection, castStart, paintedConcrete, weatheredStone } from './paintedConcrete';
import { seededRandom } from './random';
import { densify } from './ribbons';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';

/**
 * Low stone retaining walls along the back of town sidewalks, wherever the lidar ground rises
 * steeply right behind the sidewalk, as on College Hill and Pioneer Hill. OpenStreetMap maps only
 * two retaining walls in Pullman, so these are estimated from the ground: Chris chose that. Each
 * wall holds the bank behind it, its top a little above the ground just behind, and it breaks for
 * driveways, front walks, paths and side streets. Stacked grey stone under a pale concrete cap,
 * in the storybook style. See docs/decisions/0070-retaining-walls.md.
 */

/** Something with ground heights: the terrain, or a stand-in in tests. */
export interface Ground {
  heightAt(x: number, z: number): number;
}

/** How thick a wall is (metres). */
export const WALL_THICKNESS = 0.35;
/** How far apart the points along a wall are (metres). */
const STEP = 1.5;
/** How far behind the sidewalk the ground's rise is measured over (metres)... */
const LOOK_BACK = 3;
/** ...a wall starts where it rises more than this over that far... */
export const START_RISE = 1;
/** ...and carries on while it still rises more than this (so a wall doesn't flicker on and off). */
const KEEP_RISE = 0.75;
/** A run shorter than this isn't worth a wall (metres). */
const SHORTEST = 6;
/** A wall stands at least this high above the sidewalk, and at most this high (metres). */
export const LOWEST = 0.45;
export const TALLEST = 1.6;
/** Its top stands this far above the ground just behind it (metres)... */
const ABOVE_BANK = 0.15;
/** ...measured this far behind the wall. */
const BANK_BEHIND = 0.8;
/** How far into the ground the wall's foot reaches. */
const SINK = 0.15;
const SINKS = { front: SINK, back: SINK };
/** The cap: how tall, and how far it overhangs each face (metres). */
const CAP_HEIGHT = 0.08;
const CAP_OVERHANG = 0.04;
/** The cap is cast in lengths this long, with a joint between (metres). */
const CAP_LENGTH = 1.5;
/** A wall stops this far short of a driveway, front walk or path's edge (metres). */
const CLEAR_OF_WAYS = 0.4;
/** One picture of the stones covers this much wall, across and up (metres). */
const STONE_REPEAT = 1.6;

/** One point along a wall: where its middle is, the way out from the street (unit), and how high its foot, top and back foot are. */
export interface WallPoint {
  x: number;
  z: number;
  nx: number;
  nz: number;
  base: number;
  top: number;
  backBase: number;
}

/** Whether there's a way to keep the wall off at (x, z): a driveway, a front walk, or anything else the caller knows of. */
export type Clear = (x: number, z: number) => boolean;

/** A test for whether a point is clear of some ways, each a segment `width` wide (driveways, front walks). */
export function clearOfWays(ways: readonly { x0: number; z0: number; x1: number; z1: number; width: number }[]): Clear {
  const grid = stretchGrid(ways.map((w, owner) => ({ p: [w.x0, w.z0, w.x1, w.z1], half: w.width / 2 + CLEAR_OF_WAYS, owner })), 20);
  return (x, z) => grid.at(x, z).every((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) > s.half);
}

/**
 * Where the walls go: along the back of every sidewalk behind a curb (outside downtown, off
 * bridges), wherever the ground rises steeply just behind it, as runs of points.
 */
export function retainingWallRuns(map: Pick<MapData, 'roads'>, sides: readonly (StreetSides | null)[], ground: Ground, clear: Clear = () => true): WallPoint[][] {
  // Other streets (with their curb and sidewalk) and the paths, which a wall stops short of.
  const streets = stretchGrid(map.roads.flatMap((r, owner) => (r.k === 'path' ? [] : [{ p: r.p, half: r.w / 2 + CURB_WIDTH + BEHIND_CURB_WIDTH + 0.5, owner }])));
  const paths = stretchGrid(map.roads.flatMap((r, owner) => (r.k === 'path' ? [{ p: r.p, half: r.w / 2 + CLEAR_OF_WAYS, owner }] : [])));
  const blocked = (x: number, z: number, owner: number) =>
    inDowntown(x, z) || !clear(x, z) ||
    streets.at(x, z).some((s) => s.owner !== owner && distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) < s.half) ||
    paths.at(x, z).some((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) < s.half);

  const runs: WallPoint[][] = [];
  map.roads.forEach((road, owner) => {
    const s = sides[owner];
    if (!s || road.k === 'path' || road.k === 'service' || road.b === 1) return;
    const back = road.w / 2 + CURB_WIDTH + BEHIND_CURB_WIDTH;
    for (const side of [-1, 1] as const) {
      if ((side < 0 ? s.left : s.right) !== 'y') continue;
      const line = densify(offsetLine(road.p, back + WALL_THICKNESS / 2, side), STEP);
      let run: WallPoint[] = [];
      const finish = () => {
        if (run.length > 1 && (run.length - 1) * STEP >= SHORTEST) runs.push(smoothTops(run));
        run = [];
      };
      for (let i = 0; i < line.length / 2; i++) {
        const x = line[i * 2], z = line[i * 2 + 1];
        const { dx, dz } = directionAt(line, i);
        const nx = -dz * side, nz = dx * side;
        const t = WALL_THICKNESS / 2;
        const front = ground.heightAt(x - nx * t, z - nz * t);
        const rise = ground.heightAt(x + nx * (LOOK_BACK - t), z + nz * (LOOK_BACK - t)) - front;
        if (blocked(x, z, owner) || rise < (run.length ? KEEP_RISE : START_RISE)) {
          finish();
          continue;
        }
        const bank = ground.heightAt(x + nx * (t + BANK_BEHIND), z + nz * (t + BANK_BEHIND));
        const top = THREE.MathUtils.clamp(bank + ABOVE_BANK, front + LOWEST, front + TALLEST);
        const backGround = ground.heightAt(x + nx * t, z + nz * t);
        run.push({ x, z, nx, nz, base: front - SINK, top, backBase: Math.min(backGround - SINK, top - 0.05) });
      }
      finish();
    }
  });
  return runs;
}

/** A run with its top evened out along it (each point's the average of it and its neighbours), so it doesn't wobble. */
function smoothTops(run: WallPoint[]): WallPoint[] {
  return run.map((p, i) => {
    const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)];
    const top = Math.max((a.top + p.top + b.top) / 3, p.base + SINK + LOWEST);
    return { ...p, top, backBase: Math.min(p.backBase, top - 0.05) };
  });
}

/** Two triangles for the quad a-b-c-d (in order round it), with where on the wall each corner is (`aCast`) and any picture coordinates. */
function quad(positions: number[], casts: number[], corners: readonly number[][], cast: readonly number[][], uvs: number[] = [], uv: readonly number[][] = []): void {
  for (const k of [0, 1, 2, 0, 2, 3]) {
    positions.push(...corners[k]);
    casts.push(...cast[k]);
    if (uv.length) uvs.push(...uv[k]);
  }
}

/**
 * The walls' stone (both faces and the ends, with the stones' picture laid in level courses, as a
 * wall on a slope is built) and their concrete caps, as two geometries.
 */
export function retainingWallGeometry(runs: readonly WallPoint[][]): { stone: THREE.BufferGeometry; caps: THREE.BufferGeometry } {
  const stone: number[] = [], stoneCast: number[] = [], stoneUv: number[] = [];
  const cap: number[] = [], capCast: number[] = [];
  // How deep the cap's sides are.
  const lipDepth = CAP_HEIGHT + 0.01;
  const t = WALL_THICKNESS / 2;
  for (const run of runs) {
    // Each point's four corners: front foot, front top (leaning back a little), back top, back foot.
    const corners = run.map((p) => [
      [p.x - p.nx * t, p.base, p.z - p.nz * t],
      [p.x - p.nx * (t - 0.03), p.top, p.z - p.nz * (t - 0.03)],
      [p.x + p.nx * t, p.top, p.z + p.nz * t],
      [p.x + p.nx * t, p.backBase, p.z + p.nz * t],
    ]);
    const start = castStart(run[0].x, run[0].z);
    let along = 0;
    for (let i = 0; i + 1 < run.length; i++) {
      const a = corners[i], b = corners[i + 1];
      const next = along + Math.hypot(run[i + 1].x - run[i].x, run[i + 1].z - run[i].z);
      const u0 = along / STONE_REPEAT, u1 = next / STONE_REPEAT;
      const v = (c: number[]) => c[1] / STONE_REPEAT;
      const ca = castSection(a, start + along, SINKS), cb = castSection(b, start + next, SINKS);
      quad(stone, stoneCast, [a[0], b[0], b[1], a[1]], [ca[0], cb[0], cb[1], ca[1]], stoneUv, [[u0, v(a[0])], [u1, v(b[0])], [u1, v(b[1])], [u0, v(a[1])]]);
      quad(stone, stoneCast, [a[3], a[2], b[2], b[3]], [ca[3], ca[2], cb[2], cb[3]], stoneUv, [[u0, v(a[3])], [u0, v(a[2])], [u1, v(b[2])], [u1, v(b[3])]]);
      // The cap: a slab on top, a touch wider than the wall.
      const lip = (p: WallPoint, out: number, y: number) => [p.x + p.nx * out, y, p.z + p.nz * out];
      const p = run[i], q = run[i + 1];
      const w = t + CAP_OVERHANG;
      const top = (r: WallPoint, out: number) => lip(r, out, r.top + CAP_HEIGHT);
      const under = (r: WallPoint, out: number) => lip(r, out, r.top - 0.01);
      // Where on the cap: `round` its cross-section, at this point or the next.
      const here = (round: number) => [start + along, round, lipDepth], there = (round: number) => [start + next, round, lipDepth];
      quad(cap, capCast, [top(p, -w), top(p, w), top(q, w), top(q, -w)], [here(0), here(-1), there(-1), there(0)]);
      quad(cap, capCast, [under(p, -w), top(p, -w), top(q, -w), under(q, -w)], [here(lipDepth), here(0), there(0), there(lipDepth)]);
      quad(cap, capCast, [under(p, w), under(q, w), top(q, w), top(p, w)], [here(-1 - lipDepth), there(-1 - lipDepth), there(-1), here(-1)]);
      along = next;
    }
    // The ends.
    for (const [i, flip] of [[0, false], [run.length - 1, true]] as const) {
      const c = corners[i], p = run[i];
      const ends = flip ? [c[3], c[2], c[1], c[0]] : c;
      const tx = -p.nz, tz = p.nx;
      const at = start + (i ? along : 0);
      const front = p.top - p.base, back = p.top - p.backBase;
      const endCast = [[at, front, front - SINK], [at, 0, front - SINK], [at + WALL_THICKNESS, 0, back - SINK], [at + WALL_THICKNESS, back, back - SINK]];
      quad(stone, stoneCast, ends, flip ? endCast.reverse() : endCast, stoneUv, ends.map((k) => [(k[0] * tx + k[2] * tz) / STONE_REPEAT, k[1] / STONE_REPEAT]));
      const w = t + CAP_OVERHANG;
      const e = [[-w, p.top - 0.01], [-w, p.top + CAP_HEIGHT], [w, p.top + CAP_HEIGHT], [w, p.top - 0.01]].map(([o, y]) => [p.x + p.nx * o, y, p.z + p.nz * o]);
      const capEnd = [[at, lipDepth, lipDepth], [at, 0, lipDepth], [at + w * 2, 0, lipDepth], [at + w * 2, lipDepth, lipDepth]];
      quad(cap, capCast, flip ? e.slice().reverse() : e, flip ? capEnd.reverse() : capEnd);
    }
  }
  const make = (positions: number[], casts: number[], uvs?: number[]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aCast', new THREE.Float32BufferAttribute(casts, 3));
    if (uvs) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    return geometry;
  };
  return { stone: make(stone, stoneCast, stoneUv), caps: make(cap, capCast) };
}

/** The circles along the walls the car bumps off in drive mode. */
export function wallCircles(runs: readonly WallPoint[][]): { x: number; z: number; r: number }[] {
  return runs.flatMap((run) => run.map(({ x, z }) => ({ x, z, r: WALL_THICKNESS / 2 + 0.05 })));
}

const MORTAR = '#5f5a52';
const STONES = ['#7c7569', '#877f71', '#6e685f', '#938a79', '#80786b', '#a09684'];

/**
 * One square of the wall's stones: four courses of rounded grey and brown stones, each a
 * different width, with dark mortar between, a lit top edge and a shaded foot. It tiles both ways.
 */
export function paintStones(ctx: CanvasRenderingContext2D, size: number): void {
  const rand = seededRandom(70);
  ctx.fillStyle = MORTAR;
  ctx.fillRect(0, 0, size, size);
  const rows = 4, row = size / rows, gap = Math.max(2, size / 64);
  for (let r = 0; r < rows; r++) {
    let x = rand() * size;
    const end = x + size;
    while (x < end - row * 0.6) {
      const w = Math.min(row * (1.1 + rand() * 1.4), end - x);
      const y = r * row + gap / 2 + (rand() - 0.5) * gap;
      const h = row - gap - rand() * gap;
      const colour = STONES[Math.floor(rand() * STONES.length)];
      // Drawn twice, a tile apart, so a stone across the edge carries on at the other side.
      for (const shift of [0, -size]) stone(ctx, x + shift + gap / 2, y, w - gap, h, colour);
      x += w;
    }
  }
}

function stone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string): void {
  const r = Math.min(w, h) * 0.3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = colour;
  ctx.fill();
  // Light on the top, shade at the foot.
  ctx.fillStyle = 'rgba(255,248,230,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + r * 0.3, y + h * 0.06, w - r * 0.6, h * 0.22, r * 0.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(30,25,20,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + r * 0.2, y + h * 0.74, w - r * 0.4, h * 0.2, r * 0.5);
  ctx.fill();
}

const CAP = '#d3ccbd';

/** The walls ready to add to the scene: the stone and the caps (which snow settles on). */
export function buildRetainingWalls(runs: readonly WallPoint[][], maxAnisotropy = 1): THREE.Group {
  const { stone: stoneGeometry, caps } = retainingWallGeometry(runs);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  paintStones(canvas.getContext('2d')!, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const stoneMaterial = new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide });
  paintedFinish(stoneMaterial);
  weatheredStone(stoneMaterial);
  const capMaterial = new THREE.MeshLambertMaterial({ color: CAP, flatShading: true, side: THREE.DoubleSide });
  paintedFinish(capMaterial);
  patchShader(capMaterial, 'wall-cap-snow', (shader) => {
    shader.uniforms.uWallSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWallSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.96, 1.0), uWallSnow * 0.7);');
  });
  // After the snow, so the snow settles over it.
  paintedConcrete(capMaterial, { length: CAP_LENGTH, width: WALL_THICKNESS + CAP_OVERHANG * 2 });
  const group = new THREE.Group();
  group.name = 'retaining-walls';
  const stoneMesh = new THREE.Mesh(stoneGeometry, stoneMaterial);
  stoneMesh.name = 'retaining-wall-stone';
  const capMesh = new THREE.Mesh(caps, capMaterial);
  capMesh.name = 'retaining-wall-caps';
  group.add(stoneMesh, capMesh);
  return group;
}
