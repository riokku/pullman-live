import * as THREE from 'three';
import { painter } from './gameDayKit';
import { NearAndFar } from './peopleDetail';
import { bendJoints, buildPeople, gestureArms, peopleFinish, STRIDE, townspeople, walkCycle } from './peopleKit';
import { seededRandom } from './random';
import { type Bearing, bearing, ELBOW, handAt } from './tailgateLife';
import { type Look, measure } from './tailgatePicture';
import { paintByInstance } from './trafficCars';

/**
 * Townspeople at an event, in their ordinary clothes: some standing about, some sitting, some
 * strolling up and down. Each event says who's where and what they're holding (`market.ts`).
 */
export type Act = 'drink' | 'sit' | 'dance' | 'cook' | 'chat' | 'browse' | 'serve' | 'strum' | 'watch' | 'stroll' | 'sparkle' | 'drum' | 'cheer' | 'snap' | 'carry';

/** Someone at an event, facing `face` (0 is south). A stroller walks `face`'s way for `far` metres and back; someone who `carry`s does too, with what they're holding in both arms one way and nothing on the way back. */
export interface Visitor { act: Act; x: number; z: number; face: number; /** What's in their right hand: one of the event's own things. */ held?: string; far?: number; /** Their seat's height (m). */ seat?: number; grownUp?: boolean; young?: boolean; /** What they're dressed up in: one of the event's costumes. */ worn?: string; /** The colour of their clothes, if it matters. */ colour?: string; /** Which of the townspeople they can be, by name, if it matters: one whose own hat or backpack won't show through. */ from?: readonly string[]; /** Strollers with the same beat walk together. */ beat?: number }

const CLOTHES = ['#3c6e9f', '#b84a4a', '#4f8a5b', '#d1a43a', '#6b5b95', '#9fb3c8', '#c46f3c', '#e7dcc4', '#d98a9a', '#5d8f8b'];
const LIFT = 0.04, LIVELY_WITHIN = 130;
/** How fast people stroll (m/s), and how long they look round before turning back (s). */
const PACE = 0.75, PAUSE = 3.5;
const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0);

/** Where a stroller is at time `t`: how far along, which way they face (1 out, -1 back) and whether they're walking. */
export function strolling(t: number, far: number, who: number): { along: number; way: number; walking: number } {
  const each = far / PACE, round = 2 * (each + PAUSE), into = (t + who * 7.3) % round, back = into >= each + PAUSE, leg = back ? into - each - PAUSE : into;
  const done = Math.min(1, leg / each);
  // They turn round at the end of their look about.
  return { along: back ? far * (1 - done) : far * done, way: back ? -1 : 1, walking: Math.min(1, leg * 3, Math.max(0, (each - leg) * 3)) };
}

/** How someone holds themselves for an act the tailgates don't have. */
export function posture(act: Act, t: number, who: number): Bearing {
  if (act === 'drink' || act === 'cheer' || act === 'sit' || act === 'dance' || act === 'cook') return bearing(act, t, who);
  const sway = Math.sin(t * 0.8 + who * 1.9), talk = Math.max(0, Math.sin(t * 0.5 + who * 2.1));
  const b: Bearing = { left: 0.1 + 0.05 * sway, right: 0.15, leftElbow: 0.25, rightElbow: 1.1, sit: 0, lean: 0, turn: 0.1 * sway, up: 0, tip: 0 };
  if (act === 'chat') { b.left += talk * (0.6 + 0.2 * Math.sin(t * 5)); b.leftElbow += talk * 0.8; }
  // Reaching out over the table now and then.
  if (act === 'browse') { b.left += 0.75 * talk; b.leftElbow += 0.25 * talk; b.lean = 0.1 * talk; b.turn = 0.25 * sway; }
  if (act === 'serve') { b.left = 0.45 + 0.4 * talk; b.right = 0.45 + 0.35 * Math.max(0, sway); b.leftElbow = 0.9; b.rightElbow = 0.9; b.turn = 0.2 * sway; }
  // One hand on the neck, the other over the strings.
  if (act === 'strum') { b.left = 0.75; b.leftElbow = 1.15; b.right = 0.25 + 0.1 * Math.sin(t * 9); b.rightElbow = 1.35; b.turn = 0.12 * Math.sin(t * 2.2); b.up = 0.015 * Math.abs(Math.sin(t * 4.5)); }
  if (act === 'watch') { b.rightElbow = 0.3; b.lean = -0.05; }
  // Taking a picture, with the phone held up in front.
  if (act === 'snap') Object.assign(b, { right: 1.25, rightElbow: 0.55, left: 1.05, leftElbow: 0.85, lean: -0.05 + 0.05 * sway, turn: 0.04 * sway });
  if (act === 'carry') Object.assign(b, { left: 0.3, right: 0.3, leftElbow: 1.15, rightElbow: 1.15, lean: -0.05, turn: 0 });
  // Drawing rings in the air with a sparkler.
  if (act === 'sparkle') { b.right = 1.7 + 0.45 * Math.sin(t * 4 + who); b.rightElbow = 0.35 + 0.3 * Math.cos(t * 4 + who); b.left = 0.5 + 0.3 * talk; b.turn = 0.5 * Math.sin(t * 1.1 + who); b.up = 0.06 * Math.abs(Math.sin(t * 3 + who)); }
  if (act === 'drum') { b.left = 0.6 + 0.25 * Math.sin(t * 11); b.right = 0.6 - 0.25 * Math.sin(t * 11); b.leftElbow = b.rightElbow = 0.95; b.turn = 0.15 * Math.sin(t * 2.7); }
  return b;
}

