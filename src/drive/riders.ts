import * as THREE from 'three';
import type { Seats } from '../carKit';
import { CHILD, dressed, driverOfYours, LIMB, peopleFinish, townspeople, type Person } from '../peopleKit';
import { painted } from './scenery';

/**
 * The people in the car you drive: a storybook driver at the wheel, turning it as you steer, and
 * whoever's riding with you in the back (or beside the driver, in the pickup). They're the town's
 * storybook people (`peopleKit.ts`) sat down, and they lean as the car corners. Everything is in
 * the car's own space, so they bounce, tip and squash with it.
 */

/** How far the steering wheel turns (radians) with the steering full over. */
export const WHEEL_TURN = 1.7;
/** The driver's arms reach forward and up to the wheel (radians from hanging down)... */
const REACH = 1.5;
/** ...in towards its middle... */
const HANDS_IN = 0.3;
/** ...and one rises as the other drops as the wheel turns (radians, full over). */
const ARM_SWING = 0.3;
/** A passenger's arms rest forward on their lap. */
const LAP = 0.7;
/** Nobody sits taller than this above their hips (metres), so hats stay under the roof. */
export const SITTING_HEIGHT = 0.98;
/** How thick a skirt or a coat's tails lie round a sitter's thighs, as a share of how deep they hang when standing. */
const LAP_DRAPE = 0.8;
/** The riders lean out of a corner this far (radians) with the steering full over at speed... */
const MOST_LEAN = 0.22;
/** ...at this speed and above (m/s)... */
const LEANS_FROM = 12;
/** ...easing into it this fast (per second). */
const LEAN_EASE = 6;
/** The steering wheel: a dark ring on a short column. */
const WHEEL_COLOUR = '#2b2b30';
const WHEEL_RADIUS = 0.15;
/** It leans back towards the driver this far (radians from upright). */
const WHEEL_TILT = 0.5;

/** A person sat down, in pieces: hips at the origin, facing +z, arms apart so they can move. */
export interface Seated {
  body: THREE.BufferGeometry;
  /** Left arm (+x) then right, each with its shoulder at the origin. */
  arms: [THREE.BufferGeometry, THREE.BufferGeometry];
  /** Where each shoulder is, from the hips. */
  shoulders: [THREE.Vector3, THREE.Vector3];
}

/** Turns `v` by `angle` about an axis along x through (`y`, `z`), as `walkCycle` does. */
function swing(v: THREE.Vector3, angle: number, y = 0, z = 0): void {
  const c = Math.cos(angle), s = Math.sin(angle), dy = v.y - y, dz = v.z - z;
  v.y = y + dy * c - dz * s;
  v.z = z + dy * s + dz * c;
}

/**
 * Someone from the town sat down: thighs forward from the hips, shins hanging from the knees, the
 * hips at the origin. Their arms reach forward `reach` (radians from hanging down) and in by
 * `inward`, and come apart from the body to move with the wheel.
 */
