import * as THREE from 'three';

/**
 * The wheels of the car you drive: they roll with the car, the front pair
 * steers, the back pair locks in a handbrake drift, and they spin freely in a
 * jump. The car models (and the stand-in shapes) come as one piece, with the
 * tyres and hubcaps marked as the parts that never dent (`give` 0, see
 * `damage.ts`); `takeWheels` lifts those out as separate wheels.
 */

/** One wheel, ready to turn: its shape is centred on its axle, which sits `x`, `y`, `z` from the car's middle. */
export interface Wheel {
  geometry: THREE.BufferGeometry;
  x: number;
  y: number;
  z: number;
  radius: number;
  /** front wheels steer; back wheels lock in a handbrake drift */
  front: boolean;
}

/**
 * Splits a car into its body (everything that can dent, keeping its lamps in
 * `userData`) and its wheels. A wheel is a tyre with the hubcap inside it:
 * touching triangles make one piece, and a piece inside a bigger one's
 * outline (a hubcap in its tyre) joins it. A car with no marked wheels comes
 * back whole, with none.
 */
export function takeWheels(car: THREE.BufferGeometry): { body: THREE.BufferGeometry; wheels: Wheel[] } {
  const flat = car.index ? car.toNonIndexed() : car;
  const found = findWheels(flat);
  if (found.length === 0) return { body: car, wheels: [] };
  const taken = new Set(found.flatMap((w) => w.tris));
  const bodyTris: number[] = [];
  for (let t = 0; t < flat.getAttribute('position').count / 3; t++) if (!taken.has(t)) bodyTris.push(t);
  const body = pick(flat, bodyTris, new THREE.Vector3(), true);
  body.userData = { ...car.userData };
  const colour = !!flat.getAttribute('color');
  return {
    body,
    wheels: found.map(({ tris, axle, radius, front }) => ({ geometry: pick(flat, tris, axle, colour), x: axle.x, y: axle.y, z: axle.z, radius, front })),
  };
}

/**
 * Marks the wheels of a car drawn as one piece, for the traffic (see `trafficCars.ts`), whose
 * wheels turn in the graphics card rather than as separate parts: each corner gets `wheelAxle`,
 * the middle of its wheel's axle and 1 (or all 0s, for the body). Gives the wheels' radius, or 0
 * if it has none marked (`give` 0 on the tyres and hubcaps).
 */
export function markWheelAxles(car: THREE.BufferGeometry): number {
  const found = car.index ? [] : findWheels(car);
  const axles = new Float32Array(car.getAttribute('position').count * 4);
  for (const { tris, axle } of found) {
    for (const t of tris) for (let k = 0; k < 3; k++) axles.set([axle.x, axle.y, axle.z, 1], (t * 3 + k) * 4);
  }
  car.setAttribute('wheelAxle', new THREE.BufferAttribute(axles, 4));
  return found.length ? found.reduce((sum, w) => sum + w.radius, 0) / found.length : 0;
}

/**
 * The wheels of a car (with no index: three corners a triangle), from its triangles marked as
 * never denting (`give` 0): touching triangles make one piece, and a piece inside a bigger one's
 * outline (a hubcap in its tyre) joins it.
 */
function findWheels(flat: THREE.BufferGeometry): { tris: number[]; axle: THREE.Vector3; radius: number; front: boolean }[] {
  const position = flat.getAttribute('position');
  const give = flat.getAttribute('give');
  if (!give) return [];
  const triangles = position.count / 3;
  const isWheel = (t: number) => give.getX(t * 3) === 0 && give.getX(t * 3 + 1) === 0 && give.getX(t * 3 + 2) === 0;

  // Touching wheel triangles (sharing a corner) make one piece.
  const pieces = new Pieces();
  const firstAt = new Map<string, number>();
  for (let t = 0; t < triangles; t++) {
    if (!isWheel(t)) continue;
    pieces.add(t);
    for (let k = 0; k < 3; k++) {
      const v = t * 3 + k;
      const key = `${Math.round(position.getX(v) * 1000)},${Math.round(position.getY(v) * 1000)},${Math.round(position.getZ(v) * 1000)}`;
      const seen = firstAt.get(key);
      if (seen === undefined) firstAt.set(key, t);
      else pieces.join(seen, t);
    }
  }
  const groups = pieces.groups().map((tris) => ({ tris, box: boxOf(position, tris) }));
  // A hubcap sits inside its tyre's outline: join the smaller piece to the bigger one round it.
  groups.sort((a, b) => b.tris.length - a.tris.length);
  const wheels: { tris: number[]; box: THREE.Box3 }[] = [];
  for (const group of groups) {
    const middle = group.box.getCenter(new THREE.Vector3());
    const round = wheels.find((w) => w.box.clone().expandByScalar(0.05).containsPoint(middle));
    if (round) { round.tris.push(...group.tris); round.box.union(group.box); } else wheels.push(group);
  }
  const middleZ = wheels.reduce((sum, w) => sum + (w.box.min.z + w.box.max.z) / 2, 0) / (wheels.length || 1);
  return wheels.map(({ tris, box }) => {
    const axle = box.getCenter(new THREE.Vector3());
    // The axle is level with the tyre's middle, half its height up.
    return { tris, axle, radius: (box.max.y - box.min.y) / 2, front: axle.z > middleZ };
  });
}

