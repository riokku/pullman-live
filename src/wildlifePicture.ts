import * as THREE from 'three';
import { box } from './vehicleKit';
import { Part } from './drive/streetKit';
import { seededRandom } from './random';
import type { Season } from './seasons';
import { paintedFinish } from './storybook';
import { BOUND, type Deer, type DuckWater, deerIn, duckAt, ducklings, type Herd, HerdLife, herdsOut, type Threat } from './wildlife';
import type { WildGround } from './wildGround';

/** Beyond this from the camera (m) they'd be specks, so they aren't drawn. */
const DUCKS_SEEN = 260, DEER_SEEN = 520;

const ball = (w: number, h: number, l: number, x: number, y: number, z: number, detail = 8) => new THREE.SphereGeometry(0.5, detail, Math.max(5, detail - 2)).scale(w, h, l).translate(x, y, z);

/** Parts that keep their own smooth, rounded shading, instead of looking carved. */
class Rounded extends Part {
  private readonly normals: number[] = [];

  override add(geometry: THREE.BufferGeometry, colour: string): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    super.add(flat, colour);
    this.normals.push(...flat.getAttribute('normal').array);
  }

  override finish(tall: number): THREE.BufferGeometry {
    return super.finish(tall).setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
  }
}

/** A limb from `a` to `b`, `r` thick. */
function tube(a: [number, number, number], b: [number, number, number], r: number, sides: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), long = way.length();
  return new THREE.CylinderGeometry(r * 0.85, r, long, sides).translate(0, long / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(...a);
}

/** A mallard sitting on the water at y = 0, facing +z, a little larger than life so it can be seen. */
export function duckShape(kind: 'drake' | 'hen' | 'duckling'): THREE.BufferGeometry {
  const part = new Rounded(), drake = kind === 'drake', body = drake ? '#c9c6bd' : kind === 'hen' ? '#9a754c' : '#e9c65a', head = drake ? '#1f7a4d' : kind === 'hen' ? '#a98459' : '#edcf6c';
  part.add(ball(0.3, 0.24, 0.52, 0, 0.07, 0), body);
  part.add(ball(0.24, 0.2, 0.24, 0, 0.09, 0.17), drake ? '#6e3b25' : body);
  for (const x of [-0.12, 0.12]) part.add(ball(0.1, 0.16, 0.38, x, 0.12, -0.05, 6), drake ? '#a8a195' : kind === 'hen' ? '#7c5b39' : '#d9b04a');
  part.add(new THREE.ConeGeometry(0.08, 0.2, 5).rotateX(-Math.PI / 2 - 0.5).translate(0, 0.14, -0.29), drake ? '#2c2b2b' : body);
  if (drake) part.add(new THREE.CylinderGeometry(0.06, 0.07, 0.03, 8).translate(0, 0.21, 0.21), '#f6f2e6');
  part.add(new THREE.CylinderGeometry(0.055, 0.07, 0.16, 7).translate(0, 0.25, 0.22), head);
  part.add(ball(0.15, 0.15, 0.18, 0, 0.35, 0.25), head);
  part.add(box(0.07, 0.03, 0.13, 0, 0.315, 0.37), drake ? '#e5c33f' : '#d98a35');
  for (const x of [-0.07, 0.07]) part.add(ball(0.02, 0.03, 0.03, x, 0.375, 0.29, 5), '#1d1a18');
  const shape = part.finish(0.45);
  const size = kind === 'duckling' ? 0.55 : 1.35;
  return shape.scale(size, size, size);
}

export type Pose = 'grazing' | 'looking' | 'bounding';
const COAT = '#957a5e', BACK = '#7f664c', BELLY = '#ece3d2', DARK = '#4b3524', HORN = '#d9c49b';

