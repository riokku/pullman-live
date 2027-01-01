import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Ground } from './effects';
import { RUNAWAYS, type Runaway, type RunawayKind } from './fight';
import { painted, wagonShape, wagonWheel } from './props';

/** One that turns as it goes: where it is on the body, and how big round. */
interface Turning { mesh: THREE.Mesh; r: number; way: number }

/** Whatever comes right through, drawn (its rules are in runaway.ts). It goes along with the ground, wheels turning, rocking about. */
export class RunawayPicture {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly turning: Turning[] = [];
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();

  constructor(private readonly kind: RunawayKind, private readonly ground: Ground, random: () => number) {
    this.group.name = 'fight-runaway';
    this.group.add(this.body);
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true }), add = (shape: THREE.BufferGeometry) => { const mesh = new THREE.Mesh(shape, paint); this.body.add(mesh); return mesh; };
    const wheel = (shape: THREE.BufferGeometry, x: number, y: number, z: number, r: number, way = 1) => { const mesh = add(shape); mesh.position.set(x, y, z); this.turning.push({ mesh, r, way }); };
    if (kind === 'wagon') {
      add(loadedWagon(random));
      const round = wagonWheel();
      for (const z of [-1.2, 1.2]) for (const x of [-0.88, 0.88]) wheel(round, x, 0.455, z, 0.455);
    } else {
      add(combineShape());
      const big = tyre(0.78, 0.5), small = tyre(0.42, 0.32);
      for (const x of [-1.2, 1.2]) { wheel(big, x, 0.78, 0.35, 0.78); wheel(small, x * 0.85, 0.42, -1.95, 0.42); }
      wheel(reelShape(), 0, 0.86, 2.15, 0.7);
    }
    this.group.traverse((o) => { o.raycast = () => {}; o.castShadow = o.receiveShadow = true; });
    this.group.visible = false;
  }

  update(r: Runaway | null, time: number): void {
    this.group.visible = r?.state === 'crossing';
    if (!r || !this.group.visible) return;
    const g = this.ground, s = Math.sin(r.heading), c = Math.cos(r.heading), d = RUNAWAYS[this.kind].long * 0.7, e = RUNAWAYS[this.kind].wide * 0.7;
    // Lying with the slope.
    const ahead = this.a.set(s * 2 * d, g(r.x + s * d, r.z + c * d) - g(r.x - s * d, r.z - c * d), c * 2 * d).normalize(), side = this.b.set(c * 2 * e, g(r.x + c * e, r.z - s * e) - g(r.x - c * e, r.z + s * e), -s * 2 * e).normalize();
    const up = this.c.crossVectors(ahead, side).normalize();
    side.crossVectors(up, ahead);
    this.group.quaternion.setFromRotationMatrix(this.m.makeBasis(side, up, ahead));
    this.group.position.set(r.x, (g(r.x + s * d, r.z + c * d) + g(r.x - s * d, r.z - c * d)) / 2, r.z);
    const wild = this.kind === 'wagon' ? 1 : 0.35;
    this.body.rotation.set(0.03 * wild * Math.sin(time * 21), 0.03 * wild * Math.sin(time * 9), 0.045 * wild * Math.sin(time * 15));
    this.body.position.y = 0.05 * wild * Math.abs(Math.sin(time * 18));
    for (const { mesh, r: round, way } of this.turning) mesh.rotation.x = (way * r.gone) / round;
  }

  dispose(): void { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}

/** Merges painted parts, all without the picture corners some shapes come with. */
function together(parts: THREE.BufferGeometry[]): THREE.BufferGeometry { for (const p of parts) p.deleteAttribute('uv'); return mergeGeometries(parts); }
const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string, round = 0.06, tilt = 0) => painted(new RoundedBoxGeometry(w, h, d, 2, Math.min(round, Math.min(w, h, d) * 0.45)).rotateX(tilt).translate(x, y, z), colour);

/** The hay wagon, piled up with bales that lean every way. */
function loadedWagon(random: () => number): THREE.BufferGeometry {
  const parts = [wagonShape(random, false)], straws = ['#eebc4c', '#f6cd68', '#dda63c'];
  for (const [row, along] of [[0, 3], [1, 2]]) for (let i = 0; i < along; i++) for (const x of [-0.46, 0.46]) {
    const z = (i - (along - 1) / 2) * 1.2, turn = (random() - 0.5) * 0.3, y = 1.33 + row * 0.62;
    const place = (g: THREE.BufferGeometry, colour: string) => parts.push(painted(g.rotateY(turn).rotateZ((random() - 0.5) * 0.02).translate(x, y, z), colour));
    place(new RoundedBoxGeometry(0.88, 0.62, 1.14, 2, 0.09), straws[(i + row + (x > 0 ? 1 : 0)) % 3]);
    for (const k of [-0.3, 0.3]) place(new THREE.BoxGeometry(0.9, 0.64, 0.05).translate(0, 0, k), '#c8412f');
  }
  for (let i = 0; i < 60; i++) parts.push(painted(new THREE.BoxGeometry(0.02, 0.02, 0.3).rotateY(random() * 7).rotateX(random() - 0.5).translate((random() - 0.5) * 2, 1.05 + random() * 1.3, (random() - 0.5) * 3.6), straws[i % 3]));
  return together(parts);
}

