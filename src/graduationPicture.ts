import * as THREE from 'three';
import { Crowd } from './crowd';
import { litAfterDark } from './fourthPicture';
import { CRIMSON, GRAY, painter, Parts, box, tube } from './gameDayKit';
import { atTheCougar, capInAir, families, type Gown, graduationOn, graduationPreview, onLawn, SLEEVES, STEPS, throwers } from './graduation';

const BLACK = SLEEVES.bachelor, GOLD = '#e0b23c', DEEP = '#232126';
const BALLOONS = [CRIMSON[0], '#c3c7ca', CRIMSON[2], '#f4efe2'];

/** Graduation day: by itself on the day, or whenever its button's pressed. */
export class Graduation {
  /** To hide it all for a while (a fight). What shows and hides with the day itself is inside. */
  readonly group = new THREE.Group();
  onChange: (() => void) | null = null;
  /** Called once, when the people are first set up, with what a car can't drive through. */
  onBuilt: ((solid: { x: number; z: number; r: number }[], on: () => boolean) => void) | null = null;
  private readonly scene = new THREE.Group();
  private asked = graduationPreview(location.search);
  private today = false;
  private crowds: Crowd[] = [];
  private caps: THREE.InstancedMesh | null = null;
  private heads: THREE.Vector3[] = [];
  private peopleIn = false;
  private checkedAt = -Infinity;
  private clock = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3(1, 1, 1);

  /** `clear` says whether nothing stands within `r` of a place. */
  constructor(private readonly groundAt: (x: number, z: number) => number, private readonly clear: (x: number, z: number, r: number) => boolean, private readonly phone: boolean) {
    this.group.name = 'graduation';
    this.scene.visible = false;
    this.group.add(this.scene);
  }

  get on(): boolean { return this.asked ?? this.today; }
  toggle(): void { this.asked = !this.on; this.show(); }

  /** The townspeople have loaded. */
  peopleReady(): void { this.peopleIn = true; this.show(); }

  /** Call each frame with the map's time. `view` is where people are looking. */
  update(date: Date, dt: number, view: { x: number; z: number }): void {
    if (this.on && this.group.visible && this.caps) {
      this.clock += dt;
      for (const crowd of this.crowds) crowd.update(dt, view.x, view.z);
      if (Math.hypot(view.x - STEPS.x, view.z - STEPS.z) < 250) this.throwCaps(this.caps);
    }
    const now = performance.now();
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    const was = this.on;
    this.today = graduationOn(date);
    if (this.on !== was) this.show();
  }

  private show(): void {
    if (this.on && this.peopleIn && !this.caps) this.setUp();
    this.scene.visible = this.on;
    this.onChange?.();
  }

  private setUp(): void {
    const friends = throwers(this.phone), things = { phone: phoneShape(), flowers: flowersShape(), balloons: balloonsShape() };
    const gowns = Object.fromEntries((Object.keys(SLEEVES) as Gown[]).map((gown) => [gown, gownShape(gown)]));
    const rest = [...families(this.clear, this.phone), ...atTheCougar(this.clear, this.phone)];
    const throwing = new Crowd(friends, this.groundAt, {}, 508, gowns), others = new Crowd(rest, this.groundAt, things, 2027, gowns);
    this.crowds = [throwing, others];
    this.heads = friends.map(({ x, z }, i) => new THREE.Vector3(x, this.groundAt(x, z) + throwing.heightOf(i), z));
    this.caps = new THREE.InstancedMesh(capShape(new Parts(), -1.65, 1.65).done(), painter(), friends.length);
    this.caps.frustumCulled = false;
    this.caps.raycast = () => {};
    this.throwCaps(this.caps);
    const arch = new THREE.Mesh(archOfBalloons(), painter()), at = onLawn(0.4, 3.2);
    arch.position.set(at.x, this.groundAt(at.x, at.z), at.z);
    arch.rotation.y = Math.atan2(STEPS.out.x, STEPS.out.z);
    arch.castShadow = arch.receiveShadow = true;
    arch.raycast = () => {};
    for (const material of new Set([...throwing.cloth, ...others.cloth, this.caps.material as THREE.Material, arch.material])) litAfterDark(material);
    this.scene.add(throwing.group, others.group, this.caps, arch);
    this.onBuilt?.([...friends, ...rest.filter((v) => v.act !== 'stroll')].map(({ x, z }) => ({ x, z, r: 0.35 })).concat([-2.1, 2.1].map((side) => ({ ...onLawn(0.4 + side, 3.2), r: 0.4 }))), () => this.on);
  }

  private throwCaps(caps: THREE.InstancedMesh): void {
    this.heads.forEach((head, i) => {
      const air = capInAir(this.clock, i);
      this.p.copy(head);
      if (air) { this.p.y += air.up; this.p.x += air.aside; }
      this.q.setFromEuler(air ? this.e.set(air.spin, air.spin * 0.7, 0.3 * Math.sin(air.spin)) : this.e.set(0, 0.36, 0));
      caps.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    });
    caps.instanceMatrix.needsUpdate = true;
  }
}

/** A mortarboard with its tassel, on the head of someone 1 m tall. `down` moves it, then `big` is how tall they really are: for one that's off on its own. */
function capShape(p: Parts, down = 0, big = 1, colour: string = BLACK): Parts {
  const put = (g: THREE.BufferGeometry) => g.scale(big, big, big).translate(0, down, 0);
  p.own(put(tube(0.088, 0.1, 0.075, 10, 0, 0.955, 0)), colour).own(put(box(0.27, 0.014, 0.27, 0, 0, 0).rotateY(Math.PI / 4).translate(0, 1, 0)), DEEP);
  return p.own(put(tube(0.014, 0.014, 0.014, 6, 0, 1.012, 0)), GOLD).own(put(box(0.1, 0.006, 0.008, 0.05, 1.01, 0.02)), GOLD).own(put(tube(0.006, 0.014, 0.1, 5, 0.11, 0.955, 0.03)), GOLD);
}

