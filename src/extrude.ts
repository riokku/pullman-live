import * as THREE from 'three';

/**
 * Builds long shapes (curbs, walls, hedges) by sweeping a cross-section along a line:
 * at each point along it, the cross-section's corners in order; neighbouring points'
 * corners are joined into flat faces. A point can be left out (null) to break the shape there.
 */
export class Sweep {
  private readonly positions: number[] = [];

  /**
   * @param sections each point's cross-section corners as [x, y, z] (all the same count), or null for a gap
   * @param capEnds close each piece's ends (for walls standing free)
   */
  add(sections: readonly (readonly (readonly number[])[] | null)[], capEnds = false): void {
    let pieceStart = -1;
    for (let i = 0; i < sections.length; i++) {
      const a = sections[i], b = sections[i + 1];
      if (a && pieceStart < 0) pieceStart = i;
      if (a && b) {
        for (let k = 0; k + 1 < a.length; k++) this.quad(a[k], a[k + 1], b[k + 1], b[k]);
      }
      if (a && !b) {
        if (capEnds && i > pieceStart) {
          this.cap(sections[pieceStart]!, true);
          this.cap(a, false);
        }
        pieceStart = -1;
      }
    }
  }

  get empty(): boolean {
    return this.positions.length === 0;
  }

  build(material: THREE.Material, name: string): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    return mesh;
  }

  private quad(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): void {
    this.positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  }

  /** Closes an end of a piece with its cross-section, as a fan. */
  private cap(section: readonly (readonly number[])[], start: boolean): void {
    for (let k = 1; k + 1 < section.length; k++) {
      if (start) this.positions.push(...section[0], ...section[k + 1], ...section[k]);
      else this.positions.push(...section[0], ...section[k], ...section[k + 1]);
    }
  }
}
