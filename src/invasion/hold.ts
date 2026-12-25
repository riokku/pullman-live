import * as THREE from 'three';
import { mix, type Pose, type Three } from './poses';

/**
 * Keeps both of the Farmer's hands on the hammer. A move says where the hammer is, and this works out
 * the arms, so the bale swings in clean arcs and the grip never slips. Three extra names in a pose say
 * where it is, and are taken out again here:
 * - `hold.at`: the right fist, in metres above the ground, with the Farmer facing along z;
 * - `hold`: which way the pole points: how far down (radians), how far round to the left, and how far
 *   it's rolled in the hands (a quarter turn puts the bale's end first in a sweep);
 * - `grab`: how firmly the left hand holds on (0 to 1, the first number).
 */

const v = (p: Three) => new THREE.Vector3(...p);
/** Where the joints are, as sculpted (tests/fightCast.test.ts checks them against the figure). */
export const FARMER_JOINTS: Record<string, Three> = {
  hips: [0, 0.72, 0], spine: [0, 0.86, 0], chest: [0, 1.02, 0],
  armR: [-0.2251, 1.135, -0.004], foreR: [-0.3601, 0.955, -0.012], handR: [-0.4871, 0.79, 0.024], tool: [-0.5382, 0.6976, 0.045],
  armL: [0.2251, 1.135, -0.004], foreL: [0.3601, 0.955, -0.012], handL: [0.4871, 0.79, 0.024],
  thighL: [0.106, 0.7, 0], shinL: [0.1252, 0.39, 0.012], footL: [0.1348, 0.1, -0.012],
  thighR: [-0.106, 0.7, 0], shinR: [-0.1252, 0.39, 0.012], footR: [-0.1348, 0.1, -0.012],
};
const J = Object.fromEntries(Object.entries(FARMER_JOINTS).map(([name, at]) => [name, v(at)]));
/** The left hand holds the pole this far behind the right, from nearest to furthest (metres). */
const CLEAR = 0.115, BUTT = 0.225;
/** How much of a turn along the arm the forearm takes; the wrist does the rest. */
const TWIST = 0.8;
/** Which way the pole points as sculpted. */
const POLE = new THREE.Vector3(0, Math.cos(Math.PI / 2 - 0.3), Math.sin(Math.PI / 2 - 0.3));
/** Elbows go out, and down a little. */
const ELBOW = { L: new THREE.Vector3(0.85, -0.5, 0.1), R: new THREE.Vector3(-0.85, -0.5, 0.1) };
/** Roughly how each joint is turned, so the same turn is always written the same way. */
const USUAL: Record<string, Three> = { armL: [-1.2, 0, -0.2], armR: [-1.2, 0, 0.2], foreL: [-0.9, 0, 0], foreR: [-0.9, 0, 0], handL: [0, 0, 0], handR: [0.2, 0, 0], tool: [0, 0, 0] };

const turnOf = (pose: Pose, name: string) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...(pose[name] ?? [0, 0, 0]), 'YXZ'));
const gap = (a: number, b: number) => { const d = (a - b) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
/** A turn as angles, whichever of its two spellings is nearer to `usual`. */
function angles(q: THREE.Quaternion, usual: Three): Three {
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  const [a, b] = [[e.x, e.y, e.z], [Math.PI - e.x, e.y + Math.PI, e.z + Math.PI]].map((s) => { const off = s.map((n, i) => gap(n, usual[i])); return { far: Math.hypot(...off), at: off.map((n, i) => usual[i] + n) as Three }; });
  return a.far <= b.far ? a.at : b.at;
}

/** The hips-to-chest part of the body, and how far below the sculpted ground the lower foot is. */
function body(pose: Pose): { at: THREE.Vector3; turn: THREE.Quaternion; low: number } {
  const at = J.hips.clone().add(v(pose['hips.at'] ?? [0, 0, 0])), turn = turnOf(pose, 'hips'), hips = { at: at.clone(), turn: turn.clone() };
  let low = Infinity;
  for (const side of ['L', 'R']) {
    const foot = hips.at.clone(), q = hips.turn.clone();
    let from = J.hips;
    for (const name of [`thigh${side}`, `shin${side}`, `foot${side}`]) { foot.add(J[name].clone().sub(from).applyQuaternion(q)); q.multiply(turnOf(pose, name)); from = J[name]; }
    for (const z of [-0.06, 0.17]) low = Math.min(low, foot.y + new THREE.Vector3(0, -0.1, z).applyQuaternion(q).y);
  }
  let from = J.hips;
  for (const name of ['spine', 'chest']) { at.add(J[name].clone().sub(from).applyQuaternion(turn)); turn.multiply(turnOf(pose, name)); from = J[name]; }
  return { at, turn, low };
}

/** A turn that takes one pair of square directions onto another. */
const square = (a: THREE.Vector3, b: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, a.clone().cross(b)));