/** A gown, and the cap that goes with it, for someone 1 m tall facing +z: long and full, with WSU's crimson and gray yoke over the shoulders. */
function gownShape(gown: Gown): THREE.BufferGeometry {
  const colour = SLEEVES[gown], p = new Parts(), round = (top: number, bottom: number, high: number, low: number) => new THREE.CylinderGeometry(top, bottom, high - low, 12, 1, true).scale(1, 1, 0.78).translate(0, (high + low) / 2, 0);
  p.own(round(0.1, 0.165, 0.81, 0.7), colour).own(round(0.165, 0.18, 0.7, 0.45), colour).own(round(0.18, 0.235, 0.45, 0.1), colour);
  // Folds down the front, and the zip.
  for (const x of [-0.11, 0, 0.11]) p.own(box(0.008, 0.52, 0.012, 0, 0, 0).rotateX(-0.085).translate(x, 0.37, 0.15 - Math.abs(x) * 0.25), DEEP);
  // The yoke: gray outside, crimson within, coming to a point on the chest.
  if (gown !== 'doctor') p.own(round(0.108, 0.172, 0.818, 0.735), GRAY[1]).own(round(0.1, 0.145, 0.83, 0.765), CRIMSON[0]);
  for (const side of [-1, 1]) {
    p.own(box(0.055, 0.24, 0.014, 0, 0, 0).rotateZ(side * -0.42).rotateX(-0.1).translate(side * 0.055, 0.66, 0.136), gown === 'doctor' ? BLACK : GRAY[1]);
    p.own(box(0.03, 0.22, 0.016, 0, 0, 0).rotateZ(side * -0.42).rotateX(-0.1).translate(side * 0.048, 0.68, 0.139), gown === 'doctor' ? GOLD : CRIMSON[0]);
  }
  if (gown === 'capless') return p.done();
  // A doctor's is a soft velvet tam.
  if (gown === 'doctor') return p.own(tube(0.088, 0.1, 0.05, 10, 0, 0.945, 0), BLACK).own(new THREE.CylinderGeometry(0.13, 0.115, 0.05, 8).translate(0, 0.99, 0), BLACK).own(box(0.1, 0.006, 0.01, 0.06, 1.018, 0.02), GOLD).own(tube(0.006, 0.014, 0.1, 5, 0.13, 0.965, 0.03), GOLD).done();
  return capShape(p).done();
}

export const phoneShape = () => new Parts().own(box(0.08, 0.15, 0.012, 0, 0.04, 0.02), '#22252b').own(box(0.068, 0.13, 0.002, 0, 0.04, 0.013), '#9cc7e0').done();

/** A bunch of flowers in paper. */
function flowersShape(): THREE.BufferGeometry {
  const p = new Parts().own(new THREE.ConeGeometry(0.12, 0.3, 8, 1, true).rotateX(Math.PI).translate(0, 0.02, 0.04), '#efe2c8');
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.033 * Math.sqrt(i); p.own(new THREE.IcosahedronGeometry(0.036, 0).translate(Math.sin(a) * r, 0.19 - r * 0.25, 0.04 + Math.cos(a) * r), ['#d9476a', '#f2c94c', '#f4efe2', '#c4549b'][i % 4]); }
  for (let i = 0; i < 5; i++) p.own(new THREE.ConeGeometry(0.025, 0.12, 4).translate(Math.sin(i * 1.26) * 0.11, 0.16, 0.04 + Math.cos(i * 1.26) * 0.11), '#4f8a4b');
  return p.done();
}

const balloon = (p: Parts, x: number, y: number, z: number, r: number, colour: string) => p.own(new THREE.SphereGeometry(r, 9, 7).scale(1, 1.18, 1).translate(x, y, z), colour).own(new THREE.ConeGeometry(r * 0.16, r * 0.25, 5).translate(x, y - r * 1.25, z), colour);

/** Four balloons on their strings. */
export function balloonsShape(): THREE.BufferGeometry {
  const p = new Parts();
  for (const [i, [x, y, z]] of [[-0.16, 1.5, 0.05], [0.17, 1.6, 0.02], [0.02, 1.8, -0.1], [0.02, 1.45, 0.2]].entries()) {
    balloon(p, x, y, z, 0.16, BALLOONS[i]);
    const to = new THREE.Vector3(x, y - 0.2, z), long = to.length();
    p.own(new THREE.CylinderGeometry(0.004, 0.004, long, 3).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().normalize())).translate(to.x / 2, to.y / 2, to.z / 2), '#f4efe2');
  }
  return p.done();
}

/** An arch of crimson, gray and white balloons over the front walk. */
function archOfBalloons(): THREE.BufferGeometry {
  const p = new Parts(), many = 25;
  for (let i = 0; i <= many; i++) {
    const a = (i / many) * Math.PI, x = -Math.cos(a) * 2.1, y = 0.25 + Math.sin(a) ** 0.8 * 2.7;
    for (let k = 0; k < 3; k++) { const turn = i * 1.1 + k * 2.1; p.own(new THREE.SphereGeometry(0.17 + 0.03 * ((i + k) % 3), 8, 6).translate(x + Math.sin(turn) * 0.16, y + Math.cos(turn) * 0.12, Math.cos(turn * 1.3) * 0.17), BALLOONS[(i + k * 2) % 4]); }
  }
  return p.done();
}
