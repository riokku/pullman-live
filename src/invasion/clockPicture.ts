import * as THREE from 'three';
import { type Clock, CLOCK } from './clock';
import type { Ground } from './effects';
import { type Arena, spotIn } from './places';

const ACROSS = 44;
/** Behind the crest, the crest and its foot in front: how far out from the ring, how high, and how solid. */
const ROWS = [[-2.4, 0.06, 0], [-0.12, CLOCK.high, 0.95], [0.1, CLOCK.high * 0.55, 0.8], [0.16, 0.05, 0.55]] as const;
const CREST = new THREE.Color('#ffe08a'), TRAIL = new THREE.Color('#b01f3a');

/** The rings of sound rolling over the lawn when the clock strikes: a low crimson wave with a gold crest, just high enough to jump. */
export class ClockPicture {
  readonly group = new THREE.Group();
  private readonly waves: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];

  constructor(private readonly arena: Arena, private readonly ground: Ground) {
    this.group.name = 'clock-rings';
    this.waves = Array.from({ length: CLOCK.strokes }, () => {
      const shape = new THREE.BufferGeometry(), points = (ACROSS + 1) * ROWS.length, index: number[] = [];
      shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3));
      shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(points * 4), 4));
      for (let i = 0; i < ACROSS; i++) for (let k = 0; k + 1 < ROWS.length; k++) {
        const a = i * ROWS.length + k, b = a + ROWS.length;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
      shape.setIndex(index);
      const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      mesh.frustumCulled = mesh.visible = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      return mesh;
    });
  }

  update(clock: Clock | null): void {
    // While it ticks, the first ring trembles at the foot of the tower.
    const ticking = clock?.state === 'ticking';
    const rings = ticking ? [clock.near + 1.2 + 0.25 * Math.sin(clock.t * 24)] : clock?.rings.map((ring) => ring.r) ?? [];
    this.waves.forEach((mesh, i) => {
      mesh.visible = i < rings.length;
      if (mesh.visible) this.draw(mesh.geometry, rings[i], clock!.near + this.arena.halfLength, ticking ? 0.35 + 0.65 * (clock!.t % 0.5 < 0.2 ? 1 : 0.3) : 1);
    });
  }

  /** One ring `r` metres out from the tower, which is `off` metres from the middle of the lawn. */
  private draw(shape: THREE.BufferGeometry, r: number, off: number, bright: number): void {
    const { arena } = this, place = shape.getAttribute('position'), colour = shape.getAttribute('color');
    for (let i = 0; i <= ACROSS; i++) {
      const across = (i / ACROSS * 2 - 1) * arena.halfWidth;
      ROWS.forEach(([out, up, solid], k) => {
        const far = r + out, along = off - Math.sqrt(Math.max(0, far * far - across * across)), { x, z } = spotIn(arena, along, across), n = i * ROWS.length + k, c = k === 1 ? CREST : TRAIL;
        const inside = Math.abs(along) < arena.halfLength + 0.4 && far > Math.abs(across);
        place.setXYZ(n, x, this.ground(x, z) + up, z);
        colour.setXYZW(n, c.r, c.g, c.b, inside ? solid * bright : 0);
      });
    }
    place.needsUpdate = colour.needsUpdate = true;
  }

  dispose(): void { for (const mesh of this.waves) { mesh.geometry.dispose(); mesh.material.dispose(); } }
}