/** A white-tailed deer facing +z, its feet at y = 0 (a doe's back is about 1 m up). */
export function deerShape(kind: Deer, pose: Pose): THREE.BufferGeometry {
  const part = new Rounded(), legs = pose === 'bounding';
  // Deep in the chest, slim behind it, round in the haunch.
  part.add(ball(0.39, 0.49, 1.14, 0, 0.9, 0, 10), COAT);
  part.add(ball(0.37, 0.52, 0.5, 0, 0.9, 0.3, 10), COAT);
  part.add(ball(0.4, 0.5, 0.5, 0, 0.92, -0.32, 10), COAT);
  part.add(ball(0.27, 0.3, 0.66, 0, 0.755, 0.02), BELLY);
  for (const x of [-0.13, 0.13]) for (const end of [1, -1]) part.add(ball(0.15, 0.4, 0.25, 0, 0, 0, 7).rotateX(legs ? -end * 0.95 : 0).translate(x, legs ? 0.76 : 0.74, end * (legs ? 0.46 : 0.36)), COAT);
  // Bounding, the front legs reach forward and the back ones push off behind.
  for (const x of [-0.13, 0.13]) for (const end of [1, -1]) {
    const hip: [number, number, number] = [x, 0.8, end * 0.38];
    const knee: [number, number, number] = legs ? [x, 0.62, end * 0.72] : [x, 0.42, end * 0.38 - 0.03];
    const foot: [number, number, number] = legs ? [x, 0.46, end * 1.02] : [x, 0.03, end * 0.38];
    part.add(tube(hip, knee, 0.055, 6), COAT);
    part.add(tube(knee, foot, 0.03, 6), BACK);
    part.add(box(0.07, 0.07, 0.09, foot[0], foot[1] + 0.005, foot[2]), DARK);
  }
  // The tail is up like a flag when it runs.
  part.add(ball(0.16, 0.34, 0.1, 0, legs ? 1.2 : 0.9, legs ? -0.62 : -0.6, 6), legs ? '#fbf6ea' : COAT);
  part.add(ball(0.2, 0.2, 0.06, 0, 0.9, -0.57, 6), '#fbf6ea');
  const grazing = pose === 'grazing', head = new THREE.Vector3(0, grazing ? 0.2 : legs ? 1.24 : 1.36, grazing ? 0.94 : legs ? 0.94 : 0.78);
  part.add(tube([0, 0.96, 0.36], [head.x, head.y, head.z - 0.04], 0.145, 9), COAT);
  part.add(tube([0, 0.9, 0.5], [head.x, head.y - 0.05, head.z + 0.01], 0.075, 6), BELLY);
  // (Nose down when it grazes.)
  const face = new Rounded(), tilt = grazing ? 1.05 : 0.25;
  const put = (g: THREE.BufferGeometry, colour: string) => face.add(g.rotateX(tilt).translate(head.x, head.y, head.z), colour);
  put(ball(0.18, 0.19, 0.24, 0, 0, 0), COAT);
  put(ball(0.11, 0.11, 0.24, 0, -0.03, 0.15), COAT);
  put(ball(0.08, 0.06, 0.05, 0, -0.02, 0.27, 6), DARK);
  put(ball(0.09, 0.05, 0.18, 0, -0.085, 0.13, 6), BELLY);
  put(ball(0.1, 0.09, 0.06, 0, -0.02, 0.235, 6), BELLY);
  for (const s of [-1, 1]) {
    put(ball(0.03, 0.045, 0.045, s * 0.085, 0.03, 0.06, 6), '#1d1612');
    put(ball(0.07, 0.2, 0.05, 0, 0, 0, 6).rotateZ(-s * 1).translate(s * 0.15, 0.1, -0.05), COAT);
    if (kind !== 'buck') continue;
    const tip = (a: [number, number, number], b: [number, number, number], r: number) => put(tube(a, b, r, 5), HORN);
    tip([s * 0.05, 0.08, -0.02], [s * 0.2, 0.3, -0.1], 0.022);
    tip([s * 0.2, 0.3, -0.1], [s * 0.24, 0.48, 0.08], 0.019);
    tip([s * 0.14, 0.2, -0.07], [s * 0.13, 0.36, 0.04], 0.015);
    tip([s * 0.21, 0.34, -0.06], [s * 0.2, 0.5, -0.02], 0.014);
  }
  // White spots along a fawn's back.
  if (kind === 'fawn') for (const s of [-1, 1]) for (let i = 0; i < 7; i++) part.add(ball(0.05, 0.05, 0.06, s * (0.15 + 0.03 * (i % 2)), 1.03 - 0.06 * (i % 2), -0.42 + i * 0.13, 5), '#fbf3df');
  const shape = part.finish(1.5), up = face.finish(1.5);
  const both = mergeTwo(shape, up), size = kind === 'fawn' ? 0.62 : kind === 'buck' ? 1.18 : 1.05;
  return both.scale(size, size, size);
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) out.setAttribute(name, new THREE.Float32BufferAttribute([...a.getAttribute(name).array, ...b.getAttribute(name).array], 3));
  return out;
}