/** A wheel's steering lock: how far (radians, about 30°) the front wheels turn at full steer, standing still... */
const STEER_LOCK = 0.52;
/** ...less at speed, as the car turns less there too (half as far at this speed, m/s). */
const STEER_HALVES_AT = 25;
/** In the air the wheels spin down this quickly (per second). */
const SPIN_DOWN = 0.6;
/** On a slippery road, pulling away spins the back wheels faster than the car goes, by up to this much (m/s)... */
const WHEELSPIN = 9;
/** ...until the car is going this fast (m/s). */
const WHEELSPIN_UNTIL = 8;

/** How the wheels are turning: how far round each pair has rolled (radians) and how far the front pair is steered. */
export interface WheelTurn {
  front: number;
  back: number;
  /** how fast each pair is rolling (radians per second), kept so they spin on in the air */
  frontRate: number;
  backRate: number;
  steer: number;
}

export const STILL_WHEELS: WheelTurn = { front: 0, back: 0, frontRate: 0, backRate: 0, steer: 0 };

/** What the car is doing this frame, for its wheels. */
export interface WheelDriving {
  /** metres per second along the ground; negative reversing */
  speed: number;
  /** -1 (left) to 1 (right), as eased in `easeSteer` */
  steer: number;
  /** 1 gas to -1 brake */
  pedal: number;
  /** the back wheels are locked: a handbrake drift */
  locked: boolean;
  flying: boolean;
  /** 1 on a dry road, less on a slippery one */
  grip: number;
}

/**
 * Rolls the wheels on by `dt` seconds. On the ground they roll at the car's
 * speed (the back pair stops dead while the handbrake drifts the car, and
 * spins a little faster than the car goes pulling away on a slippery road).
 * In the air they spin on, slowing gently.
 */
export function turnWheels(was: WheelTurn, car: WheelDriving, frontRadius: number, backRadius: number, dt: number): WheelTurn {
  let frontRate: number, backRate: number;
  if (car.flying) {
    const slowing = Math.exp(-SPIN_DOWN * dt);
    frontRate = was.frontRate * slowing;
    backRate = car.locked ? 0 : was.backRate * slowing;
  } else {
    frontRate = car.speed / frontRadius;
    const slip = car.pedal > 0 && car.speed >= 0 ? (1 - car.grip) * car.pedal * WHEELSPIN * Math.max(0, 1 - car.speed / WHEELSPIN_UNTIL) : 0;
    backRate = car.locked ? 0 : (car.speed + slip) / backRadius;
  }
  const steer = -car.steer * STEER_LOCK / (1 + Math.abs(car.speed) / STEER_HALVES_AT);
  return {
    front: (was.front + frontRate * dt) % (Math.PI * 2),
    back: (was.back + backRate * dt) % (Math.PI * 2),
    frontRate,
    backRate,
    steer,
  };
}

/** A wheel's spring lets it reach this far (metres) up or down to touch the ground under it. */
const SPRING = 0.15;

/** Where the car's wheels touch the ground, `x` across (left +) and `z` along (front +) from its middle. */
export interface Contact { x: number; z: number; front: boolean }

/** How the car sits on its wheels: its middle's height, its tilt, and how far each wheel's spring is stretched (+) or squashed (-). */
export interface Settled {
  height: number;
  /** nose up is negative (the car's rotation about its across axis) */
  pitch: number;
  /** left side up is positive */
  roll: number;
  springs: number[];
}