/** Bends one arm so its fist closes round the pole at `grip` (measured from the chest, as `along` is). */
function reach(side: 'L' | 'R', grip: THREE.Vector3, along: THREE.Vector3): { arm: Pose; fist: THREE.Vector3 } {
  const [arm, fore, hand] = [`arm${side}`, `fore${side}`, `hand${side}`], fist = J.tool.clone().sub(J.handR);
  if (side === 'L') fist.x *= -1;
  const upper = J[fore].clone().sub(J[arm]), lower = J[hand].clone().sub(J[fore]), a = upper.length(), b = lower.length(), shoulder = J[arm].clone().sub(J.chest);
  // The fist comes at the pole squarely, from out past the elbow.
  const palm = fist.clone().projectOnPlane(POLE).normalize(), from = shoulder.clone().addScaledVector(ELBOW[side], a * 1.5), facing = grip.clone().sub(from).projectOnPlane(along).normalize();
  const held = square(along, facing).multiply(square(POLE, palm).invert());
  const to = grip.clone().sub(fist.clone().applyQuaternion(held)).sub(shoulder), far = Math.min(to.length(), (a + b) * 0.985), way = to.normalize();
  const bend = ELBOW[side].clone().addScaledVector(way, -ELBOW[side].dot(way)).normalize(), near = (a * a - b * b + far * far) / (2 * far), elbow = way.clone().multiplyScalar(near).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - near * near)));
  // (By way of straight out in front, so an arm can go right up overhead without twisting round.)
  const ahead = new THREE.Vector3(side === 'L' ? 0.35 : -0.35, -0.1, 0.93).normalize(), upperTurn = new THREE.Quaternion().setFromUnitVectors(ahead, elbow.clone().normalize()).multiply(new THREE.Quaternion().setFromUnitVectors(upper.clone().normalize(), ahead));
  const lowerTurn = new THREE.Quaternion().setFromUnitVectors(lower.clone().applyQuaternion(upperTurn).normalize(), way.clone().multiplyScalar(far).sub(elbow).normalize()).multiply(upperTurn);
  // The forearm rolls most of the way with the hand, as a real one does, so the wrist has less to do.
  const bone = lower.clone().normalize(), wrist = lowerTurn.clone().invert().multiply(held), roll = 2 * Math.atan2(bone.x * wrist.x + bone.y * wrist.y + bone.z * wrist.z, wrist.w);
  lowerTurn.multiply(new THREE.Quaternion().setFromAxisAngle(bone, TWIST * gap(roll, 0)));
  return {
    arm: { [arm]: angles(upperTurn, USUAL[arm]), [fore]: angles(upperTurn.clone().invert().multiply(lowerTurn), USUAL[fore]), [hand]: angles(lowerTurn.clone().invert().multiply(held), USUAL[hand]) },
    fist: fist.applyQuaternion(held).add(shoulder).addScaledVector(way, far),
  };
}

/** The same pose with the arms on the hammer, and `hold` and `grab` taken out. */
export function holding(pose: Pose): Pose {
  const { hold = [0, 0, 0], grab = [0, 0, 0], 'hold.at': at = [-0.4, 0.8, 0.2] as Three, ...rest } = pose;
  const { at: chest, turn, low } = body(rest), back = turn.clone().invert(), way = new THREE.Euler(hold[0], hold[1], 0, 'YXZ');
  const along = new THREE.Vector3(0, 0, 1).applyEuler(way), grip = v(at);
  grip.y += low;
  const near = (p: THREE.Vector3) => p.clone().sub(chest).applyQuaternion(back), poleHere = along.clone().applyQuaternion(back), right = reach('R', near(grip), poleHere);
  const out: Pose = { ...rest, ...right.arm, tool: rolled(right.arm, poleHere, turn, way, hold[2]) };
  if (grab[0] <= 0.001) return out;
  // The left hand slides a little along the pole to where it can reach, but never into the right.
  const easy = J.armL.clone().sub(J.chest).sub(right.fist).dot(poleHere), left = reach('L', right.fist.addScaledVector(poleHere, Math.min(-CLEAR, Math.max(-BUTT, easy))), poleHere).arm;
  for (const name in left) { const free = rest[name] ?? [0, 0, 0]; out[name] = left[name].map((n, i) => mix(free[i], n, Math.min(1, grab[0]))) as Three; }
  return out;
}
/** Rolls the pole in the fist until the bale sits the way the move wants, however the hand has turned. */
function rolled(arm: Pose, along: THREE.Vector3, chest: THREE.Quaternion, way: THREE.Euler, roll: number): Three {
  const hand = turnOf(arm, 'armR').multiply(turnOf(arm, 'foreR')).multiply(turnOf(arm, 'handR'));
  const up = new THREE.Vector3(0, Math.cos(roll), 0).setX(-Math.sin(roll)).applyEuler(way).applyQuaternion(chest.clone().invert());
  const now = new THREE.Vector3(0, POLE.z, -POLE.y).applyQuaternion(hand), side = now.clone().cross(up);
  return angles(new THREE.Quaternion().setFromAxisAngle(POLE, Math.atan2(side.dot(along), now.dot(up))), USUAL.tool);
}
