import * as THREE from 'three';
import { box, painter, Parts, tube } from '../gameDayKit';
import { CAR_WASH, washSpot } from './grime';
import type { PuffStart } from './puffs';

const BLUE = '#2b6cb0', RED = '#c8402f', CREAM = '#fbf3df';
/** The brushes turn while a car's this close (m), this fast (radians a second), and it's all drawn this far off. */
const NEAR = 16, TURNS = 7, FAR = 450;
const SIGN_Y = CAR_WASH.tall + 0.42;
/** Suds a second from the brushes. */
const SUDS = 42;
/** Where the brushes stand: along the wash, and to the side. */
const BRUSHES = [-2.6, 0.2, 3].flatMap((along) => [-1, 1].map((side) => ({ along, side: side * 1.62 })));

/** What goes in the store's empty car-wash building: turning brushes, arches with nozzles, suds on the floor, and a sign over the way in. */
export class CarWash {
  readonly group = new THREE.Group();
  /** Its concrete, wet through: nothing grows here. */
  readonly floor = new THREE.Mesh(new THREE.PlaneGeometry(CAR_WASH.halfWide * 2, CAR_WASH.halfLong * 2 + 3).rotateX(-Math.PI / 2).translate(0, 0.05, 0), new THREE.MeshLambertMaterial({ color: '#8b8a86' }));
  private readonly brushes: THREE.InstancedMesh;
  private turned = 0;
  private due = 0;
  private readonly matrix = new THREE.Matrix4();

  constructor(private readonly groundAt: (x: number, z: number) => number, shadows: boolean) {
    this.group.name = 'car-wash';
    const y = Math.min(...[-1, 1].flatMap((a) => [-1, 1].map((s) => { const p = washSpot(a * CAR_WASH.halfLong, s * CAR_WASH.halfWide); return groundAt(p.x, p.z); })));
    this.group.position.set(CAR_WASH.x, y, CAR_WASH.z);
    this.group.rotation.y = CAR_WASH.heading;
    const fixed = new THREE.InstancedMesh(fittings(), painter(), 1);
    fixed.setMatrixAt(0, this.matrix.identity());
    fixed.setColorAt(0, new THREE.Color('#ffffff'));
    this.brushes = new THREE.InstancedMesh(brush(), painter(), BRUSHES.length);
    BRUSHES.forEach((_, i) => this.brushes.setColorAt(i, new THREE.Color('#ffffff')));
    for (const mesh of [fixed, this.brushes]) { mesh.castShadow = mesh.receiveShadow = shadows; mesh.frustumCulled = true; }
    this.brushes.name = 'car-wash-brushes';
    this.group.add(fixed, this.brushes, sign(), this.floor);
    this.floor.receiveShadow = shadows;
    this.group.traverse((o) => { o.raycast = () => {}; });
    this.turn();
    this.brushes.computeBoundingSphere();
    this.group.updateMatrixWorld(true);
  }

  /** Each frame: it's only drawn when it's near enough to see. */
  look(camera: THREE.Vector3): void { this.group.visible = camera.distanceTo(this.group.position) < FAR; }

  /** Each frame of a drive: `car` is where somebody's driving; `suds` takes the foam flying off a car that's being washed. */
  update(dt: number, car: { x: number; z: number }, suds: ((puff: PuffStart) => void) | null): void {
    if (Math.hypot(car.x - CAR_WASH.x, car.z - CAR_WASH.z) < NEAR) { this.turned += dt * TURNS; this.turn(); }
    if (!suds) return;
    this.due = Math.min(6, this.due + dt * SUDS);
    for (; this.due >= 1; this.due--) {
      const way = Math.random() * Math.PI * 2, x = car.x + Math.sin(way) * 1.3, z = car.z + Math.cos(way) * 1.3;
      suds({
        x, y: this.groundAt(x, z) + 0.3 + Math.random() * 1.5, z, vx: Math.sin(way) * 1.1, vy: 0.5 + Math.random(), vz: Math.cos(way) * 1.1,
        size: 0.3 + Math.random() * 0.45, life: 0.8 + Math.random() * 0.5, colour: Math.random() < 0.65 ? '#ffffff' : Math.random() < 0.5 ? '#d8ecfa' : '#f8d9e6',
      });
    }
  }

  private turn(): void {
    BRUSHES.forEach(({ along, side }, i) => this.brushes.setMatrixAt(i, this.matrix.makeRotationY(this.turned * Math.sign(side)).setPosition(side, 0, along)));
    this.brushes.instanceMatrix.needsUpdate = true;
  }
}

/** A tall roller of soft bristles in rings of blue, red and cream, on its pole. */
function brush(): THREE.BufferGeometry {
  const p = new Parts().own(tube(0.06, 0.06, 2.9, 6, 0, 1.45, 0), '#8d9296');
  for (let i = 0; i < 6; i++) {
    const colour = [BLUE, CREAM, RED][i % 3];
    // (Square rings, each turned on from the last, so you can see it going round.)
    for (const more of [0, Math.PI / 4]) p.own(new THREE.BoxGeometry(0.62, 0.34, 0.62).rotateY(i * 0.35 + more).translate(0, 0.35 + i * 0.38, 0), colour);
  }
  return p.done();
}

function fittings(): THREE.BufferGeometry {
  const p = new Parts().own(box(3.6, 0.9, 0.12, 0, SIGN_Y, CAR_WASH.halfLong), BLUE);
  for (const along of [-1.3, 1.6]) {
    for (const side of [-1, 1]) p.own(box(0.08, 2.5, 0.08, side * 1.92, 1.25, along), BLUE);
    p.own(box(3.9, 0.08, 0.08, 0, 2.5, along), BLUE);
    for (let i = -3; i <= 3; i++) p.own(tube(0.02, 0.05, 0.12, 6, i * 0.45, 2.4, along), '#d9dde0');
  }
  // Strips of cloth hanging over the way out, and suds along the floor.
  for (let i = -6; i <= 6; i++) p.own(box(0.2, 0.95, 0.03, i * 0.27, 2.25, -CAR_WASH.halfLong + 0.35), i % 2 ? RED : BLUE);
  for (let i = 0; i < 16; i++) p.own(new THREE.SphereGeometry(0.13 + (i % 4) * 0.05, 7, 4).scale(1.5, 0.5, 1).translate((i % 2 ? 1 : -1) * (1.3 + (i % 3) * 0.2), 0.08, -3.7 + i * 0.5), i % 3 ? '#ffffff' : '#dcecf8');
  // A board with a red button by the way in.
  return p.own(box(0.1, 1.3, 0.1, 2.75, 0.65, 4.6), '#8d9296').own(box(0.5, 0.6, 0.14, 2.75, 1.45, 4.6), BLUE).own(box(0.4, 0.2, 0.02, 2.75, 1.58, 4.68), CREAM).own(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateX(Math.PI / 2).translate(2.75, 1.33, 4.69), RED).done();
}

/** CAR WASH on a board over the way in. */
function sign(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = BLUE; pen.fillRect(0, 0, 512, 128);
  pen.strokeStyle = CREAM; pen.lineWidth = 7; pen.strokeRect(9, 9, 494, 110);
  pen.fillStyle = CREAM; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '900 74px Georgia, serif';
  pen.fillText('CAR WASH', 256, 68, 440);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshLambertMaterial({ map }));
  board.position.set(0, SIGN_Y, CAR_WASH.halfLong + 0.07);
  return board;
}