/**
 * Sits a car at (`x`, `z`), facing `heading`, on its wheels: the ground is
 * found under each wheel, the car tilts to the front and back pair's average
 * and the left and right side's, and each wheel's spring takes up what's left
 * (a twisted road, a kerb under one wheel), so every wheel touches the ground.
 */
export function settleOnWheels(groundAt: (x: number, z: number) => number, x: number, z: number, heading: number, contacts: readonly Contact[]): Settled {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const heights = contacts.map((c) => groundAt(x + c.z * fx + c.x * fz, z + c.z * fz - c.x * fx));
  const mean = (pick: (c: Contact) => boolean, of: (c: Contact, i: number) => number) => {
    let sum = 0, n = 0;
    contacts.forEach((c, i) => { if (pick(c)) { sum += of(c, i); n++; } });
    return n ? sum / n : 0;
  };
  const front = (c: Contact) => c.front, back = (c: Contact) => !c.front;
  const left = (c: Contact) => c.x > 0, right = (c: Contact) => c.x <= 0;
  const zf = mean(front, (c) => c.z), zb = mean(back, (c) => c.z);
  const xl = mean(left, (c) => c.x), xr = mean(right, (c) => c.x);
  const hf = mean(front, (_, i) => heights[i]), hb = mean(back, (_, i) => heights[i]);
  const hl = mean(left, (_, i) => heights[i]), hr = mean(right, (_, i) => heights[i]);
  const slopeAlong = zf > zb ? (hf - hb) / (zf - zb) : 0;
  const slopeAcross = xl > xr ? (hl - hr) / (xl - xr) : 0;
  // The middle's height, on the plane through the wheels.
  const height = mean(() => true, (c, i) => heights[i] - c.z * slopeAlong - c.x * slopeAcross);
  const springs = contacts.map((c, i) => {
    const plane = height + c.z * slopeAlong + c.x * slopeAcross;
    return Math.min(SPRING, Math.max(-SPRING, heights[i] - plane));
  });
  return { height, pitch: -Math.atan(slopeAlong), roll: Math.atan(slopeAcross), springs };
}

/** The triangles `tris` of `from`, moved so `centre` is the origin, facing the way they did, with their colours (and everything else they carry, for the body). */
function pick(from: THREE.BufferGeometry, tris: number[], centre: THREE.Vector3, keepGive: boolean): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'give', 'glass', 'wrapAt', 'film', 'glow'] as const) {
    const attribute = from.getAttribute(name);
    if (!attribute || (!keepGive && !['position', 'normal', 'color'].includes(name))) continue;
    const size = attribute.itemSize;
    const values = new Float32Array(tris.length * 3 * size);
    tris.forEach((t, i) => {
      for (let k = 0; k < 3; k++) {
        for (let c = 0; c < size; c++) values[(i * 3 + k) * size + c] = attribute.getComponent(t * 3 + k, c);
      }
    });
    if (name === 'position') {
      for (let i = 0; i < values.length; i += 3) { values[i] -= centre.x; values[i + 1] -= centre.y; values[i + 2] -= centre.z; }
    }
    out.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  return out;
}

function boxOf(position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, tris: number[]): THREE.Box3 {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const t of tris) for (let k = 0; k < 3; k++) box.expandByPoint(v.fromBufferAttribute(position, t * 3 + k));
  return box;
}

/** Groups of triangles that touch: a union-find over triangle numbers. */
class Pieces {
  private readonly parent = new Map<number, number>();

  add(t: number): void {
    if (!this.parent.has(t)) this.parent.set(t, t);
  }

  join(a: number, b: number): void {
    const ra = this.root(a), rb = this.root(b);
    if (ra !== rb) this.parent.set(rb, ra);
  }

  groups(): number[][] {
    const byRoot = new Map<number, number[]>();
    for (const t of this.parent.keys()) {
      const r = this.root(t);
      const list = byRoot.get(r);
      if (list) list.push(t); else byRoot.set(r, [t]);
    }
    return [...byRoot.values()];
  }

  private root(t: number): number {
    let r = t;
    while (this.parent.get(r) !== r) r = this.parent.get(r)!;
    // Point everything on the way straight at the root, so later lookups are quick.
    let at = t;
    while (at !== r) { const next = this.parent.get(at)!; this.parent.set(at, r); at = next; }
    return r;
  }
}
