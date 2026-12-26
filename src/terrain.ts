import * as THREE from 'three';
import { countrysideGeometry, countrysideHeightAt, type EdgeSide } from './countryside';
import type { TerrainInfo } from './data';
import { decodeHeights, readGreyscalePng } from './terrainCodec';

/**
 * The ground: a height grid from the USGS lidar scan, turned into a mesh.
 * Heights in the scene are meters above `info.baseHeight` (the lowest point),
 * so numbers stay small.
 */
/** How far the countryside reaches past the map's edge (metres); fog hides its end. */
const COUNTRYSIDE_REACH = 7000;

export interface TerrainNumbers { info: TerrainInfo; every: number; grid: Float32Array }

export class Terrain {
  readonly info: TerrainInfo;
  /** Height samples of the mesh grid (meters above base). */
  private readonly grid: Float32Array;
  /** The countryside's height past the edge, made the first time it's asked for. */
  private outside: ((x: number, z: number) => number) | undefined;
  readonly cols: number;
  readonly rows: number;
  readonly step: number;

  private constructor(info: TerrainInfo, full: Uint16Array | null, private readonly every: number, grid?: Float32Array) {
    this.info = info;
    this.step = info.spacing * every;
    this.cols = Math.floor((info.cols - 1) / every) + 1;
    this.rows = Math.floor((info.rows - 1) / every) + 1;
    this.grid = grid ?? new Float32Array(this.cols * this.rows);
    if (!full) return;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.grid[r * this.cols + c] = full[r * every * info.cols + c * every] / 100;
      }
    }
  }

  /** This ground as plain numbers, to hand to a helper (see `ahead/`), and back again. */
  get numbers(): TerrainNumbers { return { info: this.info, every: this.every, grid: this.grid }; }
  static of({ info, every, grid }: TerrainNumbers): Terrain { return new Terrain(info, null, every, grid); }

  /** Loads the height grid, keeping every `every`-th sample for the mesh. */
  static async load(every: number): Promise<Terrain> {
    const [info, png] = await Promise.all([
      fetch('data/terrain.json').then((r) => r.json() as Promise<TerrainInfo>),
      fetch('data/terrain.png').then((r) => r.arrayBuffer()),
    ]);
    return new Terrain(info, decodeHeights(await readGreyscalePng(png), info.cols), every);
  }

  get minX(): number { return this.info.minX; }
  get minZ(): number { return this.info.minZ; }
  get maxX(): number { return this.info.minX + (this.cols - 1) * this.step; }
  get maxZ(): number { return this.info.minZ + (this.rows - 1) * this.step; }

  /** Height of the ground mesh at a point, matching its triangles exactly. */
  heightAt(x: number, z: number): number {
    // Past the map's edge, the countryside's hills (roads and the odd building run out onto them).
    if (x < this.minX || x > this.maxX || z < this.minZ || z > this.maxZ) {
      this.outside ??= countrysideHeightAt(this.edgeSides(), COUNTRYSIDE_REACH);
      return this.outside(x, z);
    }
    const fx = THREE.MathUtils.clamp((x - this.minX) / this.step, 0, this.cols - 1.0001);
    const fz = THREE.MathUtils.clamp((z - this.minZ) / this.step, 0, this.rows - 1.0001);
    const c = Math.floor(fx), r = Math.floor(fz);
    const tx = fx - c, tz = fz - r;
    const g = this.grid, w = this.cols;
    const h00 = g[r * w + c], h10 = g[r * w + c + 1];
    const h01 = g[(r + 1) * w + c], h11 = g[(r + 1) * w + c + 1];
    // Each cell is split along the h10–h01 diagonal (see buildMesh).
    if (tx + tz <= 1) return h00 + (h10 - h00) * tx + (h01 - h00) * tz;
    return h11 + (h01 - h11) * (1 - tx) + (h10 - h11) * (1 - tz);
  }

  /**
   * Raises every grid point in the box to at least `target` there (leaving it where `target` is null).
   * Only for shaping the ground as the map loads, before anything is placed on it.
   */
  raiseTo(minX: number, minZ: number, maxX: number, maxZ: number, target: (x: number, z: number) => number | null): void {
    const c0 = Math.max(0, Math.ceil((minX - this.minX) / this.step)), c1 = Math.min(this.cols - 1, Math.floor((maxX - this.minX) / this.step));
    const r0 = Math.max(0, Math.ceil((minZ - this.minZ) / this.step)), r1 = Math.min(this.rows - 1, Math.floor((maxZ - this.minZ) / this.step));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const y = target(this.minX + c * this.step, this.minZ + r * this.step);
        const i = r * this.cols + c;
        if (y !== null && y > this.grid[i]) this.grid[i] = y;
      }
    }
  }

  /** Sets every grid point in the box to `target` there (leaving it where `target` is null). Like `raiseTo`, only as the map loads. */
  levelTo(minX: number, minZ: number, maxX: number, maxZ: number, target: (x: number, z: number) => number | null): void {
    const c0 = Math.max(0, Math.ceil((minX - this.minX) / this.step)), c1 = Math.min(this.cols - 1, Math.floor((maxX - this.minX) / this.step));
    const r0 = Math.max(0, Math.ceil((minZ - this.minZ) / this.step)), r1 = Math.min(this.rows - 1, Math.floor((maxZ - this.minZ) / this.step));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const y = target(this.minX + c * this.step, this.minZ + r * this.step);
        if (y !== null) this.grid[r * this.cols + c] = y;
      }
    }
  }

  buildMesh(groundTexture: THREE.Texture): THREE.Mesh {
    const { cols, rows, step } = this;
    const positions = new Float32Array(cols * rows * 3);
    const uvs = new Float32Array(cols * rows * 2);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        positions[i * 3] = this.minX + c * step;
        positions[i * 3 + 1] = this.grid[i];
        positions[i * 3 + 2] = this.minZ + r * step;
        uvs[i * 2] = c / (cols - 1);
        uvs[i * 2 + 1] = 1 - r / (rows - 1);
      }
    }
    const indices = new Uint32Array((cols - 1) * (rows - 1) * 6);
    let k = 0;
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
        indices[k++] = a; indices[k++] = d; indices[k++] = b;
        indices[k++] = b; indices[k++] = d; indices[k++] = e;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ map: groundTexture });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'terrain';
    return mesh;
  }

  /**
   * The countryside round the edge of the map: rolling hills that start at the edge's own heights,
   * so the town doesn't end at a cliff (see `countryside.ts`). Fog hides where it stops.
   */
  buildApron(colour: string): THREE.Mesh {
    const geometry = countrysideGeometry(this.edgeSides(), COUNTRYSIDE_REACH);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide }));
    mesh.name = 'countryside';
    return mesh;
  }

  /** The map's four edges, going round clockwise from the north-west corner, each with its way out. */
  private edgeSides(): EdgeSide[] {
    const { cols, rows } = this;
    const point = (c: number, r: number): [number, number, number] => [this.minX + c * this.step, this.grid[r * cols + c], this.minZ + r * this.step];
    return [
      { points: Array.from({ length: cols }, (_, c) => point(c, 0)), dir: [0, -1] },
      { points: Array.from({ length: rows }, (_, r) => point(cols - 1, r)), dir: [1, 0] },
      { points: Array.from({ length: cols }, (_, c) => point(cols - 1 - c, rows - 1)), dir: [0, 1] },
      { points: Array.from({ length: rows }, (_, r) => point(0, rows - 1 - r)), dir: [-1, 0] },
    ];
  }
}