/** A plump storybook combine, in no maker's colours: a round-cornered body with a tank of grain, a glassy cab like a face, and a wide header in front. */
function combineShape(): THREE.BufferGeometry {
  const teal = '#2f9aa0', deep = '#23767f', cream = '#fff0cf', red = '#d6452f', parts = [
    box(2, 1.35, 3.1, 0, 1.55, -0.85, teal, 0.24), box(2.06, 0.22, 3.14, 0, 1.3, -0.85, cream, 0.08), box(1.5, 0.5, 1, 0, 1.1, -2.35, deep, 0.16),
    // The tank, heaped with wheat.
    box(1.8, 0.4, 1.7, 0, 2.38, -1.15, deep, 0.1), painted(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.8, 0.42, 0.74).translate(0, 2.55, -1.15), '#f2c14a'),
    // The cab.
    box(1.36, 1.05, 1, 0, 2.35, 0.45, cream, 0.16), box(1.16, 0.66, 0.12, 0, 2.42, 0.94, '#6fb7cf', 0.05), box(0.12, 0.6, 0.66, 0.66, 2.42, 0.42, '#6fb7cf', 0.05), box(0.12, 0.6, 0.66, -0.66, 2.42, 0.42, '#6fb7cf', 0.05), box(1.6, 0.16, 1.24, 0, 2.94, 0.48, red, 0.07),
    // A pipe for the grain, along its side, and a chimney.
    painted(new THREE.CylinderGeometry(0.13, 0.13, 2.6, 12).rotateX(Math.PI / 2).translate(1.16, 2.3, -1.3), red), painted(new THREE.CylinderGeometry(0.08, 0.1, 0.8, 10).translate(-0.7, 2.9, -2), '#5a4a50'),
    // Lamps, like eyes, and a grille for a grin.
    ...[-0.62, 0.62].flatMap((x) => [painted(new THREE.SphereGeometry(0.19, 14, 10).translate(x, 1.72, 0.72), cream), painted(new THREE.SphereGeometry(0.1, 10, 8).translate(x * 0.97, 1.72, 0.87), '#ffd257')]),
    box(0.9, 0.2, 0.1, 0, 1.4, 0.74, '#33404a', 0.05), ...[-0.3, -0.1, 0.1, 0.3].map((x) => box(0.05, 0.2, 0.13, x, 1.4, 0.75, cream, 0.02)),
    // The throat, and the header: a trough with sides, a floor and points along its front.
    box(1, 0.5, 1.2, 0, 0.86, 1.05, deep, 0.1, 0.35), box(4.8, 0.85, 0.16, 0, 0.62, 1.55, red, 0.06), box(4.8, 0.12, 0.95, 0, 0.2, 1.98, red, 0.05),
    ...[-2.36, 2.36].map((x) => box(0.12, 0.8, 1.35, x, 0.55, 2.1, red, 0.05)),
  ];
  for (let i = 0; i < 13; i++) parts.push(painted(new THREE.ConeGeometry(0.07, 0.36, 6).rotateX(Math.PI / 2).translate(-2.2 + i * 0.367, 0.2, 2.6), cream));
  return together(parts);
}

/** The reel that sweeps the wheat in: bars round a middle, arms at each end. It turns about x. */
function reelShape(): THREE.BufferGeometry {
  const parts = [painted(new THREE.CylinderGeometry(0.07, 0.07, 4.5, 10).rotateZ(Math.PI / 2), '#5a4a50')];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push(painted(new THREE.BoxGeometry(4.5, 0.09, 0.06).translate(0, 0.56, 0).rotateX(a), i % 2 ? '#ffd257' : '#fff0cf'));
    for (const x of [-2.2, -0.75, 0.75, 2.2]) parts.push(painted(new THREE.BoxGeometry(0.06, 0.56, 0.05).translate(x, 0.28, 0).rotateX(a), '#d6452f'));
  }
  return together(parts);
}

function tyre(r: number, wide: number): THREE.BufferGeometry {
  const parts = [painted(new THREE.TorusGeometry(r - wide * 0.36, wide * 0.36, 10, 26).scale(1, 1, 1.35).rotateY(Math.PI / 2), '#4a4046'), painted(new THREE.CylinderGeometry(r * 0.56, r * 0.56, wide * 0.7, 16).rotateZ(Math.PI / 2), '#ffc23a'), painted(new THREE.CylinderGeometry(r * 0.18, r * 0.18, wide * 0.95, 10).rotateZ(Math.PI / 2), '#d6452f')];
  for (let i = 0; i < 14; i++) parts.push(painted(new THREE.BoxGeometry(wide * 0.9, 0.09, 0.12).translate(0, r - 0.03, 0).rotateX((i / 14) * Math.PI * 2), '#5b5056'));
  return together(parts);
}
