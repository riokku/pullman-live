import * as THREE from 'three';
import type { Seats } from '../carKit';
import { buildPerson, LIMB, peopleSpecs, type PersonSpec } from '../peopleKit';
import { painted } from './scenery';

/**
 * The people in the car you drive: a storybook driver at the wheel, turning it as you steer, and
 * whoever's riding with you in the back (or beside the driver, in the pickup). They're the town's
 * storybook people (`peopleKit.ts`) sat down, and they lean as the car corners. Everything is in
 * the car's own space, so they bounce, tip and squash with it.
 */

/** The driver: a crimson tee and a dark cap, the same in every car. */
export const DRIVER: PersonSpec = {
  height: 1, build: 1.05, skin: '#e6b48a', hair: '#4a2f1e', hairStyle: 'short',
  top: 'tee', topColour: '#981e32', trim: '#f2efe8', bottom: 'jeans', bottomColour: '#3d5a80',
  shoes: '#f4f1ea', hat: 'cap', hatColour: '#2b2b30', extras: [], carry: '#2b2b30',
};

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

/**
 * A storybook person (`spec`) sat down: thighs forward from the hips, shins hanging from the
 * knees, the hips at the origin. The arms come apart, hanging straight, to be posed.
 */
export function seatedPerson(spec: PersonSpec): Seated {
  const look = buildPerson(spec);
  const position = look.getAttribute('position'), colour = look.getAttribute('color'), limb = look.getAttribute('limb');
  // The hips' height: any thigh's joint.
  let hipY = 0;
  for (let i = 0; i < limb.count; i++) {
    if (Math.floor(limb.getW(i)) === LIMB.leftThigh) { hipY = limb.getY(i); break; }
  }
  const body: number[] = [], bodyColours: number[] = [];
  const arms: [number[], number[]] = [[], []], armColours: [number[], number[]] = [[], []];
  const shoulders: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    let x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const w = limb.getW(i), kind = Math.floor(w);
    const px = limb.getX(i), py = limb.getY(i), pz = limb.getZ(i);
    const c = [colour.getX(i), colour.getY(i), colour.getZ(i)];
    if (kind === LIMB.leftArm || kind === LIMB.rightArm) {
      const side = kind === LIMB.leftArm ? 0 : 1;
      shoulders[side].set(px, py - hipY, pz);
      arms[side].push(x - px, y - py, z - pz);
      armColours[side].push(...c);
      continue;
    }
    if (kind === LIMB.leftThigh || kind === LIMB.rightThigh) {
      // Swung forward about the hip: down becomes forward.
      const dy = y - py, dz = z - pz;
      y = py + dz;
      z = pz - dy;
    } else if (kind === LIMB.leftShin || kind === LIMB.rightShin) {
      // The knee moves up to the hips' height and forward by the thigh's length; the shin hangs from it.
      const thigh = w - kind;
      y += thigh;
      z += thigh;
    }
    body.push(x, y - hipY, z);
    bodyColours.push(...c);
  }
  const geometry = (corners: number[], colours: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    g.computeVertexNormals();
    return g;
  };
  look.dispose();
  return { body: geometry(body, bodyColours), arms: [geometry(arms[0], armColours[0]), geometry(arms[1], armColours[1])], shoulders };
}

/** One person in a seat: their body and their two arms, which move. */
class Rider {
  readonly group = new THREE.Group();
  readonly arms: [THREE.Mesh, THREE.Mesh];

  constructor(spec: PersonSpec, material: THREE.Material) {
    const seated = seatedPerson(spec);
    this.group.add(new THREE.Mesh(seated.body, material));
    this.arms = seated.arms.map((arm, i) => {
      const mesh = new THREE.Mesh(arm, material);
      mesh.position.copy(seated.shoulders[i]);
      this.group.add(mesh);
      return mesh;
    }) as [THREE.Mesh, THREE.Mesh];
  }

  /** Arms forward `reach` (radians from hanging down), in by `inward`, the left raised by `swing` and the right lowered. */
  pose(reach: number, inward: number, swing: number): void {
    this.arms[0].rotation.set(-reach - swing, 0, -inward);
    this.arms[1].rotation.set(-reach + swing, 0, inward);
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
  private readonly driver: Rider;
  private passenger: Rider | null = null;
  private passengerLook = -1;
  private readonly wheel = new THREE.Group();
  private readonly spinner = new THREE.Group();
  private seats: Seats | null = null;
  private lean = 0;
  /** The walkers' looks, for passengers (grown-ups only: every sixth is a child). */
  private readonly looks = peopleSpecs().filter((_, i) => i % 6 !== 5);

  constructor(private readonly material: THREE.Material) {
    this.group.name = 'drive-riders';
    this.driver = new Rider({ ...DRIVER }, material);
    this.group.add(this.driver.group, this.wheel);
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
    this.driver.group.position.set(...seats.driver);
    this.driver.group.scale.setScalar(seats.size);
    this.wheel.position.set(...seats.wheel);
    this.placePassenger();
  }

  /**
   * Who's riding with you: one of the walkers' looks (any whole number picks one), or nobody.
   * A new number is a new passenger.
   */
  carry(look: number | null): void {
    const which = look === null ? -1 : ((look % this.looks.length) + this.looks.length) % this.looks.length;
    if (which === this.passengerLook) return;
    this.passengerLook = which;
    if (this.passenger) { this.group.remove(this.passenger.group); this.passenger.dispose(); this.passenger = null; }
    if (which >= 0) {
      this.passenger = new Rider({ ...this.looks[which], height: 1 }, this.material);
      this.passenger.pose(LAP, 0.1, 0);
      this.group.add(this.passenger.group);
      this.placePassenger();
    }
  }

  /** Turns the wheel and the driver's arms with the steering, and leans everyone out of the corner. */
  update(steer: number, speed: number, dt: number): void {
    this.spinner.rotation.z = steer * WHEEL_TURN;
    this.driver.pose(REACH, HANDS_IN, steer * ARM_SWING);
    this.lean += (leanOutOf(steer, speed) - this.lean) * (1 - Math.exp(-LEAN_EASE * dt));
    this.driver.group.rotation.z = this.lean;
    if (this.passenger) this.passenger.group.rotation.z = this.lean * 1.3;
  }

  /** Sits still, as the car stops. */
  settle(): void {
    this.lean = 0;
    this.update(0, 0, 0);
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
