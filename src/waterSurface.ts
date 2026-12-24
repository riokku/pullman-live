import * as THREE from 'three';
import type { FlatPoints } from './data';
import { groundPatch } from './groundPatch';
import { distanceToSegment } from './lines';
import { densify } from './ribbons';
import type { Terrain } from './terrain';
import { waterPaint } from './waterPaint';

/** The water fills this share of the channel's width; the rest is muddy bank. */
export const WATER_SHARE = 0.75;
/** How far the water floats above the ground it follows (m); roads sit higher. */
const WATER_LIFT = 0.12;
/** Across a stream, from its left bank (-1) to its right (1): just the banks where the ground between them is lower, every quarter where it stands up through the water. */
const BANKS = [-1, 1], QUARTERS = [-1, -0.5, 0, 0.5, 1];
/** How far apart the water is checked against the ground along a stream, and laid where the ground stands up through it (m). */
const HUMP_EVERY = 1;
/** A stream's steepness is taken over this far up and downstream (m). */
const FALL_REACH = 14;
/** A pond is laid in squares this big (m). */
const POND_STEP = 3;
/** A pond's ground that rises less than this from its low side to its middle counts as level (m). */
const LEVEL_FLOOR = 0.3;

/** A line across a stream: its middle, how far (east, south) from there to its right bank, and how far downstream it is (m), and how steeply it runs there. */
interface StreamRow { x: number; z: number; ax: number; az: number; along: number; fall: number }

/** The water's surface: a strip along each river and creek, and a flat sheet on each pond. */
export class WaterSurface {
  private readonly positions: number[] = [];
  /** across the channel from its middle (m, + to the right looking downstream) and along it, downstream (m) */
  private readonly flow: number[] = [];
  /** half the water's width (m); 0 on ponds, which are still */
  private readonly half: number[] = [];
  /** which way is downstream (east, south), and how steeply it runs (m down per m along); 0 on ponds */
  private readonly down: number[] = [];
  private readonly fall: number[] = [];
  private readonly indices: number[] = [];

  constructor(private readonly terrain: Pick<Terrain, 'step' | 'heightAt'>) {}

  /** A river or creek: a strip `width` wide following the ground, its ripples drifting the way the line runs. */
  addStream(points: FlatPoints, width: number): void {
    const line = densify(points, this.terrain.step / 2);
    const n = line.length / 2;
    if (n < 2) return;
    const half = width / 2;
    const rows: StreamRow[] = [];
    let along = 0;
    for (let i = 0; i < n; i++) {
      const x = line[i * 2], z = line[i * 2 + 1];
      if (i > 0) along += Math.hypot(x - line[i * 2 - 2], z - line[i * 2 - 1]);
      const p = Math.max(i - 1, 0) * 2, q = Math.min(i + 1, n - 1) * 2;
      let dx = line[q] - line[p], dz = line[q + 1] - line[p + 1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      rows.push({ x, z, ax: -dz * half, az: dx * half, along, fall: 0 });
    }
    this.measureFall(rows);
    let last: { across: readonly number[]; first: number } | null = null;
    for (let i = 0; i < n - 1; i++) {
      const pieces = this.piecesBetween(rows[i], rows[i + 1]);
      const across = pieces.length > 2 ? QUARTERS : BANKS;
      for (let j = 0; j < pieces.length - 1; j++) {
        // Pieces alike share the row between them, so the water runs on smoothly.
        const a: number = last?.across === across ? last.first : this.addRow(pieces[j], half, across);
        const b = this.addRow(pieces[j + 1], half, across);
        for (let k = 0; k < across.length - 1; k++) this.indices.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k);
        last = { across, first: b };
      }
    }
  }

  /** How steeply a stream runs at each row, over the stretch around it, so the survey's small bumps don't show. */
  private measureFall(rows: StreamRow[]): void {
    const heights = rows.map((r) => this.terrain.heightAt(r.x, r.z));
    let from = 0, to = 0;
    rows.forEach((row, i) => {
      while (row.along - rows[from].along > FALL_REACH) from++;
      to = Math.max(to, i);
      while (to < rows.length - 1 && rows[to].along - row.along < FALL_REACH) to++;
      row.fall = Math.max(0, heights[from] - heights[to]) / Math.max(rows[to].along - rows[from].along, FALL_REACH);
    });
  }

