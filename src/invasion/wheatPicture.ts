import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ground } from './effects';
import { WHEAT, type Wheat, wheatHalf } from './fight';
import { clamp, mix, smooth } from './poses';
import { glowPicture, Sparks, StreetLight, twinklePicture } from './sparks';

const { sin, cos, PI } = Math;
const STALKS = 560, STALKS_ON_PHONES = 240;
const GOLD = new THREE.Color('#ffd877'), AMBER = new THREE.Color('#ff9c1a'), PALE = new THREE.Color('#fff3b8'), HONEY = new THREE.Color('#ffc23a');

/** One stalk: how far along the strip, how far to its side (-1 to 1), how tall, which way it's turned and leans, and where that puts it. */
interface Stalk { along: number; aside: number; tall: number; turn: number; lean: number; at: THREE.Vector3 }

/** The Farmer's amber waves: ripe wheat bursting up through the street, bowing as the front goes by, then blowing away in gold. */
export class WheatPicture {
  readonly group = new THREE.Group();
  private readonly stalks: Stalk[];
  private readonly stems: THREE.InstancedMesh;
  private readonly ears: THREE.InstancedMesh;
  private readonly light: StreetLight;
  private readonly flecks: Sparks;
  private readonly twinkles: Sparks;
  private planted: Wheat | null = null;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly twist = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly tip = new THREE.Vector3();
  private readonly size = new THREE.Vector3();

  constructor(private readonly ground: Ground, phone: boolean, private readonly random: () => number) {
    const many = phone ? STALKS_ON_PHONES : STALKS, between = (a: number, b: number) => mix(a, b, random()), blend = (a: string, b: string) => new THREE.Color(a).lerp(new THREE.Color(b), random());
    // (More towards the far end, where it's wider.)
    this.stalks = Array.from({ length: many }, () => ({ along: mix(WHEAT.from, WHEAT.reach, random() ** 0.75), aside: between(-1, 1), tall: between(0.75, 1.6), turn: random() * 2 * PI, lean: between(-0.2, 0.2), at: new THREE.Vector3() }));
    this.stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.022, 1, 5).translate(0, 0.5, 0), new THREE.MeshPhongMaterial({ emissive: '#4a3008', shininess: 20 }), many);
    this.ears = new THREE.InstancedMesh(earShape(), new THREE.MeshPhongMaterial({ emissive: '#5a3808', shininess: 30 }), many);
    for (let i = 0; i < many; i++) { this.stems.setColorAt(i, blend('#b98a2c', '#e8c65a')); this.ears.setColorAt(i, blend('#d98a1c', '#ffdc6a')); }
    for (const mesh of [this.stems, this.ears]) { mesh.frustumCulled = mesh.visible = false; mesh.raycast = () => {}; }
    const glow = glowPicture();
    this.light = new StreetLight(glow, '#ffc23a', ground);
    this.flecks = new Sparks(glow, phone ? 120 : 260, random);
    this.twinkles = new Sparks(twinklePicture(), phone ? 100 : 220, random);
    this.group.add(this.stems, this.ears, this.light.mesh, this.flecks.mesh, this.twinkles.mesh);
  }

  update(dt: number, w: Wheat | null): void {
    this.stems.visible = this.ears.visible = !!w;
    if (w) {
      if (w !== this.planted) this.plant(w);
      this.grow(dt, w);
      const running = w.front < WHEAT.reach;
      this.light.show(w.x + sin(w.heading) * w.front, w.z + cos(w.heading) * w.front, wheatHalf(w.front) + 0.8, 0, running ? 0.8 * smooth(0, 0.08, w.t) : 0);
    } else { this.planted = null; this.light.hide(); }
    this.flecks.update(dt);
    this.twinkles.update(dt);
  }

  private plant(w: Wheat): void {
    this.planted = w;
    const ax = sin(w.heading), az = cos(w.heading);
    for (const s of this.stalks) {
      const aside = s.aside * wheatHalf(s.along), x = w.x + ax * s.along + az * aside, z = w.z + az * s.along - ax * aside;
      s.at.set(x, this.ground(x, z), z);
    }
  }

  private grow(dt: number, w: Wheat): void {
    const { m, q, tip, size, random } = this;
    for (const [i, s] of this.stalks.entries()) {
      // How far behind the front it is; up it shoots, too tall at first, bowed over by the wave.
      const behind = w.front < WHEAT.reach ? w.front - s.along : WHEAT.from + w.t * WHEAT.speed - s.along, grown = clamp(behind / 1.7), over = 1 + 0.55 * sin(grown * PI);
      const goes = 1.45 + s.along * 0.03, left = 1 - smooth(goes, goes + 0.45, w.t), tall = s.tall * (1 - (1 - grown) ** 3) * over * left + 1e-4;
      const bow = 0.2 * sin(w.t * 5 - s.along * 1.1) + (behind > 0 ? 0.5 * Math.max(0, 1 - behind / 2.4) : 0), ear = grown * left + 1e-4;
      q.setFromAxisAngle(this.axis.set(cos(w.heading) + s.lean, 0, -sin(w.heading) + s.lean).normalize(), bow + s.lean).multiply(this.twist.setFromAxisAngle(this.up, s.turn));
      this.stems.setMatrixAt(i, m.compose(s.at, q, size.set(1, tall, 1)));
      tip.set(0, tall * 0.97, 0).applyQuaternion(q).add(s.at);
      this.ears.setMatrixAt(i, m.compose(tip, q, size.setScalar(ear)));
      if (dt <= 0) continue;
      if (behind > 0 && behind < 0.4 && random() < dt * 25) this.flecks.add({ x: s.at.x, y: s.at.y + 0.5, z: s.at.z, vx: random() * 2 - 1, vy: 2 + 2 * random(), vz: random() * 2 - 1, life: 0.6, size: 0.12 + 0.18 * random(), colour: GOLD, fades: AMBER, fall: 3 });
      if (left < 0.9 && left > 0.05 && random() < dt * 2.2) this.twinkles.add({ x: tip.x, y: tip.y, z: tip.z, vx: random() * 0.8 - 0.4, vy: 1.4, vz: random() * 0.8 - 0.4, life: 0.8, size: 0.24, colour: PALE, fades: HONEY });
    }
    this.stems.instanceMatrix.needsUpdate = this.ears.instanceMatrix.needsUpdate = true;
  }

  clear(): void { this.flecks.clear(); this.twinkles.clear(); this.update(0, null); }
}

/** An ear of wheat: plump grains in pairs up either side, one at the top, and long whiskers. */
function earShape(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) {
    const round = (i % 2) * 0.9, out = 0.045 - i * 0.003;
    parts.push(new THREE.SphereGeometry(0.052, 5, 4).scale(0.78, 1.35, 0.78).rotateZ(-side * 0.35).translate(side * out, 0.03 + i * 0.062, 0).rotateY(round));
  }
  parts.push(new THREE.SphereGeometry(0.045, 5, 4).scale(0.75, 1.5, 0.75).translate(0, 0.42, 0));
  for (let i = 0; i < 5; i++) parts.push(new THREE.ConeGeometry(0.007, 0.3, 3, 1, true).translate(0, 0.15, 0).rotateZ(0.32).rotateY(i * 1.26).translate(0, 0.28 + (i % 2) * 0.08, 0));
  return mergeGeometries(parts);
}
