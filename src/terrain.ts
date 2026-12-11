import * as THREE from 'three';
import type { TerrainInfo } from './data';
import { decodeHeights, readGreyscalePng } from './terrainCodec';

/**
 * The ground: a height grid from the USGS lidar scan, turned into a mesh.
 * Heights in the scene are meters above `info.baseHeight` (the lowest point),
 * so numbers stay small.
 */
export class Terrain {
  readonly info: TerrainInfo;
  /** Height samples of the mesh grid (meters above base). */
  private readonly grid: Float32Array;
  readonly cols: number;
  readonly rows: number;
  readonly step: number;

  private constructor(info: TerrainInfo, full: Uint16Array, every: number) {
    this.info = info;
    this.step = info.spacing * every;
    this.cols = Math.floor((info.cols - 1) / every) + 1;
    this.rows = Math.floor((info.rows - 1) / every) + 1;
    this.grid = new Float32Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.grid[r * this.cols + c] = full[r * every * info.cols + c * every] / 100;
      }
    }
  }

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
   * A wide skirt of countryside around the edge of the map, continuing the
   * edge heights outward, so the town doesn't end at a cliff. Fog hides where it stops.
   */
  buildApron(colour: string, reach = 7000): THREE.Mesh {
    const positions: number[] = [];
    const indices: number[] = [];
    const { cols, rows } = this;
    const vertex = (c: number, r: number) => [this.minX + c * this.step, this.grid[r * cols + c], this.minZ + r * this.step];
    const sides: { cells: [number, number][]; dir: [number, number] }[] = [
      { cells: Array.from({ length: cols }, (_, c) => [c, 0]), dir: [0, -1] },
      { cells: Array.from({ length: rows }, (_, r) => [cols - 1, r]), dir: [1, 0] },
      { cells: Array.from({ length: cols }, (_, c) => [cols - 1 - c, rows - 1]), dir: [0, 1] },
      { cells: Array.from({ length: rows }, (_, r) => [0, rows - 1 - r]), dir: [-1, 0] },
    ];
    const push = (x: number, y: number, z: number) => {
      positions.push(x, y, z);
      return positions.length / 3 - 1;
    };
    sides.forEach((side, s) => {
      let prev: [number, number] | null = null;
      for (const [c, r] of side.cells) {
        const [x, y, z] = vertex(c, r);
        const inner = push(x, y - 0.05, z);
        const outer = push(x + side.dir[0] * reach, y - 30, z + side.dir[1] * reach);
        if (prev) indices.push(prev[0], prev[1], inner, inner, prev[1], outer);
        prev = [inner, outer];
      }
      // Fill the corner between this side and the next.
      const next = sides[(s + 1) % 4];
      const [cc, cr] = side.cells[side.cells.length - 1];
      const [x, y, z] = vertex(cc, cr);
      const corner = push(x, y - 0.05, z);
      const a = push(x + side.dir[0] * reach, y - 30, z + side.dir[1] * reach);
      const d = push(x + (side.dir[0] + next.dir[0]) * reach, y - 30, z + (side.dir[1] + next.dir[1]) * reach);
      const b = push(x + next.dir[0] * reach, y - 30, z + next.dir[1] * reach);
      indices.push(corner, a, d, corner, d, b);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide }));
    mesh.name = 'countryside';
    return mesh;
  }
}
