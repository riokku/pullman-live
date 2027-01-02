import * as THREE from 'three';

/** Crimson and gray flags clipped to the windows of a car full of fans (see `spirit.ts`), flapping harder the faster it goes. */

const LONG = 0.85, TALL = 0.52, PARTS = 8;
/** The back windows' tops, from the car's middle (m). */
const AT = { x: 0.82, y: 1.42, z: -0.45 } as const;
const POLE = 0.85;

export class CarFlags {
  readonly group = new THREE.Group();
  private readonly cloths: THREE.PlaneGeometry[] = [];
  private blown = 0;

  constructor() {
    this.group.name = 'car-flags';
    this.group.matrixAutoUpdate = false;
    const pole = new THREE.CylinderGeometry(0.014, 0.014, POLE, 6), white = new THREE.MeshLambertMaterial({ color: '#f1ece0' });
    for (const side of [-1, 1]) {
      const stick = new THREE.Mesh(pole, white);
      stick.position.set(side * AT.x, AT.y + POLE / 2, AT.z);
      // Streaming back from the pole: crimson over gray.
      const cloth = new THREE.PlaneGeometry(LONG, TALL, PARTS, 4).toNonIndexed() as THREE.PlaneGeometry, at = cloth.getAttribute('position'), colours = new Float32Array(at.count * 3), c = new THREE.Color();
      for (let i = 0; i < at.count; i++) c.set(Math.floor(i / 3 / 2 / PARTS) < 3 ? '#a3202f' : '#d5d3cc').toArray(colours, i * 3);
      cloth.setAttribute('color', new THREE.BufferAttribute(colours, 3));
      cloth.userData.flat = Float32Array.from(at.array);
      this.cloths.push(cloth);
      const flag = new THREE.Mesh(cloth, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      flag.position.set(side * AT.x, AT.y + POLE - TALL / 2 - 0.02, AT.z);
      // (A little outwards, so they're seen from behind.)
      flag.rotation.y = Math.PI / 2 - side * 0.65;
      flag.castShadow = stick.castShadow = true;
      this.group.add(stick, flag);
    }
  }

  /** Call each frame: it rides on `car`, going this fast (m/s). */
  update(dt: number, car: THREE.Object3D, speed: number): void {
    car.updateMatrixWorld();
    this.group.matrix.copy(car.matrixWorld);
    this.group.matrixWorldNeedsUpdate = true;
    const fast = Math.min(1, Math.abs(speed) / 14);
    this.blown += dt * (4 + fast * 18);
    this.cloths.forEach((cloth, n) => {
      const flat = cloth.userData.flat as Float32Array, at = cloth.getAttribute('position');
      for (let i = 0; i < at.count; i++) {
        // `out` is 0 at the pole and 1 at the free end, which droops when it's still.
        const out = (flat[i * 3] + LONG / 2) / LONG;
        at.setXYZ(i, out * LONG * (0.55 + 0.45 * fast), flat[i * 3 + 1] - out * out * 0.28 * (1 - fast), Math.sin(this.blown + n * 1.7 - out * 6) * 0.11 * out);
      }
      at.needsUpdate = true;
      cloth.computeVertexNormals();
    });
  }
}