export function seatedPerson(person: Person, reach = 0, inward = 0): Seated {
  const look = dressed(person, 'close');
  const position = look.getAttribute('position'), normal = look.getAttribute('normal');
  const colour = look.getAttribute('color'), limb = look.getAttribute('limb'), give = look.getAttribute('give'), index = look.getIndex()!;
  // The hips' height: any thigh's joint.
  let hipY = 0;
  for (let i = 0; i < limb.count && !hipY; i++) if (Math.floor(limb.getW(i)) === LIMB.leftThigh) hipY = limb.getY(i);
  const size = Math.min(1 / person.height, SITTING_HEIGHT / (look.boundingBox!.max.y - hipY));
  const shoulders: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  const corners: { p: THREE.Vector3; n: THREE.Vector3; arm: number }[] = [];
  for (let i = 0; i < position.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(position, i), n = new THREE.Vector3().fromBufferAttribute(normal, i);
    const w = limb.getW(i), kind = Math.floor(w + 0.001), goes = give.getX(i), bends = give.getY(i);
    let arm = 0;
    if (kind === LIMB.leftArm || kind === LIMB.rightArm) {
      const side = kind === LIMB.leftArm ? 0 : 1, joint = shoulders[side].fromBufferAttribute(limb, i);
      const across = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (side ? inward : -inward) * goes);
      p.sub(joint).applyQuaternion(across);
      n.applyQuaternion(across);
      swing(p, -reach * goes);
      swing(n, -reach * goes);
      p.add(joint);
      arm = goes > 0.5 ? (side ? 2 : 1) : 0;
    } else if (kind !== LIMB.body) {
      // The knee bends one way and the hip the other: the shin hangs straight down again.
      const thigh = w - kind;
      if (thigh > 0) swing(p, (Math.PI / 2) * bends, limb.getY(i), limb.getZ(i));
      swing(p, (-Math.PI / 2) * goes, hipY);
      swing(n, (Math.PI / 2) * (bends - goes));
    } else if (give.getZ(i) > 0 && p.y < hipY - 0.01) {
      // A skirt or a coat's tails lie forward over the lap, flattened round the thighs.
      const down = hipY - p.y;
      p.y = hipY + p.z * LAP_DRAPE;
      p.z = down;
      swing(n, -Math.PI / 2);
    }
    corners.push({ p, n, arm });
  }
  const pieces = [new Piece(), new Piece(), new Piece()];
  for (let i = 0; i < index.count; i += 3) {
    const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    // (A triangle across the shoulder goes with the arm only if most of it does.)
    const arms = three.map((v) => corners[v].arm).filter(Boolean), which = arms.length > 1 ? arms[0] : 0;
    for (const v of three) {
      const { p, n } = corners[v], from = which ? shoulders[which - 1] : new THREE.Vector3(0, hipY, 0);
      pieces[which].add(v, p.clone().sub(from).multiplyScalar(size), n, [colour.getX(v), colour.getY(v), colour.getZ(v)]);
    }
  }
  for (const s of shoulders) s.setY(s.y - hipY).multiplyScalar(size);
  return { body: pieces[0].finish(), arms: [pieces[1].finish(), pieces[2].finish()], shoulders };
}

/** Part of a person, gathered corner by corner. */
class Piece {
  private readonly index: number[] = [];
  private readonly corners: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  /** Each corner's number here, by its number in the whole person. */
  private readonly numbers = new Map<number, number>();

  /** Adds the next corner of a triangle, the whole person's number `id`. */
  add(id: number, corner: THREE.Vector3, normal: THREE.Vector3, colour: number[]): void {
    let at = this.numbers.get(id);
    if (at === undefined) {
      at = this.corners.length / 3;
      this.numbers.set(id, at);
      this.corners.push(corner.x, corner.y, corner.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colours.push(...colour);
    }
    this.index.push(at);
  }

  finish(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.corners, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.setIndex(this.index);
    return g;
  }
}

/** One person in a seat: their body and their two arms, which move. */
class Rider {
  readonly group = new THREE.Group();
  readonly arms: [THREE.Mesh, THREE.Mesh];

  constructor(person: Person, material: THREE.Material, reach: number, inward: number) {
    const seated = seatedPerson(person, reach, inward);
    this.group.add(new THREE.Mesh(seated.body, material));
    this.arms = seated.arms.map((arm, i) => {
      const mesh = new THREE.Mesh(arm, material);
      mesh.position.copy(seated.shoulders[i]);
      this.group.add(mesh);
      return mesh;
    }) as [THREE.Mesh, THREE.Mesh];
  }

  /** Raises the left arm by `swing` (radians) and lowers the right. */
  steer(swing: number): void {
    this.arms[0].rotation.x = -swing;
    this.arms[1].rotation.x = swing;
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }
}

/** The steering wheel's ring, cross bar and hub, ready for the vertex-coloured material. */
function steeringWheel(): THREE.BufferGeometry[] {
  return [
    painted(new THREE.TorusGeometry(WHEEL_RADIUS, 0.022, 5, 14), WHEEL_COLOUR),
    painted(new THREE.BoxGeometry(WHEEL_RADIUS * 2, 0.03, 0.02), WHEEL_COLOUR),
    painted(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8).rotateX(Math.PI / 2), '#8e9298'),
  ];
}

