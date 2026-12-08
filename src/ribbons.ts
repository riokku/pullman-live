import * as THREE from 'three';
import type { FlatPoints } from './data';
import type { Terrain } from './terrain';

/**
 * Builds flat strips ("ribbons") that follow a line on the map and hug the
 * terrain: used for roads, road markings and bus routes.
 */
export class RibbonBuilder {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly indices: number[] = [];
  private readonly terrain: Terrain;

  constructor(terrain: Terrain) {
    this.terrain = terrain;
  }

  /**
   * @param lift how far above the ground the strip floats (meters)
   * @param flat for bridges: run in a straight slope from end to end instead of hugging the ground
   */
  add(points: FlatPoints, width: number, colour: THREE.Color, lift: number, flat = false): void {
    const line = this.densify(points, this.terrain.step / 2);
    if (line.length < 4) return;
    const n = line.length / 2;
    const half = width / 2;
    const start = this.positions.length / 3;
    const h0 = this.terrain.heightAt(line[0], line[1]);
    const h1 = this.terrain.heightAt(line[line.length - 2], line[line.length - 1]);
    let travelled = 0;
    let total = 0;
    for (let i = 1; i < n; i++) total += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]);

    for (let i = 0; i < n; i++) {
      const x = line[i * 2], z = line[i * 2 + 1];
      if (i > 0) travelled += Math.hypot(x - line[i * 2 - 2], z - line[i * 2 - 1]);
      // Direction: average of the segments either side of this point.
      const px = line[Math.max(i - 1, 0) * 2], pz = line[Math.max(i - 1, 0) * 2 + 1];
      const nx = line[Math.min(i + 1, n - 1) * 2], nz = line[Math.min(i + 1, n - 1) * 2 + 1];
      let dx = nx - px, dz = nz - pz;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const ox = -dz * half, oz = dx * half;
      for (const side of [-1, 1]) {
        const vx = x + ox * side, vz = z + oz * side;
        const y = flat ? h0 + (h1 - h0) * (total ? travelled / total : 0) : this.terrain.heightAt(vx, vz);
        this.positions.push(vx, y + lift, vz);
        this.colours.push(colour.r, colour.g, colour.b);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const a = start + i * 2;
      this.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  build(material: THREE.Material): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }

  /** Adds points so no segment is longer than `maxStep`, so the strip follows the hills. */
  private densify(points: FlatPoints, maxStep: number): number[] {
    const out: number[] = [points[0], points[1]];
    for (let i = 2; i < points.length; i += 2) {
      const x0 = points[i - 2], z0 = points[i - 1], x1 = points[i], z1 = points[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.01) continue;
      const parts = Math.ceil(len / maxStep);
      for (let s = 1; s <= parts; s++) out.push(x0 + ((x1 - x0) * s) / parts, z0 + ((z1 - z0) * s) / parts);
    }
    return out;
  }
}