interface Guest extends Visitor { who: number; look: Look; slot: number; prop: number; y: number; costume: number }

/** Where someone is who's being moved about: how far they've walked, and whether they're walking (0 to 1). */
export interface Placed { x: number; z: number; face: number; walked: number; walking: number; seen: boolean }

export class Crowd {
  readonly group = new THREE.Group();
  private readonly guests: Guest[] = [];
  private readonly folk: THREE.InstancedMesh[] = [];
  private readonly detail: NearAndFar;
  private readonly props = new Map<string, THREE.InstancedMesh>();
  private readonly costumes = new Map<string, THREE.InstancedMesh>();
  /** How tall each shape of person is (m). */
  private readonly tall: number[] = [];
  private clock = 0;
  /** Moves the `n`th visitor about, in place of where they were put. */
  placing: ((n: number) => Placed) | null = null;
  private readonly m = new THREE.Matrix4();
  private readonly own = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly tilt = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  /**
   * `things` are the shapes people can hold, by name, each held at its own (0, 0, 0). `costumes` are
   * what they can be dressed up in, each made for someone exactly 1 m tall, standing at (0, 0, 0).
   */
  constructor(visitors: readonly Visitor[], private readonly groundAt: (x: number, z: number) => number, things: Record<string, THREE.BufferGeometry>, seed = 7, costumes: Record<string, THREE.BufferGeometry> = {}) {
    const random = seededRandom(seed), c = new THREE.Color(), counts: number[] = [];
    const looks = townspeople().flatMap((person, i) => (person.garment ? [{ ...measure(person.shapes.close, i, person.height), bib: false }] : []));
    for (const v of visitors) {
      const fit = looks.filter((l) => (v.act === 'sit' ? l.sits : true) && (v.grownUp || v.act === 'serve' || v.act === 'strum' || v.act === 'cook' ? !l.child : true) && (v.held || v.act === 'serve' || v.act === 'drum' ? l.free : true) && (v.young ? l.child : true) && (!v.from || v.from.includes(townspeople()[l.shape].name)));
      const lately = this.guests.slice(-4).map((g) => g.look.shape), fresh = fit.filter((l) => !lately.includes(l.shape)), from = fresh.length ? fresh : fit.length ? fit : looks;
      const look = from[Math.floor(random() * from.length)], slot = counts[look.shape] ?? 0;
      counts[look.shape] = slot + 1;
      this.guests.push({ ...v, who: this.guests.length, look, slot, prop: 0, costume: 0, y: groundAt(v.x, v.z) });
    }
    const cloth = new THREE.MeshLambertMaterial({ vertexColors: true });
    paintByInstance(cloth); peopleFinish(cloth); walkCycle(cloth); bendJoints(cloth, ELBOW); gestureArms(cloth);
    buildPeople().forEach((shape, look) => {
      const n = counts[look];
      if (!n) { shape.dispose(); return; }
      shape.computeBoundingBox();
      this.tall[look] = shape.boundingBox!.max.y;
      for (const [name, size] of [['stride', 2], ['gesture', 2], ['bend', 3]] as const) shape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
      this.folk[look] = new THREE.InstancedMesh(shape, cloth, n);
    });
    for (const g of this.guests) this.folk[g.look.shape].setColorAt(g.slot, c.set(g.colour ?? CLOTHES[Math.floor(random() * CLOTHES.length)]));
    this.detail = new NearAndFar(this.folk, buildPeople('near'), buildPeople('far'));
    this.group.add(this.detail.group);
    for (const [held, shape] of Object.entries(things)) {
      const holders = this.guests.filter((g) => g.held === held);
      if (!holders.length) continue;
      const mesh = new THREE.InstancedMesh(shape, painter(), holders.length);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      holders.forEach((g, i) => { g.prop = i; mesh.setColorAt(i, c.set(CLOTHES[(i * 3) % CLOTHES.length])); });
      this.props.set(held, mesh);
      this.group.add(mesh);
    }
    for (const [worn, shape] of Object.entries(costumes)) {
      const wearers = this.guests.filter((g) => g.worn === worn);
      if (!wearers.length) continue;
      const mesh = new THREE.InstancedMesh(shape, painter(), wearers.length);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      wearers.forEach((g, i) => { g.costume = i; mesh.setColorAt(i, c.set('#ffffff')); });
      this.costumes.set(worn, mesh);
      this.group.add(mesh);
    }
    for (const g of this.guests) this.pose(g);
    this.flush();
  }