/** In winter a deer's coat is greyer. */
const WINTER_COAT = '#c9c6c4';
const DUCKS = ['drake', 'hen', 'duckling'] as const, KINDS = ['doe', 'buck', 'fawn'] as const, POSES = ['grazing', 'looking', 'bounding'] as const;
/** A bound carries a deer this far (m) and this high. */
const STRIDE = 3.6, HOP = 0.75;

export class Wildlife {
  readonly group = new THREE.Group();
  /** Put away during the invasion game. */
  away = false;
  private season: Season = 'summer';
  private clock = 0;
  private readonly ducks: THREE.InstancedMesh[];
  private readonly deer: THREE.InstancedMesh[];
  private readonly coat: THREE.MeshLambertMaterial;
  private readonly lives: HerdLife[];
  private readonly offs: { x: number; z: number; turn: number; beat: number }[][];

  constructor(private readonly waters: readonly DuckWater[], waterAt: (x: number, z: number) => number, herds: readonly Herd[], wild: WildGround, private readonly groundAt: (x: number, z: number) => number, shadows: boolean) {
    this.group.name = 'wildlife';
    const feathers = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.coat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const m of [feathers, this.coat]) paintedFinish(m);
    const many = (shape: THREE.BufferGeometry, material: THREE.Material, most: number) => {
      const mesh = new THREE.InstancedMesh(shape, material, Math.max(1, most));
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false; // (they move about, and there are few)
      mesh.castShadow = mesh.receiveShadow = shadows;
      mesh.raycast = () => {};
      this.group.add(mesh);
      return mesh;
    };
    this.ducks = DUCKS.map((kind) => many(duckShape(kind), feathers, waters.length * 7));
    const head = herds.reduce((n, h) => n + h.deer, 0);
    this.deer = KINDS.flatMap((kind) => POSES.map((pose) => many(deerShape(kind, pose), this.coat, head)));
    // (A river falls a little along even a short stretch.)
    this.levels = waters.map((w) => [-1, 0, 1].map((u) => waterAt(w.x + w.dx * w.along * u, w.z + w.dz * w.along * u)));
    const rand = seededRandom(91);
    this.lives = herds.map((h) => new HerdLife(h, wild, rand() * Math.PI * 2));
    this.offs = herds.map((h) => Array.from({ length: h.deer }, (_, n) => ({ x: (n % 2 ? 1 : -1) * (1.2 + 2 * rand()) * Math.ceil(n / 2), z: -n * 2.2 + 2 * rand(), turn: (rand() - 0.5) * 2.4, beat: rand() * 20 })));
  }

  private readonly levels: number[][];

  setSeason(season: Season): void {
    this.season = season;
    this.coat.color.set(season === 'winter' ? WINTER_COAT : '#ffffff');
  }

  /** Every frame. `threat` is your car, or you on foot; `hour` is the time in Pullman. */
  update(dt: number, camera: THREE.Vector3, hour: number, threat: Threat | null): void {
    this.group.visible = !this.away;
    if (this.away) return;
    this.clock += dt;
    for (const mesh of [...this.ducks, ...this.deer]) mesh.count = 0;
    this.paddle(camera);
    this.graze(dt, camera, hour, threat);
    for (const mesh of [...this.ducks, ...this.deer]) { mesh.visible = mesh.count > 0; if (mesh.visible) mesh.instanceMatrix.needsUpdate = true; }
  }

  private paddle(camera: THREE.Vector3): void {
    const [drakes, hens, young] = this.ducks;
    this.waters.forEach((water, i) => {
      if (Math.hypot(water.x - camera.x, water.z - camera.z, this.levels[i][1] - camera.y) > DUCKS_SEEN) return;
      // (The ponds freeze in winter; the river keeps running.)
      if (water.pond && this.season === 'winter') return;
      for (let n = 0; n < water.ducks; n++) {
        const at = duckAt(water, n, this.clock), bob = Math.sin(this.clock * 1.7 + n * 2) * 0.012;
        this.put(n % 2 ? hens : drakes, at.x, this.level(i, at) + bob, at.z, at.heading);
      }
      // Ducklings in a line behind the hen.
      for (let k = 1; k <= Math.min(5, ducklings(this.season, i)); k++) {
        const at = duckAt(water, 1, this.clock - 0.7 - k * 0.85);
        this.put(young, at.x, this.level(i, at) + Math.sin(this.clock * 3 + k) * 0.01, at.z, at.heading);
      }
    });
  }

  private level(i: number, at: { x: number; z: number }): number {
    const w = this.waters[i], [back, middle, front] = this.levels[i], u = THREE.MathUtils.clamp(((at.x - w.x) * w.dx + (at.z - w.z) * w.dz) / w.along, -1, 1);
    return u < 0 ? middle + (back - middle) * -u : middle + (front - middle) * u;
  }

  private graze(dt: number, camera: THREE.Vector3, hour: number, threat: Threat | null): void {
    const out = herdsOut(hour);
    this.lives.forEach((life, i) => {
      if (life.herd.rank > out) return;
      life.update(dt, threat);
      if (Math.hypot(life.x - camera.x, life.z - camera.z) > DEER_SEEN) return;
      const s = Math.sin(life.heading), c = Math.cos(life.heading), moving = life.state === 'bolting' || life.state === 'returning';
      this.offs[i].forEach((off, n) => {
        const x = life.x + off.x * c + off.z * s, z = life.z - off.x * s + off.z * c, beat = (this.clock + off.beat) % 20;
        const pose = life.state === 'bolting' ? 1 : 0, kind = KINDS.indexOf(deerIn(i, n, this.season));
        // Grazing, each looks up now and then. Watching, they all stare back at you.
        const looks = life.state === 'watching' || life.state === 'returning' || beat > 14;
        const along = ((life.gone + off.beat) / STRIDE) % 1, up = pose ? Math.sin(along * Math.PI) * HOP : 0;
        const stands = this.deer[kind * 3 + (pose ? (along > 0.14 && along < 0.86 ? 2 : 1) : looks ? 1 : 0)];
        const turn = moving ? life.heading + off.turn * 0.05 : life.state === 'watching' ? life.heading + Math.PI + off.turn * 0.3 : life.heading + off.turn + Math.sin((this.clock + off.beat) / 17) * 0.5;
        this.put(stands, x, this.groundAt(x, z) + up, z, turn, pose ? Math.cos(along * Math.PI) * -0.22 * (BOUND / 11) : 0);
      });
    });
  }

  private put(mesh: THREE.InstancedMesh, x: number, y: number, z: number, heading: number, pitch = 0): void {
    mesh.setMatrixAt(mesh.count++, AT.compose(SPOT.set(x, y, z), TURN.setFromEuler(ROUND.set(pitch, heading, 0, 'YXZ')), ONE));
  }
}
const AT = new THREE.Matrix4(), SPOT = new THREE.Vector3(), TURN = new THREE.Quaternion(), ROUND = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1);