  /** The rows to lay from one to the next: just those two, or many close together where the ground between them stands up through the water. */
  private piecesBetween(from: StreamRow, to: StreamRow): StreamRow[] {
    const pieces = Math.max(3, Math.ceil((to.along - from.along) / HUMP_EVERY));
    const between = Array.from({ length: pieces + 1 }, (_, i): StreamRow => {
      const t = i / pieces, mix = (key: keyof StreamRow) => from[key] + (to[key] - from[key]) * t;
      return { x: mix('x'), z: mix('z'), ax: mix('ax'), az: mix('az'), along: mix('along'), fall: mix('fall') };
    });
    const bank = (r: StreamRow, side: number) => this.terrain.heightAt(r.x + r.ax * side, r.z + r.az * side);
    const start = [bank(from, -1), bank(from, 1)], end = [bank(to, -1), bank(to, 1)];
    const humped = between.some((r, i) => QUARTERS.some((side) => {
      const t = i / pieces, left = start[0] + (end[0] - start[0]) * t, right = start[1] + (end[1] - start[1]) * t;
      return bank(r, side) > left + ((right - left) * (side + 1)) / 2 + WATER_LIFT * 0.6;
    }));
    return humped ? between : [from, to];
  }

  /** A row of points across a stream, never under the ground. Gives the number of its first. */
  private addRow({ x, z, ax, az, along, fall }: StreamRow, half: number, across: readonly number[]): number {
    const first = this.positions.length / 3;
    const left = this.terrain.heightAt(x - ax, z - az), right = this.terrain.heightAt(x + ax, z + az);
    for (const t of across) {
      const vx = x + ax * t, vz = z + az * t;
      // Over a hump it keeps twice as clear, as the ground can also peak between these points.
      const clear = Math.abs(t) < 1 ? this.terrain.heightAt(vx, vz) + WATER_LIFT * 2 : 0;
      this.positions.push(vx, Math.max(clear, left + ((right - left) * (t + 1)) / 2 + WATER_LIFT), vz);
      this.flow.push(half * t, along);
      this.half.push(half);
      this.down.push(az / half, -ax / half);
      this.fall.push(fall);
    }
    return first;
  }

  /** A pond: a level sheet over its outline. */
  addPond(outline: FlatPoints): void {
    const ring: THREE.Vector2[] = [];
    for (let i = 0; i < outline.length; i += 2) ring.push(new THREE.Vector2(outline[i], outline[i + 1]));
    if (ring.length > 2 && ring[0].equals(ring[ring.length - 1])) ring.pop();
    if (ring.length < 3) return;
    // Laid in squares, so each spot knows how far it is from the shore: the water gets deeper towards the middle.
    const shore = ring.flatMap((v) => [v.x, v.y]);
    const sheet = groundPatch({ minX: 0, minZ: 0, step: POND_STEP, heightAt: () => 0 }, shore);
    const floor = sheet.xs.map((x, i) => this.terrain.heightAt(x, sheet.zs[i])).sort((a, b) => a - b);
    const low = floor[Math.floor(floor.length * 0.1)], middling = floor[Math.floor(floor.length * 0.5)];
    // Levelled ground sets the water's height; where the map drew the pond across a slope, its low shore does.
    const level = (middling - low < LEVEL_FLOOR ? middling : pondLevel(ring.map((v) => this.terrain.heightAt(v.x, v.y)))) + WATER_LIFT;
    const start = this.positions.length / 3;
    sheet.xs.forEach((x, i) => {
      this.positions.push(x, level, sheet.zs[i]);
      this.flow.push(fromShore(shore, x, sheet.zs[i]), 0);
      this.half.push(0);
      this.down.push(0, 0);
      this.fall.push(0);
    });
    for (const i of sheet.triangles) this.indices.push(start + i);
  }

  build(rich: boolean): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(this.flow, 2));
    geometry.setAttribute('aHalf', new THREE.Float32BufferAttribute(this.half, 1));
    geometry.setAttribute('aDown', new THREE.Float32BufferAttribute(this.down, 2));
    geometry.setAttribute('aFall', new THREE.Float32BufferAttribute(this.fall, 1));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, waterPaint(rich));
    mesh.name = 'water';
    mesh.renderOrder = 1;
    return mesh;
  }
}

/**
 * How high a pond's water stands, from the ground's height round its edge:
 * a little above the lowest of them, so the water meets the low shore
 * without floating over it.
 */
export function pondLevel(edgeHeights: readonly number[]): number {
  const sorted = [...edgeHeights].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * 0.15)];
}

/** How far a spot is from the nearest point of a pond's shore (m). */
function fromShore(shore: FlatPoints, x: number, z: number): number {
  let least = Infinity;
  for (let i = 0; i < shore.length; i += 2) {
    const j = (i + 2) % shore.length;
    least = Math.min(least, distanceToSegment(x, z, shore[i], shore[i + 1], shore[j], shore[j + 1]));
  }
  return least;
}