  /** Everything of theirs that takes light, to brighten after dark. */
  get cloth(): THREE.Material[] { return [...this.folk.filter(Boolean), ...this.props.values(), ...this.costumes.values()].map((mesh) => mesh.material as THREE.Material); }

  /** Where the `n`th visitor's thing is now: (0, `up`, 0) on it. */
  heldAt(n: number, up: number, out: THREE.Vector3): THREE.Vector3 {
    const g = this.guests[n];
    return out.set(0, up, 0).applyMatrix4(this.own.fromArray(this.props.get(g.held!)!.instanceMatrix.array, g.prop * 16));
  }

  get count(): number { return this.guests.length; }

  /** How tall the `n`th visitor is (m). */
  heightOf(n: number): number { return this.tall[this.guests[n].look.shape]; }

  /** Call each frame while they're out, with where the view is. */
  update(dt: number, x: number, z: number): void {
    this.clock += dt;
    for (const g of this.guests) if (this.placing || Math.abs(g.x - x) < LIVELY_WITHIN && Math.abs(g.z - z) < LIVELY_WITHIN) this.pose(g);
    this.flush();
  }

  private pose(g: Guest): void {
    const { look } = g, b = posture(g.act, this.clock, g.who);
    let { x, z, face, y } = g, phase = 0, walking = 0, empty = false;
    const placed = this.placing?.(g.who);
    if (placed) {
      ({ x, z, face, walking } = placed);
      y = this.groundAt(x, z); phase = (placed.walked / STRIDE) * Math.PI * 2;
      b.turn *= 1 - walking;
    }
    if (g.act === 'stroll' || g.act === 'carry') {
      const at = strolling(this.clock, g.far ?? 10, g.beat ?? g.who);
      x += Math.sin(face) * at.along; z += Math.cos(face) * at.along; y = this.groundAt(x, z);
      if (at.way < 0) face += Math.PI;
      walking = at.walking; phase = (at.along / STRIDE) * Math.PI * 2;
      b.turn = (1 - walking) * 0.5 * Math.sin(this.clock * 1.3 + g.who);
      empty = g.act === 'carry' && at.way < 0;
      if (!g.held || empty) { b.right = 0; b.rightElbow = 0.25; b.left = 0; if (empty) { b.leftElbow = 0.25; b.lean = 0; } }
    }
    this.q.setFromAxisAngle(UP, face + b.turn);
    if (b.lean) this.q.multiply(this.tilt.setFromAxisAngle(ACROSS, b.lean));
    this.m.compose(this.p.set(x, y + LIFT + b.up - b.sit * (look.hips - (g.seat ?? 0.5)), z), this.q, this.s.setScalar(placed && !placed.seen ? 0 : 1));
    const mesh = this.folk[look.shape], shape = mesh.geometry;
    mesh.setMatrixAt(g.slot, this.m);
    (shape.getAttribute('stride') as THREE.InstancedBufferAttribute).setXY(g.slot, phase, walking);
    (shape.getAttribute('gesture') as THREE.InstancedBufferAttribute).setXY(g.slot, b.left, b.right);
    (shape.getAttribute('bend') as THREE.InstancedBufferAttribute).setXYZ(g.slot, b.leftElbow, b.rightElbow, b.sit);
    if (g.worn) this.costumes.get(g.worn)!.setMatrixAt(g.costume, this.own.makeScale(this.tall[g.look.shape], this.tall[g.look.shape], this.tall[g.look.shape]).premultiply(this.m));
    if (!g.held) return;
    const [hx, hy, hz] = handAt(look.hand, look.shoulder, b.right, b.rightElbow);
    this.q.setFromAxisAngle(ACROSS, -b.tip);
    // (In both arms: in the middle, rather than in the right hand.)
    this.own.compose(this.p.set(g.act === 'carry' ? 0 : hx, hy, hz), this.q, this.s.setScalar(empty ? 0 : look.child ? 0.8 : 1));
    this.props.get(g.held)!.setMatrixAt(g.prop, this.own.premultiply(this.m));
  }

  private flush(): void {
    this.detail.update();
    for (const mesh of [...this.props.values(), ...this.costumes.values()]) mesh.instanceMatrix.needsUpdate = true;
  }
}