/** How far the riders lean out of a corner (radians, + towards the car's right), steering `steer` (-1 left to 1 right) at `speed`. */
export function leanOutOf(steer: number, speed: number): number {
  return -steer * Math.min(1, Math.abs(speed) / LEANS_FROM) * MOST_LEAN;
}

/** The driver, the wheel and a passenger, as one group to hang on the car's body. */
export class Riders {
  readonly group = new THREE.Group();
  /** (Sat down when you first get in; a plain figure's swapped for them once the people have downloaded.) */
  private driver: Rider | null = null;
  private driving: Person | null = null;
  private passenger: Rider | null = null;
  private passengerLook = -1;
  private readonly wheel = new THREE.Group();
  private readonly spinner = new THREE.Group();
  private seats: Seats | null = null;
  private lean = 0;

  /** The people's own soft finish (the wheel keeps the car's). */
  private readonly people = new THREE.MeshLambertMaterial({ vertexColors: true });

  constructor(material: THREE.Material) {
    this.group.name = 'drive-riders';
    peopleFinish(this.people);
    this.group.add(this.wheel);
    for (const part of steeringWheel()) this.spinner.add(new THREE.Mesh(part, material));
    const column = painted(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6).rotateX(Math.PI / 2).translate(0, 0, 0.16), WHEEL_COLOUR);
    this.wheel.add(this.spinner, new THREE.Mesh(column, material));
    this.wheel.rotation.x = -WHEEL_TILT;
    this.group.visible = false;
  }

  /** Puts the people in a car with these `seats` (none for a stand-in shape: nobody shows). */
  seat(seats: Seats | null): void {
    this.seats = seats;
    this.group.visible = !!seats;
    if (!seats) return;
    this.placeDriver(seats);
    this.wheel.position.set(...seats.wheel);
    this.placePassenger();
  }

  /**
   * Who's riding with you: one of the grown-ups about town (any whole number picks one), or nobody.
   * A new number is a new passenger.
   */
  carry(look: number | null): void {
    const people = townspeople().filter((p) => p.height > CHILD);
    const which = look === null ? -1 : ((look % people.length) + people.length) % people.length;
    if (which === this.passengerLook) return;
    this.passengerLook = which;
    if (this.passenger) { this.group.remove(this.passenger.group); this.passenger.dispose(); this.passenger = null; }
    if (which >= 0) {
      this.passenger = new Rider(people[which], this.people, LAP, 0.1);
      this.group.add(this.passenger.group);
      this.placePassenger();
    }
  }

  /** Turns the wheel and the driver's arms with the steering, and leans everyone out of the corner. */
  update(steer: number, speed: number, dt: number): void {
    if (this.seats && this.driving !== driverOfYours()) this.placeDriver(this.seats);
    this.spinner.rotation.z = steer * WHEEL_TURN;
    this.driver?.steer(steer * ARM_SWING);
    this.lean += (leanOutOf(steer, speed) - this.lean) * (1 - Math.exp(-LEAN_EASE * dt));
    if (this.driver) this.driver.group.rotation.z = this.lean;
    if (this.passenger) this.passenger.group.rotation.z = this.lean * 1.3;
  }

  /** Sits still, as the car stops. */
  settle(): void {
    this.lean = 0;
    this.update(0, 0, 0);
  }

  private placeDriver(seats: Seats): void {
    const who = driverOfYours();
    if (!this.driver || this.driving !== who) {
      if (this.driver) { this.group.remove(this.driver.group); this.driver.dispose(); }
      this.driving = who;
      this.group.add((this.driver = new Rider(who, this.people, REACH, HANDS_IN)).group);
    }
    this.driver.group.position.set(...seats.driver);
    this.driver.group.scale.setScalar(seats.size);
  }

  private placePassenger(): void {
    if (!this.passenger) return;
    const seat = this.seats?.passenger;
    this.passenger.group.visible = !!seat;
    if (!seat || !this.seats) return;
    this.passenger.group.position.set(...seat);
    this.passenger.group.scale.setScalar(this.seats.size);
  }
}
